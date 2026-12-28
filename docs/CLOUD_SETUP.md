# 云资源与兼容边界

核对日期：2026-12-28。本文说明当前代码依赖的云开发资源、超时与触发器配置及历史客户端兼容边界；本地配置文件不等同于现网控制台实时状态，生产配置以云开发控制台核验为准。

## 环境

`miniprogram/app.js` 默认配置：

```js
const ENV_ID = 'cloud1-d7gykoaktfc01fbf0'
```

这是共享生产环境（AppID：`wxcbe8ad6ea0b2d39c`），没有独立 `dev` 云环境。普通本地开发与真机预览均直连生产；云函数一经部署立即影响所有线上用户。仅当 `ENV_ID` 临时设为 `STAX_REPLACE_ME_BEFORE_DEPLOY` 时启用内存 Mock，详见 [演示说明](DEMO.md)。

## 集合与职责

当前代码使用八个集合。已有环境只做核对，不重复初始化或清空。

| 集合 | 用途 | 写入责任 |
| --- | --- | --- |
| `users` | 身份、昵称头像、派生统计、统计计算令牌 | 用户及结算相关云函数 |
| `games` | 房间配置、成员、座位、结算、版本与待补算标记 | 创建、加入、记账、结算等云函数 |
| `transactions` | 买入、结算、费用、修正及撤销元数据 | 记账与结算云函数 |
| `circles` | 积分榜、成员和当前赛季 | 积分榜管理云函数 |
| `seasons` | 赛季结果、比赛摘要、计算版本 | 赛季计算与管理云函数 |
| `opReceipts` | 持久化操作幂等回执 | 创建、记账与结算云函数 |
| `terms` | 术语词典种子内容 | `seedTerms` |
| `handRanks` | 历史起手参考种子集合（新版起手参考已内置静态矩阵，不再强依赖该集合分页读取） | `seedTerms` |

## 数据权限边界

- 业务写入全部走云函数鉴权，不开放前端直接写库。
- `opReceipts` 仅云函数读写，前端不可直接读写。
- 记录详情页仍直接读取/订阅 `games` 与 `transactions`；积分榜详情通过 `getSeasonView` 获取裁剪视图并校验赛季归属。
- 不能一刀切关闭集合读权限，否则会打断仍在线上运行的旧客户端直读链路；也不能为了排障把 `users` 集合简单放宽为全员可读整份文档。权限收口需先盘点旧客户端请求，再分阶段迁移到受控读取接口。

## 查询索引核对参考

以下为当前核心查询形状，需结合云开发控制台实际索引配置与慢查询提示核实，不要随意删除已有生产索引：

| 集合 | 过滤与排序 | 对应路径 |
| --- | --- | --- |
| `games` | 本人成员、已结束、本人可见；按结束时间分页 | 战绩、个人聚合 |
| `games` | 本人成员；`startedAt` 降序 | 可见页面近期记录订阅 |
| `games` | `status`、`players.openid`；`_id` 升序 | 派生个人统计重算 |
| `games` | `derivedPending`、`derivedRetryAfter` | 失败补算定时任务 |
| `games` | 已结束与赛季时间窗 | 赛季计分 |
| `games/circles` | `inviteCode` 与状态 | 分享加入及旧调用兼容 |
| `transactions` | `gameId`；`timestamp` 降序、`_id` 降序 | 全部流水稳定分页 |
| `users` | `_openid` | 身份、资料和统计查询 |
| `circles` | 活跃状态、成员；按 `_id` 分页 | 相关积分榜重算 |
| `seasons` | `circleId`、赛季状态与时间 | 赛季读取和结账 |

## 云函数目录（共 22 个）

| 职责 | 函数 |
| --- | --- |
| 用户与资料 | `whoami`、`getAvatars` |
| 积分记录 | `createGame`、`joinGame`、`recordTransaction`、`settleGame`、`deleteGameRecord` |
| 积分榜管理 | `createCircle`、`joinCircle`、`leaveCircle`、`dissolveCircle`、`removeCircleMember` |
| 赛季计算 | `calcSeasonScore`、`settleSeason`、`resetSeason`、`excludeGame` |
| 受控读取与聚合 | `getSeasonView`、`getMyAnalytics`、`getGameView` |
| 内容与兼容保留 | `seedTerms`、`aiReview`、`termAi`、`kickMember`（历史保留） |

`aiReview` 与 `termAi` 当前使用规则模板返回，外部大模型分支为占位回退实现；趋势解读在前端本地同步生成，`getMyAnalytics` 同步维护云端镜像与兼容返回字段。

## 云函数部署与配置同步原则

1. 部署前必跑 `npm run check`、`npm run lint`、`git diff --check`。
2. 仅部署有实际代码或配置变更的函数，对照该函数现网实际基线核查 `git diff`。
3. 整目录上传并云端安装依赖：`settleGame` 不可漏传 `derived-stats.js` 与 `config.json`；`getMyAnalytics` 不可漏传 `analytics.js`、`stats.js`、`trend-note.js`。
4. 遵循“先部署云函数/配置 → 验证线上旧前端正常 → 再上传新小程序前端”的固定顺序。

## 定时器、超时与补算

| 函数 | 仓库 `config.json` 配置 | 职责说明 |
| --- | --- | --- |
| `settleGame` | `retryDerivedStats`（每分钟）；`timeout: 20` | 结算事务、派生同步及每分钟最多一场到期补算 |
| `settleSeason` | `settleExpiredSeasons`（`0 0 4 * * * *`）；`timeout: 20` | 每日检查到期赛季并自动结账归档 |
| `calcSeasonScore` / `resetSeason` / `excludeGame` / `deleteGameRecord` | `timeout: 20` | 赛季计分与个人全量历史派生统计重算，避免场次增多后触碰默认 3 秒上限 |
| `getMyAnalytics` / `getSeasonView` / `getGameView` | `timeout: 15` | 历史战绩多维聚合与长流水分页读取 |
| `createGame` / `joinGame` / `recordTransaction` | `timeout: 10` | 核心记账与幂等回执事务在冷启动/弱网下的安全余量 |
| `seedTerms` | `timeout: 20` | 术语种子初始化（日常发版不执行） |

注意：本地 `config.json` 变更不会自动同步至现网。需在微信开发者工具右键函数目录执行 **「上传云函数配置」**（或「上传并部署」），并在云开发控制台核实触发器启用状态与超时数值。

## 种子数据注意

`seedTerms` 默认 `reset: true`，执行后会清空所选内容集合再重建，**严禁作为日常发版步骤执行**。仅在空环境初始化或经明确授权重建词条时单独调用（如 `{ "reset": true, "only": "terms" }`）。
