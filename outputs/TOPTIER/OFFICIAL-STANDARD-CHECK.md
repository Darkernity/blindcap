# BlindCap · Stellar Hacks: Full Orbit 官方标准对照

依据 [DoraHacks 官方规则](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)（Last updated December 9, 2026）和[赛事详情页](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail)。下表按协调者核定的现行条款整理，英文短引与项目留存的同版原文核对。§5 的分值来自规则，评分问句来自详情页 Judging。

**当前待核的是公开可复跑性。** [公开仓地址](https://github.com/Darkernity/blindcap)已确定，修复版仍待推送。本地已能复查新部署和撤权结果，尚无从公开仓全新克隆并跑通的记录。下列自评沿用 [GAP-CHECK 的赛事计分表](GAP-CHECK.md#换回赛事计分表)，仅供内部比较。

## 提交与计分范围

| 规则条目及原文关键句 | 我方证据 | 缺口 | BUIDL-FINAL 对应段落 |
| --- | --- | --- | --- |
| §4.2 公开源码 “a public source code repository” | [公开仓](https://github.com/Darkernity/blindcap)、[工作区源码](../../repo/)、[根 README 稿](../PUBLIC-REPO-README.md)和 [MIT 许可](../../repo/LICENSE)。 | 待推送后核验匿名访问、完整源码及根 README。 | [Check the evidence](BUIDL-FINAL.md#check-the-evidence) 开头的克隆入口。 |
| §4.2 运行网络 “something that runs on Stellar testnet or mainnet” | Stellar Testnet [实发清单](../../evidence/fix-revoke/tx-hashes.tsv)覆盖账本 6490944–6490991，23 笔全部成功。 | 已有 Testnet 实发证据。历史在线查询受节点保留期及网络重置影响。 | [Watch the payee change on Stellar Testnet](BUIDL-FINAL.md#watch-the-payee-change-on-stellar-testnet) 的付款对照表。 |
| §4.2 链上标识 “with contract IDs or transaction hashes” | [合约绑定](../../evidence/fix-revoke/02-deploy/binding.json)列出完整 ID、Wasm 摘要和[部署交易](https://horizon-testnet.stellar.org/transactions/ca82390ace363b1d54d22163d06b08a3bc84a875af8fdfc33158448c5a606d4d)。[强撤交易](https://horizon-testnet.stellar.org/transactions/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c)可独立定位。 | 新部署标识齐全。视频里的合约不能用于核验本次强撤。 | [Testnet 部署栏](BUIDL-FINAL.md#watch-the-payee-change-on-stellar-testnet)和[付款间的强撤步骤](BUIDL-FINAL.md#what-happened-between-the-two-payments)。 |
| §4.2 运行入口 “clear run instructions or a live link” | [How to run](../PUBLIC-REPO-README.md#how-to-run) 在 `repo/` 内运行 `cargo test -p blindcap-token` 和 `cargo test --workspace`。[只读复验](../PUBLIC-REPO-README.md#run-the-read-only-verifier)从克隆根目录加载修复轮证据。 | 采用运行说明。只读页无法发起付款，公开仓首次安装与运行仍待实测。 | [Check the evidence](BUIDL-FINAL.md#check-the-evidence) 的命令块、报告及证据目录。 |
| §4.2 视频 “A demo video is optional.” | [部署对照注记](VIDEO-NOTES.md#部署对照注记)按片内时间列出差异。 | 旧片未演示强撤。视频为选交项，强撤以[修复报告](../FIX-REVOKE-REPORT.md)为准。 | [Trust and limits](BUIDL-FINAL.md#trust-and-limits) 末段及 Review appendix 首段。 |
| §4.3 计分期 “Only work done during the submission period is scored.” | 提交期为 2026 年 12 月 14–29 日。[上游与本项目差异](../../repo/examples/confidential/blindcap-token/README.md#diff-against-openzeppelin-v080)、[修复补丁](../../evidence/fix-revoke/local/blindcap.patch)和[部署记录](../FIX-REVOKE-REPORT.md)可区分上游基础与赛期工作。 | 上游已有的额度、合规和保密机制不计入本项目增量。部署时间只能佐证此次部署。 | [Where the token enforces the list](BUIDL-FINAL.md#where-the-token-enforces-the-list) 标明继承关系和新增行为。 |
| §4.3 截止快照 “Your repository as it stood at the deadline is what gets judged.” | [拟发布仓库](https://github.com/Darkernity/blindcap)、[修复报告](../FIX-REVOKE-REPORT.md)及[测试摘要](../../evidence/fix-revoke/local/test-summary.json)。 | 尚无法确认截止时的公开快照是否包含修复版源码、Wasm 和完整证据。 | [Check the evidence](BUIDL-FINAL.md#check-the-evidence) 给出目标路径，正文未宣称已完成发布。 |
| §4.5 获奖上限 “Each project can win only one prize.” | [BlindCap 稿](BUIDL-FINAL.md)和[对应部署](../../evidence/fix-revoke/02-deploy/binding.json)只列本项目的成果。 | 每个项目最多一奖，实际授奖由主办方决定。 | 全文仅涉及 BlindCap。奖项上限无需写入产品说明。 |

## 评委复核与评分

| 规则条目及原文关键句 | 我方证据 | 缺口 | BUIDL-FINAL 对应段落 |
| --- | --- | --- | --- |
| §5 复跑 “clone, build and run submissions, check on-chain references” | [运行说明](../PUBLIC-REPO-README.md#how-to-run)、[重编日志](../../evidence/fix-revoke/local/rebuild.log)、[链上代码读回](../../evidence/fix-revoke/02-deploy/wasm-readback.json)和 [Horizon 逐笔索引](../../evidence/fix-revoke/recheck/direct-links.json)。 | 本地重编和归档读回已记录，尚缺公开克隆复跑。 | [Check the evidence](BUIDL-FINAL.md#check-the-evidence) 及 Review appendix 的 Code on Testnet、Independent review 行。 |
| §5 Working product · 30 分 “Does it build, run and do what your README says?” | [仅 B](../../evidence/fix-revoke/b/result.json)与[仅 C](../../evidence/fix-revoke/b-reopen/result.json)两轮结果反转，[撤权解码](../../evidence/fix-revoke/recheck/summary.json)可检查委托与名单同笔删除。 | 页面只读，重新签发付款还需要运行环境、测试资金及在线验证器。 | [Testnet 对照表](BUIDL-FINAL.md#watch-the-payee-change-on-stellar-testnet)和[撤权、解冻与重开](BUIDL-FINAL.md#what-happened-between-the-two-payments)。 |
| §5 Innovation · 25 分 “Is this new for Stellar, or a real twist on a known idea?” | [Stellar 合约账户指南](https://developers.stellar.org/docs/build/guides/contract-accounts)已有支出上限和白名单。新增部分可查[代币付款钩子与普通撤权](../../repo/examples/confidential/blindcap-token/src/mandate.rs#L86-L115)和[强撤入口](../../repo/examples/confidential/blindcap-token/src/contract.rs#L123-L128)。 | 证据支持这款保密代币的配对设计与原子清理，无法证明全网首创。 | [Where the token enforces the list](BUIDL-FINAL.md#where-the-token-enforces-the-list)。 |
| §5 Market fit · 25 分 “Who is it for, and would they actually use it?” | [采购示例](../PUBLIC-REPO-README.md#why-restrict-the-payee)给出采购团队在授额前指定供应商的步骤。[名单外模拟](../../evidence/fix-revoke/b/denied.json)可复核地址限制。 | 无采购方试点、无商户参与，缺采用意愿和实际减少误付的证据。 | [An approved supplier can still be the wrong one](BUIDL-FINAL.md#an-approved-supplier-can-still-be-the-wrong-one) 和 [Trust and limits](BUIDL-FINAL.md#trust-and-limits) 的采购段。 |
| §5 Code quality · 20 分 “Would another developer trust it and build on it?” | [回归用例](../../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L164-L281)、[旧实现反例](../../evidence/fix-revoke/local/regression-before-fix.log)、[分组结果](../../evidence/fix-revoke/local/test-summary.json)及[重编日志](../../evidence/fix-revoke/local/rebuild.log)。 | 本地验证器为测试替身，SDK 安装步骤较多，[工具日志](../../evidence/fix-revoke/local/quality.log)仍有警告。 | [Check the evidence](BUIDL-FINAL.md#check-the-evidence) 的本地测试段及 Review appendix 源码行。 |
| §5 可核实性 “Claims the judges can't confirm count as not done.” | [交易索引](../../evidence/fix-revoke/tx-hashes.tsv)对应 23 笔实发。[复核汇总](../../evidence/fix-revoke/recheck/summary.json)的 `checks` 另列 23 项未签名模拟与只读检查，含 8 项预期拒绝。 | 未广播的拒绝没有失败交易哈希。金额独立解密需要审计密钥，non-ZK 验证器无形式化金额隐藏保证。 | [Check the evidence](BUIDL-FINAL.md#check-the-evidence) 区分实发与模拟，[Trust and limits](BUIDL-FINAL.md#trust-and-limits) 说明隐私边界。 |
| §5 同分 “Ties go to the higher Working product score.” | [根 README 运行入口](../PUBLIC-REPO-README.md#how-to-run)和[修复轮只读复验器](../../evidence/fix-revoke/scenario/verify.mjs)可直接检查产品行为。 | 同分先看 Working product。无评委实际得分，不能推断排名。 | [Check the evidence](BUIDL-FINAL.md#check-the-evidence) 便于优先复跑，正文不作名次预测。 |

## 奖金与获奖后核验

| 规则条目及原文关键句 | 我方证据或流程依据 | 缺口 | BUIDL-FINAL 对应段落 |
| --- | --- | --- | --- |
| §6 奖池 “The total prize pool is $10,000” | [官方规则 §6](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)与[详情奖金表](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail)一致。第 1–5 名依次为 `$3,000`、`$2,000`、`$1,250`、`$1,000`、`$750`，第 6–10 名各 `$400`，合计 `$10,000`。 | 仅记录奖池分配，无获奖结论。 | 不适用，正文不列奖金。 |
| §6 发放对象 “Prizes are awarded per project, not per person.” “A winning project's full prize goes to its payee” | [官方规则 §6](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)规定按项目全额付给该项目指定的收款人（payee）。 | 获奖后才涉及指定收款人。本轮无收款人核验或付款凭据。 | 不适用，演示中的供应商地址与领奖收款人无关。 |
| §7 身份与税表 “The payee must pass identity verification through Didit” “Payment details and tax forms.” | [官方规则 §7](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)要求 payee 通过 Didit、确认团队资格、提供本人控制的 Stellar 地址，并按要求提交 W-9 或 W-8BEN。 | 仅核对流程。当前材料不证明任何人已通过核验或交表。 | 不适用，产品正文不含身份与税务材料。 |
| §7 时限 “Steps 3 to 5 must be completed within 14 days of notice.” | [官方规则 §7 的 Deadline 条款](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)规定上述核验与材料须在收到通知后 **14 天内**完成。 | 尚无获奖通知可据以起算，不能从提交截止日推算。 | 不适用，属于获奖后流程。 |

## 分项自评变化

沿用旧稿按评委能拿到完整本地材料估计的口径。下表最后一列只在截止前的公开仓可匿名克隆、按 README 构建运行且能对上新部署时适用。公开链接本身不加分。

| 维度 | [GAP-CHECK 旧自评](GAP-CHECK.md#换回赛事计分表) | 修复轮暂记 | 公开复跑通过后 |
| --- | ---: | ---: | ---: |
| Working product | 27/30 | 27/30 | 28/30 |
| Innovation | 20/25 | 20/25 | 20/25 |
| Market fit | 17/25 | 17/25 | 17/25 |
| Code quality | 18/20 | 18/20 | 18/20 |
| **合计** | **82/100** | **82/100** | **83/100** |

### Working product

- **现有证据**　账本 6490976 的[强撤回执](../../evidence/fix-revoke/rpc/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c.json)同笔删除 `Delegation` 和 `MandatePolicy`。[同账本读回](../../evidence/fix-revoke/b/after-revoke.json)为 `None`，[持久键查询](../../evidence/fix-revoke/b/storage-after.json)为 `entries: []`。解冻后[原参数重试](../../evidence/fix-revoke/b/post-revoke.json)仍因委托不存在被拒，重开后只有 C 可收款。
- **缺口**　旧演示页只读，旧视频没有强撤。公开仓尚待验证能否从全新环境走通修复版复验。
- **自评变化**　暂留 27/30。强撤残留已经修复，待外部可复跑付款、撤权和重开的证据后，可上调至 28/30。实际签名流程仍依赖额外环境。

### Innovation

- **现有证据**　[付款钩子](../../repo/examples/confidential/blindcap-token/src/mandate.rs#L86-L115)在原合规检查后按 `(owner, spender)` 查收款人。[撤权解码](../../evidence/fix-revoke/recheck/summary.json)显示普通和强制两条路径各自在同一笔交易中清除配对名单与委托。
- **缺口**　账户级限额和白名单已有先例，原生额度、保密证明与全局准入继承上游。跨出资人或代理的隔离仍以[本地用例](../../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L224-L241)为据。
- **自评变化**　维持 20/25。修复使原设计在强撤时也成立。发布能让评委检查这点，没有新增可独立计分的机制。

### Market fit

- **现有证据**　采购团队可在批准预算时指定供应商，再授权代理单签。修复轮[同额换名单对照](../FIX-REVOKE-REPORT.md#4-模拟只读与资金复核)说明全局已准入的供应商仍可能被某笔委托排除。
- **缺口**　没有采购方试点或商户参与，无法判断是否愿意采用专用代币、能否减少误付和人工确认。名单也无法区分同一供应商的不同订单或验证交付。
- **自评变化**　维持 17/25。采购流程更明确，合约可复跑，仍缺真实采用和成效证据。

### Code quality

- **现有证据**　[分组比对](../../evidence/fix-revoke/local/test-summary.json)记录基线原生 36/36、全仓 2,157 例。新增 4 例，另有 1 例改名并改断言。[旧实现运行新测试](../../evidence/fix-revoke/local/regression-before-fix.log)有 3 例按预期失败。修复后原生 40/40、发布 Wasm 同组 40/40、全仓 2,161/2,161，未见回归。全仓已含原生组。
- **缺口**　[本地测试](../../repo/examples/confidential/blindcap-token/src/test.rs)使用测试验证器。复验依赖独立 SDK 环境，工具警告仍在。[修复报告](../FIX-REVOKE-REPORT.md#5-复验与未验证项)区分了本地覆盖与 Testnet 重跑范围。
- **自评变化**　维持 18/20。旧实现能触发失败，说明测试确实能抓住残留问题。原自评已计入回归测试与可重编性，安装成本和验证器局限尚未消除，不因用例增加或仓库公开重复加分。

## 与既往记录的差异核对结论

**现行规则与既往记录无实质出入。** 对照项目留存的 `00-FACTS.md`、`STEP0-BUIDL-RULES.md`、`SPONSOR.md` 及 [GAP-CHECK](GAP-CHECK.md)，提交条件、计分期、奖项上限、评分权重、同分顺序、奖金分配与领奖要求一致。本表补明截止时仓库状态、payee 和通知后 14 天的执行口径。详情页用 “Anything” 起句，规则 §5 用 “Claims” 起句，两处对无法核实的主张处理一致。

变化在项目证据。旧自查与视频保留早期部署的记录，修复版以[新部署绑定](../../evidence/fix-revoke/02-deploy/binding.json)和[强撤报告](../FIX-REVOKE-REPORT.md)为准。公开仓复跑和采购方验证仍分别列为待核与缺失。
