# 项目进度（小粒护宝 FnPal · 发热性中性粒细胞减少工作台）

- **包名**：`@xyb-community/fn-workbench`
- **Slug**：`fn`
- **品牌**：小粒护宝 FnPal
- **病种**：发热性中性粒细胞减少（Febrile Neutropenia, FN · CX-006）
- **当前版本**：`0.1.0`

## 里程碑状态

| 阶段 | 内容 | 状态 | 产物 |
| --- | --- | --- | --- |
| M0 | 领单查重与工程初始化 | 已完成 | `package.json`, `project.config.json`, `PROGRESS.md` |
| M1 | 医学调研、需求与交互设计 | 已完成 | `docs/SPEC.md`, `docs/DEV-PLAN.md`, `docs/DEV-REQUIREMENTS.md`, `docs/DEV-REQUIREMENTS-2026-11-27.md`, `docs/DIFF-MATRIX.md`, `docs/PATIENT-FLOW.md`, `docs/SCENARIOS.md`, `docs/USER-RESEARCH.md`, `docs/INTERACTION-DESIGN.md`, `docs/CLINICAL-DATA.md`, `docs/HVT-REVIEW.md`, `docs/signoffs/G1-自动签认.md` |
| M2 | 精致 HTML 原型与疾病概要 | 待开始 | `prototypes/v0.2/` |
| M3 | 数据模型与建表脚本 | 待开始 | `schema/0001_initial.sql`, `schema/freeze-contract.md`, `docs/signoffs/G3-自动签认.md` |
| M4 | 临床研究真实快照 | 已完成 | `scripts/fetch-fn-trials-2026.mjs`, `research/fn/`（72 条记录，28 条标题相关，已通过 `check-trial-snapshot.mjs`） |
| M5 | 全栈后端、MinerU 与测试 | 待开始 | `dsh/`, `lib/client.js`, `test/*.test.mjs` |
| M6 | 浏览器探针、截图与装机推送 | 待开始 | `docs/screenshots/`, `.tgz` 装机 |
