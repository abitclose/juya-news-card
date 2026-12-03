# Task 003: mobile-multi-card-export-and-number-icons

> **任务编号**：`docs/tasks/003-mobile-multi-card-export-and-number-icons.md`  
> **所属专题**：无（独立任务）  
> **任务状态**：`待评审 (Ready for Review)`  
> **涉及模块**：`src/utils/canvas-presets.ts`、`src/utils/zip-builder.ts`、`src/components/Canvas.tsx`、`src/App.tsx`、`src/utils/export-preview-image.ts`、`src/utils/export-preview-html.ts`、`src/utils/export-render-api-image.ts`、`src/utils/template.ts`、`src/templates/ssr-runtime.ts`、`server/ssr-helper.tsx`、`server/next-runtime.ts`、`tests/`  
> **初始基线**：Commit `3cbb92d`  
> **交付基线**：待锁定（实施完成且验证全绿后由 `./task finish 003` 自动写入）  
> **创建时间**：2026-12-03  
> **负责人 / Agent**：Antigravity  

---

> [!IMPORTANT]
> ### 任务层级与确认门禁铁律
> 1. **L2 独立任务**：`docs/tasks/003-mobile-multi-card-export-and-number-icons.md`；
> 2. **零破坏 174 模板铁律**：通过统一画布预设与 scoped CSS 适配层覆盖全部 174 套模板，**不逐个修改 174 个模板文件**，且默认 `PC 16:9` 模式保持 100% 原样向下兼容；
> 3. **人工确认门禁**：本方案落盘并向用户汇报审查结论前，**严禁修改任何业务代码**；必须获得用户明确“可以实施 / 开始开发”指令后方可实施。

---

## 一、 任务背景、目标与基线锁定

### 1.1 工程上下文引用 (SSOT 指针)
- 项目架构与数据流：[`docs/ARCHITECTURE.md`](file:///home/white/github/juya-news-card/docs/ARCHITECTURE.md)
- 项目协作规范与门禁：[`AGENTS.md`](file:///home/white/github/juya-news-card/AGENTS.md)
- 任务文档规范：[`docs/standards/task-document-standard.md`](file:///home/white/github/juya-news-card/docs/standards/task-document-standard.md)

### 1.2 触发背景与痛点
- 当前渲染与导出链路全局写死为 PC 横版 `1920 × 1080` 单图全景模式，无法直接满足小红书竖图（`3:4`）、微信贴图/手机竖屏（`9:16`）、微信方图（`1:1`）等多图组图创作场景；
- 卡片左上角/顶部图标仅支持 Material Icons，用户希望能够一键切换为更清爽直观的数字序号（支持 `01` 补零序号与 `1` 简洁序号两种风格）；
- 第三栏画布区域宽度有限，在移动端“一卡一图”多图模式下需要响应式多列画廊（`自动 / 单列 / 双列 / 3列`）以及单张下载 + 一键打包 `.zip` 批量导出能力。

### 1.3 核心交付目标 (Deliverables)
1. **交付目标 1（统一画布预设与适配层 SSOT）**：新建 `src/utils/canvas-presets.ts`，定义 4 套画布预设（`pc-16-9` `1920×1080`、`xhs-3-4` `1080×1440`、`mobile-9-16` `1080×1920`、`square-1-1` `1080×1080`）、3 档图标模式（`icon` / `number-pad` / `number`）、可选主标题与页码标（如 `01 / 06`），并生成前后端共用的 scoped CSS 覆写层与序号映射函数（同时预留 `slideKind?: 'card' | 'cover'` 扩展字段供未来接入独立封面）。
2. **交付目标 2（零依赖 ZIP 打包引擎）**：新建 `src/utils/zip-builder.ts`（标准 ZIP STORE 无压缩协议 + CRC32 校验，0 新增 npm 依赖），支持将多张导出 PNG/SVG/HTML 毫秒级打包为单个 `.zip` 下载，避免浏览器拦截连续多文件下载。
3. **交付目标 3（第三栏响应式画廊、Figma 风格画布缩放与工作台控制条）**：改造 `src/components/Canvas.tsx` 与 `src/App.tsx`，在画布舞台顶部提供紧凑控制条（画布规格切换、图标/01/1 切换、移动端列数 `自动/1/2/3列`、显示主标题开关、显示页码开关，以及 Figma 风格缩放控件 `[-] [适应/25%/33%/50%/75%/100%] [+]`，其中 PC 模式默认 `适应 (Fit)`、移动端模式默认 `33%` 约 356px 还原真实手机屏宽）；移动端模式下第三栏渲染为响应式多图画廊，每张卡片图支持悬浮单张下载，顶栏主按钮一键串行导出整套 `.zip` 并展示实时进度（如 `导出中 3/6...`）。
4. **交付目标 4（前后端导出全链路对齐 + 自动化测试）**：同步参数化 `export-preview-image.ts`、`export-preview-html.ts`、`export-render-api-image.ts`、`template.ts`、`ssr-runtime.ts`、`server/ssr-helper.tsx`、`server/next-runtime.ts`（Playwright 动态 viewport/clip），并补齐 `canvas-presets`、`zip-builder` 与 SSR 选项单元测试，保证全量测试、审计与 `next build` 全部通过。

### 1.4 基线锁定
- **仓库分支**：`main`
- **起点 Commit**：`3cbb92d`

---

## 二、 【法定门禁】存量代码资产摸底事实表 (Codebase Grounding)

### 2.1 四维摸底扫描记录
1. **174 套模板尺寸与图标机制摸底**：
   - 全量扫描确认：`174 / 174` 个模板均在根 `div` 写死 `width: 1920, height: 1080`，且 `174 / 174` 个模板均通过 `material-icons` / `material-symbols-rounded` 字体渲染 `card.icon`；
   - 部分模板在 `useLayoutEffect` 中按 `maxH = 1040`、`title.scrollWidth > 1700` 执行自适应缩放。
2. **前端预览与导出硬编码摸底**：
   - `src/components/Canvas.tsx:9-10`：`CANVAS_WIDTH = 1920`、`CANVAS_HEIGHT = 1080`，`applyViewportFit` 写死 `1040 - reserve`；
   - `src/utils/export-preview-image.ts:7-8`：写死 `1920 × 1080`；
   - `src/utils/export-preview-html.ts:98,160-161`：写死 `1920px × 1080px`；
   - `src/utils/template.ts:329`：写死 `html, body { width: 1920px; height: 1080px; overflow: hidden; }`。
3. **服务端渲染与校验契约摸底**：
   - `server/next-runtime.ts:104-107`：`normalizeIcon` 正则要求长度 `{2,150}`，若直接把 1 位数字 `"1"` 传入 `card.icon` 会被拦截回退为 `'article'`；
   - `server/next-runtime.ts:346`：`validateRenderRequest` 校验 `mainTitle` 必填；
   - `server/next-runtime.ts:388,402`：Playwright `viewport` 与 `clip` 写死 `1920 × 1080`。
4. **测试体系摸底**：
   - 现有 16 项单测全部通过，未覆盖画布预设、序号映射与 ZIP 打包器。

### 2.2 资产复用与重构决策矩阵

| 目标功能点 | 现有资产路径 | 决策 | 决策理由 (SSOT) |
| :--- | :--- | :--- | :--- |
| 画布预设、序号映射与适配 CSS | 无 | `[CREATE]` 全新新建 | `src/utils/canvas-presets.ts` 作为前后端唯一可信源，消除 6 处重复写死的 `1920×1080` |
| 零依赖 ZIP 打包器 | 无 | `[CREATE]` 全新新建 | `src/utils/zip-builder.ts` 纯 TS 实现 STORE 模式 ZIP + CRC32，0 外部依赖 |
| 参数化画布渲染组件 | `src/components/Canvas.tsx` | `[ENHANCE]` 复用增强 | 接收 `renderOptions`、动态尺寸、注入移动端覆写 CSS 与可选页码角标 |
| 多图画廊舞台与顶栏批量导出 | `src/App.tsx` | `[ENHANCE]` 复用增强 | 增加画布控制条、响应式 1/2/3 列画廊、单张导出与串行 ZIP 批量导出进度 |
| 前端 PNG/SVG/HTML 导出参数化 | `src/utils/export-preview-image.ts`、`src/utils/export-preview-html.ts`、`src/utils/export-render-api-image.ts` | `[ENHANCE]` 复用增强 | 支持动态宽高、序号模式、隐藏主标题与页码标，默认保持 `1920×1080` 兼容 |
| SSR 与 Playwright 后端参数化 | `src/utils/template.ts`、`src/templates/ssr-runtime.ts`、`server/ssr-helper.tsx`、`server/next-runtime.ts` | `[ENHANCE]` 复用增强 | `/api/render` 支持可选 `canvasPreset`/`iconMode`/`cardNumber`/`showMainTitle`/`showPageBadge` 并动态设置 Playwright `viewport` 与 `clip` |
| 单元测试补齐 | `tests/canvas-presets.test.ts`、`tests/zip-builder.test.ts` | `[CREATE]` 全新新建 | 验证预设尺寸、序号转换（含偏移量）、CSS 注入与 ZIP 二进制头部/CRC32 合法性 |

---

## 三、 架构设计与风险审查闭环

### 3.1 渲染数据流（四链路统一）
```mermaid
flowchart LR
    Opt["CardRenderOptions (preset / iconMode / showMainTitle / showPageBadge / cardIndex)"] --> Prep["applyRenderOptionsToContent() + buildCanvasOverrideCss()"]
    Prep --> Preview["Canvas.tsx (PC单图 或 移动端多图画廊)"]
    Prep --> FeExport["export-preview-image / html -> 单图 或 zip-builder.ts"]
    Prep --> SsrExport["template.ts -> ssr-runtime -> /api/render (Playwright 动态 viewport/clip)"]
```

### 3.2 深度审查发现的风险清单与闭环方案

| 编号 | 类型 | 发现的问题 | 解决方案 |
| :--- | :--- | :--- | :--- |
| R1 | 严重缺陷隐患 | `server/next-runtime.ts:106` 的 `normalizeIcon` 限制长度 `{2,150}`，直接传单字符序号 `"1"` 会被回退成 `'article'` | 不依赖修改原始 `card.icon` 传参，改为通过显式 `iconMode` + `cardIndexOffset` 在校验之后由 `applyRenderOptionsToContent` 统一转换；仅允许合法枚举值 |
| R2 | 字体渲染缺陷 | 174 套模板图标容器带 `material-icons` / `material-symbols-rounded` 字体，直接显示 `"01"` 或 `"1"` 会被图标字体渲染成异常字形 | 在 `buildCanvasOverrideCss` 中针对 `[data-p2v-icon-mode="number-pad"]` 与 `[data-p2v-icon-mode="number"]` 强制覆盖 `.material-icons` / `.material-symbols-rounded` 的 `font-family` 为清晰无衬线等宽数字体（`tabular-nums` + `font-weight: 700`） |
| R3 | 模板硬编码冲突 | 174 套模板根 `div` 写死 `width: 1920, height: 1080`，卡片写死 `.card-width-*` 和 `min-width: 400px~500px`，`useLayoutEffect` 按 `maxH=1040` 缩放 | 移动端模式下通过高优先级 scoped CSS（`[data-p2v-canvas-mode="mobile"]`）强制覆写根容器宽高、解除 `min-width` 锁死、单卡居中铺展、允许主标题折行；`Canvas.tsx` 在 60ms 与 260ms 后按 `preset.height - 40 - reserve` 二次校正 `transform` |
| R4 | 契约兼容缺陷 | 关闭“显示主标题”时，若前端清空 `mainTitle` 再调 `/api/render`，会被 `validateRenderRequest` 的 `if (!req.mainTitle)` 拦截报错 | 前端仍传完整 `data.mainTitle`，仅通过 `showMainTitle: false` 标志在 CSS 层隐藏主标题元素，保持 API 必填契约零破坏 |
| R5 | 内存与并发风险 | 批量导出 6~8 张 2x 高清竖图若并发执行，浏览器端易 OOM 卡死，服务端会同时拉起 8 个 Chromium 实例打爆内存 | 前端批量导出（无论 `browser` 还是 `render-api`）**强制串行逐张执行**，每张完成后立即清理离屏 React root / DOM 节点，并在按钮展示实时进度（`导出中 3/6...`） |
| R6 | 序号重置缺陷 | 移动端“一卡一图”每次传给模板的 `cards` 数组长度为 1，若直接用数组下标 `0`，每张图都会显示 `01` / `1` | 在 `CardRenderOptions` 中增加 `cardNumberStart`（第 k 张卡传 `k + 1`），保证第 3 张图准确渲染为 `03` / `3`，页码标准确显示 `03 / 06` |
| R7 | 少数异形模板局限 | 约 10%~15% 强依赖绝对定位或桌面窗口框架的模板（如 `retroWin95`、`bentoGrid`）在竖屏下可能留白不均 | 通用适配层优先覆盖 85%~90% 标准结构模板，PC 模式保持 0 改动；后续可按需对高频主力模板做定向竖版精修 |
| R8 | ZIP 编码与文件名安全 | 中文卡片标题作为 ZIP 内文件名可能含特殊字符（`/`、`\`、`:`、`*`、`?`）或非 ASCII 编码导致 Windows 解压乱码 | `zip-builder.ts` 严格设置 UTF-8 标志位（General Purpose Bit 11 = `0x0800`），并对文件名执行安全清洗与序号前缀（如 `01-NVIDIA.png`） |

### 3.3 预期实现后的文字 UI 示意图

#### A. 移动端“一卡一图”多图画廊模式（以小红书 3:4、双列/三列为例）
```text
+----------------------------------------------------------------------------------------------------------+
| [绿标] NewsCard AI  | [折叠左栏] [折叠中栏] | 暖调卡片反转 [复制]  1080x1440  6张 | [API密钥] [设置] [下载HTML] [导出全部ZIP(6张)] |
+---------------------+-------------------------+----------------------------------------------------------+
| 主题 [全部174|收藏0] | [输入原文]  [编辑内容*] | [PC 16:9] [*小红书 3:4*] [竖屏 9:16] [方图 1:1]   [-] [33% v] [+] |
| [搜索主题...]        | ----------------------- | 图标:[图标][*01*][1] | 列数:[自动][1][*2*][3] | [v]主标题 [v]页码 |
|                     | 填入示例          清空  | -------------------------------------------------------- |
| v 产品级设计语言 17  | +---------------------+ |   (微点阵 #F5F6F7 可滚动多图画廊舞台)                     |
|  +---------------+  | |                     | |                                                          |
|  |[*暖调卡片反转*]|  | | 在此粘贴新闻或文章  | |   +------------------------+  +------------------------+ |
|  +---------------+  | | 文本...             | |   | [01/06]     [单张下载] |  | [02/06]     [单张下载] | |
|    新闻卡片         | |                     | |   |                        |  |                        | |
|    灵动材质         | |                     | |   |    科技巨头 Q1 财报    |  |    科技巨头 Q1 财报    | |
|    极简发布会       | |                     | |   |  +------------------+  |  |  +------------------+  | |
|    ...              | |                     | |   |  | [01] NVIDIA      |  |  |  | [02] Microsoft   |  | |
|                     | +---------------------+ |   |  |                  |  |  |  |                  |  | |
|                     | 示例卡片: [1][2]...[8]  |   |  | 英伟达 Q1 营收   |  |  |  | 微软云业务 Azure |  | |
|                     | +---------------------+ |   |  | 同比增长 262%... |  |  |  | 增长 31%...      |  | |
|                     | |  [+ AI 生成卡片]    | |   |  +------------------+  |  |  +------------------+  | |
|                     | +---------------------+ |   |         01 / 06        |  |         02 / 06        | |
|                     |                         |   +------------------------+  +------------------------+ |
|                     |                         |   +------------------------+  +------------------------+ |
|                     |                         |   | [03/06] ... [03]Google |  | [04/06] ... [04]Meta   | |
+---------------------+-------------------------+----------------------------------------------------------+
```

#### B. 单张竖图内部两种排版对照（主标题开关）
```text
  [开启主标题 + 开启页码 + 01序号]          [关闭主标题 + 开启页码 + 1序号]
  +------------------------------+          +------------------------------+
  |                              |          |                              |
  |       科技巨头 Q1 财报       |          |                              |
  |                              |          |   +----------------------+   |
  |   +----------------------+   |          |   |  [ 1 ]  NVIDIA       |   |
  |   |  [01]  NVIDIA        |   |          |   |                      |   |
  |   |                      |   |          |   |  英伟达 Q1 营收同比  |   |
  |   |  英伟达 Q1 营收同比  |   |          |   |  增长 262%，净利润   |   |
  |   |  增长 262%，净利润   |   |          |   |  大增 6 倍，主要受益 |   |
  |   |  大增 6 倍...        |   |          |   |  于 H100 GPU...      |   |
  |   +----------------------+   |          |   +----------------------+   |
  |                              |          |                              |
  |            01 / 06           |          |            01 / 06           |
  +------------------------------+          +------------------------------+
```

#### C. 切回 PC 16:9 模式
- 自动隐藏移动端专属控件（列数、主标题开关、页码开关），恢复为单图居中 1920x1080 舞台；
- 图标模式切换（`图标` / `01` / `1`）在 PC 模式下依然实时生效，顶栏主按钮恢复为 `下载 PNG`（单张）。

---

## 四、 分步实施清单 (带显式操作意图锁)

### 阶段 1：核心纯函数底座（画布预设 + ZIP 打包 + 单元测试）
- [ ] 步骤 1.1：`[CREATE]` `src/utils/canvas-presets.ts` — 定义 4 套画布预设（`pc-16-9`、`xhs-3-4`、`mobile-9-16`、`square-1-1`）、3 档图标模式（`icon`、`number-pad`、`number`）、`CardRenderOptions`（预留 `slideKind?: 'card' | 'cover'`）、`applyRenderOptionsToContent`、`buildCanvasOverrideCss` 与文件命名工具。
- [ ] 步骤 1.2：`[CREATE]` `src/utils/zip-builder.ts` — 零依赖纯 TS 标准 ZIP（STORE + CRC32 + UTF-8 flag `0x0800`）打包器，输出 `Uint8Array` / `Blob`。
- [ ] 步骤 1.3：`[CREATE]` `tests/canvas-presets.test.ts` 与 `tests/zip-builder.test.ts` — 覆盖预设尺寸、序号格式化与偏移量、CSS 覆写规则、ZIP 二进制魔数/CRC32/UTF-8 标志断言。
  - 即时验证：`npm run test && npm run typecheck`

### 阶段 2：渲染与前后端导出全链路参数化
- [ ] 步骤 2.1：`[ENHANCE]` `src/components/Canvas.tsx` — 支持 `renderOptions?: CardRenderOptions`，按预设动态设置画布宽高，注入 scoped CSS 覆写层与可选页码角标（`01 / 06`），`applyViewportFit` 动态使用目标高度并在模板 `useLayoutEffect` 后校正。
- [ ] 步骤 2.2：`[ENHANCE]` `src/utils/export-preview-image.ts`、`src/utils/export-preview-html.ts`、`src/utils/export-render-api-image.ts` — 透传 `renderOptions`（宽高、图标模式、主标题显隐、页码标、序号偏移），保持不传时 100% 兼容 `1920×1080`。
- [ ] 步骤 2.3：`[ENHANCE]` `src/utils/template.ts`、`src/templates/ssr-runtime.ts`、`server/ssr-helper.tsx`、`server/next-runtime.ts` — SSR 与 `/api/render` 支持可选 `renderOptions`，Playwright 动态按预设 `width × height` 设置 `viewport` 与 `clip`。
  - 即时验证：`npm run test && npm run typecheck && npm run typecheck:strict`

### 阶段 3：第三栏响应式多图画廊与工作台控制条
- [ ] 步骤 3.1：`[ENHANCE]` `src/App.tsx` —
  - 在右侧舞台顶部新增清爽微信风画布控制条：
    - 规格切换：`PC 16:9` / `小红书 3:4` / `竖屏 9:16` / `方图 1:1`；
    - 图标模式切换：`图标` / `01` / `1`；
    - 移动端专属控件：列数切换（`自动` / `1列` / `2列` / `3列`）、`主标题` 开关、`页码` 开关；
    - Figma 风格画布缩放控件：`[-]` `[适应 / 25% / 33% / 50% / 75% / 100%]` `[+]`，PC 模式默认 `适应 (Fit)`，切到移动端自动默认 `33%`（约 356px 宽，还原真实手机屏宽观感），超出视口时平滑滚动；
  - PC 模式下保持现有单图居中舞台；
  - 移动端模式下渲染为可滚动响应式画廊网格（每张卡片 1 张独立预览图，按列宽自动等比缩放，悬浮显示页码与“单张下载”按钮）；
  - 顶栏主导出按钮在移动端模式下自动切换为 `导出全部 ZIP (N张)`，串行渲染并打包 `.zip` 下载，实时展示进度（`导出中 i/N...`），完整保留 Task 001 导出守卫。
  - 即时验证：`npm run test && npm run typecheck && npm run audit-themes:strict && npm run audit-themes:runtime:critical && npm run check`

---

## 五、 影响面分析与快速回滚预案

- **直接改动**：新建 2 个核心工具文件 + 2 个单测文件，增量增强 10 个既有渲染/导出/页面文件；**174 套模板文件零改动**，无新增第三方 npm 依赖。
- **向下兼容**：所有 API 与工具函数新增参数均可选且默认 `pc-16-9` + `icon` + `showMainTitle: true`。
- **快速回滚**：`git revert` 对应阶段提交或回退至基线 `3cbb92d` 即可一键还原。

---

## 六、 验收标准与测试回归清单 (Acceptance Criteria)

- [ ] `npm run test` 全部 PASS（含新增 `canvas-presets.test.ts` 与 `zip-builder.test.ts`）
- [ ] `npm run typecheck` 与 `npm run typecheck:strict` 均 0 错误
- [ ] `npm run audit-themes:strict` 与 `npm run audit-themes:runtime:critical` 全部 PASS（174 模板零破坏）
- [ ] `npm run check`（`typecheck + next build`）构建通过
- [ ] `./task check` 输出 0 死链、0 Emoji 违规

---

## 七、 交付物归档与文档同步

- [ ] 全部验证通过且 `git status` 洁净
- [ ] 执行 `./task finish 003` 锁定交付基线
- [ ] 四维审计通过后执行 `./task archive 003`、`./task sync` 与 `./task check`
