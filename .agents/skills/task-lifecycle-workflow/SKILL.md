---
name: task-lifecycle-workflow
description: juya-news-card 任务全生命周期治理与 AI Agent 研发协同工作流。指导智能体严格遵循“立项定号 -> 方案起草与人工确认 -> 上下文提取 -> 编码实施与验证 -> 交付锁定 -> 审计归档”六阶段法定闭环，消费 task-cli 脚手架，保障全仓 0 Emoji、0 死链与 SSOT 架构一致性。
---

# 任务全生命周期治理与 AI Agent 研发协同工作流 (Task Lifecycle Workflow)

> **权威静态宪章**：[`docs/standards/task-document-standard.md`](file:///home/white/github/juya-news-card/docs/standards/task-document-standard.md)  
> **单一可信模板资产**：[`.agents/skills/task-lifecycle-workflow/resources/TEMPLATE-TASK.md`](file:///home/white/github/juya-news-card/.agents/skills/task-lifecycle-workflow/resources/TEMPLATE-TASK.md)  
> **脚手架入口**：`./task <command>`、`npm run task -- <command>` 或 `node .agents/skills/task-lifecycle-workflow/scripts/task-cli.mjs <command>`

本文档定义 `juya-news-card` 仓库中 **任务立项、方案设计、人工审查确认、智能体派发、编码实施、交付锁定、质量审计与物理归档** 的标准作业流（SOP）。

---

## 一、 核心理念与四大铁律 (The 4 Iron Laws)

1. **铁律 1：【立项定号唯一可信源 (`./task new`) 与未明确指示严禁擅自实施门禁】**
   - 凡规划新任务或子任务，**严禁凭经验或肉眼翻查大盘推测编号**；
   - 100% 强制先执行 `./task new` 获取全局主任务编号，或执行 `./task new <topic>` 推导专题子任务编号；
   - 支持 `--create` 一键基于 `resources/TEMPLATE-TASK.md` 生成方案骨架；
   - **【未明确指示严禁擅自实施门禁】用户没有明确发出“开始实施”指令前，严禁任何擅自做主的实施行为**。凡立项定号与起草方案，智能体在方案落盘后必须在当前回合停下来向用户展示方案要点、影响面与风险评审清单，主动征求确认。在未获得用户明确批准前，严禁修改任何业务代码或派发带有写权限的子智能体。
2. **铁律 2：【智能体上下文注入标准 (`./task prompt <id>`)】**
   - 主智能体在进入实施阶段或向子智能体派发研发任务前，**强制调用 `./task prompt <id>` 提取结构化上下文**；
   - 结构化提取方案路径、涉及模块、**操作意图锁（`[ENHANCE]` / `[CREATE]` / `[REFACTOR]` / `[COMPAT]` / `[DELETE]`）**、核心交付目标、验收清单与实施铁律，防止上下文丢失或范围漂移。
3. **铁律 3：【交付锁定与基线写入 (`./task finish <id>`)】**
   - 任务功能开发完毕且对应测试、类型检查、审计脚本全部通过后，**必须执行 `./task finish <id>`**；
   - CLI 自动将方案标头的任务状态更新为 `已完成 (Completed)`，并写入当前 Git HEAD 短哈希与完成日期。
4. **铁律 4：【智能体归档评估审计与物理迁移 (`./task archive <id>`)】**
   - **严禁跳过质量评估直接机械归档**：物理归档前，智能体必须对照下方四维核对清单核查真实代码事实；
   - 评估合格后调用 `./task archive <id>`，执行 `git mv`（非 git 跟踪文件则直接移动）移入 `docs/tasks/archive/`，并运行 `./task sync` 与 `./task check` 校验大盘健康。

---

## 二、 智能体法定六阶段作业流 (The 6-Phase Agent SOP)

```mermaid
flowchart TD
    P1["阶段 1: 立项定号与防撞校验 (./task new)"] --> P2["阶段 2: 方案起草、意图锁声明与人工确认门禁"]
    P2 -->|"用户明确批准实施"| P3["阶段 3: 上下文提取与任务派发 (./task prompt)"]
    P3 --> P4["阶段 4: 编码实施与定向验证 (test / typecheck / audit)"]
    P4 --> P5["阶段 5: 锁定交付与基线写入 (./task finish)"]
    P5 --> P6["阶段 6: 四维审计与物理归档 (./task archive)"]
```

### 阶段 1：立项定号与防撞校验 (Task Allocation & Validation)
1. 对照 [`docs/standards/task-document-standard.md`](file:///home/white/github/juya-news-card/docs/standards/task-document-standard.md) 中的“三命中两必立项”量化决策树，确认本次改动是否需要立项；
2. 执行定号推导：
   - 全局新主任务：`./task new`
   - 专题子任务：`./task new <topicId>`（如 `./task new 001` 推导 `001-01`）
   - 指定编号防撞校验：`./task new 005`
3. 一键创建方案骨架：
   - 单任务：`./task new <id> <slug> --create`
   - 专题目录：`./task new <id> <slug> --topic --create`

### 阶段 2：方案起草、意图锁声明与人工确认门禁 (Draft, Intent Lock & Human Gate)
1. **真实代码摸底**：使用只读命令检索 `src/`、`app/`、`pages/api/`、`server/`、`scripts/`、`tests/`，杜绝凭空假设；
2. **显式声明文件操作意图锁**：
   - `[ENHANCE]`：已有文件增量增强，**严禁新建平行重复文件**；
   - `[CREATE]`：经摸底确认不存在的新文件；
   - `[REFACTOR]`：存量代码重构或平移，需说明向下兼容策略；
   - `[COMPAT]`：兼容性兜底与边界保护；
   - `[DELETE]`：安全清理废弃代码或过时配置；
3. **特性分支大盘 0 冲突原则**：开发分支期间严禁手动编辑 `docs/tasks/README.md`，统一通过 `./task sync` 自动生成；
4. **【强制停顿】人工审查与确认门禁**：方案落盘后必须在当前回合停下来向用户汇报方案摘要、文件清单、风险点与测试计划，**等待用户明确发出“可以实施 / 开始开发”等许可后再进入阶段 3/4**。

### 阶段 3：上下文提取与派发 (Context & Prompt Injection)
- 执行 `./task prompt <id>`（或 `./task prompt <id> --json`）获取结构化上下文，确保实施范围严格对齐方案承诺。

### 阶段 4：编码实施与定向验证 (Implementation & Verification)
1. **严格 0 Unicode Emoji**：所有代码、配置、注释、方案文档与提交信息严禁包含 Unicode Emoji；
2. **定向验证门禁**（按改动范围执行）：
   - 类型检查：`npm run typecheck`（涉及严格模块时追加 `npm run typecheck:strict`）；
   - 单元测试：`npm run test`；
   - 模板与渲染改动：`npm run audit-themes:strict`、`npm run audit-themes:runtime:critical`；
   - 构建与交付前验证：`npm run check`（`typecheck + next build`）；
3. **安全与隐私红线**：严禁提交 `.env`、`data/settings.json` 或任何真实 API Key；涉及便携包脚本时需确保脱敏检查通过。

### 阶段 5：锁定交付与基线写入 (Task Finish & Baseline Lock)
- 验证全部绿灯后执行：`./task finish <id>`（需要刷新大盘时追加 `--sync`）；
- 自动将状态置为 `已完成 (Completed)` 并写入当前 Git HEAD Commit 与日期。

### 阶段 6：四维审计与物理归档 (Archival Audit & Migration)
1. 按下方四维核对清单审查代码事实；
2. **两级归档粒度契约**：
   - 独立单任务：执行 `./task archive <id>` 移入 `docs/tasks/archive/<NNN>-<slug>.md`；
   - 专题子任务：子任务不单独归档，待专题内全部子任务均 `已完成` 后，执行 `./task archive <topicId>` 将整个专题目录归档至 `docs/tasks/archive/<NNN>-<topic>/`；
3. 执行 `./task sync` 与 `./task check`，确保死链数 = 0、Emoji 违规数 = 0。

---

## 三、 智能体归档评估审计四维核对清单 (Archival Audit Checklist)

| 审查维度 | 核心核对内容 | 不合格处理方案 |
| :--- | :--- | :--- |
| **1. 方案承诺 vs 代码事实** | 对照方案中的交付目标与实施清单，确认所有承诺文件已真实修改/创建，无未实现的 TODO 或占位空函数。 | 补齐缺失逻辑，未完成严禁归档。 |
| **2. 验证与测试质量门禁** | 受影响模块对应的 `typecheck` / `test` / `audit-themes` 全部通过（PASS），无回归错误。 | 修复失败项直至全绿。 |
| **3. 全局红线与安全合规** | 检查 `git diff` 确保 0 Unicode Emoji、无密钥/敏感路径泄漏、未误改无关文件。 | 立即清洗违规内容。 |
| **4. Git 洁净度与向下兼容** | 检查 `git status` 无预期外临时文件；既有 API、CLI、SSR 与便携包链路保持向下兼容。 | 清理冗余文件并补齐兼容处理。 |

---

## 四、 task-cli 命令行速查表

| 命令 | 用途 |
| :--- | :--- |
| `./task init` | 初始化 `docs/tasks/` 大盘、根目录 `./task`、`scripts/task-cli.mjs` 与 `package.json` 脚本 |
| `./task list [--all]` | 查看活跃任务（`--all` 包含归档与草案；支持 `-s <关键词>`、`--status <状态>`） |
| `./task show [id] [-f]` | 查看指定（或最新）任务元数据、目标与清单（`-f` 输出完整正文） |
| `./task new [id\|topic] [slug] [--topic] [--create] [--sync]` | 自动定号、防撞校验并一键基于模板创建任务或专题骨架 |
| `./task prompt <id> [--json]` | 提取结构化实施上下文（路径、目标、意图锁、验收清单与铁律） |
| `./task finish <id> [--sync]` | 锁定交付状态为 `已完成 (Completed)` 并写入 Git HEAD 基线 |
| `./task archive <id> [--dry-run] [--force] [--sync]` | 审计后物理归档至 `docs/tasks/archive/` |
| `./task sync` | 扫描物理任务文件，全自动重构 `docs/tasks/README.md` 大盘 |
| `./task check [--fix]` | 审计大盘死链、待归档任务与 Unicode Emoji 违规（`--fix` 自动清洗 Emoji） |
| `./task stats` | 输出任务状态分布与健康统计 |
