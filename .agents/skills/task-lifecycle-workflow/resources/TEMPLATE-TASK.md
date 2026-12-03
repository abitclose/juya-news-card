# [任务编号]-[任务名称] 实施方案

> **任务编号**：`docs/tasks/<NNN>-<slug>.md` 或 `docs/tasks/<NNN>-<topic>/<NN>-<slug>.md`（严禁带 `-plan` 后缀，严禁带 `phase-X`）  
> **所属专题**：无（独立任务）或 `docs/tasks/<NNN>-<topic>/README.md`  
> **任务状态**：`草稿中 (Drafting)`  
> **涉及模块**：`src/`（前端与模板）、`app/`、`pages/api/`、`server/`（服务端与 SSR/Playwright）、`scripts/`（CLI 与便携包）、`tests/`  
> **初始基线**：Commit `[起点 Commit ID]`  
> **交付基线**：待锁定（实施完成且验证全绿后由 `./task finish <id>` 自动写入）  
> **创建时间**：YYYY-MM-DD  
> **负责人 / Agent**：[Name / Agent]  

---

> [!IMPORTANT]
> ### 任务层级与确认门禁铁律
> 1. **L1 专题目录**：`docs/tasks/<NNN>-<topic>/`，内含 `README.md` 记录背景与子任务索引清单；
> 2. **L2 任务方案**：独立任务为 `docs/tasks/<NNN>-<slug>.md`，专题子任务为 `<NN>-<slug>.md`（禁止 `-plan`、`phase-X`）；
> 3. **人工确认门禁**：本方案落盘并向用户汇报前，**严禁修改任何业务代码**；必须获得用户明确许可后方可实施。

---

## 一、 任务背景、目标与基线锁定

### 1.1 工程上下文引用 (SSOT 指针)
- 项目架构与数据流：[`docs/ARCHITECTURE.md`](file:///home/white/github/juya-news-card/docs/ARCHITECTURE.md)
- 项目协作规范与门禁：[`AGENTS.md`](file:///home/white/github/juya-news-card/AGENTS.md)
- 任务文档规范：[`docs/standards/task-document-standard.md`](file:///home/white/github/juya-news-card/docs/standards/task-document-standard.md)

### 1.2 触发背景与痛点
- 简述本次需求背景、发现的架构/性能/体验问题或技术债务（2~3 句话，保持高信噪比）。

### 1.3 核心交付目标 (Deliverables)
1. **交付目标 1**：[明确可验证的产出目标]
2. **交付目标 2**：[明确可验证的产出目标]
3. **交付目标 3**：[补齐自动化测试/契约校验并全绿通过]

### 1.4 基线锁定
- **仓库分支**：`main`（或按需创建的特性分支 `feature/<NNN>-<slug>` / `fix/<NNN>-<slug>`）
- **起点 Commit**：`[起点 Commit ID]`

---

## 二、 【法定门禁】存量代码资产摸底事实表 (Codebase Grounding)

> 起草方案前必须先对真实代码做只读摸底，并在下方如实记录扫描命令与结果，严禁凭空假设。

### 2.1 四维摸底扫描记录
1. **前端与模板体系 (`src/`)**：
   ```bash
   grep -rn "<Keyword>" src/
   ```
2. **Next 入口与服务端运行时 (`app/`、`pages/api/`、`server/`)**：
   ```bash
   grep -rn "<Keyword>" app/ pages/api/ server/
   ```
3. **CLI、审计与便携包脚本 (`scripts/`)**：
   ```bash
   grep -rn "<Keyword>" scripts/
   ```
4. **测试与契约校验 (`tests/`)**：
   ```bash
   grep -rn "<Keyword>" tests/
   ```

- **扫描确认的核心文件清单**：
  - `[文件路径 1]`：现有职责与调用关系
  - `[文件路径 2]`：现有职责与调用关系

### 2.2 能力现状与差距分析
- **已有能力**：列出当前已经具备的基础与接口。
- **本次缺口**：精准列出需要新增或改造的部分。

### 2.3 资产复用与重构决策矩阵

| 目标功能点 | 现有资产路径 | 决策（`[ENHANCE]` / `[REFACTOR]` / `[CREATE]` / `[DELETE]`） | 决策理由 (SSOT) |
| :--- | :--- | :--- | :--- |
| 示例能力 A | `src/...` | `[ENHANCE]` 复用增强 | 已有入口收敛，直接增量改造避免重复造轮子 |
| 示例能力 B | 无 | `[CREATE]` 全新新建 | 经摸底确认不存在对应能力或测试文件 |

---

## 三、 单一可信源 (SSOT) 与架构设计

### 3.1 物理变更边界与导出收敛
- **前端变更路径**：`[如 src/templates/client-registry.ts]`
- **服务端/API 变更路径**：`[无 或 server/next-runtime.ts]`
- **脚本与测试路径**：`[如 scripts/...、tests/...]`
- **单一可信源 (SSOT)**：`[明确权威数据源/注册表，严禁多处手写同步]`

### 3.2 数据流 / 交互设计
```mermaid
flowchart LR
    A["触发入口"] --> B["核心处理模块"]
    B --> C["输出 / 渲染 / 校验"]
```

- **契约与边界约定**：明确入参、返回值、错误兜底与缓存/并发策略。

### 3.3 架构评审核对清单 (Review Checklist)
在提交方案给用户审查确认前逐项核对：
- [ ] **0 Unicode Emoji**：方案文档、代码、注释与提交信息严禁包含 Unicode Emoji
- [ ] **SSOT 查重**：已完成四维代码摸底，无平行重复实现
- [ ] **渲染一致性**：前端预览、HTML 导出、SSR/Playwright 渲染三条链路契约一致（若涉及模板或导出）
- [ ] **安全与隐私**：不引入密钥泄漏、SSRF 或未鉴权写操作风险
- [ ] **便携包与构建兼容**：不影响 `next build` (`output: 'standalone'`) 与 `scripts/build-portable.mjs`
- [ ] **向下兼容与回滚预案**：已有 API、CLI 参数与测试保持兼容，具备一键回滚路径

---

## 四、 分步实施清单 (带显式操作意图锁)

> **操作意图锁说明**：
> - `[ENHANCE]`：增强已有文件（严禁新建平行副本）；
> - `[CREATE]`：新建文件（须经第二章摸底确认）；
> - `[REFACTOR]`：重构或结构调整（保证向下兼容）；
> - `[COMPAT]`：兼容兜底与边界防御；
> - `[DELETE]`：安全移除废弃代码或配置。

### 阶段 1：核心逻辑与脚本改造
- [ ] 步骤 1.1：`[ENHANCE]` / `[CREATE]` `[具体文件路径]` — [具体改动说明]
  - 即时验证：`[定向校验命令]`
- [ ] 步骤 1.2：`[ENHANCE]` `[具体文件路径]` — [具体改动说明]
  - 即时验证：`[定向校验命令]`

### 阶段 2：测试与契约补齐
- [ ] 步骤 2.1：`[ENHANCE]` / `[CREATE]` `tests/<test-file>.test.ts` — 补齐回归与契约断言
  - 即时验证：`npm run test`

---

## 五、 质量、安全与渲染性能门禁

- **前端包体与加载性能**：确认按需加载/缓存策略无竞态条件（如快速切换模板时的 `canceled` 防护）。
- **服务端资源与并发安全**：若涉及 Playwright 或外部请求，确保超时控制与资源释放（`finally` 关闭 page/context/browser）。
- **配置与密钥安全**：不将真实 `LLM_API_KEY` 写入源码、日志或构建产物。

---

## 六、 影响面分析、向下兼容与回滚预案

### 6.1 影响面清单
- 列出受影响的前端页面、API 路由、CLI 脚本与单元测试。

### 6.2 向下兼容策略
- 说明如何保证现有调用方（前端、API、CLI、便携包）在零感知下继续工作。

### 6.3 快速回滚预案
- 如上线或构建后出现异常，可通过 `git revert` 或回退至初始基线 Commit `[起点 Commit ID]` 快速恢复。

---

## 七、 验收标准与测试回归清单 (Acceptance Criteria)

- [ ] **类型检查**：`npm run typecheck` 通过（涉及严格配置范围时同步验证 `npm run typecheck:strict`）
- [ ] **单元测试**：`npm run test` 全部 PASS
- [ ] **模板契约与运行时审计**（若涉及模板/渲染）：`npm run audit-themes:strict`、`npm run audit-themes:runtime:critical` 通过
- [ ] **完整构建检查**：`npm run check`（`typecheck + next build`）通过
- [ ] **任务大盘健康审计**：`./task check` 输出 0 死链、0 Emoji 违规

---

## 八、 交付物归档与文档同步

- [ ] 核心代码与测试全部提交且 `git status` 洁净
- [ ] 执行 `./task finish <id>` 锁定交付状态与 Commit 基线
- [ ] 对照四维归档审计清单核查通过后执行 `./task archive <id>` 与 `./task sync`
- [ ] 如架构或常用命令有变更，同步更新 `README.md`、`docs/ARCHITECTURE.md` 或 `AGENTS.md`
