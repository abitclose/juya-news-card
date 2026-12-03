# Agent 指引（juya-news-card）

本仓库为基于 **Next.js 15 + React 19 + TypeScript** 的 AI 新闻卡片生成与渲染工具（一体化页面 + API、174 套视觉模板、SSR + Playwright 渲染、CLI 与 Windows 便携版打包）。

---

## 一、 必读入口

- 项目架构与数据流：[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- 任务文档规范与立项决策树：[`docs/standards/task-document-standard.md`](docs/standards/task-document-standard.md)
- 任务全生命周期工作流 SOP：[`.agents/skills/task-lifecycle-workflow/SKILL.md`](.agents/skills/task-lifecycle-workflow/SKILL.md)
- 任务大盘（自动生成，严禁手改）：[`docs/tasks/README.md`](docs/tasks/README.md)
- 本地 CLI 出图操作技能：[`.agents/skills/juya-news-card-operator/SKILL.md`](.agents/skills/juya-news-card-operator/SKILL.md)

---

## 二、 核心工作机制（立项 -> 审查 -> 确认 -> 实施 -> 交付 -> 归档）

凡满足 [`docs/standards/task-document-standard.md`](docs/standards/task-document-standard.md) “三命中两必立项”标准，或用户明确要求立项的改动，**必须严格执行以下六阶段闭环**：

1. **立项定号**：执行 `./task new` 获取唯一递增编号（严禁肉眼猜号），使用 `./task new <id> <slug> --create` 基于标准模板生成方案文件；
2. **代码摸底与方案起草**：先对真实代码执行只读检索，在方案中显式标注每个变更文件的操作意图锁（`[ENHANCE]` / `[CREATE]` / `[REFACTOR]` / `[COMPAT]` / `[DELETE]`）；
3. **【硬性门禁】人工审查与确认**：方案落盘后**必须停下来向用户汇报方案要点、变更清单与风险点**；在未收到用户明确“可以实施 / 开始开发”指令前，**严禁修改任何业务代码**；
4. **上下文提取与实施**：收到许可后执行 `./task prompt <id>` 对齐范围，按方案编码并完成定向验证；
5. **锁定交付基线**：验证全部通过后执行 `./task finish <id>` 写入 `已完成 (Completed)` 与 Git HEAD 基线；
6. **四维审计与归档**：对照四维归档核对清单复查后执行 `./task archive <id>`、`./task sync` 与 `./task check`。

---

## 三、 目录与模块边界

| 路径 | 职责 |
| :--- | :--- |
| `app/` | Next App Router 入口页面与 `/healthz` 健康检查 |
| `pages/api/` | Next API 路由（`/api/generate`、`/api/render`、`/api/config`、`/api/settings`、`/api/themes`、`/api/healthz`） |
| `server/` | 服务端核心运行时（LLM 调用、凭证校验与持久化 `data/settings.json`、SSR 桥接、Playwright 渲染） |
| `src/` | 前端应用（MUI v7 界面、浏览器端 PNG/SVG 导出、Markdown/JSON 解析、全局设置） |
| `src/templates/` | 174 套视觉主题模板、元数据 `meta.json`、分类目录 `catalog.ts`、客户端注册表与 SSR 运行时 |
| `scripts/` | CLI 生图/离线渲染、模板元数据生成、契约/视觉/运行时审计、Windows 便携包组装与路径脱敏 |
| `tests/` | 基于 Node 原生测试运行器 (`node --import tsx --test`) 的单元测试与契约测试 |
| `docs/tasks/` | 任务方案大盘与归档目录（由 `./task` 维护） |

---

## 四、 常用验证与审计命令

| 场景 | 命令 |
| :--- | :--- |
| 任务生命周期管理 | `./task <list\|show\|new\|prompt\|finish\|archive\|sync\|check\|stats>`（或 `npm run task -- <cmd>`） |
| 类型检查 | `npm run typecheck` / `npm run typecheck:strict` |
| 单元测试 | `npm run test` |
| 模板契约与运行时风险审计 | `npm run audit-themes:strict` / `npm run audit-themes:runtime:critical` |
| 完整构建检查 | `npm run check`（`typecheck + next build`） |
| 重新生成模板元数据 | `npm run generate-meta` |

---

## 五、 工程红线与禁止事项

1. **未确认严禁实施**：方案未获用户明确批准前，不得修改业务代码或派发写权限子智能体。
2. **严格 0 Unicode Emoji**：所有源码、配置、注释、任务方案文档与 Git 提交信息严禁包含 Unicode Emoji。
3. **禁止手动编辑大盘**：`docs/tasks/README.md` 统一由 `./task sync` 生成，严禁手改。
4. **安全与隐私保护**：严禁提交 `.env`、`.env.docker`、`data/settings.json` 或任何真实 API Key；便携包构建不得绕过密钥泄漏与路径脱敏校验。
5. **保持 SSR 与构建链路完整**：修改模板加载或渲染逻辑时，必须同时兼顾前端预览、浏览器导出、服务端 SSR/Playwright 渲染及 `next.config.ts` 的 `output: 'standalone'` 产物。
