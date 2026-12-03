# Task 001: frontend-template-lazy-loading

> **任务编号**：`docs/tasks/001-frontend-template-lazy-loading.md`  
> **所属专题**：无（独立任务）  
> **任务状态**：`待评审 (Ready for Review)`  
> **涉及模块**：`src/templates/`、`src/App.tsx`、`scripts/generate-template-meta.ts`、`tests/`  
> **初始基线**：Commit `a0262ee`  
> **交付基线**：待锁定（实施完成且验证全绿后由 `./task finish 001` 自动写入）  
> **创建时间**：2026-12-03  
> **负责人 / Agent**：Antigravity  

---

> [!IMPORTANT]
> ### 任务层级与确认门禁铁律
> 1. **L2 独立任务**：`docs/tasks/001-frontend-template-lazy-loading.md`；
> 2. **人工确认门禁**：本方案落盘并向用户汇报审查结论前，**严禁修改任何业务代码**；必须获得用户明确“可以实施 / 开始开发”指令后方可进入实施阶段。

---

## 一、 任务背景、目标与基线锁定

### 1.1 工程上下文引用 (SSOT 指针)
- 项目架构与数据流：[`docs/ARCHITECTURE.md`](file:///home/white/github/juya-news-card/docs/ARCHITECTURE.md)
- 项目协作规范与门禁：[`AGENTS.md`](file:///home/white/github/juya-news-card/AGENTS.md)
- 任务文档规范：[`docs/standards/task-document-standard.md`](file:///home/white/github/juya-news-card/docs/standards/task-document-standard.md)

### 1.2 触发背景与痛点
- 当前前端虽然已通过 `src/templates/client-registry.ts` 将模板加载封装为异步函数 `loadTemplateConfig(templateId)`，且 `src/App.tsx` 已具备异步加载与竞态取消逻辑，但 `client-registry.ts` 顶部仍静态引入了 `import { TEMPLATES } from './index'`。
- 该静态引入导致全部 174 套 `.tsx` 视觉模板被一次性打入前端主包，增加了首屏 JS 体积与解析开销，未能实现真正的按需分片加载。

### 1.3 核心交付目标 (Deliverables)
1. **交付目标 1**：扩展 `scripts/generate-template-meta.ts`，在生成 `meta.json` 时同步生成显式动态 `import()` 映射表 `src/templates/client-loaders.ts`（覆盖全部 174 个模板，正确处理 5 个文件名与 `templateId` 不一致的模板及命名导出）。
2. **交付目标 2**：改造 `src/templates/client-registry.ts`，彻底移除对 `./index` 的静态引用，改为按需动态加载 + 内存 `Promise` 缓存（含失败缓存自动清理，避免单次加载异常导致永久失败）。
3. **交付目标 3**：优化 `src/App.tsx` 的异步切换体验与导出一致性守卫——切换模板时保留上一模板画布并叠加轻量加载态（消除闪白），同时用 `currentTemplate.id === templateId` 严格守卫下载/导出动作（防止加载中误导出旧模板），并修复加载失败时仍持续显示转圈图标的 UI 瑕疵。
4. **交付目标 4**：补齐自动化契约与防回流测试（验证 `client-registry.ts` 禁止静态引入 `./index`、`TEMPLATE_LOADERS` 与 `TEMPLATES` / `meta.json` / `THEME_CATEGORIES` 100% 对齐、抽样异步加载含 5 个特殊命名模板），并确认 `typecheck`、`test`、`audit-themes:strict`、`next build` 全部通过。

### 1.4 基线锁定
- **仓库分支**：`main`
- **起点 Commit**：`a0262ee`

---

## 二、 【法定门禁】存量代码资产摸底事实表 (Codebase Grounding)

### 2.1 四维摸底扫描记录
1. **前端与模板体系 (`src/`)**：
   ```bash
   grep -rn "client-registry\|loadTemplateConfig\|templates/index\|TEMPLATES" src/
   ```
   - 扫描事实：前端仅 `src/templates/client-registry.ts:2` 静态引入 `./index`；`src/App.tsx` 与 `src/components/TemplateSelector.tsx` 均只依赖 `client-registry.ts`、`catalog.ts` 和 `types.ts`。
   - 对 `src/templates/*.tsx` 执行全量导出扫描（174 个文件）：
     - 缺失 `export const <name>: TemplateConfig` 导出：`0` 个；
     - 多导出文件：`0` 个；
     - 文件名与 `templateId` 不一致的特殊模板共 `5` 个：
       - `3dProductRender.tsx` -> `id: 'render3D'`, export `render3DTemplate`
       - `claySoft3d.tsx` -> `id: 'claySoft3D'`, export `claySoft3DTemplate`
       - `lowPoly3d.tsx` -> `id: 'lowPoly3D'`, export `lowPoly3DTemplate`
       - `springFestival.tsx` -> `id: 'springFestivalStyle'`, export `springFestivalStyleTemplate`
       - `vector3d.tsx` -> `id: 'vector3D'`, export `vector3DTemplate`
   - 核查 `src/App.tsx`（L128-L148、L292-L366、L762-L800）：
     - 切换 `templateId` 时立即执行 `setCurrentTemplate(null)`，真正异步加载 chunk 后会产生画布闪白；
     - 加载失败态（`templateLoadError`）下仍渲染 `<CircularProgress size={22} />`；
     - `handleDownload` 与 `handleDownloadImage` 仅检查 `!currentTemplate`，若保留旧画布而不校验 `currentTemplate.id === templateId`，将导致加载窗口期内误导出旧模板但使用新 `templateId` 命名。
2. **Next 入口与服务端运行时 (`app/`、`pages/api/`、`server/`)**：
   - `server/next-runtime.ts`、`src/templates/runtime-resolver.ts` 继续使用 `src/templates/index.ts`，与客户端注册表完全解耦。
3. **CLI、审计与便携包脚本 (`scripts/`)**：
   - `audit-theme-contract.ts`、`audit-runtime-layout-risk.ts`、`audit-visual-consistency.ts`、`generate-template-meta.ts` 均只扫描 `.tsx` 模板文件，新增 `.ts` 映射文件不会污染审计扫描；`batch-generate.ts` 与 `generate-review-pack.ts` 走 `src/templates/index.ts`，不受影响。
4. **测试与契约校验 (`tests/`)**：
   - `tests/template-catalog-contract.test.ts`：校验 `TEMPLATES`、`meta.json`、`THEME_CATEGORIES` 同步；
   - `tests/template-runtime.test.ts`：校验 SSR 解析器与 `client-registry.ts` 透传 `DEFAULT_TEMPLATE`。

### 2.2 资产复用与重构决策矩阵

| 目标功能点 | 现有资产路径 | 决策 | 决策理由 (SSOT) |
| :--- | :--- | :--- | :--- |
| 生成模板懒加载映射表 | `scripts/generate-template-meta.ts` | `[ENHANCE]` 复用增强 | 复用现有 174 模板扫描入口，统一收口于 `npm run generate-meta`，不新增冗余脚本 |
| 显式动态导入映射产物 | 无 | `[CREATE]` 自动生成 | 生成 `src/templates/client-loaders.ts`，显式无后缀 `import('./xxx')` 保障 Next.js/tsc/tsx 三端兼容 |
| 客户端异步注册表与缓存 | `src/templates/client-registry.ts` | `[ENHANCE]` 复用增强 | 移除 `./index` 静态导入，改为 `TEMPLATE_LOADERS` + `Map` 缓存与 reject 清理 |
| 无闪白切换与导出一致守卫 | `src/App.tsx` | `[ENHANCE]` 复用增强 | 引入 `templateLoading`、保留旧画布防闪白、校验 `currentTemplate.id === templateId` 防导出错位、修复错误态转圈 |
| 契约与防回流测试 | `tests/template-catalog-contract.test.ts`、`tests/template-runtime.test.ts` | `[ENHANCE]` 复用增强 | 补齐 loader 对齐断言、禁静态导入 `./index` 防回流断言与真实异步加载校验 |

---

## 三、 单一可信源 (SSOT) 与架构设计

### 3.1 物理变更边界与导出收敛
- **脚本入口**：`scripts/generate-template-meta.ts`（`npm run generate-meta` 同时生成 `src/templates/meta.json` 与 `src/templates/client-loaders.ts`）
- **生成产物**：`src/templates/client-loaders.ts`（顶部声明自动生成，禁止手改；动态导入路径不带 `.tsx` 后缀，与 `index.ts` 保持一致）
- **前端消费入口**：`src/templates/client-registry.ts`（对外导出签名完全不变）
- **前端画布与导出守卫**：`src/App.tsx`（仅增补 `templateLoading` 状态、轻量加载遮罩与 `currentTemplate.id === templateId` 导出守卫）
- **服务端与 CLI 入口**：`src/templates/index.ts`、`src/templates/runtime-resolver.ts`、`src/templates/ssr-runtime.ts`（零改动）

### 3.2 数据流与异常处理设计
```mermaid
flowchart LR
    Gen["npm run generate-meta"] --> Meta["src/templates/meta.json"]
    Gen --> Loaders["src/templates/client-loaders.ts"]
    Meta --> Registry["src/templates/client-registry.ts"]
    Loaders -->|"dynamic import() chunk"| Registry
    Registry -->|"Map cache + reject cleanup"| App["src/App.tsx (retain prev canvas + id guard)"]
```

### 3.3 审查发现的风险清单与闭环方案

| 编号 | 类型 | 发现的问题 | 解决方案 |
| :--- | :--- | :--- | :--- |
| R1 | 缺陷隐患 | `Map<string, Promise>` 若缓存 rejected Promise，单次网络抖动将导致该模板永久无法加载 | 在 `.catch()` 中执行 `cache.delete(templateId)` 后再 rethrow，保证可重试恢复 |
| R2 | 体验缺陷 | `App.tsx` 切换模板时立即 `setCurrentTemplate(null)`，异步分片加载后会出现明显闪白 | 切换时不清空旧画布，新增 `templateLoading` 状态叠加轻量加载提示，新模板就绪后无缝切换 |
| R3 | 逻辑缺陷 | 保留旧画布期间若用户点击下载 HTML/PNG，可能把旧模板按新 `templateId` 导出（导出错位） | 约束 `isTemplateReady = Boolean(currentTemplate && currentTemplate.id === templateId && !templateLoading)`，在按钮禁用与 `handleDownload`/`handleDownloadImage` 入口双重守卫 |
| R4 | UI 瑕疵 | `App.tsx` 加载失败时仍渲染 `<CircularProgress />` 持续转圈 | 仅在 `!templateLoadError` 时显示 loading 图标；加载失败时展示明确错误文案 |
| R5 | 测试遗漏 | 缺少阻止 `client-registry.ts` 再次静态引入 `./index` 的防回流测试 | 在 `template-runtime.test.ts` 中增加源码断言与 5 个特殊命名模板真实异步加载测试；在 `template-catalog-contract.test.ts` 中校验 `TEMPLATE_LOADERS` 全量对齐 |
| R6 | 冗余/漂移 | 新增 `client-loaders.ts` 后存在多份索引，手工维护易失步 | 统一由 `npm run generate-meta` 生成，不新增命令；单测强门禁拦截任何失步 |
| R7 | 构建与环境 | 当前工作区无 `node_modules`；拆出 174 个 chunk 需验证 `next build` (`output: 'standalone'`) | 实施前执行 `npm install`，实施后实测 `npm run check` 并核对首屏 Route JS 体积与构建产物 |

### 3.4 架构评审核对清单 (Review Checklist)
- [x] **0 Unicode Emoji**：方案与目标代码严格 0 Emoji
- [x] **SSOT 查重**：复用 `generate-template-meta.ts`，无平行扫描脚本
- [x] **渲染一致性**：前端导出受 `currentTemplate.id === templateId` 守卫，服务端 SSR 仍走 `src/templates/index.ts`
- [x] **安全与隐私**：不触碰 API 鉴权、密钥或持久化配置
- [x] **向下兼容与回滚预案**：对外导出 API 签名零破坏，可一键回退至 Commit `a0262ee`

---

## 四、 分步实施清单 (带显式操作意图锁)

### 阶段 0：本地验证环境准备
- [ ] 步骤 0.1：执行 `npm install` 安装项目依赖，确保 `tsx`、`tsc`、`next` 可正常运行。

### 阶段 1：扩展元数据生成脚本并生成懒加载映射表
- [ ] 步骤 1.1：`[ENHANCE]` `scripts/generate-template-meta.ts` — 解析每个 `.tsx` 模板的 `export const <exportName>: TemplateConfig` 符号名（缺失则报错退出），同步输出 `src/templates/meta.json` 与 `src/templates/client-loaders.ts`（显式无后缀 `import('./<basename>')`）。
  - 即时验证：`npm run generate-meta`
- [ ] 步骤 1.2：`[CREATE]` `src/templates/client-loaders.ts` — 自动生成全部 174 项显式动态加载映射表。

### 阶段 2：改造客户端模板注册表与前端无缝切换守卫
- [ ] 步骤 2.1：`[ENHANCE]` `src/templates/client-registry.ts` — 移除 `import { TEMPLATES } from './index'`，改用 `TEMPLATE_LOADERS[templateId]()` 异步加载，增加内存 `Promise` 缓存与失败自动清理（`cache.delete(templateId)`），并校验导出模块非空。
  - 即时验证：`npm run typecheck`
- [ ] 步骤 2.2：`[ENHANCE]` `src/App.tsx` — 新增 `templateLoading` 状态，切换模板时保留上一画布并叠加轻量加载提示；用 `currentTemplate.id === templateId` 守卫 `canDownloadCurrentTemplate`、`handleDownload` 与 `handleDownloadImage` 防止导出错位；加载失败时隐藏转圈动画仅展示错误提示。
  - 即时验证：`npm run typecheck`

### 阶段 3：补齐契约与防回流单元测试
- [ ] 步骤 3.1：`[ENHANCE]` `tests/template-catalog-contract.test.ts` — 断言 `Object.keys(TEMPLATE_LOADERS)` 与 `TEMPLATES`、`meta.json`、`THEME_CATEGORIES` 100% 一致。
- [ ] 步骤 3.2：`[ENHANCE]` `tests/template-runtime.test.ts` — 断言 `client-registry.ts` 源码不得静态导入 `./index`；实测 `loadTemplateConfig` 加载默认模板及 5 个文件名不一致的特殊模板（`render3D`、`vector3D`、`lowPoly3D`、`claySoft3D`、`springFestivalStyle`）且二次调用命中缓存。
  - 即时验证：`npm run test`

---

## 五、 影响面分析与快速回滚预案

- **直接变更文件**：仅 5 个已有文件修改 + 1 个自动生成文件，服务端 API、SSR、CLI 与审计脚本零改动。
- **快速回滚**：执行 `git checkout a0262ee -- scripts/generate-template-meta.ts src/templates/client-registry.ts src/App.tsx tests/ && rm -f src/templates/client-loaders.ts` 即可秒级还原。

---

## 六、 验收标准与测试回归清单 (Acceptance Criteria)

- [ ] `npm run generate-meta` 成功生成 `meta.json` 与 `client-loaders.ts`（174 项）
- [ ] `npm run typecheck` 与 `npm run typecheck:strict` 均 0 错误
- [ ] `npm run test` 全部 PASS
- [ ] `npm run audit-themes:strict` 与 `npm run audit-themes:runtime:critical` 全部 PASS
- [ ] `npm run check`（`typecheck + next build`）通过，且确认首屏 JS 体积显著下降、分片产物正常
- [ ] `./task check` 输出 0 死链、0 Emoji 违规

---

## 七、 交付物归档与文档同步

- [ ] 全部验证通过且 `git status` 洁净
- [ ] 执行 `./task finish 001` 锁定交付基线
- [ ] 四维审计通过后执行 `./task archive 001`、`./task sync` 与 `./task check`
