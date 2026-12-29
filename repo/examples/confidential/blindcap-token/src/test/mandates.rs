use soroban_sdk::{symbol_short, vec, Vec};
use stellar_confidential::ConfidentialTokenError;

use super::*;
use crate::mandate::MandateError;

struct Fixture<'a> {
    token: Token<'a>,
    allowlist: MockAllowlistClient<'a>,
    owner: Address,
    spender: Address,
    b: Address,
    c: Address,
}

impl<'a> Fixture<'a> {
    fn new(h: &'a Harness) -> Self {
        let allowlist = h.allowlist();
        let token = h.deploy(Some(allowlist.address.clone()), true);
        let owner = listed(&token, &allowlist);
        let spender = listed(&token, &allowlist);
        let b = listed(&token, &allowlist);
        let c = listed(&token, &allowlist);
        fund(h, &token, &owner, 6);
        Self { token, allowlist, owner, spender, b, c }
    }

    fn grant_for_b(&self) {
        let recipients = vec![&self.token.env, self.b.clone()];
        self.token.set_mandate(&self.owner, &self.spender, &recipients);
        grant(&self.token, &self.owner, &self.spender);
        assert_eq!(self.token.get_mandate(&self.owner, &self.spender), Some(recipients));
    }
}

#[test]
fn denies_only_c_then_pays_b_from_the_same_live_delegation() {
    let h = setup();
    let f = Fixture::new(&h);
    f.grant_for_b();
    let t = &f.token;
    assert!(t.is_spender(&f.owner, &f.spender));
    for account in [&f.owner, &f.spender, &f.b, &f.c] {
        assert!(f.allowlist.is_authorized(account, &t.address));
        assert!(h.sac.authorized(account));
        assert!(!t.is_frozen(account));
        assert_eq!(t.confidential_balance(account).auditor_id, AUDITOR_ID);
    }
    let policy = t.get_mandate(&f.owner, &f.spender);
    let b_before = t.confidential_balance(&f.b);
    assert_rejected(t, &f.owner, &f.spender, &f.c, Error::from_contract_error(3702));
    assert_eq!(t.get_mandate(&f.owner, &f.spender), policy);
    assert_eq!(t.confidential_balance(&f.b), b_before);
    assert_eq!(h.sac.balance(&t.address), 6);
    assert_paid(t, &f.owner, &f.spender, &f.b);
    assert_eq!(h.sac.balance(&t.address), 6);
}

#[test]
fn oz_gates_take_precedence_even_when_c_is_outside_the_mandate() {
    let h = setup();
    let f = Fixture::new(&h);
    f.grant_for_b();
    let t = &f.token;
    let reject = |err: ComplianceError| {
        assert_rejected(t, &f.owner, &f.spender, &f.c, err.into());
    };
    t.freeze(&f.c, &h.freezer);
    reject(ComplianceError::AccountFrozen);
    t.unfreeze(&f.c, &h.freezer);
    f.allowlist.disallow(&f.c);
    reject(ComplianceError::NotAuthorizedByPolicy);
    f.allowlist.allow(&f.c);
    h.sac.set_authorized(&f.c, &false);
    reject(ComplianceError::NotAuthorizedBySac);
    h.sac.set_authorized(&f.c, &true);
    assert_rejected(t, &f.owner, &f.spender, &f.c, MandateError::VendorNotAllowed.into());
}

fn assert_isolated(f: &Fixture, owner: &Address, spender: &Address) {
    let t = &f.token;
    t.set_mandate(owner, spender, &vec![&t.env, f.c.clone()]);
    grant(t, owner, spender);

    assert_rejected(t, &f.owner, &f.spender, &f.c, MandateError::VendorNotAllowed.into());
    assert_rejected(t, owner, spender, &f.b, MandateError::VendorNotAllowed.into());
    assert_paid(t, &f.owner, &f.spender, &f.b);
    assert_paid(t, owner, spender, &f.c);

    t.revoke_spender(&f.owner, &f.spender);
    assert_eq!(t.get_mandate(&f.owner, &f.spender), None);
    assert_eq!(t.get_mandate(owner, spender), Some(vec![&t.env, f.c.clone()]));
    assert!(t.is_spender(owner, spender));
}

#[test]
fn changing_owner_isolates_policy_for_the_same_spender() {
    let h = setup();
    let f = Fixture::new(&h);
    f.grant_for_b();
    let other = listed(&f.token, &f.allowlist);
    fund(&h, &f.token, &other, 6);
    assert_isolated(&f, &other, &f.spender);
}

#[test]
fn changing_spender_isolates_policy_for_the_same_owner() {
    let h = setup();
    let f = Fixture::new(&h);
    f.grant_for_b();
    let other = listed(&f.token, &f.allowlist);
    assert_isolated(&f, &f.owner, &other);
}

#[test]
fn revoke_recovers_remainder_and_reopening_does_not_inherit_the_list() {
    let h = setup();
    let f = Fixture::new(&h);
    let t = &f.token;
    f.grant_for_b();
    assert_paid(t, &f.owner, &f.spender, &f.b);
    let balance = t.confidential_balance(&f.owner);
    let remainder = t.get_spender_delegation(&f.owner, &f.spender).allowance_commitment;
    assert_eq!(remainder, Grumpkin::generator(&h.e));

    f.allowlist.disallow(&f.spender);
    t.revoke_spender(&f.owner, &f.spender);
    assert_eq!(t.get_mandate(&f.owner, &f.spender), None);
    assert!(!t.is_spender(&f.owner, &f.spender));
    assert_eq!(
        t.confidential_balance(&f.owner).spendable_commitment,
        Grumpkin::add(&h.e, &balance.spendable_commitment, &remainder)
    );
    f.allowlist.allow(&f.spender);
    assert_eq!(
        t.try_confidential_transfer_from(&f.spender, &f.owner, &f.b, &payment_data(&h.e)),
        Err(Ok(ConfidentialTokenError::DelegationNotFound.into()))
    );

    grant(t, &f.owner, &f.spender);
    assert_eq!(t.get_mandate(&f.owner, &f.spender), None);
    assert_paid(t, &f.owner, &f.spender, &f.c);
    assert_eq!(h.sac.balance(&t.address), 6);
}

#[test]
fn failed_oz_revoke_rolls_back_policy_removal() {
    let h = setup();
    let f = Fixture::new(&h);
    let t = &f.token;
    let policy = vec![&h.e, f.b.clone()];
    t.set_mandate(&f.owner, &f.spender, &policy);
    // No allowance yet. The hook removes the preconfigured key before OZ
    // discovers the missing delegation, so rollback must restore the key.
    assert_eq!(
        t.try_revoke_spender(&f.owner, &f.spender),
        Err(Ok(ConfidentialTokenError::DelegationNotFound.into()))
    );
    assert_eq!(t.get_mandate(&f.owner, &f.spender), Some(policy));
    grant(t, &f.owner, &f.spender);
    assert_rejected(t, &f.owner, &f.spender, &f.c, MandateError::VendorNotAllowed.into());
}

#[test]
fn forced_revoke_clears_the_policy_and_owner_clear_is_idempotent() {
    let h = setup();
    let f = Fixture::new(&h);
    let t = &f.token;
    f.grant_for_b();
    t.freeze(&f.owner, &h.freezer);
    t.force_revoke_spender(&f.owner, &f.spender, &h.clawback);
    assert!(!t.is_spender(&f.owner, &f.spender));
    assert_eq!(t.get_mandate(&f.owner, &f.spender), None);

    t.clear_mandate(&f.owner, &f.spender);
    let auths = h.e.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, f.owner);
    assert_eq!(t.get_mandate(&f.owner, &f.spender), None);
    t.unfreeze(&f.owner, &h.freezer);
    grant(t, &f.owner, &f.spender);
    assert_paid(t, &f.owner, &f.spender, &f.c);
}

#[test]
fn forced_revoke_blocks_the_old_payee_then_reopens_for_c_only() {
    let h = setup();
    let f = Fixture::new(&h);
    let t = &f.token;
    f.grant_for_b();
    assert_paid(t, &f.owner, &f.spender, &f.b);
    let before = t.confidential_balance(&f.owner).spendable_commitment;
    let remainder = t.get_spender_delegation(&f.owner, &f.spender).allowance_commitment;
    let received = t.confidential_balance(&f.b);

    t.freeze(&f.owner, &h.freezer);
    t.force_revoke_spender(&f.owner, &f.spender, &h.clawback);
    let auths = h.e.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, h.clawback);
    assert_eq!(t.get_mandate(&f.owner, &f.spender), None);
    assert!(!t.is_spender(&f.owner, &f.spender));
    assert_eq!(
        t.confidential_balance(&f.owner).spendable_commitment,
        Grumpkin::add(&h.e, &before, &remainder)
    );

    // Unfreeze before the second retry so the freeze gate cannot mask a live delegation.
    let retry =
        || t.try_confidential_transfer_from(&f.spender, &f.owner, &f.b, &payment_data(&h.e));
    assert_eq!(retry(), Err(Ok(ComplianceError::AccountFrozen.into())));
    t.unfreeze(&f.owner, &h.freezer);
    assert_eq!(retry(), Err(Ok(ConfidentialTokenError::DelegationNotFound.into())));
    assert_eq!(t.confidential_balance(&f.b), received);

    let new_list = vec![&h.e, f.c.clone()];
    t.set_mandate(&f.owner, &f.spender, &new_list);
    grant(t, &f.owner, &f.spender);
    assert_eq!(t.get_mandate(&f.owner, &f.spender), Some(new_list));
    assert_rejected(t, &f.owner, &f.spender, &f.b, MandateError::VendorNotAllowed.into());
    assert_paid(t, &f.owner, &f.spender, &f.c);
}

#[test]
fn forced_revoke_removes_an_empty_list_only_for_the_target_pair() {
    let h = setup();
    let f = Fixture::new(&h);
    let t = &f.token;
    let other = listed(t, &f.allowlist);
    let list = vec![&h.e, f.c.clone()];
    t.set_mandate(&f.owner, &other, &list);
    t.set_mandate(&other, &f.spender, &list);
    t.set_mandate(&f.owner, &f.spender, &Vec::new(&h.e));
    grant(t, &f.owner, &f.spender);
    assert_rejected(t, &f.owner, &f.spender, &f.b, MandateError::VendorNotAllowed.into());
    t.freeze(&f.owner, &h.freezer);
    t.force_revoke_spender(&f.owner, &f.spender, &h.clawback);
    assert_eq!(t.get_mandate(&f.owner, &f.spender), None);
    assert_eq!(t.get_mandate(&f.owner, &other), Some(list.clone()));
    assert_eq!(t.get_mandate(&other, &f.spender), Some(list));
}

#[test]
fn failed_forced_revoke_preserves_the_policy() {
    let h = setup();
    let f = Fixture::new(&h);
    let t = &f.token;
    f.grant_for_b();
    let policy = t.get_mandate(&f.owner, &f.spender);
    let delegation = t.get_spender_delegation(&f.owner, &f.spender);
    assert_eq!(
        t.try_force_revoke_spender(&f.owner, &f.spender, &h.clawback),
        Err(Ok(ComplianceError::AccountNotFrozen.into()))
    );
    assert_eq!(t.get_mandate(&f.owner, &f.spender), policy);
    t.freeze(&f.owner, &h.freezer);
    assert_eq!(t.try_force_revoke_spender(&f.owner, &f.spender, &f.owner), Err(Ok(unauthorized())));
    assert_eq!(t.get_mandate(&f.owner, &f.spender), policy);
    assert_eq!(t.get_spender_delegation(&f.owner, &f.spender), delegation);

    let other = listed(t, &f.allowlist);
    t.set_mandate(&f.owner, &other, &vec![&h.e, f.b.clone()]);
    assert_eq!(
        t.try_force_revoke_spender(&f.owner, &other, &h.clawback),
        Err(Ok(ConfidentialTokenError::DelegationNotFound.into()))
    );
    assert_eq!(t.get_mandate(&f.owner, &other), policy);
}

#[test]
fn clearing_a_live_mandate_keeps_the_allowance_spendable() {
    let h = setup();
    let f = Fixture::new(&h);
    let t = &f.token;
    f.grant_for_b();
    let delegation = t.get_spender_delegation(&f.owner, &f.spender);
    t.clear_mandate(&f.owner, &f.spender);
    assert_eq!(t.get_mandate(&f.owner, &f.spender), None);
    assert_eq!(t.get_spender_delegation(&f.owner, &f.spender), delegation);
    assert_paid(t, &f.owner, &f.spender, &f.c);
}

#[test]
fn only_the_owner_can_set_replace_or_clear_the_pair() {
    let h = setup();
    let f = Fixture::new(&h);
    let t = &f.token;
    let policy = vec![&h.e, f.b.clone()];
    h.e.set_auths(&[]);
    assert!(t.try_set_mandate(&f.owner, &f.spender, &policy).is_err());
    assert_eq!(t.get_mandate(&f.owner, &f.spender), None);

    h.e.mock_all_auths();
    t.set_mandate(&f.owner, &f.spender, &policy);
    let auths = h.e.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, f.owner);
    h.e.set_auths(&[]);
    assert!(t.try_set_mandate(&f.owner, &f.spender, &vec![&h.e, f.c]).is_err());
    assert!(t.try_clear_mandate(&f.owner, &f.spender).is_err());
    assert_eq!(t.get_mandate(&f.owner, &f.spender), Some(policy));
}

#[test]
fn empty_policy_denies_all_and_owner_can_replace_it() {
    let h = setup();
    let f = Fixture::new(&h);
    let t = &f.token;
    t.set_mandate(&f.owner, &f.spender, &Vec::new(&h.e));
    grant(t, &f.owner, &f.spender);
    assert_eq!(t.get_mandate(&f.owner, &f.spender), Some(Vec::new(&h.e)));
    assert_rejected(t, &f.owner, &f.spender, &f.b, MandateError::VendorNotAllowed.into());
    t.set_mandate(&f.owner, &f.spender, &vec![&h.e, f.b.clone(), f.c.clone()]);
    assert_paid(t, &f.owner, &f.spender, &f.c);
}

#[test]
fn bounded_distinct_recipients_and_invalid_replacements_are_atomic() {
    let h = setup();
    let f = Fixture::new(&h);
    let t = &f.token;
    let mut recipients = vec![&h.e, f.b.clone()];
    for _ in 1..crate::mandate::MAX_RECIPIENTS {
        recipients.push_back(Address::generate(&h.e));
    }
    t.set_mandate(&f.owner, &f.spender, &recipients);
    let mut too_many = recipients.clone();
    too_many.push_back(f.c);
    assert_eq!(
        t.try_set_mandate(&f.owner, &f.spender, &too_many),
        Err(Ok(Error::from_contract_error(3700)))
    );
    let duplicate = vec![&h.e, f.b.clone(), f.b.clone()];
    assert_eq!(
        t.try_set_mandate(&f.owner, &f.spender, &duplicate),
        Err(Ok(Error::from_contract_error(3705)))
    );
    assert_eq!(t.get_mandate(&f.owner, &f.spender), Some(recipients));
}

#[test]
fn persistent_policy_renews_on_query_and_payment_even_after_separate_delegation_extension() {
    use soroban_sdk::testutils::{storage::Persistent, Ledger};
    use stellar_confidential::ConfidentialTokenStorageKey;

    use crate::mandate::MandateKey;

    let h = setup();
    let f = Fixture::new(&h);
    let e = &h.e;
    let t = &f.token;
    let key = MandateKey::MandatePolicy(f.owner.clone(), f.spender.clone());
    let delegation = ConfidentialTokenStorageKey::Delegation(f.owner.clone(), f.spender.clone());
    let policy_ttl = || e.as_contract(&t.address, || e.storage().persistent().get_ttl(&key));
    let delegation_ttl =
        || e.as_contract(&t.address, || e.storage().persistent().get_ttl(&delegation));
    let advance = || {
        e.ledger().set_sequence_number(e.ledger().sequence() + 10);
        e.as_contract(&t.address, || {
            let max = e.storage().max_ttl();
            e.storage().persistent().extend_ttl(&delegation, max, max);
        });
        assert!(policy_ttl() < delegation_ttl());
    };

    t.set_mandate(&f.owner, &f.spender, &vec![e, f.b.clone()]);
    grant(t, &f.owner, &f.spender);
    assert!(policy_ttl() >= delegation_ttl());
    advance();
    assert_eq!(t.get_mandate(&f.owner, &f.spender), Some(vec![e, f.b.clone()]));
    assert!(policy_ttl() >= delegation_ttl());
    advance();
    assert_paid(t, &f.owner, &f.spender, &f.b);
    assert!(policy_ttl() >= delegation_ttl());
}

// This verifier is bound by the token constructor. Only SpenderTransfer
// returns false until the test enables it on the same verifier instance.
#[contract]
struct PaymentVerifier;

#[contractimpl]
impl PaymentVerifier {
    pub fn enable(e: &Env) {
        e.storage().instance().set(&symbol_short!("enabled"), &true);
    }
}

#[contractimpl(contracttrait)]
impl ConfidentialVerifier for PaymentVerifier {
    fn register_verification_key(_e: &Env, _ct: CircuitType, _vk: Bytes, _op: Address) {}

    fn update_verification_key(_e: &Env, _ct: CircuitType, _vk: Bytes, _op: Address) {}

    fn verify_proof(e: &Env, ct: CircuitType, _pi: Bytes, _proof: Bytes) -> bool {
        ct != CircuitType::SpenderTransfer || e.storage().instance().has(&symbol_short!("enabled"))
    }
}

#[test]
fn d04_p0_spender_transfer_false_returns_3506_preserves_commitments_then_retries() {
    let mut h = setup();
    h.verifier = h.e.register(PaymentVerifier, ());
    let f = Fixture::new(&h);
    f.grant_for_b();
    let t = &f.token;
    let policy = t.get_mandate(&f.owner, &f.spender);
    let spender_before = t.confidential_balance(&f.spender);
    let reserve = h.sac.balance(&t.address);
    assert!(t.is_spender(&f.owner, &f.spender));

    // B passes the original and pair gates. Compare the full delegation
    // (including commitment, ciphertext and salt) and both account records.
    assert_rejected(t, &f.owner, &f.spender, &f.b, Error::from_contract_error(3506));
    assert_eq!(t.confidential_balance(&f.spender), spender_before);
    assert_eq!(t.get_mandate(&f.owner, &f.spender), policy);
    assert_eq!(h.sac.balance(&t.address), reserve);

    // The same deterministic XDR now debits G and credits G. This control
    // catches an inert payload or a rejection unrelated to verification.
    PaymentVerifierClient::new(&h.e, &h.verifier).enable();
    assert_paid(t, &f.owner, &f.spender, &f.b);
    assert_eq!(h.sac.balance(&t.address), reserve);
}
