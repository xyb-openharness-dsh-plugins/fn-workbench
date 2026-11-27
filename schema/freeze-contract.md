# Schema 冻结契约（小粒护宝 FnPal · 发热性中性粒细胞减少 FN · CX-006）

- 冻结迁移文件：`schema/0001_initial.sql`
- 全量镜像文件：`schema/schema.sql`
- SHA-256：`782213231a9dd045cc67cce2292f1ec6c73869888518e00e255c1355be3614fa`
- 冻结日期：`2026-11-27`

## 不可变契约

1. `0001_initial.sql` 冻结后禁止原地修改，后续变更只能新增 `0002_*.sql` 增量迁移。
2. `schema/schema.sql` 必须与 `schema/0001_initial.sql` 保持逐字节一致。
3. 全库 17 张表严禁出现任何判读类、风险分层推算类、抗感染决策推算类或入选资格类列名（零 `diagnosis` / `risk_level` / `eligible`）；发热阈值、MASCC/CISNE 客观要素、1h 抗菌窗与禁肛温红线仅原话照录与客观测量。
4. 所有私密敏感表均带 `is_private` 字段（`feelings_logs` 缺省为 `1`），看板摘要 / 复诊导出 / AI 对话上下文三出口共享 `lib/privacy.mjs` 强制隔离。
