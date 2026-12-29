#![no_std]
//! Testnet only. A single operator submits off-chain proofs for one buyer.
//! The token owns the delegation, checks the payee and moves the funds.

use soroban_sdk::{contract, contractclient, contractimpl, symbol_short, Address, Bytes, Env};

#[contractclient(name = "TokenClient")]
pub trait Token {
    fn register(e: Env, account: Address, auditor_id: u32, data: Bytes);
    fn confidential_transfer_from(
        e: Env,
        spender: Address,
        from: Address,
        to: Address,
        data: Bytes,
    );
}

#[contract]
pub struct Settlement;

#[contractimpl]
impl Settlement {
    pub fn __constructor(e: Env, token: Address, owner: Address, operator: Address) {
        e.storage().instance().set(&symbol_short!("config"), &(token, owner, operator));
    }

    /// Register this contract's own address with the test auditor at index 0.
    pub fn enroll(e: Env, data: Bytes) {
        let (token, _) = authorized_config(&e);
        TokenClient::new(&e, &token).register(&e.current_contract_address(), &0, &data);
    }

    /// The recipient is forwarded unchanged. Only the token reads the mandate.
    pub fn pay(e: Env, to: Address, data: Bytes) {
        let (token, owner) = authorized_config(&e);
        TokenClient::new(&e, &token).confidential_transfer_from(
            &e.current_contract_address(),
            &owner,
            &to,
            &data,
        );
    }
}

fn authorized_config(e: &Env) -> (Address, Address) {
    let (token, owner, operator): (Address, Address, Address) =
        e.storage().instance().get(&symbol_short!("config")).unwrap();
    operator.require_auth();
    (token, owner)
}
