# BlindCap · 冲第一自查

**结论｜本地成品待审。** 最值得评委先看的，是同一代币、同一买方、同一代理、相同额度和付款金额下，换名单后结果反转。最影响冲第一的缺口是**还没有独立采购方验证这条规则解决了日常付款问题**。下一个是当前评委无法从公开入口独立复跑。后者按本轮要求保留，前者需要真实用户证据。不能用测试规模或剪辑质量代替这两项。

- **先复判核心主张。** [视频](demo.mp4) 00:53 看 C 的存档模拟，01:09 看 B 的单签成功，01:50 换名单，02:02 看 C 的成功回执。再从[只读页](../../repo/demo/index.html)打开两组原件。两次 `#3702` 都没有广播。
- **再判断可参赛性。** 目标是前十为底线、奔前五、冲第一。本地质量估计 **82/100**，没有本届分数分布和入围线，无法据此承诺名次。按[赛事要求的公开资料](https://web3voyager.com/event/stellar-hacks-full-orbit)，公开源码和运行说明属于参评前提。本件未发布、未提交，无实际参赛得分。截止沿用任务书的 2026-12-30 04:00 北京时间，即 2026-12-29 20:00 UTC。

## 五维复核

每项满分 10。6 分意味着有可用原型，8 分意味着关键路径可复查，10 分要求外部人员能独立验证该项主张并覆盖主要反例。这是内部诊断，各项不相加。

| 维度 | 现分 | 已补齐、有据可查 | 仍差什么，为什么本轮不能算已补 |
| --- | ---: | --- | --- |
| 创新性 | **8.0** | [合约钩子](../../repo/examples/confidential/blindcap-token/src/mandate.rs#L86-L98)在原全局准入之后按出资人与代理配对校验。反转对照排除了「C 天生不能收款」。[换出资人及换代理](../../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L97-L115)各有隔离测试。 | [Stellar 合约账户指南](https://developers.stellar.org/docs/build/guides/contract-accounts)已涵盖支出上限和白名单。能主张的增量是把配对名单嵌进这款保密代币的委托付款路径，并接上撤权清理。未证明全网首创。更换出资人或代理的隔离性只在本地测过。 |
| 完成度 | **8.5** | [抢修报告第 2 节](../RESCUE-REPORT.md#L38-L70)覆盖部署、准入、无名单对照、显式清除、普通撤权、重开、边界、空状态重放。录像再次调用指定实例的 `get_mandate`，[账本 6488591 读到 `None`（未配置名单）](VIDEO-SOURCES/mandate-now.json)。 | 用户侧仍靠脚本操作，网页只能回放。没有钱包签名界面、真实采购系统接入或第二个独立部署。强制撤权留下名单，须由出资人清除或覆盖。改这些行为需要另改实现和重新验证。 |
| ↳ 修复注记 | **已修复** | 新合约在 Testnet 账本 **6490976** 执行强制撤权，同笔移除该配对的名单和委托。同一账本上 `get_mandate` 返回 `None`，解冻后向原收款人重试的模拟返回 `#3504`。 | 见[修复报告](../FIX-REVOKE-REPORT.md)及[撤权回执解码](../../evidence/fix-revoke/recheck/summary.json)。上行保留旧版自查结论。 |
| 实证强度 | **9.0** | [44 行交易](VIDEO-SOURCES/tx-hashes.tsv)逐行对账，另有 [32 项模拟检查](../../repo/evidence/testnet/recheck/summary.json)。[在线复查](VIDEO-SOURCES/live-readback.log)覆盖全部交易。合法对照通过，无效证明模拟返回 [`#3506`](../../repo/evidence/testnet/b/invalid-proof.json)。[重放](../../evidence/rescue/replay/clean.json)核对 11 个设额和支付事件并对平总额。 | 模拟证明当时 RPC 的执行结果。当前授权已撤销，不能据此重现原来的名单拒绝。两次拒绝均无失败交易哈希。金额由原审计者解密，外人能查事件、签名、算术，不能凭公开资料独立解密。测试网也可能重置。 |
| 展示质量 | **9.0** | [02:50.750 成片与逐章来源](VIDEO-NOTES.md)有英文配音、画内字幕、真实只读会话和原页切换。[英文稿](BUIDL-FINAL.md)直连 Horizon，附件可用 Python 标准库复查。已修正画面裁边、三处英文发音及名单容量歧义。 | 尚无独立评委盲看或外网播放实测。长地址适合暂停或在附件复制。只读查看器是录制工具，不能当成已交付的付款页面。 |
| 真实用途 | **6.5** | 目标用户为按供应商分配预算的采购团队。英文稿用采购算力作例子，能分清「能收此币」和「能收此笔委托」。[Stellar 的代理付款案例](https://stellar.org/blog/foundation-news/x402-on-stellar)也讨论了程序化购买算力，但这里没有接入该协议。 | 无采购方试点、付费客户、错误基率或节约成本数据。名单不能识别订单、价格和交付质量，同一名单内仍可能付错。仅限这款代币的代理付款，不能承诺约束代理持有的其他资产。 |

**单笔成本的证据边界。** 账本 6483044 的[代理付款记录](../../repo/evidence/testnet/resources.json)显示，交易信封为 33,380 字节，指令预算为 91,870,039，实收费用为 360,653 stroops，和[抢修报告第 66 行](../RESCUE-REPORT.md#L66)一致。单笔测试网交易无法说明生产成本或吞吐量。

## 换回赛事计分表

权重据项目留存的[规则摘录第 5 节](../../board/FACT-PACK/00-FACTS.md#L5-L10)与[赛事公开说明](https://web3voyager.com/event/stellar-hacks-full-orbit)交叉核对。[DoraHacks 规则原页](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)本轮返回人机验证。以下按评委能拿到完整本地材料估计，实证和展示只影响对应项目的可验证性。

| 计分项 | 自评 | 主要扣分依据 |
| --- | ---: | --- |
| Working product | **27 / 30** | 完成测试网闭环和当前只读复验。真实写入依赖额外运行环境、测试资金及在线验证器，演示页不能直接发起付款。 |
| Innovation | **20 / 25** | 按委托嵌入代币的检查可单独验证。原生限额、保密证明和全局合规继承上游，不能全部算新增。 |
| Market fit | **17 / 25** | 用途具体，采购方是否愿意采用专用代币、是否降低错误成本仍缺现场数据。 |
| Code quality | **18 / 20** | [工作区 2,157/2,157](../../repo/evidence/local/test-summary.json)已含 BlindCap 36/36，同组发布 Wasm 再过 36/36。本地验证器为夹具。有[回滚及续期测试](../../repo/examples/confidential/blindcap-token/src/test/mandates.rs)、锁定依赖和重编证据。SDK 安装链较长，[工具日志](../../repo/evidence/local/quality.log)仍有警告。 |
| 合计 | **82 / 100** | 最高优先级是独立试用证据。按[留存规则](../../board/FACT-PACK/00-FACTS.md#L8)同分优先看可运行产品，因而复验便利性也直接重要。 |

## 与已提交的 Orbit Receipts 对照

[项目内事实页](../../board/FACT-PACK/00-FACTS.md#L16)记录 Orbit Receipts 已提交为 [BUIDL 56742](https://dorahacks.io/buidl/56742)。提交页本次返回人机验证。下表以[项目记录的参赛账号](../../board/FACT-PACK/STEP0-BUIDL-RULES.md#L13) Darkernity 的[公开 README](https://github.com/Darkernity/orbit-receipts#readme)、[实测记录](https://github.com/Darkernity/orbit-receipts/blob/main/EVIDENCE.md#transactions)和[自查表](https://github.com/Darkernity/orbit-receipts/blob/main/SELF-CHECK.md)为可核对的版本。无法确认它们与 BUIDL v2 每个字段一致，也不判断视频是否回填或当前评审状态。本轮只查公开资料和 Testnet，没有访问 Orbit 本地目录或更改该作品。

| 评委要判断的事 | Orbit Receipts | BlindCap | 谁更有说服力 |
| --- | --- | --- | --- |
| 采购约束在哪里生效 | 付款人先锁款，按工作编号防止重复入金。放款时绑定交付文件摘要，或退款。 | 出资人先配名单再给额度。代理单签付款时，由代币检查收款人。 | **BlindCap** 更能回答代理拿到授权后能付给谁。**Orbit** 更能回答一次任务是否已经结算、接受了哪个文件。 |
| 外人能否查账 | [7 笔清单](https://github.com/Darkernity/orbit-receipts/blob/main/EVIDENCE.md#transactions)本轮逐笔向 Horizon 复查，哈希、高度和成功标志全部匹配。包括 [1 XLM 放款](https://horizon-testnet.stellar.org/transactions/62d8f7682bfdf08e284783bee35218364f36439be5ec02da5d04be1441762663)与 [0.25 XLM 退款](https://horizon-testnet.stellar.org/transactions/177e24766dd4c7f7cc9da86b005c8940d0eec4f8b3dfbbe1b6992b4e98fe9327)。 | [6 笔实际代理付款](VIDEO-SOURCES/tx-hashes.tsv)包含在 44 笔中。拒因、额度精确耗尽、换名单、坏证明和撤权均有分层证据。 | **BlindCap** 的策略对照更强。**Orbit** 的公开金额和终态更易独立核实。总笔数包含不同的准备步骤，不据数量判胜。 |
| 看完能否立即复验 | [评委入口](https://github.com/Darkernity/orbit-receipts#for-judges-verify-in-60-seconds)有公开回放和一条只读验证命令。其[自查表](https://github.com/Darkernity/orbit-receipts/blob/main/SELF-CHECK.md)列 22 个合约测试和 5 个脚本测试，本轮未重跑。 | 成片逐段指向证据，轻量附件免 SDK。完整签名验证仍需安装锁定 SDK。没有公开仓或托管链接。 | **Orbit** 在公开可达性、首次复跑上领先。BlindCap 本轮缩短了从故事到原始回执的路径，无法替代发布。 |
| 离真实场景还有多远 | 用示例用量报表串起付款、验收和退款。付款人仍可在放款前单方退款，摘要不评价质量。 | 双供应商同额决策明确，供应商可在未获具体订单授权时收款的问题只解决到地址级。出资人可单方撤权。 | **Orbit** 有完整的示例交付物。**BlindCap** 可直接展示委托边界变化。两者都缺真实用户成效，不能合并为同一套已交付的采购系统。 |

## 本轮自查闭环

| 原缺口 | 已执行的补验 | 复判 |
| --- | --- | --- |
| 旧稿仍写零交易、未部署 | 对[报告逐笔表](../RESCUE-REPORT.md#L72-L121)、TSV、原 RPC、第二次读回和仓内副本核对哈希、账本及终态。英文稿全部 9 个 Horizon 链接实取通过。 | 已补。旧稿仅作历史材料，不进入新稿。 |
| 可能把模拟、本地拒绝写成链上失败 | 逐个确认 [C 模拟](VIDEO-SOURCES/archive-b-denied.json) 6483041、[B 模拟](VIDEO-SOURCES/archive-b-reopen-denied.json) 6483053 和[撤权复试](VIDEO-SOURCES/archive-b-post-revoke.json)的层级。超一单位只在 SDK 被拒，精确付款有[成功回执](VIDEO-SOURCES/boundary-pay_exact.json)。 | 已补。两次 `#3702`、`#3504` 及 `#3506` 对照都不算失败交易。 |
| 验证门槛高、画面可能误导 | 检查[两种名单 × 六种窗口宽度](VIDEO-SOURCES/demo-check.log)，逐一核对每个状态的九个链接、收款人和账本高度。成片 4,098 帧完整解码，试听全部旁白、抽看转场。附件离线与联网模式均跑通。 | 已补。七张上镜回执可在本目录运行 `python3 VIDEO-SOURCES/verify.py --live` 复查，去掉 `--live` 可离线核对。签名用[仓内脚本](../../repo/scripts/verify.mjs)独立验证。 |
| 夸大隐私、测试数或业务范围 | 区分[审计者披露](VIDEO-SOURCES/disclosed-values.json)与[公开事件](../../repo/evidence/testnet/replay/events.json)。区分工作区、合约和同组 Wasm 测试。五地址边界轮只测了排第五的 B 实收。 | 已补。non-ZK 验证器没有形式化金额隐藏保证。暂停、笔数、冷却、托管、争议裁决和通道结算均未计入。 |

**仍然开放的事项。** 如后续做试点，应由独立买方带两家已准入供应商，先明确哪一家属于这笔预算，再让代理尝试错误收款、正确收款及撤权重试。记录误放、误拒、人工确认次数和首次完成时间，与买方现有流程比较。这是验证方案，当前没有试点结果。更强的隐私和生产安全需要额外设计或审计。强制撤权后自动清理名单需要修改合约并复测。

> **修复注记 · 已修复**　上段末项已完成合约修复和 Testnet 复测。新名单只含 C，B 模拟被拒，C 收款成功。详见[修复报告](../FIX-REVOKE-REPORT.md)。其他开放事项维持原判。

**停止位置。** [抢修报告](../RESCUE-REPORT.md#L180)保留原时间门已过的事实。[计划公开的仓库](../../repo/README.md)仍在本地。本轮复核已有 Rust 测试日志及清单，没有重跑 Rust 工作区、另做部署或发送交易。原有暂存状态保留，未新建提交、推送、发布视频或发送 BUIDL。目录内原有 `run.log` 是工作日志，不属于待发布材料。
