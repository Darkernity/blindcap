# BlindCap

An owner gives a purchasing agent a confidential spending allowance and chooses which vendors it can pay. The agent signs each payment with its own key. The token checks the recipient against the **owner–agent pair** on every delegated payment.

[All 23 Testnet receipts](../evidence/fix-revoke/tx-hashes.tsv) · [Full fix report](../outputs/FIX-REVOKE-REPORT.md) · [Inspect the policy](examples/confidential/blindcap-token/src/mandate.rs)

## Two vendors, one owner–agent pair

Both vendors passed global admission, SAC authorization and registration. The owner granted the same agent two successive allowances of 40,000,000 CONF base units each. The agent alone signed each payment. The rejected payment attempts in these rounds were unsigned RPC simulations with no transaction hash.

### Only B can receive payment

The owner set the list to `[B]` at ledger 6490964 and granted the allowance at 6490966. The agent paid B **15,000,000** at 6490969. A [simulated payment to C](../evidence/fix-revoke/b/denied.json) returned **#3702** (`VendorNotAllowed`) at 6490970. The [first round](../evidence/fix-revoke/b/result.json) records the payment and the remaining 25,000,000.

### Forced revocation clears the pair's policy

The admin froze the owner at ledger 6490975. At **6490976**, the owner used a temporary `clawback` role to call `force_revoke_spender`. The transaction returned the unused 25,000,000 to the owner's spendable balance and **atomically removed both `Delegation` and `MandatePolicy`** for that pair. In the same ledger, [`get_mandate` returned `None`](../evidence/fix-revoke/b/after-revoke.json) and [`is_spender` returned `false`](../evidence/fix-revoke/b/is-spender.json).

The admin unfroze the owner at 6490977. At 6490978, [retrying the B payment in simulation](../evidence/fix-revoke/b/post-revoke.json) with the exact parameters that [passed before the freeze](../evidence/fix-revoke/b/retry-control.json) returned **#3504** (`DelegationNotFound`). Unfreezing did not restore the allowance.

### Only C can receive payment after reopening

The owner set a new list, `[C]`, at ledger 6490983 and granted a fresh allowance at 6490985. A [simulated payment to B](../evidence/fix-revoke/b-reopen/denied.json) returned **#3702** at 6490986. The agent paid C **15,000,000** at 6490989. The owner closed the [second round](../evidence/fix-revoke/b-reopen/result.json) with ordinary `revoke_spender` at 6490991, reclaiming 25,000,000 and [clearing the list](../evidence/fix-revoke/b-reopen/after-revoke.json).

The bound auditor reconciled both payments across both audit channels. The [event replay](../evidence/fix-revoke/replay/clean.json) accounts for the full deposit of 200,000,000 across the owner (170,000,000), B (15,000,000), C (15,000,000) and the agent (0). Independent decryption requires the private auditor key.

## Stellar Testnet deployment

The CLI deployed the fixed contract at **ledger 6490946** with `--wasm` and `--optimize=false`. The [deployment binding](../evidence/fix-revoke/02-deploy/binding.json) matches the SDK target and the [Wasm read back from Testnet](../evidence/fix-revoke/02-deploy/wasm-readback.json). The [contract addresses](../evidence/fix-revoke/contracts.json) and [preflight checks](../evidence/fix-revoke/preflight/check.json) identify the reused dependencies and issuer.

| Component | Address or digest |
| --- | --- |
| **BlindCap** | [`CCQ3CQBOPGDSUFBDKFTOCHCOKUR2W3QNSOO7VO74BOD4YMWGTIC66A56`](https://stellar.expert/explorer/testnet/contract/CCQ3CQBOPGDSUFBDKFTOCHCOKUR2W3QNSOO7VO74BOD4YMWGTIC66A56) |
| Wasm SHA-256 · 67,649 bytes | `f2e9a8c947fde68a7920936b33688b55a046d55e6fb83238de413b079668bee8` |
| Verifier | `CB7GXCLNPOGD7QYZPRRM6U6WBA4MQNF3MET57YH5DVNGXZAAY7EN6FO5` |
| Auditor registry | `CDXJLO7FNXN65CZLJI2YIOYSNW4SJRIU5AQT4ETEYYAXO7UZ45V226K6` |
| Global allowlist | `CDPVS5EJJRLZW27JPB4MP3OBNFEJKAEXQD6GGP6BFMH7TISCT366H4MZ` |
| CONF asset contract | `CBVTGV3L776HIM4COR6ODGJDH2THM7R5CKHWLTHRUZNBSRWIZDCUOAFN` |
| Test issuer | `GC566KLR3I37E55U36MDXJSOZ4CX52JCRLUQPG2F6JX6QPL5YJCI6WSC` |

All **23 submitted transactions** succeeded across ledgers **6490944–6490991**. The [RPC and Horizon cross-check](../evidence/fix-revoke/recheck/summary.json) covers the [complete transaction list](../evidence/fix-revoke/tx-hashes.tsv). Each hash below opens the archived `getTransaction` response.

| Action | Ledger | Testnet transaction hash |
| --- | ---: | --- |
| Upload Wasm | 6490944 | [`b32a88265bdc3691b13e1368b3b0e8eb6a36239ea3f1b386875c59a34b72d4f3`](../evidence/fix-revoke/rpc/b32a88265bdc3691b13e1368b3b0e8eb6a36239ea3f1b386875c59a34b72d4f3.json) |
| Deploy BlindCap | 6490946 | [`ca82390ace363b1d54d22163d06b08a3bc84a875af8fdfc33158448c5a606d4d`](../evidence/fix-revoke/rpc/ca82390ace363b1d54d22163d06b08a3bc84a875af8fdfc33158448c5a606d4d.json) |
| Pay B | 6490969 | [`4636c4b346fc127731c2689b521d916d974733151f046ddf6f33138d5cb56afd`](../evidence/fix-revoke/rpc/4636c4b346fc127731c2689b521d916d974733151f046ddf6f33138d5cb56afd.json) |
| `force_revoke_spender` | 6490976 | [`c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c`](../evidence/fix-revoke/rpc/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c.json) |
| Pay C | 6490989 | [`c2e50d2926e5f993118ad996e733baa15f47fe6d8535dd75e7f268d0ea6c465e`](../evidence/fix-revoke/rpc/c2e50d2926e5f993118ad996e733baa15f47fe6d8535dd75e7f268d0ea6c465e.json) |
| `revoke_spender` | 6490991 | [`a38484318099bc5d506532459127bca384c405264e9f20c1d1d7dec126fda80b`](../evidence/fix-revoke/rpc/a38484318099bc5d506532459127bca384c405264e9f20c1d1d7dec126fda80b.json) |

Both revocations emit a `revoke_spender` event. To distinguish them, check the `removals` array in the [readback summary](../evidence/fix-revoke/recheck/summary.json). It identifies the method invoked and the two storage keys deleted in each transaction.

## Diff against OpenZeppelin stellar-contracts v0.8.0

| Area | Upstream CompliantToken | BlindCap |
| --- | --- | --- |
| **Scope** | **Manager controls global admission by address.** | **Owner chooses recipients per (owner, spender). Global admission still applies.** |
| Payment | ComplianceHooks checks | BlindMandateHooks forwards all eight callbacks, then checks the pair on delegated payments. |
| Policy | Global AllowlistPolicy | Persistent pair key with at most five distinct recipients. Successful reads and writes renew TTL. |
| Revoke | Reclaim the remaining allowance | Both ordinary and forced revocation atomically remove the pair's policy. |
| Proofs | OZ confidentiality and verification path | Same path with keys bound to the new contract address. No changes under `packages/`. |

To restrict the first payment, the owner calls `set_mandate(owner, spender, recipients)` before `set_spender`, including when reopening after revocation. If `get_mandate` returns `None`, the upstream rules apply. A stored empty list (`[]`) blocks all recipients. `clear_mandate` removes the restriction immediately while an existing allowance remains live. Both setting and clearing the list require owner authorization.

**Forced revocation now removes the pair's policy in the same invocation.** A failed forced revocation preserves the policy and returns the original error code. [`force_revoke_spender`](examples/confidential/blindcap-token/src/contract.rs#L124-L128) requires a caller with the [`clawback` role](../evidence/fix-revoke/b/no-role.json) (#2000 if missing), a [frozen owner](../evidence/fix-revoke/b/not-frozen.json) (#3604 if unfrozen) and an [existing delegation](examples/confidential/blindcap-token/src/test/mandates.rs#L243-L268) (#3504 if absent). Ordinary revocation is unchanged. It reclaims the remainder and clears the pair's policy on success.

| Code | Meaning |
| --- | --- |
| #3700 | TooManyRecipients · More than five addresses |
| #3701 | Reserved |
| #3702 | VendorNotAllowed · [Recipient outside the pair's list](../evidence/fix-revoke/b/denied.json) |
| #3703 | Reserved |
| #3704 | Reserved |
| #3705 | DuplicateRecipient · The same address appears twice |

The [local boundary test](examples/confidential/blindcap-token/src/test/mandates.rs#L317-L340) confirms that adding a sixth address or submitting a duplicate leaves the existing five-entry policy intact. Before the first Testnet payment, the [valid proof](../evidence/fix-revoke/b/valid-control.json) passed simulation and the [invalid proof](../evidence/fix-revoke/b/invalid-proof.json) returned #3506.

> **Honest Privacy**
>
> Addresses, delegation pairs and lists are public. The confidential payment and allowance events omit plaintext amounts. A recipient can recover its own payment and the bound auditor can decrypt all amounts. Deposits and withdrawals reveal their amounts. The verifier is non-ZK, so there is no formal guarantee of amount hiding from third parties. The example inputs in the scripts are deliberately public test values.

## Verify the fixed deployment

Start in `repo/` with the [repair evidence](../evidence/fix-revoke/) at `../evidence/fix-revoke/`. The first command checks only files in that directory because the checksum manifest also covers other workspace documents.

Use Linux with Bash, curl, tar, grep, GNU coreutils, Node.js 26.15.0 and npm. The installer checks the CT SDK archive at commit `aad17069714713bcb36fa376d0f2a87743e8e2a7`, uses its frozen pnpm lock and builds SDK 0.3.0 with Stellar SDK 14.6.1. Choose a fresh sibling directory for the runtime.

```sh
(cd .. && grep -F '  evidence/fix-revoke/' evidence/fix-revoke/SHA256SUMS | sha256sum -c -)
export BLINDCAP_RUNTIME="$PWD/../blindcap-runtime"
bash scripts/install-sdk.sh
export RESCUE_OUT="$PWD/../evidence/fix-revoke" RESCUE_HOME="$BLINDCAP_RUNTIME/readonly"
node --import "$BLINDCAP_RUNTIME/sdk/sdk-loader.mjs" "$RESCUE_OUT/scenario/verify.mjs"
```

After installation, the [offline verifier](../evidence/fix-revoke/scenario/verify.mjs) checks the archive without a signer or network connection. Compare the output with the [recorded run](../evidence/fix-revoke/verify-offline.log). Append `--live` to the Node command to repeat the public RPC and Horizon queries while the records remain available. Archived simulations reflect the contract state at their recorded ledgers.

### Build and test

The tested toolchain used Rust and Cargo 1.101.0, a C linker, the `wasm32v1-none` target and Stellar CLI 30.1.0. The Rust workspace pins Soroban SDK 28.0.0 for BlindCap. The upstream base is [v0.8.0](https://github.com/OpenZeppelin/stellar-contracts/tree/ddc327eb92d63709436da3a8455f641c2d5476c5).

```sh
rustup target add wasm32v1-none
export CARGO_PROFILE_TEST_DEBUG=0
bash scripts/build.sh
bash scripts/test-contract.sh
bash scripts/test-wasm.sh
cargo test --locked --workspace --no-fail-fast
```

| Test scope | Passed | Transcript |
| --- | ---: | --- |
| BlindCap native | 40/40 | [Native tests](../evidence/fix-revoke/local/native.log) |
| BlindCap release Wasm on a local Soroban host | 40/40 | [Wasm tests](../evidence/fix-revoke/local/release-wasm.log) |
| Full Rust workspace, including BlindCap | 2,161/2,161 | [Workspace tests](../evidence/fix-revoke/local/workspace.log) |

The [test summary](../evidence/fix-revoke/local/test-summary.json) records the results and [rebuilt Wasm](../evidence/fix-revoke/local/rebuild.log) digest. Both BlindCap runs use a mock verifier. [The suite](examples/confidential/blindcap-token/src/test.rs) includes the [original OZ tests](examples/confidential/compliant-token/src/test.rs) and [mandate regressions](examples/confidential/blindcap-token/src/test/mandates.rs) for forced revocation, pair isolation, reopening and #3506 rollback.

### Fresh Testnet run with ordinary revocation

The repository runner uses ordinary revocation in both rounds. The [fixed deployment scenario](../evidence/fix-revoke/scenario/stage.mjs) reused existing accounts and added the freeze, forced revocation and unfreeze sequence described above.

With the SDK and Wasm built, choose another unused sibling directory. This command creates disposable Testnet identities and an auditor key, obtains test XLM from Friendbot and submits transactions. Keep the entire run directory private.

```sh
export BLINDCAP_RUN="$PWD/../blindcap-run"
DEPOSIT=200000000 ALLOWANCE=40000000 PAYMENT=15000000 OVER=30000000 \
  VENDORS=bob,charlie bash scripts/testnet.sh run
```

Amounts use seven-decimal CONF base units. The first vendor is allowed in phase B. The second is allowed on reopening. The runner requires the pinned Testnet verifier to be live. It deploys a new SAC, global policy, auditor registry and token. Each account must pass **allowlist → zero-balance trustline → register**, including the spender. SAC passthrough checks authorization at registration and can return #13 for a missing trustline.

The runner executes the unconfigured control, an explicit set/read/clear cycle, phase B, the reversed mandate and the five-recipient boundary. It then rebuilds balances from empty stores. Read `$BLINDCAP_RUN/evidence/tx-hashes.tsv` and the per-stage results. If a submission is uncertain, reconcile the hash in `pending.json` against Testnet before taking further action. Never reuse a prior token's wallet state.

## Earlier deployment (superseded)

The [44 archived Testnet transactions](evidence/testnet/tx-hashes.tsv) belong to the [earlier contract](evidence/testnet/02-deploy/binding.json). In that version, forced revocation left the pair's policy in storage. The new deployment supersedes that behavior by clearing the policy atomically. The earlier instance was left unchanged.

The [read-only walkthrough](demo/index.html) **replays the earlier deployment**. The commands `bash scripts/testnet.sh verify` and `bash scripts/testnet.sh live-readback` also target that archive. It contains the [original readback](evidence/testnet/recheck/summary.json), [audit assertions](evidence/testnet/audit.json), [public events](evidence/testnet/replay/events.json), [resource budgets](evidence/testnet/resources.json) and [five-recipient boundary checks](evidence/testnet/boundary/).

## Limitations & Future Work

The owner can unilaterally revoke and reclaim the unused allowance. Delayed settlement still needs a dispute window that protects pending claims. Batch channel settlement, confidential escrow and a buyer-side x402 integration remain future work.
