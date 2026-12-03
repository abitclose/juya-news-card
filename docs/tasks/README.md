# 任务与研发方案大盘 (Tasks Hub)

> 本文件由 `./task sync` 自动生成与维护。**严禁手动编辑本文件**，请通过 `./task` 脚手架管理任务生命周期。  
> 权威规范：[`docs/standards/task-document-standard.md`](../standards/task-document-standard.md) | 技能 SOP：[`.agents/skills/task-lifecycle-workflow/SKILL.md`](../../.agents/skills/task-lifecycle-workflow/SKILL.md)

---

## 一、 进行中活跃任务 (Active Tasks)

| 任务编号 | 方案文档 | 涉及模块 | 核心交付目标 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **Task 003** | [`003-mobile-multi-card-export-and-number-icons.md`](003-mobile-multi-card-export-and-number-icons.md) | src/utils/canvas-presets.ts、src/utils/zip-builder.ts、src/components/Canvas.tsx、src/App.tsx、src/utils/export-preview-image.ts、src/utils/export-preview-html.ts、src/utils/export-render-api-image.ts、src/utils/template.ts、src/templates/ssr-runtime.ts、server/ssr-helper.tsx、server/next-runtime.ts、tests/ | **交付目标 1（统一画布预设与适配层 SSOT）**：新建 `src/utils/canvas-presets.ts`，定义 4 套画布预设（`pc-16-9` `1920×1080`、`xhs-3-4` `1080×1440`、`mobile-9-16` `1080×1920`、`square-1-1` `1080×1080`）、3 档图标模式（`icon` / `number-pad` / `number`）、可选主标题与页码标（如 `01 / 06`），并生成前后端共用的 scoped CSS 覆写层与序号映射函数（同时预留 `slideKind?: 'card' | 'cover'` 扩展字段供未来接入独立封面）。 | 待评审 (Ready for Review) |

---

## 二、 需求草案 (Draft Proposals)

| 草案文件 | 涉及模块 | 核心目标 | 状态 |
| :--- | :--- | :--- | :--- |

---

## 三、 历史已完成归档任务 (Archived Tasks)

> 共归档 **2** 项任务，详见 [`docs/tasks/archive/`](archive/)。

| 任务编号 | 归档文档 | 核心目标 | 状态 |
| :--- | :--- | :--- | :--- |
| **Task 002** | [`archive/002-wechat-green-workbench-ui.md`](archive/002-wechat-green-workbench-ui.md) | Task 002: wechat-green-workbench-ui | 已完成 (Completed) |
| **Task 001** | [`archive/001-frontend-template-lazy-loading.md`](archive/001-frontend-template-lazy-loading.md) | Task 001: frontend-template-lazy-loading | 已完成 (Completed) |
