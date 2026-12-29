# BlindCap · Stellar Hacks: Full Orbit 官方标准对照

依据 [DoraHacks 官方规则](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)（Last updated December 9, 2026）和[赛事详情页](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail)。下表按协调者核定的现行条款整理，英文短引与项目留存的同版原文核对。§5 的分值来自规则，评分问句来自详情页 Judging。

**2026-12-29 自评 83/100。** [公开仓](https://github.com/Darkernity/blindcap)的独立克隆复跑已通过。按[复跑记录](#公开仓独立复跑)将 Working product 从 27/30 调至 28/30，其余三项维持原分。与 [GAP-CHECK 计分表](GAP-CHECK.md#换回赛事计分表)一致。分数仅供自查。实际得分由评委决定。

[修复版合约](../../evidence/fix-revoke/02-deploy/binding.json)为 `CCQ3CQBOPGDSUFBDKFTOCHCOKUR2W3QNSOO7VO74BOD4YMWGTIC66A56`，部署账本 **6490946**。[发布 Wasm](../../evidence/fix-revoke/local/blindcap_token.wasm) 共 **67,649 字节**，SHA-256 为 `f2e9a8c947fde68a7920936b33688b55a046d55e6fb83238de413b079668bee8`。修复轮、跨合约测试和脚本演示分别计数。

## 提交与计分范围

| 规则条目及原文关键句 | 我方证据 | 缺口 | BUIDL-FINAL 对应段落 |
| --- | --- | --- | --- |
| §4.2 公开源码 “a public source code repository” | [公开仓 ddb173e9](https://github.com/Darkernity/blindcap/tree/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75)、[工作区源码](../../repo/)、[根 README](../../README.md) 和 [MIT 许可](../../repo/LICENSE)。 | 已匿名克隆并按该版本说明复跑。最终快照另见 §4.3。 | [Check the evidence](BUIDL-FINAL.md#check-the-evidence) 中的克隆入口。 |
| §4.2 运行网络 “something that runs on Stellar testnet or mainnet” | Stellar Testnet [实发清单](../../evidence/fix-revoke/tx-hashes.tsv)覆盖账本 6490944–6490991，23 笔全部成功。 | 已有 Testnet 实发证据。历史在线查询受节点保留期及网络重置影响。 | [Watch the payee change on Stellar Testnet](BUIDL-FINAL.md#watch-the-payee-change-on-stellar-testnet) 的付款对照表。 |
| §4.2 链上标识 “with contract IDs or transaction hashes” | [合约绑定](../../evidence/fix-revoke/02-deploy/binding.json)列出完整 ID、Wasm 摘要和[部署交易](https://horizon-testnet.stellar.org/transactions/ca82390ace363b1d54d22163d06b08a3bc84a875af8fdfc33158448c5a606d4d)。[强撤交易](https://horizon-testnet.stellar.org/transactions/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c)可独立定位。 | [视频第 9–10 章](VIDEO-NOTES.md#逐章来源)与修复版回执均指向强撤账本 6490976。 | [Testnet 部署栏](BUIDL-FINAL.md#watch-the-payee-change-on-stellar-testnet)和[付款间的强撤步骤](BUIDL-FINAL.md#what-happened-between-the-two-payments)。 |
| §4.2 运行入口 “clear run instructions or a live link” | [演示页](https://darkernity.github.io/blindcap/)提供实录与实时 `get_mandate`。在仓根用 `node scripts/demo.mjs --verify` 无密钥复验。按[脚本指南](../../scripts/DEMO.md)配置后，`node scripts/demo.mjs` 在独立实例实发。另见 [Rust 测试](../../README.md#how-to-run)和[修复轮复验](../../README.md#run-the-read-only-verifier)。 | 两种脚本模式均已实测。页面只做展示和无签名查询。实发须在本地 CLI 配好四个有余额的 Testnet 身份。 | [Check the evidence](BUIDL-FINAL.md#check-the-evidence) 和 [Trust and limits](BUIDL-FINAL.md#trust-and-limits)。 |
| §4.2 视频 “A demo video is optional.” | [重录成片](demo-final.mp4)长 02:58.625，含 20 章。[01:04.250–01:55.958](VIDEO-NOTES.md#修复版实录) 从冻结、强撤、同账本读回到解冻重试和临时角色回收，逐章复核通过。 | 选交视频已覆盖强撤。超额与精确付清边界未在修复轮 Testnet 重跑，片中未列入。 | [Trust and limits](BUIDL-FINAL.md#trust-and-limits) 的视频段和 Review appendix。 |
| §4.3 计分期 “Only work done during the submission period is scored.” | 提交期为 2026 年 12 月 14–29 日。[上游与本项目差异](../../repo/examples/confidential/blindcap-token/README.md#diff-against-openzeppelin-v080)、[修复补丁](../../evidence/fix-revoke/local/blindcap.patch)和[部署记录](../FIX-REVOKE-REPORT.md)可区分上游基础与赛期工作。 | 上游已有的额度、合规和保密机制不计入本项目增量。部署时间只能佐证此次部署。 | [Where the token enforces the list](BUIDL-FINAL.md#where-the-token-enforces-the-list) 标明继承关系和新增行为。 |
| §4.3 截止快照 “Your repository as it stood at the deadline is what gets judged.” | [修复版 ddb173e9](https://github.com/Darkernity/blindcap/tree/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75)与[新增演示的 ed513dfe](https://github.com/Darkernity/blindcap/tree/ed513dfe00a8edcbc53882d867b3fc67e962a794)均有公开克隆记录。 | 这两次复跑只证明对应提交可用。终稿的公开读回与截止时仓库状态仍待确认。 | [Check the evidence](BUIDL-FINAL.md#check-the-evidence) 给出复验入口。 |
| §4.5 获奖上限 “Each project can win only one prize.” | [BlindCap 稿](BUIDL-FINAL.md)和[对应部署](../../evidence/fix-revoke/02-deploy/binding.json)只列本项目的成果。 | 每个项目最多一奖，实际授奖由主办方决定。 | 全文仅涉及 BlindCap。奖项上限无需写入产品说明。 |

## 评委复核与评分

| 规则条目及原文关键句 | 我方证据 | 缺口 | BUIDL-FINAL 对应段落 |
| --- | --- | --- | --- |
| §5 复跑 “clone, build and run submissions, check on-chain references” | [独立复跑记录](#公开仓独立复跑)对照[本地测试摘要](../../evidence/fix-revoke/local/test-summary.json)、[链上代码读回](../../evidence/fix-revoke/02-deploy/wasm-readback.json)和 [Horizon 索引](../../evidence/fix-revoke/recheck/direct-links.json)。 | 公开克隆复跑已通过。该次复跑核对了发布 Wasm 字节，未重编或重跑 Wasm 测试。 | [Check the evidence](BUIDL-FINAL.md#check-the-evidence) 及 Review appendix 的 Code on Testnet、Independent review 行。 |
| §5 Working product · 30 分 “Does it build, run and do what your README says?” | [仅 B](../../evidence/fix-revoke/b/result.json)与[仅 C](../../evidence/fix-revoke/b-reopen/result.json)两轮结果反转，[撤权解码](../../evidence/fix-revoke/recheck/summary.json)可检查委托与名单同笔删除。 | 脚本冷启动在新实例实发 17/17 成功。页面不能签名。重新实发仍需本地环境、测试币及在线验证器。 | [Testnet 对照表](BUIDL-FINAL.md#watch-the-payee-change-on-stellar-testnet)和[撤权、解冻与重开](BUIDL-FINAL.md#what-happened-between-the-two-payments)。 |
| §5 Innovation · 25 分 “Is this new for Stellar, or a real twist on a known idea?” | [16 行对照矩阵](../../docs/INNOVATION-MATRIX.md)区分账户规则、上游能力、本项目的[付款钩子](../../repo/examples/confidential/blindcap-token/src/mandate.rs#L86-L115)和[强撤清理](../../repo/examples/confidential/blindcap-token/src/contract.rs#L123-L128)。[Settlement 交易解码](../../evidence/interop/recheck/summary.json)可核对合约作为 spender 的实付。 | 仅验证一份结算合约、一个操作员与链下证明。无法证明全网首创。 | [Where the token enforces the list](BUIDL-FINAL.md#where-the-token-enforces-the-list)。 |
| §5 Market fit · 25 分 “Who is it for, and would they actually use it?” | [17 条一手资料](../../docs/MARKET-EVIDENCE.md)中，E2 区分候选机构与具体委任，E15 说明额度本身没有目的地名单。E13 与 E18 分别涉及收款地址核对和审计可见性。 | 没有一条能证明买家愿意采用 BlindCap。无采购方试点、无商户参与，缺采用意愿和实际减少误付的证据。 | [采购示例](BUIDL-FINAL.md#an-approved-supplier-can-still-be-the-wrong-one)、[Who can receive the payment?](BUIDL-FINAL.md#who-can-receive-the-payment) 和 [Trust and limits](BUIDL-FINAL.md#trust-and-limits)。 |
| §5 Code quality · 20 分 “Would another developer trust it and build on it?” | [回归用例](../../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L164-L281)、[旧实现反例](../../evidence/fix-revoke/local/regression-before-fix.log)、[分组结果](../../evidence/fix-revoke/local/test-summary.json)及[重编日志](../../evidence/fix-revoke/local/rebuild.log)。 | 本地验证器为测试替身，SDK 安装步骤较多，[工具日志](../../evidence/fix-revoke/local/quality.log)仍有警告。 | [Check the evidence](BUIDL-FINAL.md#check-the-evidence) 的本地测试段及 Review appendix 源码行。 |
| §5 可核实性 “Claims the judges can't confirm count as not done.” | [交易索引](../../evidence/fix-revoke/tx-hashes.tsv)对应 23 笔实发。[复核汇总](../../evidence/fix-revoke/recheck/summary.json)的 `checks` 另列 23 项未签名模拟与只读检查，含 8 项预期拒绝。 | 未广播的拒绝没有失败交易哈希。金额独立解密需要审计密钥，non-ZK 验证器无形式化金额隐藏保证。 | [Check the evidence](BUIDL-FINAL.md#check-the-evidence) 区分实发与模拟，[Trust and limits](BUIDL-FINAL.md#trust-and-limits) 说明隐私边界。 |
| §5 同分 “Ties go to the higher Working product score.” | [根 README 运行入口](../../README.md#how-to-run)和[修复轮只读复验器](../../evidence/fix-revoke/scenario/verify.mjs)可直接检查产品行为。 | 同分先看 Working product。无评委实际得分，不能推断排名。 | [Check the evidence](BUIDL-FINAL.md#check-the-evidence) 便于优先复跑，正文不作名次预测。 |

## 奖金与获奖后核验

| 规则条目及原文关键句 | 我方证据或流程依据 | 缺口 | BUIDL-FINAL 对应段落 |
| --- | --- | --- | --- |
| §6 奖池 “The total prize pool is $10,000” | [官方规则 §6](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)与[详情奖金表](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail)一致。第 1–5 名依次为 `$3,000`、`$2,000`、`$1,250`、`$1,000`、`$750`，第 6–10 名各 `$400`，合计 `$10,000`。 | 仅记录奖池分配，无获奖结论。 | 不适用，正文不列奖金。 |
| §6 发放对象 “Prizes are awarded per project, not per person.” “A winning project's full prize goes to its payee” | [官方规则 §6](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)规定按项目全额付给该项目指定的收款人（payee）。 | 获奖后才涉及指定收款人。本轮无收款人核验或付款凭据。 | 不适用，演示中的供应商地址与领奖收款人无关。 |
| §7 身份与税表 “The payee must pass identity verification through Didit” “Payment details and tax forms.” | [官方规则 §7](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)要求 payee 通过 Didit、确认团队资格、提供本人控制的 Stellar 地址，并按要求提交 W-9 或 W-8BEN。 | 仅核对流程。当前材料不证明任何人已通过核验或交表。 | 不适用，产品正文不含身份与税务材料。 |
| §7 时限 “Steps 3 to 5 must be completed within 14 days of notice.” | [官方规则 §7 的 Deadline 条款](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)规定上述核验与材料须在收到通知后 **14 天内**完成。 | 尚无获奖通知可据以起算，不能从提交截止日推算。 | 不适用，属于获奖后流程。 |

## 公开仓独立复跑

2026-12-29，`NEON-CLONE-RESULT.md` 第 1–4 节记录了匿名克隆 [ddb173e9](https://github.com/Darkernity/blindcap/tree/ddb173e9f8b8a9adee26e60ffd6a5e9a308cef75) 后按当时的根 README 独立复跑的结果。

- 主机最初缺少 C 链接器。按 README 补齐前置条件后，`cargo test -p blindcap-token` 原生 **40/40**，`cargo test --workspace` 全仓 **2,161/2,161**，已含原生组。用例名称和分组均与[修复轮记录](../../evidence/fix-revoke/local/test-summary.json)一致。[发布 Wasm 同组 40/40](../../evidence/fix-revoke/local/release-wasm.log)来自修复轮本地 Soroban 主机。
- 只读复验器的离线和 `--live` 输出分别与[离线日志](../../evidence/fix-revoke/verify-offline.log)和[在线日志](../../evidence/fix-revoke/verify-live.log)逐字节一致。RPC 与 Horizon 对上 23 笔实发，另核 23 项归档模拟与只读检查。按[原清单](../../evidence/fix-revoke/SHA256SUMS)筛选 `evidence/fix-revoke/` 内的条目，**287/287** 项 SHA-256 校验通过。目录外的历史文案不在分母内。

另据 `NEON-DEMO-TEST.md` 第 1–3 节，公开仓 [ed513dfe](https://github.com/Darkernity/blindcap/tree/ed513dfe00a8edcbc53882d867b3fc67e962a794) 的 `--verify` 零配置核对了[页面存档的 17 笔](../../docs/record/tx-hashes.tsv)（6500246–6500271）。按指南准备四个测试身份后，冷启动在[另一实例](https://horizon-testnet.stellar.org/transactions/c18becf107d764fe85dd87b41ca3c1352dc55d9f9c8eacc24d00f1a87e0dd09d)完成 **17/17** 笔实发（6500564–6500589）。两次各自计数，均不并入修复轮。

## 分项自评变化

本次只按独立复跑结果上调 Working product 一分。[历史自评](https://github.com/Darkernity/blindcap/blob/ed513dfe00a8edcbc53882d867b3fc67e962a794/outputs/TOPTIER/GAP-CHECK.md#换回赛事计分表)与[本轮计分表](GAP-CHECK.md#换回赛事计分表)可分别核对。

| 维度 | 复跑前自评 | 2026-12-29 当前自评 |
| --- | ---: | ---: |
| Working product | 27/30 | **28/30** |
| Innovation | 20/25 | 20/25 |
| Market fit | 17/25 | 17/25 |
| Code quality | 18/20 | 18/20 |
| **合计** | **82/100** | **83/100** |

### Working product

- **现有证据**　账本 6490976 的[强撤回执](../../evidence/fix-revoke/rpc/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c.json)同笔删除 `Delegation` 和 `MandatePolicy`。[同账本读回](../../evidence/fix-revoke/b/after-revoke.json)为 `None`，[持久键查询](../../evidence/fix-revoke/b/storage-after.json)为 `entries: []`。解冻后[原参数重试](../../evidence/fix-revoke/b/post-revoke.json)仍因委托不存在被拒，重开后只有 C 可收款。
- **缺口**　[一键脚本](../../scripts/DEMO.md)由 CLI 本地签名。网页可查回执和实时名单，不能连接钱包或发起付款。测试网和在线验证器须可用。
- **自评变化**　27/30 → **28/30**。[公开仓独立复跑](#公开仓独立复跑)补齐外部复验。新视频和新实例脚本进一步展示强撤，不重复加分。

### Innovation

- **现有证据**　[付款钩子](../../repo/examples/confidential/blindcap-token/src/mandate.rs#L86-L115)在原合规检查后按 `(owner, spender)` 查收款人。[撤权解码](../../evidence/fix-revoke/recheck/summary.json)显示普通和强制两条路径各自在同一笔交易中清除配对名单与委托。
- **缺口**　账户级限额和白名单已有先例，原生额度、保密证明与全局准入继承上游。跨出资人或代理的隔离仍以[本地用例](../../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L80-L113)为据。
- **互操作**　[独立的 Settlement 合约](../../repo/examples/blindcap-settlement/src/lib.rs#L22-L51)以自身为 spender，单一操作员提交链下证明，经名单路径在账本 6500187 实付 B。[9 笔实发](../../evidence/interop/tx-hashes.tsv)全部成功（6500153–6500195）。后续 [B 通过](../../evidence/interop/simulations/control-b.json)、[C 被拒 #3702](../../evidence/interop/simulations/denied-c.json)均为未签名、未广播的 RPC 模拟。
- **自评变化**　维持 20/25。互操作实证补足了合约调用场景，未验证任意结算系统或自动执行。

### Market fit

- **现有证据**　采购团队可在批准预算时指定供应商，再授权代理单签。修复轮[同额换名单对照](../FIX-REVOKE-REPORT.md#4-模拟只读与资金复核)说明全局已准入的供应商仍可能被某笔委托排除。
- **缺口**　没有采购方试点或商户参与，无法判断是否愿意采用专用代币、能否减少误付和人工确认。名单也无法区分同一供应商的不同订单或验证交付。
- **自评变化**　维持 17/25。一手资料支持场景与控制方式，仍缺实际采用和成效证据。

### Code quality

- **现有证据**　[分组比对](../../evidence/fix-revoke/local/test-summary.json)记录旧版的本地测试基线。新增 4 例，另有 1 例改名并改断言。[旧实现运行新测试](../../evidence/fix-revoke/local/regression-before-fix.log)有 3 例按预期失败。修复后原生 40/40、发布 Wasm 同组 40/40、全仓 2,161/2,161，未见回归。全仓已含原生组。
- **缺口**　[本地测试](../../repo/examples/confidential/blindcap-token/src/test.rs)使用测试验证器。复验依赖独立 SDK 环境，工具警告仍在。[修复报告](../FIX-REVOKE-REPORT.md#5-复验与未验证项)区分了本地覆盖与 Testnet 重跑范围。
- **自评变化**　维持 18/20。旧实现能触发失败，说明测试确实能抓住残留问题。原自评已计入回归测试与可重编性，安装成本和验证器局限尚未消除，不因用例增加或仓库公开重复加分。

## 与既往记录的差异核对结论

**现行规则与既往记录无实质出入。** 对照项目留存的 `00-FACTS.md`、`STEP0-BUIDL-RULES.md`、`SPONSOR.md` 及 [GAP-CHECK](GAP-CHECK.md)，提交条件、计分期、奖项上限、评分权重、同分顺序、奖金分配与领奖要求一致。本表补明截止时仓库状态、payee 和通知后 14 天的执行口径。详情页用 “Anything” 起句，规则 §5 用 “Claims” 起句，两处对无法核实的主张处理一致。

本轮已完成公开仓独立复跑，并以[修复版视频](VIDEO-NOTES.md)及[强撤记录](../FIX-REVOKE-REPORT.md)更新展示依据。历史比较见 [GAP-CHECK 的收口说明](GAP-CHECK.md#打磨轮收口2026-12-29)。采购方验证仍缺失。
