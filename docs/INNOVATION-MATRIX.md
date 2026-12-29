# Who can pay which supplier?

A buyer can use either of two approved suppliers. The buyer wants one agent to pay only B. BlindCap stores B’s address under **(buyer, spender)** in the confidential token. When that spender pays, the token checks the recipient argument (`to`) after the existing compliance checks. [Storage key][key] · [Payment hook][hook]

The comparisons below describe specific examples and interfaces. A programmable account can also filter destinations. The distinction here is **which contract makes that decision, which payments it covers, and which operation retires the rule**.

## Account and invocation authorization

| # | Reference behavior | What happens in BlindCap | Evidence |
| ---: | --- | --- | --- |
| 1 | **Stellar contract account · spend limit.** The guide describes a contract account tracking outflows over a window in instance storage and checking the remaining budget during authorization. | The mandate hook tests only whether `to` belongs to the pair’s list. Amount accounting is inherited from OpenZeppelin’s confidential delegation, not added by BlindCap. | [Contract Accounts, introduction][guide] · [Spend limits][limits] · [mandate.rs:86–98][hook] · [OZ allowance update, lines 804–814][update] |
| 2 | **Stellar contract account · allowlist.** The account can store destinations or contract IDs and inspect the calls covered by the signature in `__check_auth`. | The token looks up `MandatePolicy(from, spender)` and checks `to`. Changing either address in the key selects a separate rule. | [Allow lists][allow] · [mandate.rs:10–14][key] · [mandate.rs:86–98][hook] · [test/mandates.rs:80–113][isolation] |
| 3 | **Native Stellar multisig thresholds.** Signer weights are summed against the source account’s threshold for the operation type (pre-authorized transaction signers instead pin one pre-built transaction hash). | The owner authorizes a reusable recipient list for `(owner, spender)`. In addition to `spender.require_auth()`, `confidential_transfer_from` checks `to` against that list and rejects unlisted recipients. | [Thresholds][multisig] · [Authorization][multisigauth] · [contract.rs:65–82][api] · [OZ transfer entry, lines 411–430][entry] · [mandate.rs:86–98][hook] |
| 4 | **Session key pattern.** The account records a short-lived key’s scope, expiry and remaining budget, and debits that budget when authorizing calls. | The owner can replace or clear the recipient list without rotating the spender address; clearing leaves the live allowance spendable. Expiry (`live_until_ledger`) is inherited from OpenZeppelin’s delegation; `MandatePolicy` itself has no separate expiry and stays stored until replaced, cleared, or removed by revocation. | [Session keys][session] · [contract.rs:65–82][api] · [test/mandates.rs:270–281][clear] · [test/mandates.rs:304–315][empty] · [OZ expiry, lines 765–768][expiry] |
| 5 | **Stellar Delegate Auth example.** The example `ModularAccount` checks that supplied delegates are registered signers, then forwards authorization (and, for contract delegates, the account’s `auth_contexts`) to them. | BlindCap uses the delegated spender as part of a token storage key `MandatePolicy(from, spender)` and tests the transfer’s recipient argument (`to`) against that key’s list inside the token. | [Delegate Auth, How it Works][delegate] · [mandate.rs:10–14][key] · [mandate.rs:86–98][hook] |
| 6 | **OpenZeppelin Smart Account.** It matches invocation contexts to rules, checks optional expiry, authenticates signers and invokes the selected policies. A delegated signer uses `require_auth_for_args`. | The owner writes the policy with `set_mandate` on the token. The token selects it from the payment’s owner and spender addresses, without a caller-supplied rule ID. | [OZ rule selection, lines 318–366][context] · [delegated signer, lines 396–413][signer] · [policy enforcement, lines 629–689][policies] · [contract.rs:65–70][set] · [mandate.rs:86–98][hook] |
| 7 | **OpenZeppelin SpendingLimit.** This policy keys its rolling history by smart account and rule ID. It reads the third `transfer` argument as an `i128` amount. | The confidential call carries `spender, from, to, data`. The mandate hook checks the address `to` and leaves amount processing to the inherited confidential token. | [OZ spending_limit.rs:233–319][rolling] · [OZ payment arguments, lines 411–430][entry] · [mandate.rs:86–98][hook] · [OZ allowance update, lines 804–814][update] |

## Allowances and recipient selection

| # | Reference behavior | What happens in BlindCap | Evidence |
| ---: | --- | --- | --- |
| 8 | **Stellar Asset Contract (SAC) · grant.** `approve(from, spender, amount, live_until_ledger)` sets the amount for a pair. `allowance(from, spender)` reads zero after expiry. | The owner can set a separate list before granting any allowance. The list accepts up to five distinct addresses. An absent entry adds no filter. A stored empty list denies every payee. | [SAC, Overview][sac] · [SEP-41, Code][interface] · [Allowances][allowances] · [contract.rs:65–82][api] · [mandate.rs:7–48][write] · [mandate.rs:86–98][hook] · [test/mandates.rs:304–339][bounds] |
| 9 | **SAC · spend.** The spender supplies `to` in `transfer_from`. The amount consumes the allowance for `(from, spender)`. | In `confidential_transfer_from`, even an otherwise eligible `to` must pass the configured pair’s list. The local test rejects C and then pays B on the same delegation. | [SAC, Overview][sac] · [SEP-41, Code (transfer_from)][interface] · [mandate.rs:86–98][hook] · [test/mandates.rs:36–57][same] |

## OpenZeppelin CompliantToken v0.8.0 and the BlindCap changes

| # | Upstream behavior | What BlindCap inherits or adds | Evidence |
| ---: | --- | --- | --- |
| 10 | **Confidential delegation.** The upstream token authenticates the owner at grant, escrows an allowance for a registered spender, checks expiry, verifies the spend proof and credits the recipient’s receiving balance. | **Inherited in full.** BlindCap uses the same `ConfidentialToken` implementation with a different hook type. These mechanics are excluded from the contribution. | [OZ CompliantToken, lines 72–75][baseline] · [grant authorization, lines 458–477][grant] · [escrow, lines 869–924][escrow] · [spend, lines 757–829][spend] · [contract.rs:85–88][binding] |
| 11 | **Compliance.** With the configured gates enabled, the owner and recipient pass freeze, policy and SAC checks. The spender passes the policy check on delegated transfer. | **Inherited checks, plus fail-fast payee check.** BlindCap calls this upstream hook first; any upstream rejection takes precedence over an unlisted recipient. If compliance passes, an unlisted `to` fails with `VendorNotAllowed` (`#3702`) before `verify_proof`. | [OZ ComplianceHooks, lines 399–412][gates] · [gate_account, lines 405–411][gate] · [OZ entry, lines 411–430][entry] · [OZ verifier call, lines 785–804][verify] · [mandate.rs:16–24][errors] · [mandate.rs:86–98][hook] · [test/mandates.rs:59–78][precedence] |
| 12 | **Allowlist policy example.** A manager lists individual addresses. The example’s `is_authorized` checks membership for one address and ignores the token argument. | **Added owner rule.** The owner can narrow eligible recipients independently for two spenders. Adding a recipient to a mandate cannot override a failing upstream check. | [OZ registry, lines 41–44][manager] · [membership, lines 74–78][registry] · [contract.rs:65–70][set] · [mandate.rs:86–98][hook] · [test/mandates.rs:80–113][isolation] |
| 13 | **Payment routes.** The upstream token dispatches a direct transfer to `on_transfer` and a delegated one to `on_spender_transfer`. | **Added on one route.** The direct hook still calls only upstream compliance. Only the delegated hook reads the pair’s recipient list. | [OZ direct transfer, lines 379–385][direct] · [delegated transfer, lines 411–430][entry] · [mandate.rs:82–98][routes] |
| 14 | **Owner revocation.** After owner authorization and the revoke hook, upstream folds the remainder into the owner’s spendable balance and deletes the delegation. | **Added cleanup in the hook.** A successful revoke also removes the matching list in that transaction (confirmed in the Soroban RPC receipt). The local rollback case preserves a preconfigured list when no delegation exists. | [OZ entry, lines 500–505][revoke] · [fold, lines 969–979][fold] · [mandate.rs:110–114][ordinary] · [test/mandates.rs:146–162][rollback] · [Horizon a3848431…da80b][ordinarytx] · [Decoded RPC removals][ordinarysummary] |
| 15 | **Forced revocation.** The `clawback` operator path requires a frozen owner. It goes directly to the upstream fold, skipping the ordinary revoke hook. | **Added cleanup at the forced entry point.** After the fold succeeds, BlindCap clears the same pair’s list in that invocation. The Soroban RPC receipt shows both `Delegation` and `MandatePolicy` removed. | [OZ role, lines 110–113][role] · [forced path, lines 381–386][forcedbase] · [fold, lines 969–979][fold] · [contract.rs:123–128][forced] · [mandate.rs:55–61][remove] · [Horizon c3cdc4d8…3933c][forcedtx] · [RPC receipt][forcedrpc] · [Decoded RPC removals][forcedsummary] |

## A contract spending the allowance

| # | Reference behavior | What happened on Stellar Testnet | Evidence |
| ---: | --- | --- | --- |
| 16 | **Soroban contract invoker.** When a contract directly calls another contract, the callee’s `require_auth` for that direct invoker is satisfied by the call. | The buyer listed B and granted the allowance to the independent Settlement contract (`CD4IJU2FFHW3UGJ6VQMYZAAEXKIAYOMF6XNLXKDH5EXGT5QGASIBZF7J`). A single operator signed `Settlement.pay` with an off-chain proof; Settlement passed its own address as spender. Horizon confirms tx success and envelope; Soroban RPC `resultMetaXdr` shows `spender_transfer` with Settlement, the buyer and B in that order. The follow-up denial to C (`#3702`) via `Settlement.pay` was an unsigned RPC simulation, not a broadcast transaction. | [Authorization, Contract Invoker][invoker] · `repo/examples/blindcap-settlement/src/lib.rs:22–51` · [mandate.rs:86–98][hook] · [List 3dae79a9…858a7][listtx] · [Grant 02b63379…e0cc2][granttx] · [Payment 3614fea0…596bd][paytx] · `evidence/interop/recheck/summary.json` · `evidence/interop/simulations/denied-c.json` |

Horizon links verify transaction existence, success, ledger, signer and `envelope_xdr`; ledger-key removals and Soroban contract events are verified from Soroban RPC `getTransaction` (`resultMetaXdr`) and decoded summaries. References to `test/mandates.rs` identify local tests. Linked BlindCap token files and fix-revoke summaries are pinned to `ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75`. Paths in code spans (`repo/examples/blindcap-settlement/src/lib.rs` and `evidence/interop/*`) are local workspace artifacts pending closing-round sync to the public repository.

[guide]: https://developers.stellar.org/docs/build/guides/contract-accounts
[limits]: https://developers.stellar.org/docs/build/guides/contract-accounts/advanced-patterns#spend-limits
[allow]: https://developers.stellar.org/docs/build/guides/contract-accounts/advanced-patterns#allow-lists
[multisig]: https://developers.stellar.org/docs/learn/fundamentals/transactions/signatures-multisig#thresholds
[multisigauth]: https://developers.stellar.org/docs/learn/fundamentals/transactions/signatures-multisig#authorization
[session]: https://developers.stellar.org/docs/build/guides/contract-accounts/advanced-patterns#session-keys
[delegate]: https://developers.stellar.org/docs/build/smart-contracts/example-contracts/delegate-auth#how-it-works
[sac]: https://developers.stellar.org/docs/tokens/stellar-asset-contract#overview
[interface]: https://developers.stellar.org/docs/tokens/token-interface#code
[allowances]: https://developers.stellar.org/docs/tokens/token-interface#allowances
[invoker]: https://developers.stellar.org/docs/learn/fundamentals/contract-development/authorization#contract-invoker
[context]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/accounts/src/smart_account/storage.rs#L318-L366
[signer]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/accounts/src/smart_account/storage.rs#L396-L413
[policies]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/accounts/src/smart_account/storage.rs#L629-L689
[rolling]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/accounts/src/policies/spending_limit.rs#L233-L319
[baseline]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/examples/confidential/compliant-token/src/contract.rs#L72-L75
[role]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/examples/confidential/compliant-token/src/contract.rs#L110-L113
[manager]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/examples/confidential/allowlist-policy/src/contract.rs#L41-L44
[registry]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/examples/confidential/allowlist-policy/src/contract.rs#L74-L78
[entry]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/confidential/src/lib.rs#L411-L430
[grant]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/confidential/src/lib.rs#L458-L477
[direct]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/confidential/src/lib.rs#L379-L385
[revoke]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/confidential/src/lib.rs#L500-L505
[update]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/confidential/src/storage.rs#L804-L814
[verify]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/confidential/src/storage.rs#L785-L804
[expiry]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/confidential/src/storage.rs#L765-L768
[escrow]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/confidential/src/storage.rs#L869-L924
[spend]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/confidential/src/storage.rs#L757-L829
[fold]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/confidential/src/storage.rs#L969-L979
[gates]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/confidential/src/compliance/mod.rs#L399-L412
[gate]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/confidential/src/compliance/storage.rs#L405-L411
[forcedbase]: https://github.com/OpenZeppelin/stellar-contracts/blob/v0.8.0/packages/confidential/src/compliance/storage.rs#L381-L386
[key]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/mandate.rs#L10-L14
[hook]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/mandate.rs#L86-L98
[write]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/mandate.rs#L7-L48
[errors]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/mandate.rs#L16-L24
[routes]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/mandate.rs#L82-L98
[ordinary]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/mandate.rs#L110-L114
[remove]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/mandate.rs#L55-L61
[api]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/contract.rs#L65-L82
[set]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/contract.rs#L65-L70
[binding]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/contract.rs#L85-L88
[forced]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/contract.rs#L123-L128
[isolation]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/test/mandates.rs#L80-L113
[clear]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/test/mandates.rs#L270-L281
[empty]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/test/mandates.rs#L304-L315
[bounds]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/test/mandates.rs#L304-L339
[same]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/test/mandates.rs#L36-L57
[precedence]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/test/mandates.rs#L59-L78
[rollback]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/repo/examples/confidential/blindcap-token/src/test/mandates.rs#L146-L162
[listtx]: https://horizon-testnet.stellar.org/transactions/3dae79a98cf63ad91e2407575d639bdde2e90632e1ee00bb68b46373a51858a7
[granttx]: https://horizon-testnet.stellar.org/transactions/02b633791e42194b7538323e41a12965573b437aba2e3bd4e439fc7af24e0cc2
[paytx]: https://horizon-testnet.stellar.org/transactions/3614fea088df633883eb86f76bd2325304b73e019e926c998ec133bdcc1596bd
[ordinarytx]: https://horizon-testnet.stellar.org/transactions/a38484318099bc5d506532459127bca384c405264e9f20c1d1d7dec126fda80b
[ordinarysummary]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/evidence/fix-revoke/recheck/summary.json#L343-L377
[forcedtx]: https://horizon-testnet.stellar.org/transactions/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c
[forcedrpc]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/evidence/fix-revoke/rpc/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c.json
[forcedsummary]: https://github.com/Darkernity/blindcap/blob/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75/evidence/fix-revoke/recheck/summary.json#L308-L342
