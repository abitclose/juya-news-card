# 任务与研发方案大盘 (Tasks Hub)

> 本文件由 `./task sync` 自动生成与维护。**严禁手动编辑本文件**，请通过 `./task` 脚手架管理任务生命周期。  
> 权威规范：[`docs/standards/task-document-standard.md`](../standards/task-document-standard.md) | 技能 SOP：[`.agents/skills/task-lifecycle-workflow/SKILL.md`](../../.agents/skills/task-lifecycle-workflow/SKILL.md)

---

## 一、 进行中活跃任务 (Active Tasks)

| 任务编号 | 方案文档 | 涉及模块 | 核心交付目标 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **Task 004** | [`004-mobile-full-canvas-card-layout.md`](004-mobile-full-canvas-card-layout.md) | src/utils/canvas-presets.ts、src/components/Canvas.tsx、src/utils/export-preview-image.ts、src/utils/export-preview-html.ts、src/utils/template.ts、server/next-runtime.ts、src/App.tsx、tests/canvas-presets.test.ts | **交付目标 1（整屏即卡片 CSS 适配层 + 双边缘模式）**：在 `src/utils/canvas-presets.ts` 中新增 `MobileFrameMode = 'full-bleed' | 'framed'`（默认 `'full-bleed'` 纯满屏，可选 `'framed'` 36px 极薄模板原生底色微边），基于 174 模板真实共有 DOM 骨架（`> div:first-child`、`174/174 .content-wrapper`、`170/174 .card-zone`、`173/174 .card-item`、`174/174 h3`、`165/174 .js-desc`）将卡片本体纵向与横向撑满整屏，按手机阅读比例放大序号/图标（`64~72px`）、标题（`54~60px`）、正文（`38~42px`，行高 `1.7`），并预留小红书底部安全区（`132px`）且视觉重心微偏上；主标题开启时收敛为顶部轻量系列眉标（`28px`）。 | 待评审 (Ready for Review) |

---

## 二、 需求草案 (Draft Proposals)

| 草案文件 | 涉及模块 | 核心目标 | 状态 |
| :--- | :--- | :--- | :--- |

---

## 三、 历史已完成归档任务 (Archived Tasks)

> 共归档 **3** 项任务，详见 [`docs/tasks/archive/`](archive/)。

| 任务编号 | 归档文档 | 核心目标 | 状态 |
| :--- | :--- | :--- | :--- |
| **Task 003** | [`archive/003-mobile-multi-card-export-and-number-icons.md`](archive/003-mobile-multi-card-export-and-number-icons.md) | Task 003: mobile-multi-card-export-and-number-icons | 已完成 (Completed) |
| **Task 002** | [`archive/002-wechat-green-workbench-ui.md`](archive/002-wechat-green-workbench-ui.md) | Task 002: wechat-green-workbench-ui | 已完成 (Completed) |
| **Task 001** | [`archive/001-frontend-template-lazy-loading.md`](archive/001-frontend-template-lazy-loading.md) | Task 001: frontend-template-lazy-loading | 已完成 (Completed) |
