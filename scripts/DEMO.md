# BlindCap scripted run on Stellar Testnet

The Node script signs locally and submits real Testnet transactions. The [page](../docs/index.html) shows the recorded run and lets you query the current mandate. It never asks for a key, connects to a wallet or signs a transaction.

## Run with existing Testnet accounts

Start at the root of a clone of [Darkernity/blindcap](https://github.com/Darkernity/blindcap). Use Linux with Node.js 26, npm, Bash, curl, tar, GNU coreutils and Stellar CLI 30 on your PATH. The recorded run used Node.js 26.15.0 and Stellar CLI 30.1.0. No Rust build is needed.

**Public test keys only. Stellar Testnet only.** Use four existing, funded, single-signer CLI identities reserved for public testing. Never use a mainnet key or send real funds. The project publishes addresses and receipts. It does not distribute the signing seeds. The script reads the test identities locally through the CLI, keeps the signing keys out of the transcript and never calls Friendbot automatically.

| CLI alias | Role |
| --- | --- |
| `alice` | Deploys as admin, deposits 1 test XLM as owner, sets the list and allowance, then exercises and gives up the temporary roles |
| `agent` | Signs the delegated payment alone |
| `bob` | Vendor B, the only listed payee |
| `charlie` | Vendor C, registered and outside the list |

Put the aliases in a dedicated Stellar CLI configuration directory at `~/.config/blindcap-testnet/stellar` or set `BLINDCAP_TESTNET_CONFIG` to your existing directory containing `identity/`. For example, check a configured public address with `stellar --config-dir "$BLINDCAP_TESTNET_CONFIG" keys address alice`. For setup from existing disposable test keys, Stellar CLI 30.1.0 supports `stellar --config-dir "$BLINDCAP_TESTNET_CONFIG" keys add alice --secret-key`. Enter the key only at the local prompt. Repeat for the other aliases. The demo requires the local CLI to support `keys secret` for these aliases. Keep the entire CLI directory outside the clone.

Check balances first. Use [Friendbot](https://friendbot.stellar.org/) with a public Testnet address if needed. Each signer needs transaction fees in addition to reserves. The script checks for a spare 1 test XLM per signer plus the owner’s deposit. This short scenario leaves the 1 test XLM in the token pool. Forced revocation returns the unused allowance to the owner's **token balance**. It does not withdraw XLM to a wallet.

Run the entire flow with one command from the root.

```sh
node scripts/demo.mjs
```

With the aliases in another directory, the same command can include the directory assignment.

```sh
BLINDCAP_TESTNET_CONFIG=/absolute/path/to/stellar node scripts/demo.mjs
```

The [launcher](demo.mjs) installs the [pinned SDK](../repo/scripts/install-sdk.sh) in a private temporary directory unless `BLINDCAP_RUNTIME` points to a matching installation. Allow network access for dependencies, proof data, RPC and Horizon. A fresh run creates a new instance. Look for the printed receipt directory and the final `PASS` line. Every confirmed step prints its hash, ledger and Horizon link. The CLI exits with an error if identities, funding, code, proof checks or expected results are missing. In case of an uncertain send, look up the hash in `pending.json` before taking further action. A fresh launch does not resume a previous instance.

## Check the recorded run without signing

A fresh clone with Node.js and internet access can check the saved files, compare each signed envelope, transaction result, source and ledger with Horizon, and read the current mandate over RPC. This command requires no wallet, test keys or SDK install. It does not deploy or replay payments.

```sh
node scripts/demo.mjs --verify
```

For an offline file-integrity check, run `(cd docs/record && sha256sum -c SHA256SUMS)`. To serve the static page locally, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs` and open [localhost](http://127.0.0.1:8000/). Expand each row for its receipts and simulation records. Select an instance and use **Read from Testnet** to call `get_mandate` for the recorded owner and agent. The latest result may change. RPC retention, expired contract data and Testnet resets can affect live checks.

## What the recording shows

[Transcript](../docs/record/transcript.txt) · [17 receipts](../docs/record/tx-hashes.tsv) · [Run data](../docs/record/run.json) · [Raw RPC records](../docs/record/rpc/) · [Unsigned checks](../docs/record/checks/)

The [demo instance](https://horizon-testnet.stellar.org/transactions/543017d9f12a484adcbca785360b8efe2b4a588a7d6213af18d6c5906f2d3782) is `CDJ4GAN3DFVJX4HY5W2S5CFYBQMVAVWEWJH45EV32AJ6VP3SHAQVCQBR`. The script checks the fixed 67,649-byte Wasm against SHA-256 `f2e9a8c947fde68a7920936b33688b55a046d55e6fb83238de413b079668bee8` and instantiates that already-installed code. It uses native test XLM, SAC authorization, no external allowlist and the existing Testnet verifier and auditor registry. This lets the owner set the per-agent list without the original CONF issuer or policy manager. The [separate fixed deployment](../evidence/fix-revoke/02-deploy/binding.json) at `CCQ3CQBOPGDSUFBDKFTOCHCOKUR2W3QNSOO7VO74BOD4YMWGTIC66A56` is an additional read-only target.

1. The owner lists B, grants 0.4 test XLM and the agent [pays B](https://horizon-testnet.stellar.org/transactions/48934def1cc5a33690b056f4d084c37a9fa581461524afcf7370732d2f98c84c). B receives 0.15 in the token and the allowance falls to 0.25.
2. [C is blocked](../docs/record/checks/deny-c.json) by `VendorNotAllowed #3702`. A [second B payment](../docs/record/checks/control-b.json) still passes simulation. Neither attempt is broadcast.
3. With the owner frozen and the operator holding `clawback`, [forced revocation](https://horizon-testnet.stellar.org/transactions/933ef50d3a45a623388eea3d40ecfc1a4af278727942f9a88e5548a84ca1b244) removes both keys at ledger 6500267. At that ledger [the getter returns None](../docs/record/checks/after-revoke.json) and [the persistent key is absent](../docs/record/checks/storage-after.json).
4. The same B payment arguments give [AccountFrozen #3601](../docs/record/checks/frozen-b.json) during the freeze and [DelegationNotFound #3504](../docs/record/checks/retry-b.json) after unfreezing. Both are unsigned RPC simulations. The owner gives up both temporary roles.

The live run checks amounts with local SDK wallet state. Addresses, lists, deposit amounts and this demonstration’s inputs are public. The auditor can decrypt payments. The non-ZK verifier gives no formal guarantee of amount hiding.
