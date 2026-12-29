# BlindCap 施工规格（JOINT-SPEC）

- 依据：JOINT-VERDICT.md（D-01～D-10 共同结论）＋CONVERGED.md（接受链）
- 签署：Astra（主笔）／Neon（复核）双签；Opus 复核留痕（其 D-03 四条、D-06 六条骨架与多处更正已并入正文，出处见文末 provenance）
- 施工地：算力机 ~/muse-work/blindcap-2026-12-27/（隔离目录）；基线＝OZ stellar-contracts v0.8.0（探针目录 ../stellar-novel-2026-12-27/probe/stellar-contracts/）；stellar-cli／soroban-sdk 30.1.0
- 纪律：仅 Testnet 测试钥匙；审计测试私钥只存隔离目录 secrets/（700）；公开仓推送与 BUIDL 提交回主会话另行批准

## 1. 产品定义（限缩版，不许扩回已判死成分）
- BlindCap＝在 OZ Confidential Token（v0.8.0 CompliantToken 基线）之上加一层**代币内委托策略**：出资人（principal）用 CT 原生 set_spender 给 agent 一笔带上限的保密额度；agent 的每一笔 spender 付款在代币钩子层被策略校验——收款方须在该 (principal, spender) 委托的白名单内（后续加项：暂停、笔数、冷却）；超额在 SDK 本地出证层被拒（不宣称链上 revert）；绑定审计者可按设计解开金额复核。
- 不做：资源识别／摘要换交付、托管与争议裁决、通道批量结算（只入 README 演进一段）、VeilCap／SPP 退路（封存）。

## 2. 合约设计
- **结构**：fork CompliantToken 为新合约（新证明域）；策略逻辑拆为同合约内独立子模块 BlindMandateHooks；`packages/` 零改动（判据：`git diff v0.8.0 -- packages/` ＝ 0 行）。
- **八回调**：保留对 ComplianceHooks 的原样转调（on_register 零改动，见第 4 节）；在 on_spender_transfer（及 on_revoke_spender 的策略清理，见下）叠加策略校验。
- **策略存储**：键 `MandatePolicy(Address owner, Address spender)`（硬约束，D-10）；值含收款方白名单集合（上限可配、硬止损资源超限时只许缩小上限）；**persistent 存储**，每次读取续期 TTL 至不短于对应委托 TTL（禁用 temporary——过期会静默失效成 fail-open）。
- **opt-in 语义**：未配置 MandatePolicy 的委托行为与原版完全一致（直通）；配置后才启用策略校验。README 必须明示此语义（否则「阶段 A 直通」会被误读为接线失效）。
- **force_revoke_spender 残留策略**（规格级选择，采 Opus 方案 (a)）：force_revoke 不经 on_revoke_spender 钩子，残留 MandatePolicy 不自动清；提供 owner 显式清除入口；README 披露「强制撤权后残留策略不自动清除、owner 可清除、新委托同 (owner, spender) 前应先清除或覆盖」。普通 revoke_spender 路径须在钩子内同步删除对应 MandatePolicy 并单测覆盖。
- **错误码**：BlindCap 专属段 **#3700–3705**（与 CT 3500–3514、compliance 3600–3606 不重叠）；付名单外 C 必须命中该段内的「委托名单专属错误码」；每个码在 README 附语义表。
- **加项预留**（闸门后按序，见第 6 节第 5 条）：Paused（策略内 bool，同键读取）→ max_tx_count → cooldown_ledgers。合约无 upgrade 入口——每项加项＝新构建＋新部署＋四角色重 onboarding＋全量复验，排期按此计。

## 3. 部署
- 用 `stellar contract deploy --wasm <本次构建>` 直部署（禁用官方指南里写死原版 Wasm 哈希 fd4a4191…45ab87ad 的工厂路径）。
- 部署后四项核对并落盘：本地 Wasm SHA-256 ≠ 原版哈希；链上代码哈希与本地一致；SDK 目标合约 ID 指向新币；verifier_set == 探针 Verifier CB7GXCLNPOGD7QYZPRRM6U6WBA4MQNF3MET57YH5DVNGXZAAY7EN6FO5。
- 角色：沿用探针四角色（owner／agent／auditor／counterparty B、C 两名），密钥沿用 probe/secrets 纪律。

## 4. Onboarding 脚本（D-07）
- 顺序固化、失败即停并指明步号：allowlist 准入 → 零余额 trustline → register（#13 前置：sac_passthrough=true 下统一查 SAC.authorized）。
- 四角色一次跑通；脚本可复跑（幂等或明确报错，不许静默跳步）。

## 5. 演示流脚本（参数化，D-01／D-04／D-08）
- 五步闭环：① set_spender 设额度 → ② 试付名单外 C 被钩子拒 → ③ 同额付名单内 B 成功 → ④ 审计披露（审计者解出金额、与发送方余量对平）→ ⑤ revoke_spender 撤权收回残额＋撤权后再付被拒。
- 参数化硬要求：金额、名单、合约 ID、状态文件路径全部参数注入（禁写死 STEP1 的 7 CONF）；独立状态文件；每步硬断言（哈希、账本序号、终态、错误码段、承诺增量、SAC 公开余额不变）；RPC 超时先记未知并对账、同步失败即判 FAIL，不许吞错续跑。
- 证据分层标注（D-04 第 1 条）：local-witness／noir-execute／rpc-simulate／on-chain-failed-tx；#3504 类本地拒绝只标 local-witness；「链上拒付」文案须有同一调用的专属拒因＋哈希＋账本＋FAILED，仅模拟写「RPC 模拟命中委托名单」。
- 边界对照（D-04 第 2 条）：余量最小单位 +1 的本地拒绝用例进回归脚本。

## 6. 施工闸门（D-06 定稿六条）
1. **计时**：T0＝第 2 步获准开工时刻，连续计时、不重置；不以补跑旧币复跑为开工前提。
2. **T0+2h 顺序门**（不触发止损）：本地五项全过才许部署——(a) 直通版钩子跑通 OZ 原有 test.rs 全用例＋代币入口付款成功／原合规拒绝对照；(b) 极简策略版构建通过、记 Wasm 字节数与哈希；(c) 白名单正反例、双维度隔离、撤权清理单测＋D-04 P0 回滚单测（第 7 节）；(d) 只读 RPC 取 STEP1 交易 2e012611… 的单笔资源基线（取不到记原因、备新币采集）；(e) 第 5 节参数化脚本就绪。
3. **单部署两阶段＋接线检查点**：按第 3 节部署并四项核对 → onboarding → 阶段 A（不配策略）复现 STEP1 八步（失败以链上 STEP1 原版代币对照二分，仍分不清才另部署直通币、不延时）→ 阶段 B 同一币先设 MandatePolicy(owner, agent)={B} 再 set_spender。检查点＝开工满 4h 或 12-28 02:00 CST 先到，到点报告当前完成状态，不触发止损、不冻结、不延时；开工时已过 02:00 则开工即报一次；不跳过第 2 条顺序门。
4. **G2 硬止损（唯一）**＝min(T0+6h, 12-28 08:00 CST)：阶段 A 已过且六项齐——① 代理单签付 B 成功；② 付 C 命中专属错误码（#3700 段）、前置拒因已排除、付款前后状态不变；③ B 收款增量与 owner 余量对平、审计者解密对平；④ revoke 收回残额并清理策略；⑤ 资金守恒（公开 SAC 余额不变、承诺增量对平）；⑥ 链上代码哈希＝本次构建。缺一项即按 D-03 止损（停投第二件、Orbit Receipts 保底），不追加裁剪或延时轮；资源实测超限时仅可缩小名单上限、不延时。
5. **加项顺序**：Paused → max_tx_count → cooldown_ledgers，每项 ≤2h 且附正反例证据、重过 D-04 P0；裁剪先冷却、再笔数；白名单与 Paused 为裁剪顺序不变量（永不为保笔数／冷却而牺牲）。**Paused 加项失败（超时／回归不过／实测超限）＝回到 G2 已验版本、删除 README 与演示中的 Paused 宣称、冻结笔数与冷却两项、继续交付，不触发止损。** 止损只由第 4 条触发。
6. **禁令与最终复验**：G2 过前禁前端与录屏。最终交付版本完整复验：正反例、撤后再付、审计对平、干净环境复跑；重开同额委托仅换名单 B→C、验 C 首笔收同额（证策略绑委托不绑币）；按 D-04 验边界与 E2 并标证据等级；换币不沿用旧币回执。
- **全程红线**：任何阶段资金不守恒，或 E2 坏证明模拟通过 → 立即停交（不停交豁免不存在，回退版本亦然）。

## 7. 测试与实证（D-04）
- Rust 单测必过：OZ 原有 test.rs 全用例（直通版）；策略正反例；双维度隔离（换 owner／换 spender 互不串）；revoke 清理；**P0 回滚单测**：on_spender_transfer 返回 false → SpenderTransfer 以 #3506 回滚、承诺不变（夹具＝电路分流或可切换开关型 verifier mock，禁恒假 mock）。
- E2（S3 必做）：按 JOINT-VERDICT D-04 第 5、6 条执行，限时 30 分钟，全部 D-04 合计 ≤1.5 小时。
- 每笔 Testnet 动作留：交易哈希、账本序号、终态、裸 RPC 读回（金额可见性、承诺变化、SAC 余额）——RPC 事件约 7 天过期，证据当轮归档进仓。

## 8. 交付物（目标 12-29 晚成包）
- 公开仓（推送前回主会话批准）：合约源码＋测试、参数化脚本、README（第 9 节口径）、只读 demo 页（五步流实录数据＋裸 RPC 证据归档）。
- BUIDL 文案（提交前回主会话批准）：按 D-05 定位与 SPONSOR 贴合（policy layer 空白、通道结算演进一段）；视频可选。
- 演示：五步闭环真跑录制（G2 与最终复验完成后才许录）。

## 9. README 与对外口径（D-02／D-05／D-09＋红线）
- Diff 对照表相对 OZ v0.8.0，第一行高亮作用域差异：原版＝全局地址准入（AllowlistPolicy），BlindCap＝按 (owner, spender) 委托的收款策略。
- 隐私口径框（Honest Privacy）：金额不可见、地址与委托对公开；对第三方保密（收款方知己方收款额、审计者可全解）；deposit／withdraw 跨界金额公开；验证器 non-ZK、金额隐藏不保证（官方口径）；opt-in 语义；force_revoke 残留策略披露。
- Limitations & Future Work 只一段：含 revoke 单方撤权折回残额、绕过延迟结算争议期未解决；演进方向（通道批量结算＋机密托管）只写接口设想、不画状态图、不计交付。
- 禁词：AP2、anonymous／匿名、ZK-guaranteed、shielded pool、paywall、「毫秒级熔断」、「链上超额 revert」。

## 10. 分工与节奏
- Astra 主笔合约与测试；Neon 复核（逐项对本规格与 D-04／D-06 判据）＋负责参数化脚本与资源基线；Opus 在 G2 与成包两点做敌意复核（协调席转达）。
- 分轮制：每轮（顺序门／阶段 A／阶段 B／加项／成包）跑完由协调席拉回产物独立读回验收再开下一轮。

## Provenance（本规格关键条文出处）
| 条文 | 出处 |
|---|---|
| 第 2 节结构与零改动判据 | D-02 收敛（Opus 命名、Neon 判据、三席＋Carbon 确认） |
| MandatePolicy 键与 persistent／TTL | Neon R1／R3；Opus R3 补 persistent 与续期约束 |
| force_revoke 残留处理 (a) | Opus R3 二选一＋推荐 (a)，规格级采纳（CONVERGED 保留项 3） |
| 错误码段 #3700–3705 | Astra R1 提段、Neon R2／R3 沿用、三席无异议 |
| 第 3 节部署与四项核对 | Opus R3（deploy --wasm、四项核对）；Astra R3 同向 |
| 第 4 节 onboarding | D-07 四席收敛 |
| 第 5 节五步与分层 | Carbon D-01＋三席 R2；D-04 第 1、2 条（R2-NEON） |
| 第 6 节六条 | Opus R3 骨架；检查点措辞 R4-Neon 接受；Paused 条款 Opus R3 方案＋R4-Astra／Neon 接受；顺序门五项为 R2–R3 三稿合一 |
| 第 7 节 P0 与 E2 | D-04 收敛（R2-NEON 第 1–4 条、R3-NEON 第 5–6 条、R4-OPUS 时限接受） |
| 第 9 节口径 | D-05／D-09 收敛＋全席红线 |
