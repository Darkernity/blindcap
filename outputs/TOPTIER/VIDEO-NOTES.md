# BlindCap 演示视频取证说明

[播放 demo-final.mp4](demo-final.mp4) · 02:58.625 · 1920 × 1080 · 24 fps · 英文旁白及画内字幕 · 20 个内嵌章节

## 修复版实录

全片取自修复版 Stellar Testnet 合约 `CCQ3CQBOPGDSUFBDKFTOCHCOKUR2W3QNSOO7VO74BOD4YMWGTIC66A56`。买方 Alice 先只允许代理付给 B。强制撤权后，她给同一代理重新授额，这次只允许付给 C。两次实付均由代理单签。两次名单外拒绝均为未签名、未广播的 RPC 模拟。

**强制撤权全程在 01:04.250–01:55.958。** 建议暂停两处复核。

- **01:20.500** 可见[账本 6490976 的强撤交易](https://horizon-testnet.stellar.org/transactions/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c)完整链接，`force_revoke_spender` 同笔删除 `Delegation` 和 `MandatePolicy`。两种撤权都会发出 `revoke_spender` 事件，查看器按信封中的方法和交易元数据中的 `ledgerEntryRemoved` 区分。
- **01:30.200** 可见同账本的 [`get_mandate` 返回 `None`](../../evidence/fix-revoke/b/after-revoke.json) 和[持久键查询返回 `entries: []`](../../evidence/fix-revoke/b/storage-after.json)。此处的空结果表示键不存在。`None` 表示未配置名单，本身不授额。显式保存空名单 `[]` 才会拦截全部收款人。

**边界轮选用方案 (b)。** 修复轮没有在 Testnet 重跑超额一单位与精确付清的独立边界场景。本片删去该段，将时间留给冻结、强撤、同账本读回、重试与角色回收。复验范围见[修复报告第 5 节](../FIX-REVOKE-REPORT.md#5-复验与未验证项)。

## 如何辨认画面中的证据

- **绿色回执界面**是本地取证查看器。2026-12-29 06:08:23–06:09:46 UTC 的[录制会话](VIDEO-SOURCES2/session.json)记录每次操作、屏幕字段和源文件。点击后由 Node 请求 Testnet RPC 或 Horizon。录制时只读，无签名密钥，无新增交易。`Read at` 标记录制时刻，交易行显示当时的落账高度。
- **棕色模拟、蓝色读回**来自修复轮保存的[原始响应副本](VIDEO-SOURCES2/archive/)。模拟高度取 `latestLedger`。解冻和回收角色两页并列显示新查的签名交易与标有 `Saved simulation` 或 `Saved readback` 的历史结果。保存的模拟均无链上交易哈希。录制时没有用重开后的状态替代强撤当时的读数。
- **录屏与图解**沿用 Chromium 截帧和 Remotion 编排。自动化鼠标实际点击并高亮各项，剪辑压缩等待、延长结论停留。整批读回画面标有加速说明。英文旁白由本地 Kokoro 合成，无配乐。[时间轴](VIDEO-SOURCES2/timeline.json)记录 24 fps 的章节帧号和 38 条字幕，[图解数据](VIDEO-SOURCES2/graphics.json)取自源码、测试和审计记录。
- **金额**均为 CONF 最小单位，来自[测试审计披露](VIDEO-SOURCES2/disclosed-values.json)。公开设额与代理付款事件不列明文金额。独立解密需要当时的审计密钥，附件不含密钥。

## 逐章来源

起点取自成片章节，显示至毫秒。所有实发交易的完整哈希和落账高度见[修复轮交易索引](../../evidence/fix-revoke/tx-hashes.tsv)，交易原件在 [rpc/](../../evidence/fix-revoke/rpc/)。下表中的 `VIDEO-SOURCES2` 链接指向本次录制材料。

| 章 | 起点 | 画面和判断 | 可复核的出处 |
| ---: | --- | --- | --- |
| 1 | 00:00.000 | 谁决定采购代理可以付给谁。图示仅 B 入选。 | [合约入口](../../repo/examples/confidential/blindcap-token/src/contract.rs) · [B 轮设置与前提](../../evidence/fix-revoke/b/result.json) |
| 2 | 00:10.708 | B、C 都通过全局准入。先设名单再授额。合约先做原合规检查，再按买方与代理的配对检查收款人。 | [mandate.rs 第 86–98 行](../../repo/examples/confidential/blindcap-token/src/mandate.rs#L86-L98)，画面摘第 93、95–97 行，调整缩进 · [两家供应商的准入读数](VIDEO-SOURCES2/disclosed-values.json) |
| 3 | 00:20.458 | 部署账本 6490946。在线取得实例及代码，67,649 字节与本地发布 Wasm 逐字节一致。 | [网络](VIDEO-SOURCES2/network.json) · [部署回执](VIDEO-SOURCES2/deploy-token.json) · [实例与代码](VIDEO-SOURCES2/instance-and-wasm.json) · [部署绑定](../../evidence/fix-revoke/02-deploy/binding.json) · [发布 Wasm](../../evidence/fix-revoke/local/blindcap_token.wasm) |
| 4 | 00:28.792 | Alice 签名设名单 `[B]`，随后授额。 | [6490964 set_mandate](VIDEO-SOURCES2/b-set_mandate.json) · [6490966 set_spender](VIDEO-SOURCES2/b-set_spender.json) |
| 5 | 00:36.167 | 代理单签向 B 付款成功。查看器核对合约、收款人、签名和信封哈希。 | [6490969 B 付款](VIDEO-SOURCES2/b-pay.json) · [身份映射](../../evidence/fix-revoke/accounts.json) |
| 6 | 00:44.917 | **实付 B 后**尝试付 C。6490970 模拟返回 `VendorNotAllowed #3702`，未广播。四方账户读数不变。 | [C 模拟](../../evidence/fix-revoke/b/denied.json) · [after-pay 和 after-denied 读数](../../evidence/fix-revoke/b/reads/) · [错码](../../repo/examples/confidential/blindcap-token/src/mandate.rs#L22) |
| 7 | 00:54.292 | 设额 40,000,000。B 增加 15,000,000，与两个审计通道一致。剩余 25,000,000。 | [paymentAudit](../../evidence/fix-revoke/b/result.json) · [公开事件](../../evidence/fix-revoke/b/paid-events.json) |
| 8 | 01:04.250 | **强撤开始。** 先看修复代码。管理员临时取得 freezer，Alice 临时取得 clawback，随后管理员冻结 Alice。 | [contract.rs 第 123、125、127 行](../../repo/examples/confidential/blindcap-token/src/contract.rs#L123-L128) · [6490973](VIDEO-SOURCES2/b-grant_freezer.json) · [6490974](VIDEO-SOURCES2/b-grant_clawback.json) · [6490975 冻结](VIDEO-SOURCES2/b-freeze.json) |
| 9 | 01:12.958 | Alice 以 clawback 角色强撤。账本 6490976 同笔删除目标配对的两项持久数据，无单独的 `clear_mandate`。 | [强撤 RPC 信封与元数据](VIDEO-SOURCES2/b-force_revoke_spender.json) · [Horizon 读回](VIDEO-SOURCES2/horizon-force.json) · [removals 数组](../../evidence/fix-revoke/recheck/summary.json) |
| 10 | 01:23.208 | 同账本 `get_mandate` 返回 `None`（`scvVoid`），名单持久键从一条变为零条。仍冻结，代理已无委托。 | [名单读回](../../evidence/fix-revoke/b/after-revoke.json) · [键删除前](../../evidence/fix-revoke/b/storage-before.json) · [删除后](../../evidence/fix-revoke/b/storage-after.json) · [is_spender](../../evidence/fix-revoke/b/is-spender.json) · [is_frozen](../../evidence/fix-revoke/b/frozen.json) |
| 11 | 01:33.333 | 冻结前 6490972 可通过的 B 付款模拟，在冻结中 6490976 重试返回 `AccountFrozen #3601`。 | [对照](../../evidence/fix-revoke/b/retry-control.json) · [冻结中重试](../../evidence/fix-revoke/b/retry-frozen.json) · [错码](../../repo/packages/confidential/src/compliance/mod.rs#L446) |
| 12 | 01:41.875 | 6490977 解冻。6490978 用相同付款参数及证明重试，模拟返回 `DelegationNotFound #3504`。 | [解冻交易](VIDEO-SOURCES2/b-unfreeze.json) · [解冻读回](../../evidence/fix-revoke/b/unfrozen.json) · [重试](../../evidence/fix-revoke/b/post-revoke.json) · [参数逐项比对](../../evidence/fix-revoke/scenario/verify.mjs) · [错码](../../repo/packages/confidential/src/lib.rs#L565) |
| 13 | 01:51.042 | 撤回 Alice 的 clawback，管理员放弃 freezer。6490980 存档读回 `get_existing_roles` 为 `[]`，强撤段结束。 | [6490979 revoke_role](VIDEO-SOURCES2/b-remove_clawback.json) · [6490980 renounce_role](VIDEO-SOURCES2/b-remove_freezer.json) · [角色读回](../../evidence/fix-revoke/b/roles-after.json) |
| 14 | 01:55.958 | 同一买方和代理重开，改为仅 C，先设名单后授相同额度。 | [重开前 None](../../evidence/fix-revoke/b-reopen/initial.json) · [6490983 set_mandate](VIDEO-SOURCES2/b-reopen-set_mandate.json) · [6490985 set_spender](VIDEO-SOURCES2/b-reopen-set_spender.json) |
| 15 | 02:02.583 | 对 B 的未签名模拟在 6490986 返回 `VendorNotAllowed #3702`，未广播。 | [B 模拟](../../evidence/fix-revoke/b-reopen/denied.json) · [after-set 和 after-denied 读数](../../evidence/fix-revoke/b-reopen/reads/) |
| 16 | 02:08.792 | 代理单签向 C 支付相同金额，账本 6490989 成功。 | [C 付款回执](VIDEO-SOURCES2/b-reopen-pay.json) · [paymentAudit](../../evidence/fix-revoke/b-reopen/result.json) |
| 17 | 02:13.917 | 6490991 普通撤权也同笔清掉委托和名单。两轮各折回 25,000,000。 | [普通撤权](VIDEO-SOURCES2/b-reopen-revoke_spender.json) · [同账本读回](../../evidence/fix-revoke/b-reopen/after-revoke.json) · [两轮折回数](VIDEO-SOURCES2/disclosed-values.json) |
| 18 | 02:22.917 | 实录运行 `scenario/verify.mjs --live`。RPC 与 Horizon 核对 23 笔实发均成功，账本 6490944–6490991，含准备交易和两笔代理付款。另核 23 项存档模拟与只读检查。 | [核验器](../../evidence/fix-revoke/scenario/verify.mjs) · [本次标准输出](VIDEO-SOURCES2/live-readback.log) · [逐笔 RPC 与六账户历史](VIDEO-SOURCES2/batch/) · [原核验输出](../../evidence/fix-revoke/verify-live.log) |
| 19 | 02:33.583 | 本地 Rust 全仓 2,161/2,161，含 BlindCap 原生 40/40。发布 Wasm 在本地主机复跑同组 40/40。原生和 Wasm 用测试验证器。 | [测试汇总](../../evidence/fix-revoke/local/test-summary.json) · [全仓](../../evidence/fix-revoke/local/workspace.log) · [原生](../../evidence/fix-revoke/local/native.log) · [发布 Wasm](../../evidence/fix-revoke/local/release-wasm.log) |
| 20 | 02:41.667 | 地址、配对、名单及存取款金额公开。non-ZK 验证器无形式化金额隐藏保证。采购仅为示例，没有真实商户试点。 | [隐私口径](../../repo/README.md#L79-L81) · [验证边界](../FIX-REVOKE-REPORT.md#5-复验与未验证项) · [公开仓](https://github.com/Darkernity/blindcap) |

## 如何复验

在本文件所在目录运行，Python 3 标准库即可。第一条核对[附件清单](VIDEO-SOURCES2/SHA256SUMS)、录制会话、交易索引、RPC 与 Horizon 的已录回执、模拟返回值和审计数值。第二条另将录制材料与修复轮原件比对，包括发布 Wasm 的每个字节。两条命令均离线执行。

```sh
python3 VIDEO-SOURCES2/verify.py
python3 VIDEO-SOURCES2/verify.py --original ../../evidence/fix-revoke
```

合约 Wasm SHA-256 为 `f2e9a8c947fde68a7920936b33688b55a046d55e6fb83238de413b079668bee8`。需独立解码信封、验签、还原删除键及比较付款参数时，按[修复版 SDK 复验步骤](../../repo/README.md#verify-the-fixed-deployment)运行修复轮核验器。加 `--live` 会重新查询节点，受 Testnet 重置和保留窗口影响。六账户历史可能含范围外记录，核验只取上述账本区间并按哈希去重。核验器比对元数据时归一化节点诊断计时及单个操作内变更条目的排列，保留重复次数与事件顺序。

## 成片校验

| 项目 | 成片实测 |
| --- | --- |
| 画面 | H.264，1920 × 1080，yuv420p，恒定 24 fps，4,287 帧 |
| 时间 | 视频和音频均为 178.625 秒（02:58.625），20 个内嵌章节 |
| 音频 | 英语 AAC，48 kHz，单声道。FFmpeg EBU R128 综合响度 −17.0 LUFS，响度范围 3.3 LU，真峰值 −2.0 dBTP |
| 文件 | `demo-final.mp4`，9,387,870 字节 |
| SHA-256 | `94b987ee95b7d2583be3d9aa6fe19a72af24e9727074ec5cf4f914dfed2de52b` |

全片解码通过，20 个章节的标题和起止时刻与剪辑时间轴相符。逐帧检查字幕区域，38 条字幕共显示 4,018 帧，出现时机与时间轴一致。逐章抽看成片，另在原分辨率复核强撤链接、删除键及同账本读回。已完整试听英文旁白。
