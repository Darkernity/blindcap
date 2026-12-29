# BlindCap 强制撤权名单残留修复报告

**已修复并在 Stellar Testnet 复测通过。** [强制撤权交易](https://horizon-testnet.stellar.org/transactions/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c)在账本 **6490976** 同时删除目标配对的 `MandatePolicy` 和 `Delegation`。当场 [`get_mandate` 返回 `None`](../evidence/fix-revoke/b/after-revoke.json)，[持久键查询](../evidence/fix-revoke/b/storage-after.json)返回 `entries: []`。没有发送 `clear_mandate`。解冻后再次向原名单内的 B 付款，RPC 模拟返回 `HostError: Error(Contract, #3504)`。重开仅 C 的名单后，B 模拟返回 `#3702`，代理单签向 C 付款成功。

| 交付项 | 实测结果 |
| --- | --- |
| 新合约 | `CCQ3CQBOPGDSUFBDKFTOCHCOKUR2W3QNSOO7VO74BOD4YMWGTIC66A56` |
| 部署 | [账本 6490946](https://horizon-testnet.stellar.org/transactions/ca82390ace363b1d54d22163d06b08a3bc84a875af8fdfc33158448c5a606d4d)，2026-12-28 17:19:51 UTC，北京时间 12 月 29 日 01:19:51 |
| [发布 Wasm](../evidence/fix-revoke/local/blindcap_token.wasm) | **67,649 字节**，SHA-256 `f2e9a8c947fde68a7920936b33688b55a046d55e6fb83238de413b079668bee8` |
| 测试 | BlindCap 原生 **40/40**，发布 Wasm **40/40**，全仓 **2,161/2,161**，含原生组 |
| 活态轮 | [23 笔实发](../evidence/fix-revoke/tx-hashes.tsv)，23 成功、0 链上失败。[另核 23 项未签名模拟和只读检查](../evidence/fix-revoke/recheck/summary.json)，其中 8 项预期拒绝 |
| 本地文档 | [英文 BUIDL 稿](TOPTIER/BUIDL-FINAL.md) · [保留原文的缺口复判](TOPTIER/GAP-CHECK.md) |

## 1. 改动和语义边界

根因是两个入口的调用链不同。普通撤权通过 [`on_revoke_spender`](../repo/examples/confidential/blindcap-token/src/mandate.rs#L110-L114) 清名单。上游[强撤实现](../repo/packages/confidential/src/compliance/storage.rs#L381-L386)先检查冻结状态，再直接折回额度，不走这个钩子。现在 BlindCap 在上游强撤成功返回后调用现有 [`mandate::clear`](../repo/examples/confidential/blindcap-token/src/mandate.rs#L55-L61)，与额度折回在同一次合约调用中提交或回滚。未改上游、普通钩子、存储格式或授权条件。

| 工作树相对原暂存版本 | 改动说明 |
| --- | --- |
| [`src/contract.rs` 第 123–128 行](../repo/examples/confidential/blindcap-token/src/contract.rs#L123-L128)及[第 77–82 行](../repo/examples/confidential/blindcap-token/src/contract.rs#L77-L82) | 唯一新增的合约执行语句在第 127 行，按 `(account, spender)` 删除名单。同步修正手工清理注释。 |
| [`src/test/mandates.rs` 第 164–183 行](../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L164-L183) | 原残留测试改名，原先断言 `Some([B])` 的位置改为 `None`。保留手动清空的幂等性、出资人授权和无名单重开的原有检查。 |
| [同文件第 185–281 行](../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L185-L281) | 新增 4 例，覆盖强撤、重试与重开，空名单和双向配对隔离，强撤失败保留名单，以及显式清理保留有效额度。 |
| [合约 README 第 12、22–24 行](../repo/examples/confidential/blindcap-token/README.md#L12-L24) | 更新撤权说明，明确冻结、角色和重开条件。 |

[完整 diff](../evidence/fix-revoke/local/blindcap.patch)共 3 个文件，新增 107 行，删除 5 行。[改前](../evidence/fix-revoke/local/before.sha256)和[改后](../evidence/fix-revoke/local/after.sha256)的 `mandate.rs`、`src/test.rs`、`Cargo.lock` 摘要一致。

| 操作 | 修复前 | 修复后及证据 |
| --- | --- | --- |
| 成功强撤 | 委托消失，余量折回，名单残留 | 同笔清目标配对的名单，其他配对不动。无名单也可撤。[重试与折回](../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L185-L222) · [配对隔离](../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L224-L241) |
| 强撤失败 | 无权、未冻结或缺少委托时拒绝 | 保持原错码及原名单。[三项失败断言](../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L243-L268) |
| 普通撤权 | 出资人授权，成功后折回余量并清名单，失败回滚 | 不变。[原测试](../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L115-L162)及本轮第 23 笔 |
| `None` 与显式 `[]` | 前者沿用上游规则，后者拦截所有收款人 | 不变。`None` 本身不授额。[名单判定](../repo/examples/confidential/blindcap-token/src/mandate.rs#L86-L98) · [空名单测试](../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L304-L316) |
| `clear_mandate` | 仅出资人可清，保留有效额度 | 不变。原名单外的 C 在清除后可用原额度收款。[测试](../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L270-L302) |
| 重开 | `set_spender` 不自行建立或重置名单 | 入口不变。成功强撤后旧名单已清，如需限制首笔，应先设新名单再授额。[重开记录](../evidence/fix-revoke/b-reopen/result.json) |

## 2. 回归与构建

先运行[原版 36 例](../evidence/fix-revoke/local/baseline.log)，全部通过。仅换测试、保留旧合约时，[37 例通过、3 例失败](../evidence/fix-revoke/local/regression-before-fix.log)，均在强撤后观察到 `Some([B])` 或 `Some([])`。修复后用同一组断言复跑，结果如下。

| 范围 | 通过 / 总数 | 失败 / 忽略 | 证据 |
| --- | ---: | ---: | --- |
| BlindCap 原生 | 40 / 40 | 0 / 0 | [`cargo test --locked -p blindcap-token`](../evidence/fix-revoke/local/native.log) |
| 发布 Wasm，本地 Soroban 主机 | 40 / 40 | 0 / 0 | [`bash scripts/test-wasm.sh`](../evidence/fix-revoke/local/release-wasm.log) |
| Rust 全仓，65 组 | 2,161 / 2,161 | 0 / 0 | [`cargo test --locked --workspace --no-fail-fast`](../evidence/fix-revoke/local/workspace.log) |

[逐组比对](../evidence/fix-revoke/local/test-summary.json)核对了[原全仓 2,157 例](../evidence/rescue/workspace.log)和本次工作树副本的用例名。非 BlindCap 的 64 组完全相同。原 36 个场景中 35 个同名，1 个原名 `forced_revoke_leaves_a_policy_the_owner_can_clear` 的断言与任务目标相反，已按上表更新为 `forced_revoke_clears_the_policy_and_owner_clear_is_idempotent`。新增 4 个场景，未跳过、过滤或重复累计用例。

[构建](../evidence/fix-revoke/local/build.log)采用 `stellar --no-cache contract build --locked --package blindcap-token`。[空目标目录重编](../evidence/fix-revoke/local/rebuild.log)、上传信封、实例代码哈希和[账本 6490985 取回的代码](../evidence/fix-revoke/02-deploy/wasm-readback.json)与发布文件一致。[构造器绑定](../evidence/fix-revoke/02-deploy/binding.json)核对了合约地址、SDK 目标、准入策略、SAC、审计表和验证器。[工具版本](../evidence/fix-revoke/local/tools.log) · [格式与 Clippy](../evidence/fix-revoke/local/quality.log)。格式与 Clippy 通过，稳定版 rustfmt 对 nightly 选项的提示及上游工作区清单警告仍在。

## 3. Testnet 实发逐笔清单

使用[原六个测试账户](../evidence/fix-revoke/accounts.json)及既有审计身份，复用[原 SAC、准入表、审计表和验证器](../evidence/fix-revoke/preflight/check.json)。[网络读回](../evidence/fix-revoke/network.json)确认 RPC 与 Horizon 的 Testnet 口令。Horizon [账户详情](../evidence/fix-revoke/preflight/horizon-GDBJIEEIKKWG55HWSUWWDX6KRMFMOJRZZNWQXIZVJEGFJY22JMETPANH.json)返回 HTTP 500，改用 RPC [账户及信任线账本项](../evidence/fix-revoke/preflight/accounts.json)核实余额及授权。四人均已准入、各有零余额信任线，并在[新合约注册](../evidence/fix-revoke/03-onboarding/roles.json)。

沿用 [`scripts/testnet.sh`](../repo/scripts/testnet.sh) 的锁定 SDK、金额参数与签名方式，跳过会开户的 `prepare`。保留[原脚本摘要](../evidence/fix-revoke/scenario/upstream.sha256)，在[证据目录的脚本副本](../evidence/fix-revoke/scenario/)中复用既有依赖与信任线，按任务书把 B 轮名单外模拟放在实付之后，加入强撤和解冻，再运行重开步骤，用内存钱包状态。交易仍通过原 [`net.mjs`](../repo/scripts/net.mjs) 和 Stellar CLI 发送。未改仓内脚本，未用 Friendbot，未创建测试账户。

下表只收录实发交易，哈希链接到原始 `getTransaction`。末列依次为 RPC `status` 和 Horizon `successful`。[TSV 含签名人和入口](../evidence/fix-revoke/tx-hashes.tsv) · [Horizon 逐笔链接及实取结果](../evidence/fix-revoke/recheck/direct-links.json)。除标成 CONF 的发行与存入外，金额均为 CONF 最小单位。

| 序号 | 动作及入口 | 交易哈希与原始回执 | 账本 | 成功标志 |
| ---: | --- | --- | ---: | --- |
| 1 | 上传新 Wasm · `hostFunctionTypeUploadContractWasm` | [`b32a88265bdc3691b13e1368b3b0e8eb6a36239ea3f1b386875c59a34b72d4f3`](../evidence/fix-revoke/rpc/b32a88265bdc3691b13e1368b3b0e8eb6a36239ea3f1b386875c59a34b72d4f3.json) | 6490944 | SUCCESS / true |
| 2 | 部署 BlindCap · `hostFunctionTypeCreateContractV2` | [`ca82390ace363b1d54d22163d06b08a3bc84a875af8fdfc33158448c5a606d4d`](../evidence/fix-revoke/rpc/ca82390ace363b1d54d22163d06b08a3bc84a875af8fdfc33158448c5a606d4d.json) | 6490946 | SUCCESS / true |
| 3 | 注册出资人 Alice · `register` | [`10baf55328b638442a68ccdb1661f63730d7e44265b598f565eb7fb497791ab6`](../evidence/fix-revoke/rpc/10baf55328b638442a68ccdb1661f63730d7e44265b598f565eb7fb497791ab6.json) | 6490950 | SUCCESS / true |
| 4 | 注册代理 · `register` | [`617f6cb90b5805242d31d4f50d682b10c11e879a442dce0c3048be1a32be4fa0`](../evidence/fix-revoke/rpc/617f6cb90b5805242d31d4f50d682b10c11e879a442dce0c3048be1a32be4fa0.json) | 6490952 | SUCCESS / true |
| 5 | 注册 B · `register` | [`eea407b4de36e3db621bdff6f58f50e4a825d0cfd9be549273cb517804a34a23`](../evidence/fix-revoke/rpc/eea407b4de36e3db621bdff6f58f50e4a825d0cfd9be549273cb517804a34a23.json) | 6490954 | SUCCESS / true |
| 6 | 注册 C · `register` | [`38bef4cda0f9566c38ebca4ee7906977bc646e004716f9be0015a540638d6ea0`](../evidence/fix-revoke/rpc/38bef4cda0f9566c38ebca4ee7906977bc646e004716f9be0015a540638d6ea0.json) | 6490956 | SUCCESS / true |
| 7 | 发行 20 CONF 给 Alice · `payment` | [`489f75e3f75f2db92542fba2edaba3b9913d155e8bf277958962c73d14ec7ade`](../evidence/fix-revoke/rpc/489f75e3f75f2db92542fba2edaba3b9913d155e8bf277958962c73d14ec7ade.json) | 6490957 | SUCCESS / true |
| 8 | Alice 存入 20 CONF · `deposit` | [`d399a91a5246b1bfe7073dcdeec930a7cd9a6b8a2660fed056fb1f27bf45c809`](../evidence/fix-revoke/rpc/d399a91a5246b1bfe7073dcdeec930a7cd9a6b8a2660fed056fb1f27bf45c809.json) | 6490958 | SUCCESS / true |
| 9 | 合并待收余额 · `merge` | [`44a6f0521b8603ac7ca3a5c87fc0dd00f4060f3ac6cbe05d6e18df5cf29ca76b`](../evidence/fix-revoke/rpc/44a6f0521b8603ac7ca3a5c87fc0dd00f4060f3ac6cbe05d6e18df5cf29ca76b.json) | 6490959 | SUCCESS / true |
| 10 | 设名单 [B] · `set_mandate` | [`d0b27c4fcd0ac5c1a35cafb5b075c04b385dfb9132b0e4306099b6f595aededd`](../evidence/fix-revoke/rpc/d0b27c4fcd0ac5c1a35cafb5b075c04b385dfb9132b0e4306099b6f595aededd.json) | 6490964 | SUCCESS / true |
| 11 | 授额 40,000,000 · `set_spender` | [`5ec7bcf66b3682cfa616498d69ad4b3c07bdc9354105840a96f8e2a0d998bd4c`](../evidence/fix-revoke/rpc/5ec7bcf66b3682cfa616498d69ad4b3c07bdc9354105840a96f8e2a0d998bd4c.json) | 6490966 | SUCCESS / true |
| 12 | 代理付 B 15,000,000 · `confidential_transfer_from` | [`4636c4b346fc127731c2689b521d916d974733151f046ddf6f33138d5cb56afd`](../evidence/fix-revoke/rpc/4636c4b346fc127731c2689b521d916d974733151f046ddf6f33138d5cb56afd.json) | 6490969 | SUCCESS / true |
| 13 | 授予 admin 冻结角色 · `grant_role` | [`3fdc8c010ac08cb31278ccad7e3da8b5114e711f5883c59a8baa40f4adc535c6`](../evidence/fix-revoke/rpc/3fdc8c010ac08cb31278ccad7e3da8b5114e711f5883c59a8baa40f4adc535c6.json) | 6490973 | SUCCESS / true |
| 14 | 授予 Alice 强撤角色 · `grant_role` | [`d6d3aa5eb05dff3d8dca8a308178ad8517c6585cae663244758430a03f621800`](../evidence/fix-revoke/rpc/d6d3aa5eb05dff3d8dca8a308178ad8517c6585cae663244758430a03f621800.json) | 6490974 | SUCCESS / true |
| 15 | 冻结 Alice · `freeze` | [`1a44fff3601e83cce648affd67506f5ba11b0aa6285f743f698d0a547626c847`](../evidence/fix-revoke/rpc/1a44fff3601e83cce648affd67506f5ba11b0aa6285f743f698d0a547626c847.json) | 6490975 | SUCCESS / true |
| 16 | Alice 以 clawback 角色强撤 · `force_revoke_spender` | [`c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c`](../evidence/fix-revoke/rpc/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c.json) | 6490976 | SUCCESS / true |
| 17 | 解冻 Alice · `unfreeze` | [`e6220136caa177eeee29f9bf9d967ef45852e28fa40bfd1b000855688e74510c`](../evidence/fix-revoke/rpc/e6220136caa177eeee29f9bf9d967ef45852e28fa40bfd1b000855688e74510c.json) | 6490977 | SUCCESS / true |
| 18 | 收回 Alice 的 clawback · `revoke_role` | [`36c4ee4a364572d8d5d4d902f4fe464e838c53fc554f385f2f0d3ebd38c6e19e`](../evidence/fix-revoke/rpc/36c4ee4a364572d8d5d4d902f4fe464e838c53fc554f385f2f0d3ebd38c6e19e.json) | 6490979 | SUCCESS / true |
| 19 | admin 放弃 freezer · `renounce_role` | [`0913edda5e00e40a3dacb6e8cd49e5799f13d235eb706849fae0ffce7e9adcd9`](../evidence/fix-revoke/rpc/0913edda5e00e40a3dacb6e8cd49e5799f13d235eb706849fae0ffce7e9adcd9.json) | 6490980 | SUCCESS / true |
| 20 | 设新名单 [C] · `set_mandate` | [`93f5f88b0ed88f6322856d3cb4a7a937be2583ddb7e045497f16204e17539314`](../evidence/fix-revoke/rpc/93f5f88b0ed88f6322856d3cb4a7a937be2583ddb7e045497f16204e17539314.json) | 6490983 | SUCCESS / true |
| 21 | 重新授额 40,000,000 · `set_spender` | [`6c7eb7782cd8020c797df0747f9f3efa5d698d89424880ff2b66d5bfa8280366`](../evidence/fix-revoke/rpc/6c7eb7782cd8020c797df0747f9f3efa5d698d89424880ff2b66d5bfa8280366.json) | 6490985 | SUCCESS / true |
| 22 | 代理付 C 15,000,000 · `confidential_transfer_from` | [`c2e50d2926e5f993118ad996e733baa15f47fe6d8535dd75e7f268d0ea6c465e`](../evidence/fix-revoke/rpc/c2e50d2926e5f993118ad996e733baa15f47fe6d8535dd75e7f268d0ea6c465e.json) | 6490989 | SUCCESS / true |
| 23 | Alice 普通撤权 · `revoke_spender` | [`a38484318099bc5d506532459127bca384c405264e9f20c1d1d7dec126fda80b`](../evidence/fix-revoke/rpc/a38484318099bc5d506532459127bca384c405264e9f20c1d1d7dec126fda80b.json) | 6490991 | SUCCESS / true |

**如何识别强撤。** 第 16、23 笔都发出 `revoke_spender` 事件。核验时解码信封的实际调用方法，再从 `resultMetaXdr` 取 `ledgerEntryRemoved`。两笔均删除了同一 `(Alice, agent)` 的 `Delegation` 与 `MandatePolicy`，可在[汇总的 `removals` 数组](../evidence/fix-revoke/recheck/summary.json)逐项比较。第 16 笔由临时持有 `clawback` 的出资人签名。出资人身份本身没有强撤权限。

**交叉复核。** [六账户含失败交易的历史](../evidence/fix-revoke/horizon/)按本轮账本区间去重后，与 23 笔原始清单完全相同。逐笔重算 Testnet 信封哈希、验签、核对高度、终态、信封和结果 XDR。[初次元数据比较](../evidence/fix-revoke/recheck/initial-difference.json)发现诊断计时不同。最终归档的 RPC 复查中，18 笔的 `core_metrics/invoke_time_nsecs` 不同，8 笔有操作内变更条目排列差异，两类有交集。仅归一化该计时值和每个操作内变更条目的排列后，23 笔元数据均一致，重复条目数量与事件顺序均保留。[比较代码](../evidence/fix-revoke/scenario/verify.mjs) · [逐笔 `metaChecks`](../evidence/fix-revoke/recheck/summary.json) · [在线复核](../evidence/fix-revoke/verify-live.log)

## 4. 模拟、只读与资金复核

下表列出[复核器](../evidence/fix-revoke/scenario/verify.mjs)核对的 23 项检查。账本取 `simulateTransaction` 响应的 `result.latestLedger`，均未签名、未广播，无交易哈希或上链成功标志。模拟通过也不记作付款。其他发前预演及批量余额查询单独保存在[准备记录](../evidence/fix-revoke/simulations/)、[B 轮读数](../evidence/fix-revoke/b/reads/)和[重开读数](../evidence/fix-revoke/b-reopen/reads/)。

| 观察账本 | 调用与原始 RPC | 返回值或错误原文 |
| ---: | --- | --- |
| 6490962 | [初始名单](../evidence/fix-revoke/b/initial.json) | `None` |
| 6490964 | [设名单后](../evidence/fix-revoke/b/configured.json) | `[B]` |
| 6490967 | [首付款的合法证明](../evidence/fix-revoke/b/valid-control.json) | `模拟通过` |
| 6490967 | [无效证明对照](../evidence/fix-revoke/b/invalid-proof.json) | `HostError: Error(Contract, #3506)` |
| 6490970 | [B 实付后，代理尝试付 C](../evidence/fix-revoke/b/denied.json) | `HostError: Error(Contract, #3702)` |
| 6490971 | [拒付 C 后的名单](../evidence/fix-revoke/b/after-denial.json) | `[B]` |
| 6490972 | [按剩余额度再付 B，保存本次参数](../evidence/fix-revoke/b/retry-control.json) | `模拟通过` |
| 6490972 | [Alice 尚无 clawback 角色时强撤](../evidence/fix-revoke/b/no-role.json) | `HostError: Error(Contract, #2000)` |
| 6490974 | [已获角色但 Alice 尚未冻结时强撤](../evidence/fix-revoke/b/not-frozen.json) | `HostError: Error(Contract, #3604)` |
| 6490974 | [两次强撤模拟被拒后的名单](../evidence/fix-revoke/b/before-freeze.json) | `[B]` |
| 6490976 | [强撤后立即调 get_mandate](../evidence/fix-revoke/b/after-revoke.json) | `None（scvVoid）` |
| 6490976 | [强撤后 is_spender](../evidence/fix-revoke/b/is-spender.json) | `false` |
| 6490976 | [确认仍冻结](../evidence/fix-revoke/b/frozen.json) | `true` |
| 6490976 | [冻结中原参数重试 B](../evidence/fix-revoke/b/retry-frozen.json) | `HostError: Error(Contract, #3601)` |
| 6490977 | [解冻后 is_frozen](../evidence/fix-revoke/b/unfrozen.json) | `false` |
| 6490978 | [解冻后原参数重试 B](../evidence/fix-revoke/b/post-revoke.json) | `HostError: Error(Contract, #3504)` |
| 6490980 | [回收临时角色后 get_existing_roles](../evidence/fix-revoke/b/roles-after.json) | `[]` |
| 6490981 | [重开前 get_mandate](../evidence/fix-revoke/b-reopen/initial.json) | `None` |
| 6490983 | [设新名单后](../evidence/fix-revoke/b-reopen/configured.json) | `[C]` |
| 6490986 | [重开后尝试付 B](../evidence/fix-revoke/b-reopen/denied.json) | `HostError: Error(Contract, #3702)` |
| 6490987 | [拒付 B 后的名单](../evidence/fix-revoke/b-reopen/after-denial.json) | `[C]` |
| 6490991 | [付 C 并普通撤权后 get_mandate](../evidence/fix-revoke/b-reopen/after-revoke.json) | `None（scvVoid）` |
| 6490992 | [普通撤权后重试 C](../evidence/fix-revoke/b-reopen/post-revoke.json) | `HostError: Error(Contract, #3504)` |

**排除冻结干扰。** 账本 6490972 的合法 B 付款针对尚余的 25,000,000 构造。核验器逐项比较了这笔模拟与两次重试的付款参数，含证明数据。冻结时先命中 `AccountFrozen`，解冻后才命中 `DelegationNotFound`。额外用相同的持久存储键在[强撤前](../evidence/fix-revoke/b/storage-before.json)读到单条名单，在[强撤后](../evidence/fix-revoke/b/storage-after.json)读到 0 条。后者表示键不存在，与写入一个空向量的行为有别。

**同额反转。** [仅 B](../evidence/fix-revoke/b/result.json)和[仅 C](../evidence/fix-revoke/b-reopen/result.json)均设额 40,000,000。两笔实付各由代理单签，各有 15,000,000 的收款增量，两个审计通道一致。两次 `#3702` 前后账户承诺、委托、余额和名单不变。两轮均折回 25,000,000，出资人可用余额先后为 185,000,000 和 170,000,000。两轮超出余量 1 单位的尝试均在 SDK 本地报 `transfer amount exceeds the allowance`，撤权后取见证报 `DelegationNotFoundError`，均未进入 RPC 拒绝计数。

**空状态重放。** 从部署账本开始[重放事件](../evidence/fix-revoke/replay/events.json)，[核对 2 个授额和 2 个代理付款事件](../evidence/fix-revoke/replay/clean.json)。终态为出资人 170,000,000 + B 15,000,000 + C 15,000,000 + 代理 0 = SAC 池 200,000,000。出资人已解冻，无有效委托、无名单、无临时角色。[离线付款对账](../evidence/fix-revoke/replay/reconciliation.json)按[两笔付款的账本、序号及资产映射](../evidence/fix-revoke/replay/payment-map.json)复核，合计 30,000,000，重复、撤回和待确认均为 0。此项只核对导出记录。工具 `web3-event-reconciliation` 0.4.21 的 [JSONL 输入](../evidence/fix-revoke/replay/payments.jsonl) SHA-256 为 `3f55f68fe7e2d22fbb2887ec96808b895fc070bd1e27558a08170204a39a6a7f`，引擎 SHA-256 为 `e55ac52a932b43ddf99890f085eb030bf9bd0976c701de744beb092caa0b349c`。

## 5. 复验与未验证项

在项目根目录使用既有 SDK 环境即可[离线复验](../evidence/fix-revoke/verify-offline.log)。下面只读本轮证据，不加载签名身份。末行加 `--live` 可再次查询 Testnet，受节点保留窗口和网络重置影响。

```bash
source .b2-testnet/rescue-env.sh
export RESCUE_OUT="$PWD/evidence/fix-revoke" RESCUE_HOME="$BLINDCAP_RUNTIME/readonly"
node --import "$BLINDCAP_RUNTIME/sdk/sdk-loader.mjs" "$RESCUE_OUT/scenario/verify.mjs"
```

- 旧实例未升级或迁移。原视频、演示页、仓库顶层 README 和 `scripts/testnet.sh verify` 默认回放仍指向抢修轮，不能作为本次强撤的证据。新稿和报告使用本轮目录。
- 本次 Testnet 仅跑关键两轮。显式空名单、手动清理、其他配对隔离、无委托强撤及容量边界有本地覆盖，本轮未在链上逐项重跑。拒绝均止于 SDK 或模拟，未测失败交易上链。
- 本地原生和 Wasm 用测试验证器。Testnet 使用原绑定验证器。金额来自测试审计和钱包重放，公开材料无法独立解密。未验证真实采购效果、生产安全性或形式化隐私保证。
- 未触及主网、Orbit 仓或已提交 BUIDL。未提交 Git、推送或发布。原暂存区保持不变，修复保留在工作树。

## SEAT 总结

**做了什么**　只在 BlindCap 强撤成功后清理目标配对名单，修正旧预期，补 4 个回归场景，重新构建和部署，完成原账户活态复测。

**判了什么**　名单残留已修复。普通撤权、显式空名单、手工清理和重新授额的规则保持不变。强撤仍要求冻结与角色授权。

**证据**　[强撤回执](../evidence/fix-revoke/rpc/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c.json)显示同笔删除两项存储。账本 6490976 读回 `None`，解冻后 B 模拟返回 `#3504`，重开后 B 模拟返回 `#3702`，C 实付成功。原生和 Wasm 各 40/40，全仓 2,161/2,161。

**教训**　两个撤权入口会发出同名事件。回归应分别核对调用方法、删除的存储键和解冻后使用相同参数的重试结果，才能区分冻结拦截、授权消失和名单拒付。
