# BlindCap 修复版提交文案同步记录

## 逐文件改动

| 文件 | 改了哪几段 | 为什么 |
| --- | --- | --- |
| [BUIDL-FINAL.md](BUIDL-FINAL.md) | 开头用算力采购说明先设供应商名单再授额的顺序。新增 [Where the token enforces the list](BUIDL-FINAL.md#where-the-token-enforces-the-list)，对照 Stellar 合约账户指南。Testnet 段保留同额换名单、冻结、强撤、解冻重试和普通撤权，金额及错误以对照结果和原件链接呈现。 | 说清采购团队在哪一步设限，区分已有账户规则与代币在付款时执行的配对检查。两条撤权路径均有同笔清理证据，不主张全网首创。 |
| [BUIDL-FINAL.md](BUIDL-FINAL.md#check-the-evidence) | 在 Check the evidence 加公开仓、`cd repo`、两条 Cargo 命令、修复报告和证据入口。分别写本地原生、发布 Wasm、全仓结果，分开实发与模拟。Trust and limits 补明无试点、无商户及旧片和只读页的部署范围。保留 Review appendix。 | 正文使用完整链接，便于仓库公开后从赛事页直达测试与回执，也让评委能区分模拟、链上交易及隐私边界。 |
| [OFFICIAL-STANDARD-CHECK.md](OFFICIAL-STANDARD-CHECK.md) | 新建中文规则表，逐项列原文、证据、缺口和英文稿位置。分项自评对照 [GAP-CHECK](GAP-CHECK.md#换回赛事计分表)，末节核对既往记录。 | 分清提交条件、评分与领奖流程。暂留 82/100，待公开仓可独立复跑后仅 Working product 有依据从 27/30 调到 28/30，合计 83/100。其余三项维持原判。 |
| [VIDEO-NOTES.md](VIDEO-NOTES.md#部署对照注记) | 仅在标题下插入部署对照注记，列新旧 ID、部署账本、Wasm 大小和六处片内时间，补明全片未演示强撤，指向[修复报告](../FIX-REVOKE-REPORT.md)。原文所引 README 章节已更名，注记补充当前的[复验](../../repo/README.md#verify-the-fixed-deployment)和[旧轮回放](../../repo/README.md#earlier-deployment-superseded)入口。 | 保留录像当时的原始记录，防止把旧回执、测试结果或普通撤权当成修复版强撤证据。 |
| [PUBLIC-REPO-README.md](../PUBLIC-REPO-README.md) | 新建英文根 README 稿，覆盖使用场景、部署与 Wasm、How to run、修复版只读复验、目录、局限和 [MIT 许可](../../repo/LICENSE)。链接按放在公开仓根目录的 `README.md` 解析。 | 让评委从全新克隆开始操作，避免依赖报告中的本机环境文件或误用默认的旧轮回放。 |
| [SYNC-NOTE.md](SYNC-NOTE.md) | 记录五份文件的编辑范围、理由和核对结果。 | 标出历史材料与现稿的差异，便于发布前复查。 |

## 核对结果与边界

- 附录与当前源码一致。[强撤入口](../../repo/examples/confidential/blindcap-token/src/contract.rs#L123-L128)为 L123–L128，[付款校验及普通撤权](../../repo/examples/confidential/blindcap-token/src/mandate.rs#L86-L115)为 L86–L115，[回归例](../../repo/examples/confidential/blindcap-token/src/test/mandates.rs#L164-L281)为 L164–L281。正文未出现旧合约 ID 或旧账本号。
- 用已安装的 SDK 离线运行[修复轮复验器](../../evidence/fix-revoke/scenario/verify.mjs)，输出与[归档日志](../../evidence/fix-revoke/verify-offline.log)逐字节一致。测试数取自[测试摘要](../../evidence/fix-revoke/local/test-summary.json)及原生日志、发布 Wasm 日志和全仓日志。本轮未重跑 Cargo 或发起链上交易。
- [原校验清单](../../evidence/fix-revoke/SHA256SUMS)收录了同步前的 `BUIDL-FINAL.md`。全表比对仅此文案的摘要变化，`evidence/fix-revoke/` 下纳入清单的原件全部匹配。未改清单。去掉顶部新增注记后，视频说明与原文件逐字节一致，`GAP-CHECK.md` 的摘要也未变化。
- 规则短引按项目留存的同版官方原文核对。仓库链接按拟发布目录检查，公开克隆与截止时快照仍待核实。本轮只编辑上述文案，未运行 Git 命令，未暂存、提交或推送。
