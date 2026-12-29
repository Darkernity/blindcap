# BlindCap 单轮抢修报告

**本轮实跑通过，停在本地待提交。** 记录时间为 2026-12-28T06:35:49+00:00。只使用 Stellar Testnet，未改动合约、测试源码或 `packages/`，未使用真实资金。未创建 Git 提交、未推送、未提交 DoraHacks BUIDL。

- 新币为 `CDAO2KDEYSRAPAAP7INM5KOK2V5EGJGNIALI477CLB45YWUGQQUTA5LH`，部署账本 **6482979**。上传 [`9606a94d7dc1a2b169460fbb30a08a45cce96f535c62eb0cf0d1ae091c99d296`](../evidence/rescue/rpc/9606a94d7dc1a2b169460fbb30a08a45cce96f535c62eb0cf0d1ae091c99d296.json)，部署 [`974ab954fc075557f28c037ab0417aeb7e8f648ae15598a02e0d51c9b80db6dc`](../evidence/rescue/rpc/974ab954fc075557f28c037ab0417aeb7e8f648ae15598a02e0d51c9b80db6dc.json)。
- 共 **44 笔**实发交易，含 Friendbot 和开户。新取 RPC 与 Horizon 逐笔核对均为 **SUCCESS**。表中没有模拟、SDK 拒绝或旧币回执。[完整 TSV](../evidence/rescue/tx-hashes.tsv) · [复查汇总](../evidence/rescue/recheck/summary.json)
- 同一部署、同一委托，代理单签支付 B 成功，C 在 **RPC 模拟**命中 **#3702**。换名单后 C 成功、B 模拟命中同码。未把模拟写成链上 FAILED。
- [测试源码和逐例原始输出](../evidence/rescue/test-output.log)覆盖整个 Rust 工作区 **2,157/2,157**，其中 BlindCap **36/36**。另用同一批用例在本地 Soroban 主机加载发布 Wasm，**36/36**。
- [仓库 README](../repo/README.md) · [只读回放](../repo/demo/index.html) · [暂存文件清单](../evidence/rescue/public-manifest.txt) · [最终检查](../evidence/rescue/public-check.log)

## 1. B2 断点与修复

在任何新写入之前，已先归档[诊断记录](../evidence/rescue/00-diagnosis/diagnosis.md)和[本机复现](../evidence/rescue/00-diagnosis/pre-repair.log)。原中止点是上传阶段解析签名身份。B2 的 [deploy.command](../evidence/b2/01-deploy/deploy.command) 指向已缺失的探针配置并指定 `--source-account admin`。[stderr](../evidence/b2/01-deploy/deploy.stderr) 在 Uploading 后报 `invalid signing key or identity name`，退出 1，标准输出为空。对应 [B2.log](../rounds/B2.log) 第 2542、2559、3728–3752、3809–3810 行。新币代码键在 B2 查询账本 6471523 为空，本轮修复前[再次读回](../evidence/rescue/00-diagnosis/pre-repair-code.json)仍为空。B2 没有上传、创建或业务交易，[原表](../evidence/b2/tx-hashes.tsv)中 23 行均缺哈希。02–05 都在缺少新币 ID 时退出，06 缺新事件与审计材料。

| 排查项 | 直接观察和结论 |
| --- | --- |
| 签名器 | CLI 30.1.0 能运行。无需发交易的 `keys address admin` 即可复现原错误。新配置通过[别名、公钥和离线签名核验](../evidence/rescue/01-setup/identity-check.json)，随后上传签名成功。 |
| 身份和密钥 | [原检查记录](../evidence/b2/00-preflight/step1-identity-check.log)确认旧身份和审计文件缺失。项目内仅有旧公钥和余额状态，原隔离 state 为空。缺少管理员身份直接阻断上传，缺少审计密钥另会阻止解密。 |
| 账户与资金 | [旧管理员公开读回](../evidence/rescue/00-diagnosis/old-admin.json)有签名权重，测试余额 9999.7842341 XLM，最后修改账本 6464259。余额读数属本次查询。原错误在本地别名解析时出现，尚未进入扣费。 |
| CLI 配置 | 旧目录不可用，项目内的原配置只有 settings。dotenv 提示不会阻止签名。新配置关闭父目录 dotenv 解析，显式指定 Testnet RPC、网络口令和隔离的身份目录。旧 SDK 软链接也已脱离执行路径。 |
| 网络 | B2 读到了[旧依赖](../evidence/b2/00-preflight/registry-read.log)。本轮 [getNetwork](../evidence/rescue/00-diagnosis/network.json) 与 Horizon 均为 Testnet，协议 30。原错误可离线复现。 |

**本轮身份变更。** 未访问项目外的探针、恢复旧私钥或借用旧管理员权限。在本项目内新建仅供测试的管理员、发行者、出资人、代理、B、C 和审计身份。仅管理员通过 Friendbot 领取测试 XLM，另五个账户由一笔多操作交易创建。重新部署准入表、审计注册表与 CONF SAC，沿用指定 verifier。准入表、审计表复用了已安装的同哈希代码，新实例分别有独立地址。新币直接上传、创建，未用工厂。钱包状态按新币地址隔离。

### 旧交易单独核验

[旧记录原始读回与归属](../evidence/rescue/00-diagnosis/step1-only.json)中，旧币为 `CAJ2XHMV5RWN5R2FZ6S2BMN5LYXZXZFLOBK2G4SNUT23CXEAZK2CLNWA`。以下交易的信封哈希均以 Testnet 口令重算匹配。它们不计入本轮 44 笔。

| 旧操作 | 旧哈希与原始读回 | 账本 | 状态 |
| --- | --- | ---: | --- |
| allow | [`773b7cc3dc2f448b1c8a8d8761c14ad091e58d20df584fc70928befa8d9609f9`](../evidence/rescue/00-diagnosis/step1-773b7cc3dc2f448b1c8a8d8761c14ad091e58d20df584fc70928befa8d9609f9.json) | 6464259 | SUCCESS |
| changeTrust | [`2520f3aef595b9dad671142c1f5ab963a3d39b77c9a8aecea56e6138650f3e24`](../evidence/rescue/00-diagnosis/step1-2520f3aef595b9dad671142c1f5ab963a3d39b77c9a8aecea56e6138650f3e24.json) | 6464260 | SUCCESS |
| register | [`9f9cea720ed3a33cd8d7feaa16d37fbfc9484d949d6b1964922404221c2c7f3a`](../evidence/rescue/00-diagnosis/step1-9f9cea720ed3a33cd8d7feaa16d37fbfc9484d949d6b1964922404221c2c7f3a.json) | 6464263 | SUCCESS |
| set_spender | [`2c8e2b8969b89ed09b3e782cda8949622ea48d9cd6516e5a9460aeb9b426ba2e`](../evidence/rescue/00-diagnosis/step1-2c8e2b8969b89ed09b3e782cda8949622ea48d9cd6516e5a9460aeb9b426ba2e.json) | 6464266 | SUCCESS |
| confidential_transfer_from | [`2e0126112ee79e8251bbced080db25abef95e43ac9ae3d83f4ec6aeb3e7ca859`](../evidence/rescue/00-diagnosis/step1-2e0126112ee79e8251bbced080db25abef95e43ac9ae3d83f4ec6aeb3e7ca859.json) | 6464269 | SUCCESS |
| revoke_spender | [`a393fbf41829dd07e6c2a3f36b8142b62435625e834576f538ca1ed99a336f16`](../evidence/rescue/00-diagnosis/step1-a393fbf41829dd07e6c2a3f36b8142b62435625e834576f538ca1ed99a336f16.json) | 6464271 | SUCCESS |

## 2. 部署及实跑

| 核验项 | 实测值 |
| --- | --- |
| 新合约与 SDK 目标 | `CDAO2KDEYSRAPAAP7INM5KOK2V5EGJGNIALI477CLB45YWUGQQUTA5LH` |
| 本地与链上 Wasm | 67,655 B，SHA-256 均为 `64ebbde3407385d94e10836c72139d96f619644e5ec7fb6269e8b1191f10c91a` |
| 上游对照 Wasm | `fd4a4191278425cfb91e69cb985d4f9a938b71832efa282d88bb4a8645ab87ad` |
| 实例及 verifier_set 事件 | `CB7GXCLNPOGD7QYZPRRM6U6WBA4MQNF3MET57YH5DVNGXZAAY7EN6FO5` |
| 新审计注册表 | `CDXJLO7FNXN65CZLJI2YIOYSNW4SJRIU5AQT4ETEYYAXO7UZ45V226K6`，注册 ID 0，本地公钥匹配 |
| 全局准入表 | `CDPVS5EJJRLZW27JPB4MP3OBNFEJKAEXQD6GGP6BFMH7TISCT366H4MZ`，sac_passthrough 为 true |
| CONF SAC | `CBVTGV3L776HIM4COR6ODGJDH2THM7R5CKHWLTHRUZNBSRWIZDCUOAFN` |
| 发行者 | `GC566KLR3I37E55U36MDXJSOZ4CX52JCRLUQPG2F6JX6QPL5YJCI6WSC` |

[构造器事件](../evidence/rescue/02-deploy/constructor-events.json) · [绑定核对](../evidence/rescue/02-deploy/binding.json) · [CLI 上传和部署日志](../evidence/rescue/02-deploy/token.log) · [独立重编](../evidence/rescue/rebuild.log)。空目标目录重编的新币、准入表和审计表 Wasm 与部署输入逐字节相同。

四个账户均按全局准入 → 零余额 CONF 信任线 → SAC.authorized 为真 → register 的顺序完成，逐一核对注册公钥与新币派生的公钥，防止把 #13、#3501、#3601、#3602、#3603 误认为名单拒绝。[角色记录](../evidence/rescue/03-onboarding/roles.json) · [公钥映射](../evidence/rescue/accounts.json) · [存入与合并](../evidence/rescue/03-onboarding/balances.json)

下表按 CONF 最小单位记录。未配置策略的 A 对照遵循联合规格，随后在阶段 A 增加本轮指定的名单写入、读取、拒绝、放行和显式清除流程。阶段 B 由正常撤权触发自动清理，独立验证该钩子。

| 轮次与证据 | 可付对象 | 实付和审计确认 | 付款后余量 | 撤权折回 | 撤后出资人可用 | 撤后再付 |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| [A 直通](../evidence/rescue/a-control/result.json) | 未配置，付 B | 15,000,000 | 25,000,000 | 25,000,000 | 185,000,000 | [模拟 #3504](../evidence/rescue/a-control/post-revoke.json) |
| [A 名单](../evidence/rescue/a-policy/result.json) | 仅 B | 15,000,000 | 25,000,000 | 25,000,000 | 170,000,000 | [模拟 #3504](../evidence/rescue/a-policy/post-revoke.json) |
| [B 策略](../evidence/rescue/b/result.json) | 仅 B | 15,000,000 | 25,000,000 | 25,000,000 | 155,000,000 | [模拟 #3504](../evidence/rescue/b/post-revoke.json) |
| [B 重开](../evidence/rescue/b-reopen/result.json) | 仅 C | 15,000,000 | 25,000,000 | 25,000,000 | 140,000,000 | [模拟 #3504](../evidence/rescue/b-reopen/post-revoke.json) |
| [边界](../evidence/rescue/boundary/result.json) | 五人，B 在末位 | 15,000,000 + 25,000,000 | 0 | 0 | 100,000,000 | [模拟 #3504](../evidence/rescue/boundary/post-revoke.json) |

- **阶段 A**。初始 `get_mandate` 为空。名单轮写入 B 后在账本 6483026 [读得单项名单](../evidence/rescue/a-policy/configured.json)。[C 的模拟](../evidence/rescue/a-policy/denied.json)在 6483029 命中 #3702，B 的同额付款成功。[显式清除后](../evidence/rescue/a-policy/after-clear.json)在 6483034 读回空，额度仍余 25,000,000，之后撤权折回。
- **阶段 B**。设额 40,000,000。[C 的模拟](../evidence/rescue/b/denied.json)在 6483041 返回 #3702，C 已注册、未冻结、全局及 SAC 均放行，合法证明在本机验证通过。比较[拒前拒后](../evidence/rescue/b/reads/)四账户承诺、委托承诺、盐、额度、公开 SAC 余额与名单，均未改变。B 付款 [`3717fd731cbf7aefc7d2f33fe7a7b7ee596e4dbc146144262726f498d688af78`](../evidence/rescue/rpc/3717fd731cbf7aefc7d2f33fe7a7b7ee596e4dbc146144262726f498d688af78.json) 只含代理一份有效签名。信封大小 33,380 B，指令预算 91,870,039，实际收费 360,653 stroops。[信封资源](../evidence/rescue/resources.json)
- **E2**。在真实 B 付款前，同一状态的[合法对照](../evidence/rescue/b/valid-control.json)模拟成功，[无效证明](../evidence/rescue/b/invalid-proof.json)在账本 6483043 返回 #3506。两份模拟均未签名，坏证明没有广播。合法付款随后在 6483044 成功。
- **撤权与重开**。B 正常撤权后 [get_mandate 为空](../evidence/rescue/b/after-revoke.json)，委托消失。所有轮次撤后 SDK 报 DelegationNotFoundError，RPC 另以旧付款数据模拟命中 #3504。重开同额委托，仅改为 C，[B 命中 #3702](../evidence/rescue/b-reopen/denied.json)，C 首笔同额到账。
- **边界**。[五个不同地址](../evidence/rescue/boundary/configured.json)写入后可读，第五项 B 可实际收款。该项检验名单容量，未给五个地址逐一付款。[第六个地址](../evidence/rescue/boundary/six.json)命中 #3700，[重复地址](../evidence/rescue/boundary/duplicate.json)命中 #3705，均为 RPC 模拟，原名单不变。余 25,000,000 时尝试 25,000,001 被 SDK 本地拒绝，精确付清交易 [`f96770edb288b13cac889a672d268e27f9ebcd11930340f11fc7ed07cfeb0174`](../evidence/rescue/rpc/f96770edb288b13cac889a672d268e27f9ebcd11930340f11fc7ed07cfeb0174.json) 把余量降为零。A 对照的 30,000,000 超额尝试同属本地见证层。
- **审计与守恒**。新装 SDK 以空内存状态从部署账本同步，重放核对 11 个设额及代理付款事件，两通道一致。出资人 100,000,000 + B 85,000,000 + C 15,000,000 + 代理 0 = SAC 池 200,000,000。各阶段池及各人公开 CONF 余额不变，最终无委托、无策略。[重放读回](../evidence/rescue/replay/clean.json) · [原始事件](../evidence/rescue/replay/events.json)。事件未出现明文额度和付款金额字段，地址、名单、存取款金额公开，non-ZK 验证器不提供形式化的金额隐藏保证。

### 实发逐笔核验

各行哈希链接到 `https://soroban-testnet.stellar.org` 的原始 `getTransaction` 响应。第二次逐笔读取核对哈希、账本、终态、信封和结果 XDR。对六个新账户查询 `https://horizon-testnet.stellar.org` 的含失败交易历史，去重 44 笔，集合与 TSV 一致。[复查逐笔日志](../evidence/rescue/readback.log) · [Horizon 原始历史](../evidence/rescue/horizon/) · [第二次 RPC](../evidence/rescue/recheck/)

| 序号 | 阶段 | 动作 | 交易哈希与原始回执 | 账本 | 终态 |
| ---: | --- | --- | --- | ---: | --- |
| 1 | 开户 | `friendbot` | [`a95d43116cb409ad9579ca5c27acc3ec64b689459542904898bad47b61ef59a7`](../evidence/rescue/rpc/a95d43116cb409ad9579ca5c27acc3ec64b689459542904898bad47b61ef59a7.json) | 6482960 | SUCCESS |
| 2 | 开户 | `create_accounts` | [`9f696a67fc26f0bed1554a8755ffe997f8313a3dea1af21765371502fd2f5bb0`](../evidence/rescue/rpc/9f696a67fc26f0bed1554a8755ffe997f8313a3dea1af21765371502fd2f5bb0.json) | 6482962 | SUCCESS |
| 3 | 部署 | `underlying` | [`f0735e792e266b77f0fa5c2d913e8a44b56c55a53781c0770b269b3a4529d8f0`](../evidence/rescue/rpc/f0735e792e266b77f0fa5c2d913e8a44b56c55a53781c0770b269b3a4529d8f0.json) | 6482970 | SUCCESS |
| 4 | 部署 | `allowlist` | [`aee415a657c977d097e837a7e5a45e8178642ba3f9a845211fd6ed24a8899788`](../evidence/rescue/rpc/aee415a657c977d097e837a7e5a45e8178642ba3f9a845211fd6ed24a8899788.json) | 6482972 | SUCCESS |
| 5 | 部署 | `auditor` | [`71fb8102197c06f1f6ecca0c4bcae34bb5325d635635df1be389cbd83d43a18e`](../evidence/rescue/rpc/71fb8102197c06f1f6ecca0c4bcae34bb5325d635635df1be389cbd83d43a18e.json) | 6482974 | SUCCESS |
| 6 | 部署 | `register_key` | [`70dda98e880a53266e9f2554bf30dd8b58d063ff9b9590b6b4a0ee4259ad2d4e`](../evidence/rescue/rpc/70dda98e880a53266e9f2554bf30dd8b58d063ff9b9590b6b4a0ee4259ad2d4e.json) | 6482976 | SUCCESS |
| 7 | 部署 | `upload_token` | [`9606a94d7dc1a2b169460fbb30a08a45cce96f535c62eb0cf0d1ae091c99d296`](../evidence/rescue/rpc/9606a94d7dc1a2b169460fbb30a08a45cce96f535c62eb0cf0d1ae091c99d296.json) | 6482978 | SUCCESS |
| 8 | 部署 | `token` | [`974ab954fc075557f28c037ab0417aeb7e8f648ae15598a02e0d51c9b80db6dc`](../evidence/rescue/rpc/974ab954fc075557f28c037ab0417aeb7e8f648ae15598a02e0d51c9b80db6dc.json) | 6482979 | SUCCESS |
| 9 | 准入与备款 | `alice_allow` | [`8c15d0fdd146a6f18356d8e56fe050d7ef4d18657190c33068dafe64c41a051f`](../evidence/rescue/rpc/8c15d0fdd146a6f18356d8e56fe050d7ef4d18657190c33068dafe64c41a051f.json) | 6482989 | SUCCESS |
| 10 | 准入与备款 | `alice_trust` | [`7293f67870f92419ec6016bccdd3d667f16aec2486d99ed25b9fcfe28b479f43`](../evidence/rescue/rpc/7293f67870f92419ec6016bccdd3d667f16aec2486d99ed25b9fcfe28b479f43.json) | 6482990 | SUCCESS |
| 11 | 准入与备款 | `alice_register` | [`7a9983952754ab77d46ac0fc68d89dc30802d77bfe5a00050532bb8dca31ba7a`](../evidence/rescue/rpc/7a9983952754ab77d46ac0fc68d89dc30802d77bfe5a00050532bb8dca31ba7a.json) | 6482992 | SUCCESS |
| 12 | 准入与备款 | `agent_allow` | [`a692d661d4bda5b8d9bce59e849835af0c4bbfaef88e47182efb37eaaa6bc7d4`](../evidence/rescue/rpc/a692d661d4bda5b8d9bce59e849835af0c4bbfaef88e47182efb37eaaa6bc7d4.json) | 6482993 | SUCCESS |
| 13 | 准入与备款 | `agent_trust` | [`1f2fd687b60aed7f78214c71811b29cc26168e05b395c2d2ba2581d9765096b8`](../evidence/rescue/rpc/1f2fd687b60aed7f78214c71811b29cc26168e05b395c2d2ba2581d9765096b8.json) | 6482994 | SUCCESS |
| 14 | 准入与备款 | `agent_register` | [`52ea773c597e0eef029617485d120599d0729c201a8d0f30b19a9052a940a242`](../evidence/rescue/rpc/52ea773c597e0eef029617485d120599d0729c201a8d0f30b19a9052a940a242.json) | 6482996 | SUCCESS |
| 15 | 准入与备款 | `bob_allow` | [`78aaf9e2a4fa4f9ba687283e9686adc5a2807cb7c46268073fc531f76075b091`](../evidence/rescue/rpc/78aaf9e2a4fa4f9ba687283e9686adc5a2807cb7c46268073fc531f76075b091.json) | 6482997 | SUCCESS |
| 16 | 准入与备款 | `bob_trust` | [`bb1e81246c188025165cf451abf5ee7de50a3f442047ae1463209ca1a51b27e6`](../evidence/rescue/rpc/bb1e81246c188025165cf451abf5ee7de50a3f442047ae1463209ca1a51b27e6.json) | 6482998 | SUCCESS |
| 17 | 准入与备款 | `bob_register` | [`eed97a80730e33b2b2b70e56cb88d3d42ba07705ac7e5ba706b93ad482717c1f`](../evidence/rescue/rpc/eed97a80730e33b2b2b70e56cb88d3d42ba07705ac7e5ba706b93ad482717c1f.json) | 6483000 | SUCCESS |
| 18 | 准入与备款 | `charlie_allow` | [`7a2bd9ad9f706d1adae3e388db2c5d976c5444d52fe6efff4865e628d221edfe`](../evidence/rescue/rpc/7a2bd9ad9f706d1adae3e388db2c5d976c5444d52fe6efff4865e628d221edfe.json) | 6483001 | SUCCESS |
| 19 | 准入与备款 | `charlie_trust` | [`86b7e7cb6da026261e6fc61ac8027907272d05a9c5bb72c048bd6e4419bac35e`](../evidence/rescue/rpc/86b7e7cb6da026261e6fc61ac8027907272d05a9c5bb72c048bd6e4419bac35e.json) | 6483002 | SUCCESS |
| 20 | 准入与备款 | `charlie_register` | [`bfb1e325b74f328f597a5e5df5f1c1e9814eeea0f80d71bba08b54baeb2574cc`](../evidence/rescue/rpc/bfb1e325b74f328f597a5e5df5f1c1e9814eeea0f80d71bba08b54baeb2574cc.json) | 6483003 | SUCCESS |
| 21 | 准入与备款 | `issue` | [`ac30a56e45a7e4b874452805bcd59e5de80a5fe09a0c0a9db44cb1b9ded98276`](../evidence/rescue/rpc/ac30a56e45a7e4b874452805bcd59e5de80a5fe09a0c0a9db44cb1b9ded98276.json) | 6483004 | SUCCESS |
| 22 | 准入与备款 | `deposit` | [`1cec86e869bbfa4457fd17d05f06176e7ab0d9bb35d67d3e8e38f8221172e303`](../evidence/rescue/rpc/1cec86e869bbfa4457fd17d05f06176e7ab0d9bb35d67d3e8e38f8221172e303.json) | 6483005 | SUCCESS |
| 23 | 准入与备款 | `merge` | [`c5922070b1d44466173c2ed9fb0e4605132a6bba412bd876c349ee2464fd88da`](../evidence/rescue/rpc/c5922070b1d44466173c2ed9fb0e4605132a6bba412bd876c349ee2464fd88da.json) | 6483006 | SUCCESS |
| 24 | A 直通 | `set_spender` | [`e19053fa3f1afc0b5aec036270706e9dca120db02f8e428c2eacc667bcdbf8af`](../evidence/rescue/rpc/e19053fa3f1afc0b5aec036270706e9dca120db02f8e428c2eacc667bcdbf8af.json) | 6483018 | SUCCESS |
| 25 | A 直通 | `pay` | [`2c967060007648edf2221c6fea22c27f6d78954647c915d487a8c545c62f7690`](../evidence/rescue/rpc/2c967060007648edf2221c6fea22c27f6d78954647c915d487a8c545c62f7690.json) | 6483020 | SUCCESS |
| 26 | A 直通 | `revoke_spender` | [`53bb07a4741dcd3a65794081e3cd922ac94cd573fa3319279a33b62ec8cfc74a`](../evidence/rescue/rpc/53bb07a4741dcd3a65794081e3cd922ac94cd573fa3319279a33b62ec8cfc74a.json) | 6483022 | SUCCESS |
| 27 | A 名单 | `set_mandate` | [`14ed521816e8911a00f4b2e8d638b2b9fd04116ebcd4130e010da2991f12ec20`](../evidence/rescue/rpc/14ed521816e8911a00f4b2e8d638b2b9fd04116ebcd4130e010da2991f12ec20.json) | 6483026 | SUCCESS |
| 28 | A 名单 | `set_spender` | [`daa0802b498bbd3f3e662d81a1bf25aa07e58322b13839d07c126b0fc969456c`](../evidence/rescue/rpc/daa0802b498bbd3f3e662d81a1bf25aa07e58322b13839d07c126b0fc969456c.json) | 6483028 | SUCCESS |
| 29 | A 名单 | `pay` | [`ae9771479ed4b811c5d30133fbd1746a845bc6b6df48355f664f4b5557788d38`](../evidence/rescue/rpc/ae9771479ed4b811c5d30133fbd1746a845bc6b6df48355f664f4b5557788d38.json) | 6483032 | SUCCESS |
| 30 | A 名单 | `clear_mandate` | [`6ed6455de51c6f8dc08fff6fd7b03ef8f591b17104695560eb8ca08bfbb1dbb8`](../evidence/rescue/rpc/6ed6455de51c6f8dc08fff6fd7b03ef8f591b17104695560eb8ca08bfbb1dbb8.json) | 6483034 | SUCCESS |
| 31 | A 名单 | `revoke_spender` | [`a62ff289ce4cb8a0c5999200c66d042fec30ccf0a8acd07cd17d3f2f05e4476d`](../evidence/rescue/rpc/a62ff289ce4cb8a0c5999200c66d042fec30ccf0a8acd07cd17d3f2f05e4476d.json) | 6483035 | SUCCESS |
| 32 | B | `set_mandate` | [`5bd25829b54b439d75dadadda5044460d5cd572960795d3837ede234ede8ca9e`](../evidence/rescue/rpc/5bd25829b54b439d75dadadda5044460d5cd572960795d3837ede234ede8ca9e.json) | 6483038 | SUCCESS |
| 33 | B | `set_spender` | [`732b4d1cb4e4f50c918993fc39242289b7d2450cdcfdb9d9b015908049e6c90f`](../evidence/rescue/rpc/732b4d1cb4e4f50c918993fc39242289b7d2450cdcfdb9d9b015908049e6c90f.json) | 6483040 | SUCCESS |
| 34 | B | `pay` | [`3717fd731cbf7aefc7d2f33fe7a7b7ee596e4dbc146144262726f498d688af78`](../evidence/rescue/rpc/3717fd731cbf7aefc7d2f33fe7a7b7ee596e4dbc146144262726f498d688af78.json) | 6483044 | SUCCESS |
| 35 | B | `revoke_spender` | [`bb43cd1fd26e8148106a78a3d0e787507ea14ddf6d514451aaaf19587679e791`](../evidence/rescue/rpc/bb43cd1fd26e8148106a78a3d0e787507ea14ddf6d514451aaaf19587679e791.json) | 6483046 | SUCCESS |
| 36 | B 换名单 | `set_mandate` | [`63b15f29489ae3e2162124274fc461a1da556648925a1fe0403cb9c894529d20`](../evidence/rescue/rpc/63b15f29489ae3e2162124274fc461a1da556648925a1fe0403cb9c894529d20.json) | 6483050 | SUCCESS |
| 37 | B 换名单 | `set_spender` | [`4dd5216dad4f94aa283b8fd8e053187292e71fb4a412a0a3977c5d69d84e1834`](../evidence/rescue/rpc/4dd5216dad4f94aa283b8fd8e053187292e71fb4a412a0a3977c5d69d84e1834.json) | 6483052 | SUCCESS |
| 38 | B 换名单 | `pay` | [`00c1f0a61ccf98762a02d08970e5ba14af44ddc1b108dab3243a06f3016034e4`](../evidence/rescue/rpc/00c1f0a61ccf98762a02d08970e5ba14af44ddc1b108dab3243a06f3016034e4.json) | 6483056 | SUCCESS |
| 39 | B 换名单 | `revoke_spender` | [`34669ca4d9c9c471d8512c6ca43a3ba901b1a5413d3221970e18d982d9d65eb9`](../evidence/rescue/rpc/34669ca4d9c9c471d8512c6ca43a3ba901b1a5413d3221970e18d982d9d65eb9.json) | 6483058 | SUCCESS |
| 40 | 边界 | `set_mandate` | [`79b53f7b5e90412ac9f128952994b8b4f028f5f65ff6574a664950c95334e151`](../evidence/rescue/rpc/79b53f7b5e90412ac9f128952994b8b4f028f5f65ff6574a664950c95334e151.json) | 6483061 | SUCCESS |
| 41 | 边界 | `set_spender` | [`89f57a2db34476b83bb2e1d392fc5af15cdb161ae0a0d3b3cbb51936af4d27a4`](../evidence/rescue/rpc/89f57a2db34476b83bb2e1d392fc5af15cdb161ae0a0d3b3cbb51936af4d27a4.json) | 6483063 | SUCCESS |
| 42 | 边界 | `pay` | [`a9f1971faa562cfb803006961ca98fbe5cacf36d55dd09a2a081ba57a1bf938a`](../evidence/rescue/rpc/a9f1971faa562cfb803006961ca98fbe5cacf36d55dd09a2a081ba57a1bf938a.json) | 6483066 | SUCCESS |
| 43 | 边界 | `pay_exact` | [`f96770edb288b13cac889a672d268e27f9ebcd11930340f11fc7ed07cfeb0174`](../evidence/rescue/rpc/f96770edb288b13cac889a672d268e27f9ebcd11930340f11fc7ed07cfeb0174.json) | 6483069 | SUCCESS |
| 44 | 边界 | `revoke_spender` | [`3b9864cc365c169684e905e858bfcb73d5f845647acb4fb3cfaad406e8bd936f`](../evidence/rescue/rpc/3b9864cc365c169684e905e858bfcb73d5f845647acb4fb3cfaad406e8bd936f.json) | 6483071 | SUCCESS |

## 3. 全量测试

[完整合并日志](../evidence/rescue/test-output.log)含三份 BlindCap 相关测试源码、逐例原始输出、直通补丁、全工作区原始输出及附加测试源码。[结构化摘要](../evidence/rescue/test-summary.json) · [独立工作区日志](../evidence/rescue/workspace.log) · [fmt 与 Clippy](../evidence/rescue/quality.log)

| 范围 | 通过 / 总数 | 失败 | 忽略 |
| --- | ---: | ---: | ---: |
| 全部工作区，含 BlindCap | 2,157 / 2,157 | 0 | 0 |
| BlindCap 原生 | 36 / 36 | 0 | 0 |
| 同一批用例加载发布 Wasm | 36 / 36 | 0 | 0 |
| 上游 CompliantToken 对照 | 22 / 22 | 0 | 0 |
| 历史直通补丁对照 | 24 / 24 | 0 | 0 |

同名用例的多次执行分列，不把各组相加。原生和发布 Wasm 测试均使用本地 verifier 夹具，P0 的 #3506 回滚有独立用例。实网 E2 见上节。首次重编因没有系统 cc 中断，已在项目隔离目录内按 Debian 包校验值补齐工具并重跑，未安装到系统。[首次日志](../evidence/rescue/test-attempts/) · [工具校验](../evidence/rescue/toolchain-install.log)。上游清单及稳定版 rustfmt 选项仍有警告。

### BlindCap 逐例结果

| 组别 | 用例 | 原生 | 发布 Wasm |
| --- | --- | --- | --- |
| 上游 | `test::caller_without_a_role_is_rejected` | ok | ok |
| 上游 | `test::clawback_holder_cannot_freeze - should panic` | ok | ok |
| 上游 | `test::clawback_nonce_advances_per_seizure` | ok | ok |
| 上游 | `test::clawback_on_unfrozen_account_fails - should panic` | ok | ok |
| 上游 | `test::clawback_to_the_token_address_fails - should panic` | ok | ok |
| 上游 | `test::disallowed_account_cannot_receive - should panic` | ok | ok |
| 上游 | `test::disallowed_account_cannot_send - should panic` | ok | ok |
| 上游 | `test::force_revoke_spender_folds_the_allowance_into_spendable` | ok | ok |
| 上游 | `test::freezer_cannot_clawback - should panic` | ok | ok |
| 上游 | `test::freezer_cannot_set_compliance_config - should panic` | ok | ok |
| 上游 | `test::frozen_account_cannot_deposit - should panic` | ok | ok |
| 上游 | `test::frozen_account_cannot_transfer - should panic` | ok | ok |
| 上游 | `test::frozen_account_cannot_withdraw - should panic` | ok | ok |
| 上游 | `test::listed_account_registers` | ok | ok |
| 策略 | `test::mandates::bounded_distinct_recipients_and_invalid_replacements_are_atomic` | ok | ok |
| 策略 | `test::mandates::changing_owner_isolates_policy_for_the_same_spender` | ok | ok |
| 策略 | `test::mandates::changing_spender_isolates_policy_for_the_same_owner` | ok | ok |
| 策略 | `test::mandates::d04_p0_spender_transfer_false_returns_3506_preserves_commitments_then_retries` | ok | ok |
| 策略 | `test::mandates::denies_only_c_then_pays_b_from_the_same_live_delegation` | ok | ok |
| 策略 | `test::mandates::empty_policy_denies_all_and_owner_can_replace_it` | ok | ok |
| 策略 | `test::mandates::failed_oz_revoke_rolls_back_policy_removal` | ok | ok |
| 策略 | `test::mandates::forced_revoke_leaves_a_policy_the_owner_can_clear` | ok | ok |
| 策略 | `test::mandates::only_the_owner_can_set_replace_or_clear_the_pair` | ok | ok |
| 策略 | `test::mandates::oz_gates_take_precedence_even_when_c_is_outside_the_mandate` | ok | ok |
| 策略 | `test::mandates::persistent_policy_renews_on_query_and_payment_even_after_separate_delegation_extension` | ok | ok |
| 策略 | `test::mandates::revoke_recovers_remainder_and_reopening_does_not_inherit_the_list` | ok | ok |
| 上游 | `test::one_allowlist_gates_two_tokens` | ok | ok |
| 上游 | `test::policy_none_disables_the_policy_gate` | ok | ok |
| 上游 | `test::revoke_spender_succeeds_after_spender_is_denied` | ok | ok |
| 上游 | `test::sac_deauthorized_account_is_blocked - should panic` | ok | ok |
| 上游 | `test::set_compliance_config_replaces_the_policy` | ok | ok |
| 上游 | `test::set_spender_to_denied_spender_fails - should panic` | ok | ok |
| 直通 | `test::unconfigured_spender_payment_debits_escrow_and_credits_recipient` | ok | ok |
| 直通 | `test::unconfigured_spender_payment_preserves_all_three_oz_gates` | ok | ok |
| 上游 | `test::unfreeze_restores_a_frozen_account` | ok | ok |
| 上游 | `test::unlisted_account_cannot_register - should panic` | ok | ok |

## 4. 公开仓与提交前余项

本地 `repo/` 原为分离 HEAD，现为 `blindcap-rescue` 分支，基于 OZ v0.8.0 的 `ddc327eb92d63709436da3a8455f641c2d5476c5`。345 个新增或修改文件已暂存，`git diff v0.8.0 -- packages/` 为 0 字节。旧队列和旧成包草稿保留在仓库外。本轮完成时间晚于原 G2 时间门，不追认旧轮按时通过。

| 内容 | 位置 |
| --- | --- |
| 合约、策略和测试 | [BlindCap 源码](../repo/examples/confidential/blindcap-token/src/) · [策略测试](../repo/examples/confidential/blindcap-token/src/test/mandates.rs) · [原版测试](../repo/examples/confidential/compliant-token/src/test.rs) · [Cargo.lock](../repo/Cargo.lock) |
| 构建、部署、复跑 | [构建脚本](../repo/scripts/build.sh) · [锁定 SDK 安装](../repo/scripts/install-sdk.sh) · [Testnet 入口](../repo/scripts/testnet.sh) · [离线及在线核验](../repo/scripts/verify.mjs) |
| 可公开材料 | [README](../repo/README.md) · [只读演示](../repo/demo/index.html) · [公开回执及模拟](../repo/evidence/testnet/) · [公开测试记录](../repo/evidence/local/) |
| 复验 | [暂存副本离线](../evidence/rescue/verify-staged.log) · [暂存副本公开读回](../evidence/rescue/verify-staged-live.log) · [测试源码复跑](../evidence/rescue/staged-contract.log) · [演示页检查](../evidence/rescue/demo-check.log) |

暂存副本离线核对 44 笔信封和 32 项模拟检查，在线再次读回通过。演示页在 320、390、768、1000、1280 像素窗口验证两种名单及证据链接。测试身份、钱包状态、私有审计材料和项目外路径未打包。原始 RPC 证据已归档，网络保留窗口或 Testnet 重置可能影响日后在线复查。全新 SDK 验证采用空状态重放和只读复核，本轮仅部署一个 BlindCap 实例。

**待提交事项**。仍需选择有写权限的目标仓，当前 `origin` 指向上游 OpenZeppelin，且本地基线为浅克隆。获准后再创建提交，核对目标仓和历史完整性，推送并确认公开链接。按本轮数据更新赛事文案和演示入口，避免使用旧 B2 草稿，再由授权方提交 BUIDL。未录制可选视频。用户提供的截止时间为 2026-12-30 04:00 CST。此处按本轮指令停止。
