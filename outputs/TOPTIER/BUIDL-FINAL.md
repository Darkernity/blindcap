# BlindCap · Supplier lists for delegated payments on Stellar

**A buyer can limit a confidential allowance to named suppliers. BlindCap checks the list when the agent pays and removes it when the delegation is revoked.**

## An approved supplier can still be the wrong one

Suppose a procurement team approves compute providers B and C. Either invoice fits the spending limit, but this budget is for B. How can the team let an agent pay without giving it permission to pay C?

When approving the purchase, the buyer calls `set_mandate` with B’s address, then grants the allowance with `set_spender`. The restriction applies from the first payment. The agent can then sign alone. Another buyer can give the same agent a different supplier list.

### Who can receive the payment?

The Stellar Community Fund’s [Audit Bank rules](https://stellar.gitbook.io/scf-handbook/supporting-programs/audit-bank/official-rules#phase-3-audit-scheduling) distinguish vendor eligibility from selection. After a project passes the readiness review, the Stellar Development Foundation gathers quotes from pre-approved firms and [chooses an auditor for that engagement](https://stellar.gitbook.io/scf-handbook/supporting-programs/audit-bank/official-rules#id-4-data-privacy-and-confidentiality). The rules describe the selection process without specifying how a wallet should enforce it.

In [Stellar’s allowance example](https://developers.stellar.org/docs/tools/cli/agent-cli/guides/delegate-spending#what-this-does-not-give-you), the network enforces an amount limit and a ledger deadline. The allowance itself places no restriction on which eligible recipient the agent chooses. Stellar’s [x402 guide](https://developers.stellar.org/docs/build/agentic-payments/x402/seller-and-agent-guide#build-an-agent-that-discovers-and-pays) advises checking the seller’s `payTo` address alongside price and network. [OpenZeppelin’s confidential token guide](https://docs.openzeppelin.com/stellar-contracts/tokens/confidential/spenders#auditing-and-disclosure) describes how the owner’s auditor can see each payment amount and the remaining allowance.

**BlindCap’s compute purchase is illustrative.** The buyer can set a supplier list for each `(owner, spender)` pair in this token. No merchant took part, and there was no procurement pilot. The example uses neither x402 nor the Stellar Disbursement Platform. None of these sources indicates that a buyer plans to use BlindCap.

## Where the token enforces the list

Stellar contract accounts can already enforce [spend limits](https://developers.stellar.org/docs/build/guides/contract-accounts/advanced-patterns#spend-limits) and [allowlists](https://developers.stellar.org/docs/build/guides/contract-accounts/advanced-patterns#allow-lists) at the account layer. [OpenZeppelin’s `CompliantToken`](https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/examples/confidential/compliant-token/src/contract.rs#L72-L75) supplies confidential allowances, proof verification and compliance checks. BlindCap builds on that token so a buyer can attach a supplier list to a specific **(owner, spender)** pair. When a list is present, [`confidential_transfer_from`](https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/confidential/src/lib.rs#L411-L430) runs BlindCap’s hook to [check `to`](https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/mandate.rs#L86-L98) after compliance and before proof verification. [Ordinary](https://horizon-testnet.stellar.org/transactions/a38484318099bc5d506532459127bca384c405264e9f20c1d1d7dec126fda80b) and [forced revocation](https://horizon-testnet.stellar.org/transactions/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c) each remove both `Delegation` and `MandatePolicy` in one transaction, as shown in the [decoded Soroban RPC receipts](https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/evidence/fix-revoke/recheck/summary.json#L307-L378).

In a separate Testnet run, the buyer [listed B](https://horizon-testnet.stellar.org/transactions/3dae79a98cf63ad91e2407575d639bdde2e90632e1ee00bb68b46373a51858a7) and [granted the allowance](https://horizon-testnet.stellar.org/transactions/02b633791e42194b7538323e41a12965573b437aba2e3bd4e439fc7af24e0cc2) to an independent settlement contract (`CD4IJU2FFHW3UGJ6VQMYZAAEXKIAYOMF6XNLXKDH5EXGT5QGASIBZF7J`, `repo/examples/blindcap-settlement/src/lib.rs:22–51`, which stores no supplier list of its own). A single operator submitted an off-chain proof through `Settlement.pay`, and [B received payment](https://horizon-testnet.stellar.org/transactions/3614fea088df633883eb86f76bd2325304b73e019e926c998ec133bdcc1596bd) via BlindCap’s `confidential_transfer_from` with Settlement as spender (decoded RPC trace in `evidence/interop/recheck/summary.json`). With enough allowance left for another payment, we simulated the same amount through `Settlement.pay` for each supplier. The call to B passed (`evidence/interop/simulations/control-b.json`), and BlindCap rejected C with `VendorNotAllowed` (`#3702`, `evidence/interop/simulations/denied-c.json`). Both follow-ups were unsigned RPC simulations.

The 9 successful transactions in `evidence/interop/tx-hashes.tsv` span ledgers **6500153–6500195** and include the payment to B at **6500187**. This run is separate from the two rounds below.

## Watch the payee change on Stellar Testnet

**Contract** · `CCQ3CQBOPGDSUFBDKFTOCHCOKUR2W3QNSOO7VO74BOD4YMWGTIC66A56`  
[Deployment at ledger 6490946](https://horizon-testnet.stellar.org/transactions/ca82390ace363b1d54d22163d06b08a3bc84a875af8fdfc33158448c5a606d4d) · **67,649 bytes** · Wasm SHA-256 `f2e9a8c947fde68a7920936b33688b55a046d55e6fb83238de413b079668bee8`

We kept the token, buyer, agent, allowance size and payment amount the same across both rounds. B and C were registered, admitted and authorized by the Stellar Asset Contract. We changed which supplier the buyer listed.

| Buyer’s instructions | What the agent did, in order |
| --- | --- |
| [List B only](https://horizon-testnet.stellar.org/transactions/d0b27c4fcd0ac5c1a35cafb5b075c04b385dfb9132b0e4306099b6f595aededd) and [grant the allowance](https://horizon-testnet.stellar.org/transactions/5ec7bcf66b3682cfa616498d69ad4b3c07bdc9354105840a96f8e2a0d998bd4c) | [B received payment](https://horizon-testnet.stellar.org/transactions/4636c4b346fc127731c2689b521d916d974733151f046ddf6f33138d5cb56afd). A [simulation to C](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/b/denied.json) returned `VendorNotAllowed`. |
| [List C only](https://horizon-testnet.stellar.org/transactions/93f5f88b0ed88f6322856d3cb4a7a937be2583ddb7e045497f16204e17539314) and [grant a fresh allowance](https://horizon-testnet.stellar.org/transactions/6c7eb7782cd8020c797df0747f9f3efa5d698d89424880ff2b66d5bfa8280366) | A [simulation to B](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/b-reopen/denied.json) returned `VendorNotAllowed`. [C received payment](https://horizon-testnet.stellar.org/transactions/c2e50d2926e5f993118ad996e733baa15f47fe6d8535dd75e7f268d0ea6c465e). |

Both payments carried a single valid signature from the agent. Neither rejected attempt was broadcast. Account commitments, the allowance and the list matched before and after each rejection.

## What happened between the two payments?

After paying B, the agent had enough allowance left for another payment to B. We saved the arguments from a [successful unsigned simulation](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/b/retry-control.json) to test whether the same payment would still work after revocation.

- Forced revocation requires a frozen owner and an operator with the `clawback` role. For this test, the administrator temporarily granted that role to the buyer and used the `freezer` role to [freeze the buyer](https://horizon-testnet.stellar.org/transactions/1a44fff3601e83cce648affd67506f5ba11b0aa6285f743f698d0a547626c847).
- Acting as the `clawback` operator, the buyer [forced revocation at ledger 6490976](https://horizon-testnet.stellar.org/transactions/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c). The transaction returned the unused allowance and deleted both `Delegation` and `MandatePolicy` for the pair. At that ledger, [`get_mandate` returned `None`](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/b/after-revoke.json) and the [persistent key query returned `entries: []`](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/b/storage-after.json). No one called `clear_mandate`.
- We simulated the same payment while the account was frozen and got [`AccountFrozen`](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/b/retry-frozen.json). After [unfreezing](https://horizon-testnet.stellar.org/transactions/e6220136caa177eeee29f9bf9d967ef45852e28fa40bfd1b000855688e74510c), the same simulation returned [`DelegationNotFound`](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/b/post-revoke.json). Both retries were unsigned. Lifting the freeze did not restore the delegation.
- The [temporary roles were removed](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/b/roles-after.json) before the buyer opened the C-only allowance. After C received payment, the buyer used [ordinary revocation at ledger 6490991](https://horizon-testnet.stellar.org/transactions/a38484318099bc5d506532459127bca384c405264e9f20c1d1d7dec126fda80b). It also returned the remainder and [cleared the list](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/b-reopen/after-revoke.json).

## Check the evidence

Open the [scripted Testnet demo](https://darkernity.github.io/blindcap/). Expand **Pay B** for the agent’s signed payment, then **Force revoke** for the state change. Use **Read from Testnet** to query the current mandate on either the demo instance or the fixed deployment. The [saved read at ledger 6500267](https://github.com/Darkernity/blindcap/blob/main/docs/record/checks/after-revoke.json) shows what the demo returned immediately after revocation.

Clone [Darkernity/blindcap](https://github.com/Darkernity/blindcap). From the root, run `node scripts/demo.mjs --verify` to check all 17 demo receipts online without keys. This needs Node.js and internet access. To send your own Testnet transactions, [configure four funded Testnet identities](https://github.com/Darkernity/blindcap/blob/main/scripts/DEMO.md) and run `node scripts/demo.mjs`. For the local contract tests, follow the [Rust setup instructions](https://github.com/Darkernity/blindcap#how-to-run) and start at the root of the clone.

```sh
cd repo
cargo test -p blindcap-token
cargo test --workspace
cd ..
```

The [test summary](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/local/test-summary.json) records **40/40** native BlindCap tests and **2,161/2,161** workspace tests, including BlindCap. The same suite passed **40/40** against the release Wasm on a local Soroban host. Both local modes used test verifiers. The [old implementation failed 3 cases](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/local/regression-before-fix.log) with the revised tests, all involving lists left behind after forced revocation.

To verify the Testnet run, open [`outputs/FIX-REVOKE-REPORT.md`](https://github.com/Darkernity/blindcap/blob/HEAD/outputs/FIX-REVOKE-REPORT.md) alongside [`evidence/fix-revoke/`](https://github.com/Darkernity/blindcap/tree/HEAD/evidence/fix-revoke). RPC and Horizon agreed on [23 successful transactions](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/tx-hashes.tsv) across ledgers **6490944–6490991**. In the [verification summary](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/recheck/summary.json), compare `removals` for the two revocation methods. The separate `checks` array covers **23 unsigned simulations and read-only checks**, including **8 expected rejections**. None were broadcast.

Testnet RPC accepted the [valid proof](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/b/valid-control.json) in simulation and rejected the [invalid control](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/b/invalid-proof.json). Only the valid payment was submitted. [Replay from empty SDK stores](https://github.com/Darkernity/blindcap/blob/HEAD/evidence/fix-revoke/replay/clean.json) reconciled the grants and payments with the asset pool. The buyer ended unfrozen, with no active delegation or payee list.

## Trust and limits

**The list is optional.** An absent list leaves the original checks in place. An explicit empty list blocks every recipient. Clearing a live list keeps the allowance active. Both successful revocation paths remove the pair’s list and delegation in one invocation. Failed revocations preserve the list. To restrict a new allowance, set its list before granting it.

**Addresses, delegation pairs and lists are public.** Deposits and withdrawals reveal amounts. Delegated payment and allowance events omit plaintext amounts. The amount comparisons come from the test auditor and balance replay. Independent decryption requires the audit key. The non-ZK verifier provides no formal guarantee of amount hiding.

**The purchase is illustrative.** There has been no procurement pilot and no merchant took part. The list controls delegated payments in this token only. It cannot check delivery or distinguish orders from the same supplier. The owner can revoke unilaterally, so delayed settlement would need a way to protect pending claims.

**The video `demo-final.mp4` covers the fixed deployment.** Watch **01:04.250–01:55.958** for the freeze, forced revocation at ledger **6490976**, the same-ledger reads, the unsigned retries before and after unfreezing, and removal of the temporary roles. The [video and chapter notes](https://github.com/Darkernity/blindcap/blob/HEAD/outputs/TOPTIER/VIDEO-NOTES.md) link each step to its evidence.

**Signing happens in the CLI.** The demo page shows a scripted run and makes unsigned reads. The one-command script deploys a separate instance of the fixed Wasm backed by native test XLM. In this [separate run](https://github.com/Darkernity/blindcap/blob/main/docs/record/transcript.txt), the agent [paid B](https://horizon-testnet.stellar.org/transactions/48934def1cc5a33690b056f4d084c37a9fa581461524afcf7370732d2f98c84c). Testnet RPC rejected C in simulation. After [forced revocation](https://horizon-testnet.stellar.org/transactions/933ef50d3a45a623388eea3d40ecfc1a4af278727942f9a88e5548a84ca1b244) and unfreezing, RPC rejected the retry to B with `DelegationNotFound`. Neither rejected payment was broadcast.

The [original demo](https://github.com/Darkernity/blindcap/blob/HEAD/repo/demo/index.html) remains available as a historical replay. The 23 transactions in the [fix report](https://github.com/Darkernity/blindcap/blob/HEAD/outputs/FIX-REVOKE-REPORT.md) belong to the fixed deployment at ledger 6490946.

---

## Review appendix · Sources for this deployment

The BUIDL text ends above. Use the [fix report](../FIX-REVOKE-REPORT.md) and this run’s [read-only verifier](../../evidence/fix-revoke/scenario/verify.mjs) for the new contract. The original `repo/demo/` page and the default repository replay cover an earlier deployment. The [scripted demo](../../scripts/DEMO.md) uses a fresh instance of the fixed Wasm. Its [17 receipts](../../docs/record/tx-hashes.tsv) are separate from the fix report’s 23 transactions. The [video](demo-final.mp4) and [chapter sources](VIDEO-NOTES.md) cover the fixed deployment.

| What to verify | Where to look |
| --- | --- |
| Code and operator authority | [Policy entry points](../../repo/examples/confidential/blindcap-token/src/contract.rs#L65-L82), [payment check and ordinary revoke hook](../../repo/examples/confidential/blindcap-token/src/mandate.rs#L86-L115), [forced revoke entry point](../../repo/examples/confidential/blindcap-token/src/contract.rs#L123-L128), [regression cases](../../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L164-L281). |
| Code on Testnet | [Wasm upload](https://horizon-testnet.stellar.org/transactions/b32a88265bdc3691b13e1368b3b0e8eb6a36239ea3f1b386875c59a34b72d4f3), [constructor and SDK binding](../../evidence/fix-revoke/02-deploy/binding.json), [downloaded code](../../evidence/fix-revoke/02-deploy/wasm-readback.json) and [independent rebuild](../../evidence/fix-revoke/local/rebuild.log). |
| Two paths to the same cleanup | [Forced receipt](../../evidence/fix-revoke/rpc/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c.json), [ordinary receipt](../../evidence/fix-revoke/rpc/a38484318099bc5d506532459127bca384c405264e9f20c1d1d7dec126fda80b.json) and the `removals` array in the [decoded comparison](../../evidence/fix-revoke/recheck/summary.json). Both emit `revoke_spender`. Inspect the invoked function to distinguish them. |
| Recipient eligibility, amounts and checks | [Onboarding](../../evidence/fix-revoke/03-onboarding/roles.json), [B-only round](../../evidence/fix-revoke/b/result.json), [C-only round](../../evidence/fix-revoke/b-reopen/result.json) and [event replay](../../evidence/fix-revoke/replay/events.json). |
| Token and contract spender | [16 comparisons](../../docs/INNOVATION-MATRIX.md), [Settlement source](../../repo/examples/blindcap-settlement/src/lib.rs#L22-L51), [interoperability archive](../../evidence/interop/), [transaction index](../../evidence/interop/tx-hashes.tsv), [decoded payment](../../evidence/interop/recheck/summary.json), [unsigned B control](../../evidence/interop/simulations/control-b.json) and [unsigned C rejection](../../evidence/interop/simulations/denied-c.json). |
| Independent review | [Horizon checks](../../evidence/fix-revoke/recheck/direct-links.json), [offline log](../../evidence/fix-revoke/verify-offline.log), [live log](../../evidence/fix-revoke/verify-live.log), [workspace output](../../evidence/fix-revoke/local/workspace.log) and [Wasm output](../../evidence/fix-revoke/local/release-wasm.log). |
