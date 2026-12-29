# BlindCap token

An owner can restrict where an agent spends a confidential allowance. The owner signs the policy and allowance separately. The agent signs each payment with its own key.

## Diff against OpenZeppelin v0.8.0

| Area | OZ CompliantToken | BlindCap |
| --- | --- | --- |
| **Scope** | **A manager lists individual addresses for global admission through AllowlistPolicy.** | **The owner chooses recipients for each (owner, spender) pair. Global admission still applies.** |
| Checks | Eight ComplianceHooks callbacks | BlindMandateHooks forwards all eight. Spender payments also check the pair's recipient list after compliance. |
| Storage | Persistent delegation | A separate persistent MandatePolicy(owner, spender) key holds up to five distinct addresses. |
| Revocation | Folds the remaining allowance into the owner's spendable balance | Both ordinary and forced revocation delete that pair's policy in the same invocation. |
| Confidential token | OZ token, auditor and verifier interfaces | The same constructor, proof paths, events and role checks. A new deployment binds its own contract address. No changes under packages/. |

## Using a mandate

1. With global allowlisting and SAC passthrough enabled, admit each participant, establish a trustline (a zero balance is sufficient), then register. The SAC can trap with #13 if the trustline is missing. This order includes the agent.
2. **Opt in before granting the allowance.** The owner calls `set_mandate(owner, spender, recipients)`, then OZ `set_spender`. A new list replaces the old one. The build-time limit is `MAX_RECIPIENTS` in [mandate.rs](src/mandate.rs).
3. Anyone can read `get_mandate(owner, spender)`. An absent entry returns `None` and the original OZ behavior applies. A stored empty list denies every recipient. Writes and successful reads renew the entry to the network maximum TTL, covering independently renewed delegation storage. Delegation expiry still follows OZ's `live_until_ledger`.
4. The agent calls `confidential_transfer_from(spender, owner, to, data)`. A recipient outside the list triggers **#3702**. Prior freeze, global policy and SAC failures retain #3601, #3602 and #3603. The owner can call `revoke_spender` to recover the remainder and remove the policy.

**Forced revocation requires a frozen owner and a `clawback` operator.** OZ skips the ordinary revoke hook on this path. After the allowance is reclaimed, BlindCap clears the pair's policy in the same call. A failed revocation preserves the list. After unfreezing, set a new list before granting a fresh allowance if the pair should remain restricted.

**Explicit clearing is independent of revocation.** Calling `clear_mandate(owner, spender)` removes the recipient restriction immediately and keeps any live allowance. Both set and clear require owner authorization.

| Code | Meaning in this build |
| --- | --- |
| #3700 | TooManyRecipients. The input exceeds the configured limit. |
| #3701 | Reserved. |
| #3702 | VendorNotAllowed. The delegated payment names a recipient outside this pair's list. |
| #3703 | Reserved. |
| #3704 | Reserved. |
| #3705 | DuplicateRecipient. The input lists an address twice. |

> **Honest Privacy**
>
> Addresses, delegation pairs and recipient lists are public. Confidential payments omit plaintext amounts from public records. A recipient knows its own payment and the bound auditor can decrypt amounts. Deposits and withdrawals expose their public amounts. The verifier is non-ZK, so amount hiding from third parties has no formal zero-knowledge guarantee.

## Local checks

From the workspace root with the locked Rust dependencies, the wasm32v1-none target and Stellar CLI 30.1.0, run

```sh
cargo test --locked -p confidential-compliant-token-example -p blindcap-token
stellar contract build --locked --package blindcap-token
sha256sum target/wasm32v1-none/release/blindcap_token.wasm
git diff --exit-code v0.8.0 -- packages/
```

The native tests call the token client and mock proof verification. Their assertions cover contract behavior only. The original OZ suite is included directly from [compliant-token](../compliant-token/src/test.rs).

## Limitations & Future Work

The owner can unilaterally revoke and reclaim the remaining allowance. A delayed settlement design would need to protect pending claims through a dispute period before allowing that refund. Batch channel settlement and confidential escrow are future integration ideas.
