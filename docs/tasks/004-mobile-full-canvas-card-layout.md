# Task 004: mobile-full-canvas-card-layout

> **任务编号**：`docs/tasks/004-mobile-full-canvas-card-layout.md`  
> **所属专题**：无（独立任务）  
> **任务状态**：`待评审 (Ready for Review)`  
> **涉及模块**：`src/utils/canvas-presets.ts`、`src/components/Canvas.tsx`、`src/utils/export-preview-image.ts`、`src/utils/export-preview-html.ts`、`src/utils/template.ts`、`server/next-runtime.ts`、`src/App.tsx`、`tests/canvas-presets.test.ts`  
> **初始基线**：Commit `83b970d`  
> **交付基线**：待锁定（实施完成且验证全绿后由 `./task finish 004` 自动写入）  
> **创建时间**：2026-12-03  
> **负责人 / Agent**：Antigravity  

---

> [!IMPORTANT]
> ### 任务层级与确认门禁铁律
> 1. **L2 独立任务**：`docs/tasks/004-mobile-full-canvas-card-layout.md`；
> 2. **零破坏 174 模板与 PC 模式铁律**：不修改任何 `src/templates/*.tsx` 模板文件，PC `16:9` 模式保持 100% 原样；
> 3. **人工确认门禁**：本方案落盘并向用户汇报审查结论前，**严禁修改任何业务代码**；必须获得用户明确“可以实施 / 开始开发”指令后方可实施。

---

## 一、 任务背景、目标与基线锁定

### 1.1 工程上下文引用 (SSOT 指针)
- 项目架构与数据流：[`docs/ARCHITECTURE.md`](file:///home/white/github/juya-news-card/docs/ARCHITECTURE.md)
- 项目协作规范与门禁：[`AGENTS.md`](file:///home/white/github/juya-news-card/AGENTS.md)
- 前序任务归档：[`docs/tasks/archive/003-mobile-multi-card-export-and-number-icons.md`](file:///home/white/github/juya-news-card/docs/tasks/archive/003-mobile-multi-card-export-and-number-icons.md)

### 1.2 触发背景与痛点
- Task 003 虽已实现移动端一卡一图多图画廊与 ZIP 导出，但由于仅对 `.main-container`（仅 87/174 模板拥有）做了外层包裹且未将 `.content-wrapper` -> `.card-zone` -> `.card-item` 纵向撑满，导致移动端每张图表现为“大背景画布里孤零零嵌套着一个小方框卡片”，上下大片空洞；
- 吸纳 MD2Card / 流光卡片（Firefly Card）及小红书知识卡片的成熟设计经验，需要将移动端模式升级为 **“整屏即卡片（Full-Canvas Card）”**：让卡片本体直接成为整张 `1080×1440` / `1080×1920` / `1080×1080` 图片，并满足小红书底部安全区与手机竖屏黄金字号比例。

### 1.3 核心交付目标 (Deliverables)
1. **交付目标 1（整屏即卡片 CSS 适配层 + 双边缘模式）**：在 `src/utils/canvas-presets.ts` 中新增 `MobileFrameMode = 'full-bleed' | 'framed'`（默认 `'full-bleed'` 纯满屏，可选 `'framed'` 36px 极薄模板原生底色微边），基于 174 模板真实共有 DOM 骨架（`> div:first-child`、`174/174 .content-wrapper`、`170/174 .card-zone`、`173/174 .card-item`、`174/174 h3`、`165/174 .js-desc`）将卡片本体纵向与横向撑满整屏，按手机阅读比例放大序号/图标（`64~72px`）、标题（`54~60px`）、正文（`38~42px`，行高 `1.7`），并预留小红书底部安全区（`132px`）且视觉重心微偏上；主标题开启时收敛为顶部轻量系列眉标（`28px`）。
2. **交付目标 2（消除 `applyViewportFit` 误缩陷阱 & 前后端全链路对齐）**：修复 `Canvas.tsx`、`export-preview-image.ts`、`export-preview-html.ts`、`template.ts` 在移动端满屏高度下因 `maxH = canvasHeight - 40` 导致 `height: 100%` 卡片被误缩小的问题；在 `server/next-runtime.ts` 的 `parseRenderOptions` 中同步白名单透传 `mobileFrameMode`，确保前端画廊、ZIP 导出与后端 Playwright 100% 一致。
3. **交付目标 3（工作台轻量交互与单测覆盖）**：在 `src/App.tsx` 移动端控制条中新增 `满屏 / 微边` 一键切换，并将移动端 `showMainTitle` 默认设为 `false`（开箱即纯粹单卡，需要系列眉标时可随时勾选开启）；在 `tests/canvas-presets.test.ts` 中补齐整屏布局、双边缘模式与方图字号断言。

### 1.4 基线锁定
- **仓库分支**：`main`
- **起点 Commit**：`83b970d`

---

## 二、 【法定门禁】存量代码资产摸底事实表 (Codebase Grounding)

### 2.1 174 模板真实 DOM 覆盖率摸底
- `.content-wrapper`：`174 / 174`（100%）
- `<h3>`（卡片标题）：`174 / 174`（100%）
- `.card-item`（卡片本体）：`173 / 174`（99.4%，仅 `retroWin95.tsx` 例外）
- `.card-zone`（卡片区域容器）：`170 / 174`（97.7%）
- `.js-desc`（卡片正文）：`165 / 174`（94.8%）
- `.main-container`：仅 `87 / 174`（50%）

### 2.2 资产复用与重构决策矩阵

| 目标功能点 | 现有资产路径 | 决策 | 决策理由 (SSOT) |
| :--- | :--- | :--- | :--- |
| 整屏即卡片 CSS 与 `mobileFrameMode` | `src/utils/canvas-presets.ts` | `[ENHANCE]` 复用增强 | 唯一可信源，四条渲染导出链路共用 |
| 修复满屏高度误缩与底部安全区 | `src/components/Canvas.tsx`、`src/utils/export-preview-image.ts`、`src/utils/export-preview-html.ts`、`src/utils/template.ts` | `[ENHANCE]` 复用增强 | 移动端仅在真实内容溢出 `canvasHeight + 4` 时才缩放，不把 `height: 100%` 误缩小 |
| 服务端白名单透传 `mobileFrameMode` | `server/next-runtime.ts` | `[ENHANCE]` 复用增强 | 避免 `/api/render` 丢弃 `mobileFrameMode` 导致前后端导出边缘风格不一致 |
| 移动端默认纯单卡与 `满屏/微边` 切换 | `src/App.tsx` | `[ENHANCE]` 复用增强 | 复用现有移动端控制条，不增加界面复杂度 |
| 单元测试补齐 | `tests/canvas-presets.test.ts` | `[ENHANCE]` 复用增强 | 校验 `full-bleed` / `framed`、`.content-wrapper`/`.card-zone`/`.card-item` 规则与方图适配 |

---

## 三、 深度审查发现的风险清单与闭环方案

| 编号 | 类型 | 发现的问题 | 解决方案 |
| :--- | :--- | :--- | :--- |
| R1 | 严重缺陷（本次审查捕获） | `Canvas.tsx` / `export-preview-image.ts` / `template.ts` 的 `applyViewportFit` 使用 `maxH = canvasHeight - 40 - reserve`；当 `.content-wrapper` 被设为 `height: 100%`（等于 `1440px`）时，`scrollHeight` 恒 `>= 1440 > 1400`，会**必然误触发 `scale(0.97)` 把整屏卡片缩小一圈产生错位白边** | 移动端模式下：① 不把桌面 `bottomReservedPx` 叠加到外层容器，改由卡片内部 `padding-bottom: 132px` 保障小红书底部安全区；② `applyViewportFit` 仅在 `wrapper.scrollHeight > canvasHeight + 4`（真实文本溢出）时才按 `canvasHeight / contentH` 缩放 |
| R2 | 遗漏项（本次审查捕获） | `server/next-runtime.ts` 的 `parseRenderOptions` 采用显式字段白名单，若只改 `canvas-presets.ts` 而不更新服务端解析，`/api/render` 会静默丢弃 `mobileFrameMode` | 同步在 `parseRenderOptions` 中白名单解析 `mobileFrameMode: 'full-bleed' | 'framed'` |
| R3 | DOM 覆盖盲区 | 仅 50% 模板（87/174）拥有 `.main-container`，若只给 `.main-container` 写满屏样式，另外一半模板仍会退化为小卡片套娃 | 改用 `${scope} > div:first-child > div` 与 100% 覆盖的 `.content-wrapper`、`97.7%` 覆盖的 `.card-zone`、`99.4%` 覆盖的 `.card-item` 构建整屏弹性链 |
| R4 | 1:1 方图溢出风险 | `square-1-1`（`1080×1080`）高度比 `3:4` 矮 `360px`，若共用 `3:4` 的大内边距与大字号，较长文案易触底或频繁触发缩放 | 在 `buildCanvasOverrideCss` 中按 `preset.id === 'square-1-1'` 单独采用紧凑内边距（`56px 56px 96px`）与适中字号（标题 `48px`、正文 `34px`） |
| R5 | 模板内联 transform 干扰 | 部分模板自身的 `useLayoutEffect` 会在 50ms/220ms 后根据 `1040px` 写入 `wrapper.style.transform = 'scale(...)'`，会把 `1440px`/`1920px` 满屏卡片误缩小 | 在移动端 CSS 中为 `.content-wrapper` 设置正常未溢出时的保护，同时在 `Canvas.tsx` 60ms / 260ms 校正中当 `contentH <= canvasHeight + 4` 时主动清除 `wrapper.style.transform = ''`（即使不是本组件打的标记也要清掉模板残留的 `1040` 误缩放！） |
| R6 | 无 `.card-item` 例外模板 | 仅 `retroWin95.tsx` 1 个模板没有 `.card-item` | 摸底发现全部 174 个模板的卡片父容器均包含 `.card-zone` 或内联 `[style*="--container-gap"]`，通过 `${scope} .card-item, ${scope} [style*="--container-gap"] > div:first-child` 可将覆盖率提升至 **174 / 174 (100%)** |
| R7 | 50 个模板固定卡片高度（重大新发现） | 全量扫描发现 **50 / 174 个模板**（含 `glassmorphism`、`ghibliStyle`、`watercolorStyle`、`bentoGrid`、`cinematicFilm` 等）在内部 CSS 给 `.card-item` 写了 `max-height` 或固定 `height: xxxpx` | 在移动端覆写层中必须显式追加 `max-height: none !important; min-height: 0 !important; height: 100% !important;`，彻底解除这 50 个模板的高度锁死 |
| R8 | 4 个热门模板无 `.card-zone` | `blogGlass.tsx`、`ibmCarbon.tsx`、`springFestival.tsx`、`warmCard.tsx` 没有 `.card-zone` 类，但均有内联 `style={{ '--container-gap': ... }}` | 卡片容器选择器采用 `${scope} .card-zone, ${scope} [style*="--container-gap"]`，100% 精准命中这 4 个模板及全部 174 套模板 |
| R9 | 9 个模板无 `.js-desc` | `abstractArt.tsx`、`ambientUi.tsx`、`bentoGrid.tsx`、`beos.tsx` 等 9 个模板正文不使用 `.js-desc` 类 | 正文选择器扩展为 `${scope} .js-desc, ${scope} .card-item p, ${scope} [style*="--container-gap"] > div p`，覆盖全部 174 套模板正文排版 |
| R10 | CSS Grid 模板兼容 | `swissStyle.tsx` 使用了 `grid-template-columns` 多列网格 | 为卡片容器追加 `grid-template-columns: 1fr !important;` 确保单卡全宽铺满 |

---

## 四、 分步实施清单 (带显式操作意图锁)

### 阶段 1：核心“整屏即卡片”适配层与单元测试
- [ ] 步骤 1.1：`[ENHANCE]` `src/utils/canvas-presets.ts` — 新增 `MobileFrameMode = 'full-bleed' | 'framed'`（默认 `'full-bleed'`），在 `CardRenderOptions` / `ResolvedCardRenderOptions` 中接入；重写 `buildCanvasOverrideCss` 的移动端规则，锚定 `> div:first-child > div`、`.content-wrapper`、`.card-zone`、`.card-item`、`h3`、`.js-desc` 实现“整屏即卡片”、小红书底部安全区、微偏上视觉重心、`full-bleed` / `framed` 双风格以及 `1:1` 方图紧凑排版；开启 `showMainTitle` 时收敛为顶部轻量系列眉标。
- [ ] 步骤 1.2：`[ENHANCE]` `tests/canvas-presets.test.ts` — 补齐 `mobileFrameMode` 默认值与切换、`.content-wrapper` / `.card-zone` / `.card-item` 满屏规则、`square-1-1` 紧凑字号与 `framed` 36px 微边断言。
  - 即时验证：`npm run test && npm run typecheck`

### 阶段 2：消除全链路 `applyViewportFit` 误缩陷阱 & 服务端透传对齐
- [ ] 步骤 2.1：`[ENHANCE]` `src/components/Canvas.tsx`、`src/utils/export-preview-image.ts`、`src/utils/export-preview-html.ts`、`src/utils/template.ts` — 移动端模式下不再将桌面 `bottomReservedPx` 加到外层容器，并将视口溢出阈值修正为 `canvasHeight + 4`（未溢出时主动清除模板 `useLayoutEffect` 按 `1040px` 误写入的 `transform`）。
- [ ] 步骤 2.2：`[ENHANCE]` `server/next-runtime.ts` — 在 `parseRenderOptions` 中白名单透传 `mobileFrameMode`。
  - 即时验证：`npm run test && npm run typecheck && npm run typecheck:strict`

### 阶段 3：工作台控制条接入 `满屏/微边` 与默认纯单卡体验
- [ ] 步骤 3.1：`[ENHANCE]` `src/App.tsx` — 新增 `mobileFrameMode` 状态（默认 `'full-bleed'`），在移动端控制条增加 `满屏` / `微边` 切换；将移动端 `showMainTitle` 默认设为 `false`（用户可随时勾选开启系列眉标）；透传 `mobileFrameMode` 至预览、单张下载与批量 ZIP 导出。
  - 即时验证：`npm run test && npm run typecheck && npm run audit-themes:strict && npm run audit-themes:runtime:critical && npm run check`

---

## 五、 验收标准与回归清单

- [ ] `npm run test` 全量 PASS
- [ ] `npm run typecheck` 与 `npm run typecheck:strict` 均 0 错误
- [ ] `npm run audit-themes:strict` 与 `npm run audit-themes:runtime:critical` 全部 PASS（174 模板零改动）
- [ ] `npm run check`（`typecheck + next build`）构建通过
- [ ] `./task check` 输出 0 死链、0 Emoji 违规
- [ ] 执行 `./task finish 004`、`./task archive 004 --sync` 与 `./task check`
