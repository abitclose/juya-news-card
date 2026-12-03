# Task 002: wechat-green-workbench-ui

> **任务编号**：`docs/tasks/002-wechat-green-workbench-ui.md`  
> **所属专题**：无（独立任务）  
> **任务状态**：`待评审 (Ready for Review)`  
> **涉及模块**：`src/theme/md3-theme.ts`、`src/App.tsx`、`src/components/TemplateSelector.tsx`、`src/components/GlobalSettingsDrawer.tsx`、`src/components/ApiKeyDialog.tsx`、`app/layout.tsx`  
> **初始基线**：Commit `61b5893`  
> **交付基线**：待锁定（实施完成且验证全绿后由 `./task finish 002` 自动写入）  
> **创建时间**：2026-12-03  
> **负责人 / Agent**：Antigravity  

---

> [!IMPORTANT]
> ### 任务层级与确认门禁铁律
> 1. **L2 独立任务**：`docs/tasks/002-wechat-green-workbench-ui.md`；
> 2. **范围边界铁律**：本次改造**仅限主应用工作台界面（Shell UI）**，严禁修改任何服务端 API、SSR/Playwright 渲染逻辑或 174 套视觉卡片模板；
> 3. **人工确认门禁**：本方案落盘并向用户汇报审查结论前，**严禁修改任何业务代码**；必须获得用户明确“可以实施 / 开始开发”指令后方可实施。

---

## 一、 任务背景、目标与基线锁定

### 1.1 工程上下文引用 (SSOT 指针)
- 项目架构与数据流：[`docs/ARCHITECTURE.md`](file:///home/white/github/juya-news-card/docs/ARCHITECTURE.md)
- 项目协作规范与门禁：[`AGENTS.md`](file:///home/white/github/juya-news-card/AGENTS.md)
- 任务文档规范：[`docs/standards/task-document-standard.md`](file:///home/white/github/juya-news-card/docs/standards/task-document-standard.md)

### 1.2 触发背景与痛点
- 当前工作台沿用 Android 风格的 Material Design 3 紫灰底色（`#FEF7FF` / `#F7F2FA` / `#E6E0E9`）与深灰 Filled 输入框，桌面端观感偏闷、缺乏现代创作工具质感；
- 中栏将原文输入、Markdown 编辑、8 个示例按钮和下载按钮垂直堆叠，视觉拥挤且主操作（AI 生成 / 导出）不突出；
- 右侧画布舞台缺少层次感，且 `handleResize` 仅按宽度计算缩放比例、未响应侧栏折叠变化。

### 1.3 核心交付目标 (Deliverables)
1. **交付目标 1（微信绿设计系统落地）**：在 `src/theme/md3-theme.ts` 中重塑全套主题 Token 与 MUI v7 组件样式为 **微信绿色工作台风格**（微信绿 `#07C160`、纯白容器 `#FFFFFF`、清爽浅灰舞台 `#F5F6F7`、1px 极细分割线 `#E5E7EB`、6px 利落圆角、白底描边输入框与微信绿 Switch），同时 100% 保留 `MuiCssBaseline` 中供 174 套模板使用的全局布局/字号兜底类。
2. **交付目标 2（工作台信息架构重构）**：重构 `src/App.tsx` 为 **52px 纯白顶部通栏 + 左侧主题导航栏 + 中间 Tab 创作栏（输入原文 / 编辑内容）+ 右侧微点阵舞台画布**，并补齐 `ResizeObserver` 与宽高双约束自适应缩放，保留全部快捷键与防导出错位守卫。
3. **交付目标 3（全组件视觉统一）**：同步改造 `TemplateSelector.tsx`、`GlobalSettingsDrawer.tsx`、`ApiKeyDialog.tsx` 与 `app/layout.tsx`（选中色 `::selection` 改微信绿），消除残留的旧蓝色/紫灰块。

### 1.4 基线锁定
- **仓库分支**：`main`
- **起点 Commit**：`61b5893`

---

## 二、 【法定门禁】存量代码资产摸底事实表 (Codebase Grounding)

### 2.1 四维摸底扫描记录
1. **主题 Token 引用扫描**：
   ```bash
   grep -rn "md3Colors\|md3Theme\|md3TypeScale\|#1A73E8\|#1a73e8" src/ app/ tests/
   ```
   - `md3Theme` 仅由 `src/next-client-app.tsx` 消费；
   - `md3Colors` 由 `src/App.tsx`、`src/components/TemplateSelector.tsx`、`src/components/GlobalSettingsDrawer.tsx`、`src/components/Canvas.tsx` 消费；
   - `src/theme/md3-theme.ts:244-270` 中的 `MuiCssBaseline` 包含 `.card-width-2col` / `3col` / `4col` 与 `.text-5-5xl` ~ `.text-2-5xl` 模板全局兜底样式，**严禁删除**；
   - `app/layout.tsx:63` 存在硬编码旧蓝色选中态 `::selection { background: rgba(26, 115, 232, 0.2); }`。
2. **表单与弹窗组件摸底**：
   - `src/components/ApiKeyDialog.tsx`：使用 MUI `Dialog`、`TextField`、`Alert`、`Button`，直接继承 Theme；
   - `src/components/GlobalSettingsDrawer.tsx`：使用 `Drawer`、`TextField`、`Select`、`Switch`、`Chip`，此前因 `md3-theme.ts` 仅魔改了 `MuiTextField` 而未统一 `MuiSelect` / `MuiSwitch`，导致表单控件风格割裂。
3. **画布与快捷键摸底**：
   - `src/App.tsx` 挂载了 `useAppKeyboardShortcuts`（`Ctrl/Cmd+Enter` 生成、`Shift+Alt+←/→` 切模板、`Shift+Alt+↑/↓` 切示例）；
   - `handleResize` 仅监听 `window.resize` 且仅按 `availableWidth / 1920` 计算 `scale`，未计算可用高度也未监听侧栏折叠后的容器尺寸变化。
4. **后端与模板零影响确认**：
   - `server/`、`pages/api/`、`src/templates/`、`scripts/` 均不依赖工作台主题与布局组件。

### 2.2 资产复用与重构决策矩阵

| 目标功能点 | 现有资产路径 | 决策 | 决策理由 (SSOT) |
| :--- | :--- | :--- | :--- |
| 微信绿主题 Token 与组件覆写 | `src/theme/md3-theme.ts` | `[ENHANCE]` 复用增强 | 保持导出名 `md3Theme` / `md3Colors` 向下兼容，集中管理所有色彩与 MUI 样式 |
| 全局选中色与滚动条微调 | `app/layout.tsx` | `[ENHANCE]` 复用增强 | 将 `::selection` 从旧蓝改为微信绿，保留 Tailwind CDN 与字体脚本不动 |
| 顶栏 + Tab 创作栏 + 舞台画布 | `src/App.tsx` | `[ENHANCE]` 复用增强 | 重构布局与自适应缩放，完整保留既有状态、快捷键与 Task 001 导出守卫 |
| 左侧主题选择器视觉升级 | `src/components/TemplateSelector.tsx` | `[ENHANCE]` 复用增强 | 微信绿选中态、清爽白底搜索框与轻量分段切换，保留搜索/收藏/复制功能 |
| 全局设置抽屉视觉统一 | `src/components/GlobalSettingsDrawer.tsx` | `[ENHANCE]` 复用增强 | 纯白抽屉、清晰分组卡片与统一 Outlined 表单/微信绿 Switch |
| API 密钥弹窗视觉统一 | `src/components/ApiKeyDialog.tsx` | `[ENHANCE]` 复用增强 | 对齐微信风格弹窗、清晰间距与微信绿主操作按钮 |

---

## 三、 微信绿色工作台视觉规范与架构设计

### 3.1 色彩与圆角设计规范 (WeChat Workbench Tokens)

| 语义 | 色值 | 用途 |
| --- | --- | --- |
| Primary Main | `#07C160` | 微信品牌绿（主按钮、激活态、聚焦边框、Switch 开启态） |
| Primary Hover / Dark | `#06AD56` / `#059A4C` | 主按钮悬浮与按压反馈 |
| Primary Container | `#E7F8EE` | 浅绿选中背景（主题选中项、状态胶囊） |
| On Primary Container | `#04783A` | 浅绿底上的深绿文字与图标 |
| Surface (Stage Canvas) | `#F5F6F7` | 右侧画布舞台底色（配极淡点阵 `radial-gradient`） |
| Surface Panel | `#FFFFFF` | 顶部通栏、左侧主题栏、中间创作栏、弹窗与抽屉底色 |
| Surface Subtle | `#F7F8FA` | 次级分组卡片底色、搜索框默认底色、悬浮淡灰态 |
| Border / Divider | `#E5E7EB` | 1px 极细分区边框与分割线 |
| Text Primary / Secondary / Muted | `#191919` / `#606266` / `#909399` | 主文字 / 次文字 / 弱提示文字 |
| Border Radius | 按钮/输入框 `6px`，卡片/列表项 `8px`，弹窗 `12px` | 利落克制的桌面工作台圆角 |

### 3.2 布局拓扑图
```mermaid
flowchart TD
    TopBar["顶部全局通栏 (52px 纯白): Logo + 侧栏折叠 + 画布状态/当前模板 + API密钥 + 设置 + 下载HTML + 微信绿下载PNG"]
    TopBar --> Body["主体工作区 (flex: 1, overflow: hidden)"]
    Body --> Left["左栏: 主题选择器 (260px 纯白, 可折叠, 微信绿选中态)"]
    Body --> Mid["中栏: 创作面板 (352px 纯白, 可折叠) -> Tab(输入原文 / 编辑内容) + 示例快捷栏 + 底部微信绿生成按钮"]
    Body --> Right["右栏: 画布舞台 (#F5F6F7 微点阵底 + 柔和投影卡片 + ResizeObserver 宽高自适应)"]
```

### 3.3 审查发现的风险清单与闭环方案

| 编号 | 类型 | 发现的问题 | 解决方案 |
| --- | --- | --- | --- |
| R1 | 严重缺陷隐患 | `md3-theme.ts` 的 `MuiCssBaseline` 包含 `.card-width-2col/3col/4col` 与 `.text-5-5xl` 等 174 模板兜底类，重做主题时若误删会破坏模板预览排版 | 强制完整保留 `MuiCssBaseline` 中全部模板兜底 CSS 类，代码审查必查项 |
| R2 | 遗漏项 | `app/layout.tsx:63` 的 `::selection` 仍硬编码旧蓝色 `rgba(26, 115, 232, 0.2)` | 同步修改为 `rgba(7, 193, 96, 0.2)`，且严禁改动 `<Script src="https://cdn.tailwindcss.com">` 与字体链接 |
| R3 | 样式割裂隐患 | 原主题仅魔改了 `MuiTextField` 为 Filled 风格，导致 `GlobalSettingsDrawer` 的 `Select` 与 `TextField` 风格不统一 | 统一在主题层覆写 `MuiOutlinedInput`、`MuiInputLabel`、`MuiSelect`、`MuiSwitch`、`MuiDialog`、`MuiTabs` 为微信风 Outlined 体系 |
| R4 | 交互缺陷隐患 | 中栏拆为“输入原文 / 编辑内容”双 Tab 后，若切 Tab 卸载输入态会丢数据；且生成完成后用户可能想直接看 Markdown | 两个 Tab 共享 `App.tsx` 受控 state（永不丢输入）；生成成功后在“编辑内容”Tab 显示已生成标识；快捷按钮（填充示例/清空/应用 Markdown）与全部键盘快捷键 100% 保留 |
| R5 | 布局缩放缺陷 | 原 `handleResize` 仅监听 `window.resize` 且只算宽度不算高度，新增 52px 顶栏或折叠侧栏后画布可能溢出或无法自动放大 | 使用 `ResizeObserver` 监听 `containerRef`，同时计算 `Math.min(availableWidth / 1920, availableHeight / 1080, 1)`，下限保护 `0.2` |
| R6 | 回归风险 | Task 001 刚落地 `templateLoading` + `isCurrentTemplateReady` 导出守卫，重构 `App.tsx` 时不可误删 | 完整保留 `isCurrentTemplateReady` 守卫、无闪白加载 pill 与错误态无转圈逻辑 |
| R7 | 残留硬编码色 | `TemplateSelector.tsx:331` 硬编码了旧蓝悬浮色 `#B8D4FC`，`md3-theme.ts` 多处硬编码 `#0842A0`、`#B8D4FC`、`rgba(26, 115, 232, ...)` | 全部清零并替换为微信绿 Token（如 `#D1F2DF`、`#059A4C`、`rgba(7, 193, 96, ...)`） |
| R8 | 只读字段辨识度 | `GlobalSettingsDrawer.tsx` 含 9 个只读 LLM 参数输入框，统一改白底描边后若不区分只读态，用户易误以为可编辑 | 在主题层或抽屉中为 `readOnly` 输入框提供浅灰底 `#F7F8FA` 与弱化文字色，清晰区分可编辑与只读字段 |

---

## 四、 分步实施清单 (带显式操作意图锁)

### 阶段 1：微信绿主题系统与全局选中色升级
- [ ] 步骤 1.1：`[ENHANCE]` `src/theme/md3-theme.ts` — 替换为微信绿 Token（`#07C160` 体系、纯白/浅灰中性表面、6px~8px 圆角）与统一 MUI 组件覆写（`Button`、`OutlinedInput`、`TextField`、`Select`、`Switch`、`Tabs`、`Chip`、`Dialog`、`Drawer`、`ListItemButton`、`Tooltip`），严格保留 `MuiCssBaseline` 模板兜底类与 `md3Theme`/`md3Colors` 导出兼容。
- [ ] 步骤 1.2：`[ENHANCE]` `app/layout.tsx` — 仅将 `::selection` 更新为微信绿半透明，其余脚本与字体链接零改动。
  - 即时验证：`npm run typecheck`

### 阶段 2：工作台主布局与交互重构
- [ ] 步骤 2.1：`[ENHANCE]` `src/App.tsx` — 重构为 52px 纯白顶部通栏（Logo、侧栏折叠按钮、画布比例与当前主题、API 密钥、全局设置、下载 HTML、微信绿下载 PNG）+ 左侧主题栏 + 中间 Tab 创作栏（输入原文 / 编辑内容 + 紧凑示例 1~8 切换 + 底部微信绿 AI 生成按钮）+ 右侧 `#F5F6F7` 微点阵舞台画布；升级 `ResizeObserver` 宽高双约束缩放；完整保留 Task 001 的防导出错位守卫与加载态逻辑。
  - 即时验证：`npm run typecheck`

### 阶段 3：附属面板与弹窗全量视觉统一
- [ ] 步骤 3.1：`[ENHANCE]` `src/components/TemplateSelector.tsx` — 对齐纯白面板、紧凑搜索框、分段切换（全部 / 收藏）与微信绿浅底选中态，支持简洁的折叠控制。
- [ ] 步骤 3.2：`[ENHANCE]` `src/components/GlobalSettingsDrawer.tsx` — 对齐纯白抽屉、清晰的分组标题与淡灰分组卡片、统一 Outlined 表单与微信绿开关。
- [ ] 步骤 3.3：`[ENHANCE]` `src/components/ApiKeyDialog.tsx` — 对齐微信风格弹窗圆角、清晰表单间距与微信绿“测试并保存”主按钮。
  - 即时验证：`npm run typecheck && npm run test && npm run check`

---

## 五、 影响面分析与快速回滚预案

- **影响面**：仅 6 个前端 UI/样式文件，0 后端改动，0 模板改动，0 新增依赖。
- **快速回滚**：执行 `git checkout 61b5893 -- src/theme/md3-theme.ts src/App.tsx src/components/TemplateSelector.tsx src/components/GlobalSettingsDrawer.tsx src/components/ApiKeyDialog.tsx app/layout.tsx` 即可秒级还原。

---

## 六、 验收标准与测试回归清单 (Acceptance Criteria)

- [ ] `src/theme/md3-theme.ts` 保留全部 `.card-width-*` 与 `.text-*-5xl` 模板兜底样式
- [ ] 全界面无旧紫灰底色与违和 Google 蓝残留（除模板内部自身配色外）
- [ ] `npm run typecheck` 与 `npm run typecheck:strict` 均 0 错误
- [ ] `npm run test` 全量 16/16 PASS
- [ ] `npm run audit-themes:strict` 与 `npm run audit-themes:runtime:critical` 全量 PASS
- [ ] `npm run check`（`typecheck + next build`）构建通过
- [ ] `./task check` 输出 0 死链、0 Emoji 违规

---

## 七、 交付物归档与文档同步

- [ ] 全部验证通过且 `git status` 洁净
- [ ] 执行 `./task finish 002` 锁定交付基线
- [ ] 四维审计通过后执行 `./task archive 002`、`./task sync` 与 `./task check`
