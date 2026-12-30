# StaxKit

开工前必读 [AGENTS.md](AGENTS.md) —— 云函数契约红线与多 Agent 协作规则（均来自真实线上事故）。

核心一句话：本地直连生产云环境 `cloud1-d7gykoaktfc01fbf0`，云函数部署即全网生效；**只加不删、不按枚举名拒绝、不收紧老校验**，改云函数必同步 `cloud-mock.js` 并跑通 `npm run check` 后再部署，永远**先函数后前端**。

维护日期：2026-12-30。

- 优先级：数据准确 > 体验 > 性能；完整缓存一次呈现、全部流水、静默校准不能退化。
- 当前能力与待发版本状态以 [README](README.md) 和 [RELEASE_0.3.10](docs/RELEASE_0.3.10.md) 为入口，不把本地提交直接等同于已上线。
- 云资源、超时配置与旧客户端权限边界见 [CLOUD_SETUP](docs/CLOUD_SETUP.md)；发版按 [RELEASE_CHECKLIST](docs/RELEASE_CHECKLIST.md) 验收。
- 统计纯函数的前后端镜像（如 `derived-stats.js`、`analytics.js`、`stats.js`、`trend-note.js`）修改时必须同步维护。未经明确确认，不部署云函数、不执行 `seedTerms` 或改写生产数据。
