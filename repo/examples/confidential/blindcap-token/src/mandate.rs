use soroban_sdk::{contracterror, contracttype, panic_with_error, Address, Env, Vec};
use stellar_confidential::{
    compliance::ComplianceHooks, Hooks, RegisterPayload, SetSpenderPayload, SpenderTransferPayload,
    TransferPayload, WithdrawPayload,
};

/// Build-time bound on both the entry size and membership checks.
pub const MAX_RECIPIENTS: u32 = 5;

#[contracttype]
pub(crate) enum MandateKey {
    /// One persistent entry per delegation, in OZ's (owner, spender) order.
    MandatePolicy(Address, Address),
}

/// BlindCap reserves 3700..=3705. Only the recipient policy is active.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum MandateError {
    TooManyRecipients = 3700,
    VendorNotAllowed = 3702,
    DuplicateRecipient = 3705,
}

fn renew(e: &Env, key: &MandateKey) {
    // OZ can renew the delegation independently. Its live storage TTL is
    // unavailable to Wasm, so cover even an independently extended entry.
    let ttl = e.storage().max_ttl();
    e.storage().persistent().extend_ttl(key, ttl, ttl);
}

pub(crate) fn set(e: &Env, owner: Address, spender: Address, recipients: Vec<Address>) {
    if recipients.len() > MAX_RECIPIENTS {
        panic_with_error!(e, MandateError::TooManyRecipients);
    }
    let mut allowed = Vec::new(e);
    for recipient in recipients {
        if allowed.contains(&recipient) {
            panic_with_error!(e, MandateError::DuplicateRecipient);
        }
        allowed.push_back(recipient);
    }

    let key = MandateKey::MandatePolicy(owner, spender);
    e.storage().persistent().set(&key, &allowed);
    renew(e, &key);
}

pub(crate) fn get(e: &Env, owner: &Address, spender: &Address) -> Option<Vec<Address>> {
    let key = MandateKey::MandatePolicy(owner.clone(), spender.clone());
    e.storage().persistent().get(&key).inspect(|_| renew(e, &key))
}

pub(crate) fn clear(e: &Env, owner: &Address, spender: &Address) {
    let key = MandateKey::MandatePolicy(owner.clone(), spender.clone());
    let storage = e.storage().persistent();
    if storage.has(&key) {
        storage.remove(&key);
    }
}

pub struct BlindMandateHooks;

impl Hooks for BlindMandateHooks {
    fn on_register(e: &Env, account: &Address, auditor_id: u32, payload: &RegisterPayload) {
        ComplianceHooks::on_register(e, account, auditor_id, payload);
    }

    fn on_deposit(e: &Env, from: &Address, to: &Address, amount: i128) {
        ComplianceHooks::on_deposit(e, from, to, amount);
    }

    fn on_merge(e: &Env, account: &Address) {
        ComplianceHooks::on_merge(e, account);
    }

    fn on_withdraw(e: &Env, from: &Address, to: &Address, amount: i128, payload: &WithdrawPayload) {
        ComplianceHooks::on_withdraw(e, from, to, amount, payload);
    }

    fn on_transfer(e: &Env, from: &Address, to: &Address, payload: &TransferPayload) {
        ComplianceHooks::on_transfer(e, from, to, payload);
    }

    fn on_spender_transfer(
        e: &Env,
        spender: &Address,
        from: &Address,
        to: &Address,
        payload: &SpenderTransferPayload,
    ) {
        ComplianceHooks::on_spender_transfer(e, spender, from, to, payload);
        // Only an absent key opts out. A configured empty set denies every payee.
        if get(e, from, spender).is_some_and(|recipients| !recipients.contains(to)) {
            panic_with_error!(e, MandateError::VendorNotAllowed);
        }
    }

    fn on_set_spender(
        e: &Env,
        account: &Address,
        spender: &Address,
        live_until_ledger: u32,
        payload: &SetSpenderPayload,
    ) {
        ComplianceHooks::on_set_spender(e, account, spender, live_until_ledger, payload);
    }

    fn on_revoke_spender(e: &Env, account: &Address, spender: &Address) {
        ComplianceHooks::on_revoke_spender(e, account, spender);
        // The subsequent OZ fold and this removal commit or roll back together.
        clear(e, account, spender);
    }
}
