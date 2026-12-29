// Compile all upstream cases and their harness against the fork.
include!("../../compliant-token/src/test.rs");

use soroban_sdk::{testutils::Events, xdr::FromXdr};
use stellar_confidential::{SpenderTransferData, SpenderTransferPayload};

use crate::contract::BlindCapTokenContractClient as Token;

fn listed(token: &Token, allowlist: &MockAllowlistClient) -> Address {
    let account = Address::generate(&token.env);
    allowlist.allow(&account);
    register(token, &account);
    account
}

// With mocked proofs, keep the fixture commitments balanced. Each grant moves
// 2G to escrow and the first payment spends G, leaving G to revoke.
fn grant(token: &Token, owner: &Address, spender: &Address) {
    let e = &token.env;
    let mut data = SetSpenderData::from_xdr(e, &set_spender_data(e)).unwrap();
    let balance = token.confidential_balance(owner);
    data.payload.c_a = Grumpkin::mul(e, &Grumpkin::generator(e), 2);
    data.payload.c_spend_new = Grumpkin::sub(e, &balance.spendable_commitment, &data.payload.c_a);
    token.set_spender(owner, spender, &1_000, &data.to_xdr(e));
}

fn payment_data(e: &Env) -> Bytes {
    SpenderTransferData {
        payload: SpenderTransferPayload {
            c_a_new: Grumpkin::generator(e),
            c_transfer: Grumpkin::generator(e),
            r_e_point: Grumpkin::generator(e),
            v_tilde: field(e),
            a_tilde_new: BytesN::from_array(e, &[1; 32]),
            sigma_a_new: BytesN::from_array(e, &[2; 32]),
            v_tilde_aud_r: field(e),
            r_tilde_aud_r: field(e),
            v_tilde_aud_s: field(e),
            a_tilde_aud_s: field(e),
            r_tilde_aud_s: field(e),
        },
        proof: Bytes::new(e),
    }
    .to_xdr(e)
}

fn assert_rejected(token: &Token, owner: &Address, spender: &Address, to: &Address, error: Error) {
    let allowance = token.get_spender_delegation(owner, spender);
    let sender = token.confidential_balance(owner);
    let recipient = token.confidential_balance(to);
    assert_eq!(
        token.try_confidential_transfer_from(spender, owner, to, &payment_data(&token.env)),
        Err(Ok(error))
    );
    assert!(token.env.events().all().events().is_empty());
    assert_eq!(token.get_spender_delegation(owner, spender), allowance);
    assert_eq!(token.confidential_balance(owner), sender);
    assert_eq!(token.confidential_balance(to), recipient);
}

fn assert_paid(token: &Token, owner: &Address, spender: &Address, to: &Address) {
    let e = &token.env;
    let before = token.get_spender_delegation(owner, spender);
    let owner_balance = token.confidential_balance(owner);
    let received = token.confidential_balance(to).receiving_commitment;
    token.confidential_transfer_from(spender, owner, to, &payment_data(e));
    let auths = e.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, *spender);
    let after = token.get_spender_delegation(owner, spender);
    let delta = Grumpkin::sub(e, &before.allowance_commitment, &after.allowance_commitment);
    assert_eq!(delta, Grumpkin::generator(e));
    assert_ne!(after.allowance_salt, before.allowance_salt);
    assert_eq!(token.confidential_balance(owner), owner_balance);
    assert_eq!(
        token.confidential_balance(to).receiving_commitment,
        Grumpkin::add(e, &received, &delta)
    );
}

#[test]
fn unconfigured_spender_payment_debits_escrow_and_credits_recipient() {
    let h = setup();
    let allowlist = h.allowlist();
    let token = h.deploy(Some(allowlist.address.clone()), true);
    let owner = listed(&token, &allowlist);
    let spender = listed(&token, &allowlist);
    let to = listed(&token, &allowlist);
    fund(&h, &token, &owner, 5);
    grant(&token, &owner, &spender);

    assert_paid(&token, &owner, &spender, &to);
    assert_eq!(h.sac.balance(&token.address), 5);
}

#[test]
fn unconfigured_spender_payment_preserves_all_three_oz_gates() {
    let h = setup();
    let allowlist = h.allowlist();
    let token = h.deploy(Some(allowlist.address.clone()), true);
    let owner = listed(&token, &allowlist);
    let spender = listed(&token, &allowlist);
    let to = listed(&token, &allowlist);
    fund(&h, &token, &owner, 5);
    grant(&token, &owner, &spender);

    token.freeze(&owner, &h.freezer);
    assert_rejected(&token, &owner, &spender, &to, ComplianceError::AccountFrozen.into());
    token.unfreeze(&owner, &h.freezer);

    for account in [&spender, &to] {
        allowlist.disallow(account);
        assert_rejected(
            &token,
            &owner,
            &spender,
            &to,
            ComplianceError::NotAuthorizedByPolicy.into(),
        );
        allowlist.allow(account);
    }

    h.sac.set_authorized(&to, &false);
    assert_rejected(&token, &owner, &spender, &to, ComplianceError::NotAuthorizedBySac.into());
    h.sac.set_authorized(&to, &true);
    assert_paid(&token, &owner, &spender, &to);
}

mod mandates;
