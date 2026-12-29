# BlindCap 修复版文案与证据索引 · 2026-12-29

[根 README](../../README.md) 提供两个入口。可先用 `node scripts/demo.mjs --verify` 无密钥在线复验[脚本实录](../../docs/record/transcript.txt)，或从[成片](demo-final.mp4)的 **01:04.250** 查看修复版强撤。两者使用相同的发布 Wasm，合约实例不同。

## 本轮同步内容

| 文件 | 本轮改动与核对依据 |
| --- | --- |
| [BUIDL-FINAL.md](BUIDL-FINAL.md) | 在采购示例后加入供应商选择、额度、收款地址与审计出处。区分合规、配对名单与证明验证的顺序，补跨合约实付及模拟对照。更新运行说明与视频指针。 |
| [OFFICIAL-STANDARD-CHECK.md](OFFICIAL-STANDARD-CHECK.md) | [独立公开克隆复跑](OFFICIAL-STANDARD-CHECK.md#公开仓独立复跑)支持 Working product 从 27/30 调至 28/30。其余三项维持 20/25、17/25 和 18/20，总自评 83/100。 |
| [GAP-CHECK.md](GAP-CHECK.md) | 保留历史段落，更新计分表并新增[打磨轮收口](GAP-CHECK.md#打磨轮收口2026-12-29)。公开入口和强撤已有实证，采购成效与独立金额解密仍有缺口。 |
| [VIDEO-NOTES.md](VIDEO-NOTES.md) 与 [demo-final.mp4](demo-final.mp4) | 采用已审的 20 章修复版。强撤交易在 01:20.500 可见，同账本读回在 01:30.200 可见。[录制材料](VIDEO-SOURCES2/)支持[两种离线核对](VIDEO-NOTES.md#如何复验)。原 `demo.mp4`、`VIDEO-SOURCES/` 与[旧版说明](https://github.com/Darkernity/blindcap/blob/ed513dfe00a8edcbc53882d867b3fc67e962a794/outputs/TOPTIER/VIDEO-NOTES.md)仅作历史记录。 |
| [README.md](../../README.md) 与 [docs/index.html](../../docs/index.html) | 根说明先列无密钥复验，再列需四个有余额的测试身份的实发命令。网页补充 Friendbot 公钥参数和[资金准备说明](../../scripts/DEMO.md#run-with-existing-testnet-accounts)，签名仍由本地 CLI 完成。 |
| [INNOVATION-MATRIX.md](../../docs/INNOVATION-MATRIX.md) | 16 行对照。第 16 行所列相对路径对应[结算合约源码](../../repo/examples/blindcap-settlement/src/lib.rs#L22-L51)、[付款事件与调用解码](../../evidence/interop/recheck/summary.json)、[B 对照](../../evidence/interop/simulations/control-b.json)和 [C 拒绝](../../evidence/interop/simulations/denied-c.json)。 |
| [MARKET-EVIDENCE.md](../../docs/MARKET-EVIDENCE.md) | 17 条一手资料按原编号保留，E8 剔除。没有一条能证明买家愿意采用 BlindCap。没有采购方试点或商户参与。 |

## 分开核对各次 Testnet 运行

| 记录 | 实发笔数与账本 | 关键证据 |
| --- | --- | --- |
| [修复轮](../../evidence/fix-revoke/tx-hashes.tsv) | 23 笔，6490944–6490991 | [部署](../../evidence/fix-revoke/02-deploy/binding.json)在 6490946。强撤 6490976 与普通撤权 6490991 [各自同笔删除委托和名单](../../evidence/fix-revoke/recheck/summary.json)。 |
| [独立结算合约](../../evidence/interop/tx-hashes.tsv) | 9 笔，6500153–6500195 | 单一操作员提交链下证明，Settlement 作为 spender 在 6500187 实付 B。后续 B 通过与 C 被拒 `#3702` 均为未签名模拟。写入名单后[首次读数](../../evidence/interop/reads/listed-initial/state.json)在 6500173，[复验器采用的复读](../../evidence/interop/reads/listed/state.json)在 6500181，两次余额与全部七项存储指纹一致。 |
| [网页实录](../../docs/record/tx-hashes.tsv) | 17 笔，6500246–6500271 | 此次[强撤后读回](../../docs/record/checks/after-revoke.json)在 6500267。网页实时查询只反映查询当时的状态。 |
| [公开克隆冷启动](OFFICIAL-STANDARD-CHECK.md#公开仓独立复跑) | 17 笔，6500564–6500589 | [另建实例](https://horizon-testnet.stellar.org/transactions/c18becf107d764fe85dd87b41ca3c1352dc55d9f9c8eacc24d00f1a87e0dd09d)后完成脚本全程。[强撤交易](https://horizon-testnet.stellar.org/transactions/69544b72af68c7f5b5f4ed648ad126fc2f311d00fb449b25a9e7d7697aca1f87)在 6500586。 |

[本地测试](../../evidence/fix-revoke/local/test-summary.json)全仓 2,161/2,161 已含原生 40/40，发布 Wasm 同组 40/40 使用本地测试验证器。修复轮[原始清单](../../evidence/fix-revoke/SHA256SUMS)保留当时的 `BUIDL-FINAL.md` 和 `GAP-CHECK.md` 摘要。两份文档后续均有更新。按[根说明](../../README.md#run-the-read-only-verifier)仅核对 `evidence/fix-revoke/` 下 287 项。模拟与查询均不计入实发。non-ZK 验证器无形式化金额隐藏保证，独立解密需要审计密钥。
