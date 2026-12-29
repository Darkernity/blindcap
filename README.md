# BlindCap

BlindCap lets a buyer give an agent a confidential spending allowance on Stellar and choose which suppliers the agent can pay from it.

## Try the Testnet demo

Open the [scripted Testnet demo](https://darkernity.github.io/blindcap/) for the [transcript](docs/record/transcript.txt), transaction links and a live `get_mandate` lookup. Expand **Pay B** and **Force revoke** to see the signed payment and the two storage keys removed on revocation.

**Check the recording first.** From the clone’s root, use Node.js and internet access to verify the [17 demo receipts](docs/record/tx-hashes.tsv) against Horizon and read the current mandate. This needs no wallet, keys or SDK installation and sends no transactions.

```sh
node scripts/demo.mjs --verify
```

**To send Testnet transactions**, follow the [setup guide](scripts/DEMO.md) to configure four funded Testnet CLI identities. Run this command from the same directory. The CLI signs locally. Each run deploys a separate instance, deposits 1 test XLM into its token pool and incurs Testnet fees. The deposit stays in that pool.

```sh
node scripts/demo.mjs
```

The [video](outputs/TOPTIER/demo-final.mp4) follows the fixed deployment below. See the [chapter notes](outputs/TOPTIER/VIDEO-NOTES.md) for forced revocation at **01:04.250–01:55.958** and the same-ledger read at **01:30.200**. The video’s 23 transactions and the page’s 17 receipts come from separate runs.

## Why restrict the payee?

A procurement team might approve compute providers B and C but allocate a particular budget to B. Either invoice fits the spending limit. The buyer sets the supplier list with `set_mandate` before granting the allowance with `set_spender`, so the restriction applies from the first payment.

The agent signs each payment on its own. During `confidential_transfer_from`, the token runs its existing compliance checks and then looks up the list for that `(owner, spender)` pair. Another buyer can assign the same agent a different list. An absent list leaves the existing checks in place. An explicit empty list blocks every payee.

Ordinary and forced revocation each return the unused allowance and remove the delegation and its list in the same transaction. Forced revocation requires a frozen owner and an operator with the `clawback` role. A failed revocation preserves the list. Calling `clear_mandate` on its own lifts the restriction while keeping a live allowance spendable.

The [innovation matrix](docs/INNOVATION-MATRIX.md) compares 16 aspects of account controls, token allowances and revocation. The [market evidence](docs/MARKET-EVIDENCE.md) documents payment rules and examples from 17 first-party sources. None establishes that a buyer would adopt BlindCap.

## Stellar Testnet deployment

| Item | Value |
| --- | --- |
| Contract ID | `CCQ3CQBOPGDSUFBDKFTOCHCOKUR2W3QNSOO7VO74BOD4YMWGTIC66A56` |
| Deployment | [Ledger 6490946 on Horizon](https://horizon-testnet.stellar.org/transactions/ca82390ace363b1d54d22163d06b08a3bc84a875af8fdfc33158448c5a606d4d) · [Archived contract binding](evidence/fix-revoke/02-deploy/binding.json) |
| [Release Wasm](evidence/fix-revoke/local/blindcap_token.wasm) | 67,649 bytes · SHA-256 `f2e9a8c947fde68a7920936b33688b55a046d55e6fb83238de413b079668bee8` |
| Forced revocation | [Ledger 6490976 on Horizon](https://horizon-testnet.stellar.org/transactions/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c) · [Archived transaction](evidence/fix-revoke/rpc/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c.json) |

## How to run

Start at the root of the clone with Rust installed through rustup and a C linker available. The [workspace toolchain file](repo/rust-toolchain.toml) selects stable Rust and the Wasm target. The first Cargo command builds and runs the BlindCap suite locally without a wallet or Testnet funds. The second runs the full workspace.

```sh
cd repo
cargo test -p blindcap-token
cargo test --workspace
cd ..
```

The [recorded results](evidence/fix-revoke/local/test-summary.json) are **40/40** native BlindCap tests and **2,161/2,161** workspace tests, including BlindCap. A separate [release Wasm run](evidence/fix-revoke/local/release-wasm.log) passed the same **40/40** cases on a local Soroban host. Both local modes use test verifiers.

## Verify the Testnet evidence

Start with the [fix report](outputs/FIX-REVOKE-REPORT.md) and the [archive for this deployment](evidence/fix-revoke/). The [transaction index](evidence/fix-revoke/tx-hashes.tsv) records **23 successful transactions** across ledgers **6490944–6490991**. The [verification summary](evidence/fix-revoke/recheck/summary.json) separately records **23 unsigned simulations and read-only checks**, including **8 expected rejections**. None of those checks were broadcast.

- Compare the [B-only round](evidence/fix-revoke/b/result.json) and [C-only round](evidence/fix-revoke/b-reopen/result.json). With the same buyer, agent and payment amount, the listed supplier received payment and the other supplier was rejected in simulation.
- Inspect `removals` in the summary. Both paths emit `revoke_spender`, so use the invoked method to identify `force_revoke_spender`. Its transaction deleted both `Delegation` and `MandatePolicy` for the pair. At ledger 6490976, [`get_mandate` returned `None`](evidence/fix-revoke/b/after-revoke.json) and the [persistent key query returned `entries: []`](evidence/fix-revoke/b/storage-after.json).

In a separate [9-transaction Testnet run](evidence/interop/tx-hashes.tsv) at ledgers **6500153–6500195**, a single operator supplied an off-chain proof to [Settlement](repo/examples/blindcap-settlement/src/lib.rs#L22-L51). The contract spent its allowance through BlindCap and [paid B at ledger 6500187](evidence/interop/recheck/summary.json). In unsigned RPC simulations, a [repeat payment to B](evidence/interop/simulations/control-b.json) passed and [C](evidence/interop/simulations/denied-c.json) was rejected with `VendorNotAllowed #3702`. Neither simulation was broadcast.

### Run the read-only verifier

For a fresh clone, use Linux with Bash, curl, tar, GNU coreutils, npm and the Node.js version in [the tool log](evidence/fix-revoke/local/tools.log). From the clone’s root, choose an unused directory for the SDK. The installer needs network access.

```sh
export BLINDCAP_RUNTIME="$PWD/../blindcap-runtime"
bash repo/scripts/install-sdk.sh
```

With that variable set, run the [verifier for this deployment](evidence/fix-revoke/scenario/verify.mjs) from the same directory. It checks the archived Wasm, signed transactions, revocation results and simulations offline without a signing key.

```sh
export RESCUE_OUT="$PWD/evidence/fix-revoke"
export RESCUE_HOME="$BLINDCAP_RUNTIME/readonly"
node --import "$BLINDCAP_RUNTIME/sdk/sdk-loader.mjs" "$RESCUE_OUT/scenario/verify.mjs"
```

Compare the result with the [offline log](evidence/fix-revoke/verify-offline.log). Append `--live` to the Node command to query Testnet RPC and Horizon again. RPC retention limits and Testnet resets can affect live lookups. The rejected simulations describe the state at the time of each attempt.

To check the archive files alone, run the following from the clone’s root with GNU coreutils and grep. The [original manifest](evidence/fix-revoke/SHA256SUMS) also covers earlier versions of `outputs/TOPTIER/BUIDL-FINAL.md` and `outputs/TOPTIER/GAP-CHECK.md`. Both documents have since changed. The command below checks the 287 files under `evidence/fix-revoke/`.

```sh
grep -F '  evidence/fix-revoke/' evidence/fix-revoke/SHA256SUMS | sha256sum -c -
```

## Repository layout

| Path | Contents |
| --- | --- |
| [`repo/`](repo/) | Rust workspace snapshot based on OpenZeppelin `stellar-contracts` v0.8.0. Start with the [BlindCap contract](repo/examples/confidential/blindcap-token/), its [payment hook](repo/examples/confidential/blindcap-token/src/mandate.rs#L86-L115) and the [forced revocation entry point](repo/examples/confidential/blindcap-token/src/contract.rs#L123-L128). |
| [`evidence/`](evidence/) | [`fix-revoke/`](evidence/fix-revoke/) contains the fixed contract’s Testnet receipts, readbacks, simulations, local test logs, Wasm and verifier. [`interop/`](evidence/interop/) covers the separate Settlement run. |
| [`outputs/`](outputs/) | [Fix report](outputs/FIX-REVOKE-REPORT.md) and [submission material](outputs/TOPTIER/), including the [video notes](outputs/TOPTIER/VIDEO-NOTES.md). |
| [`scripts/`](scripts/DEMO.md) | Run the Testnet scenario with existing local test identities or verify the recording without signing. |
| [`docs/`](docs/) | Static demo page, [transcript](docs/record/transcript.txt), [17 receipts](docs/record/tx-hashes.tsv) and [unsigned checks](docs/record/checks/). |

## Scope and limitations

- The demo page never signs. The CLI uses local Testnet keys. The [scripted run](docs/record/transcript.txt) used the same fixed Wasm on a separate instance backed by native test XLM. The agent paid B on-chain. RPC rejected [C](docs/record/checks/deny-c.json) and the [retry to B after unfreezing](docs/record/checks/retry-b.json) in unsigned simulations.
- The [original page](repo/demo/index.html) and the [default replay commands](repo/README.md#earlier-deployment-superseded) still refer to an earlier deployment. The [fix report](outputs/FIX-REVOKE-REPORT.md) documents the separate 23-transaction verification run.
- Addresses, delegation pairs, lists and deposit and withdrawal amounts are public. Allowance and delegated payment events omit plaintext amounts. Independent decryption requires the audit key. The non-ZK verifier provides no formal guarantee of amount hiding.
- The procurement example is illustrative. No purchasing team has piloted BlindCap and no merchant participated. The policy applies only to delegated payments in this token. It cannot verify delivery or tell orders from the same supplier apart.

## License

BlindCap follows the workspace’s [MIT license](repo/LICENSE).
