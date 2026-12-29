# BlindCap 演示视频取证说明

## 部署对照注记

**本片录制的是旧部署。** 下方原始取证说明、片中回执和演示页均对应旧实例，修复版另行部署。

| 版本 | Stellar Testnet 合约 ID | 部署账本 | Wasm 大小 |
| --- | --- | ---: | ---: |
| 片中旧部署 | `CDAO2KDEYSRAPAAP7INM5KOK2V5EGJGNIALI477CLB45YWUGQQUTA5LH` | [6482979](VIDEO-SOURCES/deploy-token.json) | 67,655 字节 |
| 修复版新部署 | `CCQ3CQBOPGDSUFBDKFTOCHCOKUR2W3QNSOO7VO74BOD4YMWGTIC66A56` | [6490946](../../evidence/fix-revoke/02-deploy/binding.json) | 67,649 字节 |

| 片内起点 | 片中旧轮记录 | 修复版核对入口 |
| --- | --- | --- |
| 00:33.50 | 在账本 6482979 部署，Wasm 为 67,655 字节。 | [新部署](https://horizon-testnet.stellar.org/transactions/ca82390ace363b1d54d22163d06b08a3bc84a875af8fdfc33158448c5a606d4d)在账本 6490946，Wasm 为 67,649 字节。 |
| 01:05.79 | B 付款回执，账本 6483044。 | [新轮交易表](../../evidence/fix-revoke/tx-hashes.tsv)的 `b / pay` 行。 |
| 01:59.54 | C 付款回执，账本 6483056。 | [新轮交易表](../../evidence/fix-revoke/tx-hashes.tsv)的 `b-reopen / pay` 行。 |
| 02:08.63 | 边界轮精确付清，账本 6483069。 | 修复轮未在 Testnet 重跑这段边界场景，见[报告的复验范围](../FIX-REVOKE-REPORT.md#5-复验与未验证项)。 |
| 02:20.96 | `live-readback` 核对旧轮 44 笔交易。 | [修复轮线上读回](../../evidence/fix-revoke/verify-live.log)覆盖 23 笔成功交易。另有 [23 项未签名模拟与只读检查](../../evidence/fix-revoke/recheck/summary.json)，含 8 项预期拒绝。 |
| 02:33.50 | 全仓 2,157 例，含 BlindCap 原生 36 例。发布 Wasm 重跑同组 36 例。 | [修复轮测试摘要](../../evidence/fix-revoke/local/test-summary.json)记录全仓 2,161/2,161，含原生 40/40，发布 Wasm 同组 40/40。 |

**全片未演示强制撤权。** 01:33.33 展示的是普通撤权。修复版强撤行为以 [`outputs/FIX-REVOKE-REPORT.md`](../FIX-REVOKE-REPORT.md) 为准。[账本 6490976 的强撤交易](https://horizon-testnet.stellar.org/transactions/c3cdc4d8610bb051a5d0b3d3ed64ee76cff7581f5344ad795e4e24eafbb3933c)同笔删除 `Delegation` 与 `MandatePolicy`，`get_mandate` 返回 `None`，持久键查询返回 `entries: []`。

下文保留录制时的说明。原文所引 README 的 `Reproduce the evidence` 一节已更新，现可查[修复版复验及 SDK 安装](../../repo/README.md#verify-the-fixed-deployment)和[片中旧部署的回放说明](../../repo/README.md#earlier-deployment-superseded)。下文的 `bash scripts/testnet.sh` 命令在 `repo/` 中执行，视频附件的 Python 命令仍在本文件所在目录执行。

---

[播放 demo.mp4](demo.mp4) · 02:50.750 · 1920 × 1080 · 24 fps · 英文配音和画内字幕 · 14 个可跳转章节

**建议先看 00:53 对 C 的拒绝，再看 01:09 对 B 的付款。01:50 换名单，02:02 看 C 的成功回执。** 两名供应商都有全局收款资格。代理尝试向名单外地址付款时，Testnet RPC 在模拟中返回 `#3702`。名单内的同额付款有单签和成功回执。两次拒绝都没有广播，没有失败交易哈希。

## 这次实际录了什么

- **同一个已部署的 Stellar Testnet 合约**为 `CDAO2KDEYSRAPAAP7INM5KOK2V5EGJGNIALI477CLB45YWUGQQUTA5LH`。[抢修报告第 2 节](../RESCUE-REPORT.md)记录业务执行。[录制会话](VIDEO-SOURCES/session.json)记录 2026-12-28 14:03:22–14:04:05 UTC 的只读复查，查询范围与时间见各文件的 `request`、`sent`、`received`。没有使用签名密钥、追加交易或改写部署。
- **深绿读回界面**是为录制制作的本地查看器。点击触发 Node 端请求，连接 [Testnet RPC](https://soroban-testnet.stellar.org) 或读取标为 Archive 的本地原件，用 Stellar SDK 解码 XDR 后显示选定字段。对付款逐笔重算信封哈希并校验唯一的代理签名、合约、方法与收款地址。完整响应保存在 [VIDEO-SOURCES](VIDEO-SOURCES/)。`RPC head` 是查询时的最新账本，`Ledger` 是交易落账高度，模拟只记录 `latestLedger`。
- **浅色演示页**来自 [demo/index.html](../../repo/demo/index.html) 和 [trace.js](../../repo/demo/trace.js)。用 Chromium 实际滚动和点击，放大至 150%。切换按钮只选取历史记录。视频中的查询来自独立查看器。两种界面均使用浏览器逐帧录屏，光标随自动化鼠标事件移动。剪辑保留查询和响应顺序，压缩等待并延长结果停留，整批复查有加速标记。
- **图解和声音**由 Remotion 编排，机制页摘录实际代码，金额图使用抢修轮的测试值。旁白由本地 Kokoro 英语合成，字幕按每句音轨计时，无配乐。采购订单是场景示例，未接入真实商户。历史拒绝、审计解密与真实付款在抢修轮完成，本片没有重演签名，也没有在当前已撤权的状态下重建当时的拒绝。

## 逐段来源

时间为片内起点，取至约 0.01 秒。金额均为 CONF 最小单位。

| 起点 | 画面和判断 | 可复核的出处 |
| --- | --- | --- |
| 00:00.00 | 采购代理能付给谁。示意图中的 B 入选、C 排除。 | [产品定义与作用域](../../JOINT-SPEC.md) · [合约入口](../../repo/examples/confidential/blindcap-token/src/contract.rs) |
| 00:10.92 | 只读页选择 B，滚动至五步付款记录。两人均注册、未冻结且通过全局和 SAC 授权。 | [原页](../../repo/demo/index.html) · [审计断言](../../repo/evidence/testnet/audit.json) 的 `phases.b.preconditions` |
| 00:19.63 | 先设名单，再划拨额度。每笔代理付款先过原合规检查，再按出资人和代理查名单。 | [mandate.rs 第 86–98 行](../../repo/examples/confidential/blindcap-token/src/mandate.rs#L86-L98)，省去注释、缩进调整 |
| 00:33.50 | 在线核对网络、部署账本 6482979、实例与代码。读取高度 6488588，链上 67,655 字节与本地发布 Wasm 逐字节相同。 | [网络](VIDEO-SOURCES/network.json) · [部署](VIDEO-SOURCES/deploy-token.json) · [实例与 Wasm](VIDEO-SOURCES/instance-and-wasm.json) · [构建摘要](../../repo/evidence/testnet/02-deploy/binding.json) |
| 00:42.04 | 在线读取两笔出资人签名，名单只列 B，随后授额。 | [6483038 设名单](VIDEO-SOURCES/b-set_mandate.json) · [6483040 设额](VIDEO-SOURCES/b-set_spender.json) |
| 00:50.46 | 打开当时对 C 的无签名模拟，6483041 返回 `#3702`。比较四方账户的前后读数。 | [存档模拟](VIDEO-SOURCES/archive-b-denied.json) · [对照读数](../../repo/evidence/testnet/b/reads/) · [原始运行记录](../../evidence/rescue/b/result.json) 的 `denied` |
| 01:05.79 | 在线读取真实代理付款，核对 B、单签、成功终态和账本 6483044。 | [B 交易与信封](VIDEO-SOURCES/b-pay.json) · [身份映射](../../repo/evidence/testnet/accounts.json) |
| 01:18.67 | 审计图展示 40,000,000 设额，15,000,000 到 B，25,000,000 剩余。两通道和收款增量一致。 | [原始 paymentAudit](../../evidence/rescue/b/result.json) · [公开事件](../../repo/evidence/testnet/b/paid-events.json) · [提取的测试数值](VIDEO-SOURCES/disclosed-values.json) |
| 01:33.33 | 6483046 普通撤权，归还余量。当时复试模拟 `#3504`。录制时另发未签名 `get_mandate` 查询，6488591 返回 `None`，表示未配置名单。显式空名单 `[]` 才会拦截全部收款人。 | [撤权交易](VIDEO-SOURCES/b-revoke_spender.json) · [当时已无名单](../../repo/evidence/testnet/b/after-revoke.json) · [原复试](VIDEO-SOURCES/archive-b-post-revoke.json) · [新查询](VIDEO-SOURCES/mandate-now.json)。新查询发生在全部轮次之后 |
| 01:46.92 | 点击 C only。原委托已撤销，重新开立同额委托，只列 C。B 在 6483053 模拟返回 `#3702`。 | [切换数据](../../repo/demo/trace.js) · [新名单](../../repo/evidence/testnet/b-reopen/configured.json) · [B 模拟](VIDEO-SOURCES/archive-b-reopen-denied.json) |
| 01:59.54 | 在线读取 C 的首笔成功付款，账本 6483056。 | [C 交易与信封](VIDEO-SOURCES/b-reopen-pay.json) · [同额对照](../../evidence/rescue/b-reopen/result.json) |
| 02:08.63 | 独立边界轮，五个地址里 B 排第五。25,000,001 在 SDK 本地被拒。02:16.13 切到真实读回，25,000,000 精确付清，账本 6483069。 | [localBoundary 和 exactAudit](../../evidence/rescue/boundary/result.json) · [精确付清](VIDEO-SOURCES/boundary-pay_exact.json) |
| 02:20.96 | 实录执行 `bash scripts/testnet.sh live-readback`，16 秒查询过程加速。RPC 和 Horizon 对上 44 笔，含开户和部署，其中 6 笔代理付款。另验 32 项存档模拟。 | [脚本](../../repo/scripts/verify.mjs) · [原样标准输出](VIDEO-SOURCES/live-readback.log) · [44 行索引](VIDEO-SOURCES/tx-hashes.tsv) |
| 02:33.50 | 隐私条件与复验入口。02:42.88 显示本地测试，2,157 已含 36 个 BlindCap 用例，发布 Wasm 重跑同一组 36 个。 | [测试摘要](../../repo/evidence/local/test-summary.json) · [测试源码及输出](../../repo/evidence/local/test-output.log) · [README](../../repo/README.md) |

## 如何独立复验

在本文件所在目录运行，Python 3 标准库即可。第一条离线核对附件校验和、交易索引、模拟分层与已披露数值。第二条另向 RPC 和 Horizon 逐笔核对七张上镜成功回执，依赖节点仍保存这些数据。通过条件见 [verify.py](VIDEO-SOURCES/verify.py)。

```sh
python3 VIDEO-SOURCES/verify.py
python3 VIDEO-SOURCES/verify.py --live
```

完整信封与签名验证按 [README 的 Reproduce the evidence](../../repo/README.md#reproduce-the-evidence) 安装锁定的 SDK，在仓库根运行 `bash scripts/testnet.sh verify`，也可用 `live-readback` 在线复查。节点保留期或 Testnet 重置会影响在线查询。哈希清单只检验本地一致性。测试数值摘自原运行方的审计记录，独立解密需要当时的私有审计密钥，附件未包含钥匙、钱包或盐。公开设额及代理付款事件没有明文金额字段。地址、名单和存取款金额公开，non-ZK 验证器没有提供正式的金额隐藏保证。

## 成片校验

MP4 含 H.264 画面 4,098 帧和 AAC 英语音轨，时长均为 170.750 秒。完整解码通过，逐章核对起点并抽看字幕、模拟标签和边界转场。综合响度约 −16.9 LUFS，真峰值 −2.0 dBTP。文件 9,219,971 字节，SHA-256 为 `a09cbed62457f5be29ebcb97526e1c1ad44bf4b2e8aa72c7f4275ea015c43a64`。
