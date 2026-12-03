# 任务文档编写与全生命周期规范 (Task Document Standard)

> **权威静态宪章**：[`docs/standards/task-document-standard.md`](file:///home/white/github/juya-news-card/docs/standards/task-document-standard.md)  
> **专属智能体技能**：[`.agents/skills/task-lifecycle-workflow/SKILL.md`](file:///home/white/github/juya-news-card/.agents/skills/task-lifecycle-workflow/SKILL.md)  
> **单一可信模板资产**：[`.agents/skills/task-lifecycle-workflow/resources/TEMPLATE-TASK.md`](file:///home/white/github/juya-news-card/.agents/skills/task-lifecycle-workflow/resources/TEMPLATE-TASK.md)

本文档规定 `juya-news-card` 项目中任务方案（Task Document）的立项决策树、三级物理路径命名规约、标准结构与质量门禁红线。

---

## 零、 任务立项量化决策树 (Quantitative Decision Tree)

全仓执行“三命中两必立项”量化标准，确保治理严谨且不过度繁琐：

### 1. 三维评估指标
- **维度 1：跨模块影响**：改动涉及 2 个及以上核心子域（例如 `src/` 前端、`src/templates/` 模板体系、`server/` + `pages/api/` 服务端、`scripts/` CLI/便携包）；
- **维度 2：核心契约或构建链路变动**：涉及 API 请求/响应契约、模板接口 `TemplateConfig` / `meta.json`、SSR HTML 渲染协议、Playwright 渲染链路或 `next.config.ts` / 便携包打包链路；
- **维度 3：公共导出或状态流重构**：涉及全局配置结构、模板注册/加载机制、状态缓存策略或安全鉴权逻辑调整。

### 2. 立项决策规则
- **强制立项（命中 2 项及以上）**：必须先通过 `./task new` 定号立项、起草方案、经人工审查确认后再实施；
- **建议立项（命中 1 项且改动 >= 4 个文件或有明显风险）**：建议立项留存设计方案与回滚预案；
- **免立项快速通道（Exempt）**：仅限纯文案错别字修复、注释补充、单文件局部样式微调或变更 <= 2 文件且不改变任何契约的小型 bug 修复。

---

## 一、 命名与物理目录规约

| 阶段 / 类型 | 物理路径 | 职责与规范 |
| :--- | :--- | :--- |
| **活跃任务 (Active)** | `docs/tasks/<NNN>-<slug>.md` 或 `docs/tasks/<NNN>-<topic>/` | 正在规划、评审或实施中的任务；保持活跃目录清爽 |
| **需求草案 (Draft)** | `docs/tasks/draft-<topic>-plan.md` | 尚未正式立项的探索草案，不占用数字编号 |
| **规范模板 (Template)** | `.agents/skills/task-lifecycle-workflow/resources/TEMPLATE-TASK.md` | 唯一权威方案模板 |
| **历史归档 (Archive)** | `docs/tasks/archive/<NNN>-<slug>.md` 或 `docs/tasks/archive/<NNN>-<topic>/` | 交付并通过四维审计后由 `./task archive` 移入归档 |

### 三级任务层级划分
1. **L1 专题目录**：`docs/tasks/<NNN>-<topic>/` — 内部必须包含 `README.md` 作为专题背景与子任务清单，不占用 `01-` 数字编号；
2. **L2 任务文件**：独立任务 `<NNN>-<slug>.md`；专题子任务 `<NN>-<slug>.md`（禁止带 `-plan` 后缀，禁止使用 `phase-X` / `stage-X`）；
3. **L3 任务内执行阶段**：单个任务文档内部的 `阶段 1 / 阶段 2 / 阶段 3` 执行颗粒度。

---

## 二、 流程门禁与工程红线 (Quality Guardrails)

1. **未确认严禁实施门禁**：立项并起草方案后必须停下来向用户汇报，等待明确批准后方可修改业务代码；
2. **严格 0 Unicode Emoji**：所有代码、配置、提交信息、任务方案与规范文档严禁包含任何 Unicode Emoji；
3. **大盘零手改原则**：严禁手动编辑 `docs/tasks/README.md`，统一由 `./task sync` 自动生成；
4. **安全与隐私红线**：严禁提交 `.env`、`data/settings.json` 或任何真实 API Key；
5. **验证门禁**：交付前必须按影响范围运行 `npm run typecheck`、`npm run test`、`npm run audit-themes:strict`、`npm run check` 及 `./task check`。

---

## 三、 标准作业流速查

```text
1. 立项定号与建稿：./task new <id> <slug> --create
2. 人工审查与确认：汇报方案摘要、文件意图锁与风险，等待明确许可
3. 上下文提取实施：./task prompt <id> -> 按方案编码与定向验证
4. 锁定交付基线：  ./task finish <id>
5. 审计与物理归档：./task archive <id> && ./task sync && ./task check
```
