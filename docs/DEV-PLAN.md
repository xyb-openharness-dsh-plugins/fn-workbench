# 开发计划（DEV-PLAN · 小粒护宝 FnPal）

## 1. 阶段路线图（M0–M6）

| 阶段 | 目标 | 核心产物 | 门禁 / 签认 |
| --- | --- | --- | --- |
| M0 | 领单查重与脚手架初始化 | `package.json`, `project.config.json`, `PROGRESS.md` | `check-claim-guard.mjs` |
| M1 | 医学调研、需求规格与交互路径 | 13 份 M1 文档 + `README.md` 疾病概要 | `docs/signoffs/G1-自动签认.md` |
| M2 | 精致 HTML 交互原型 | `prototypes/v0.2/index.html`（含看板、3D 翻转指标卡、一图秀、MASCC 要素表、双红线卡） | 浏览器实测 + 视觉审阅 |
| M3 | 数据模型与建表契约 | `schema/0001_initial.sql`, `schema/freeze-contract.md` | `docs/signoffs/G3-自动签认.md` |
| M4 | 2026 临床研究真实快照 | `scripts/fetch-fn-trials-2026.mjs`, `research/fn/*` | `check-trial-snapshot.mjs`（无 `--if-present`） |
| M5 | DSH 全栈后端、前端装配与单测 | `dsh/index.js`, `lib/client.js`, `lib/layout.js`, `public/`, `test/*.test.mjs` | `npm run check && npm run test` |
| M6 | 浏览器探针、视觉验收与打包 | `docs/screenshots/`, `npm run release:check`, `npm pack` | 视觉肉眼验收 + 装机验证 |

## 2. 关键医学与工程里程碑依赖

1. **M1 → M2**：`docs/INTERACTION-DESIGN.md`（IP1–IP10）与 `docs/CLINICAL-DATA.md` 签认后方可启动 HTML 原型构建。
2. **M4 并行于 M1/M2**：`research/fn/fn_trials_2026.sqlite` 就绪后，去掉 `package.json` 中 `check-trial-snapshot.mjs` 的 `--if-present`，确保后续所有构建均强制校验快照完整性。
3. **M5 双门禁前置**：`package.json` 的 `check` 脚本首两项已锁定为 `node scripts/check-frontend-syntax.mjs . && node scripts/check-css-classes.mjs .`，确保前端无语法错误且未定义 CSS 类 ≤ 2。

## 3. 风险与缓释

- **风险 1（越界医疗裁定）**：MASCC/CISNE 容易误写成「低危/高危结论」。缓释：数据结构禁止出现 `riskLevel`/`judgment`/`conclusion` 等判定列，由 `check-wording.mjs` 自动拦截。
- **风险 2（粒缺期错误测温引导）**：普通发热记录常含肛温选项。缓释：测温部位枚举仅允许 `口腔 / 耳温 / 腋温`，并在录入表单与看板常驻「粒缺期禁肛温/灌肠/直肠指检」红线提示。
- **风险 3（临床试验通道不稳定）**：MCP 部分数据源可能超时。缓释：`fetch-fn-trials-2026.mjs` 内置 `unified-trial-mcp` + ClinicalTrials.gov v2 REST API 双通道兜底，如实记录终态。
