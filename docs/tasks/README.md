# 任务与研发方案大盘 (Tasks Hub)

> 本文件由 `./task sync` 自动生成与维护。**严禁手动编辑本文件**，请通过 `./task` 脚手架管理任务生命周期。  
> 权威规范：[`docs/standards/task-document-standard.md`](../standards/task-document-standard.md) | 技能 SOP：[`.agents/skills/task-lifecycle-workflow/SKILL.md`](../../.agents/skills/task-lifecycle-workflow/SKILL.md)

---

## 一、 进行中活跃任务 (Active Tasks)

| 任务编号 | 方案文档 | 涉及模块 | 核心交付目标 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **Task 001** | [`001-frontend-template-lazy-loading.md`](001-frontend-template-lazy-loading.md) | src/templates/、src/App.tsx、scripts/generate-template-meta.ts、tests/ | **交付目标 1**：扩展 `scripts/generate-template-meta.ts`，在生成 `meta.json` 时同步生成显式动态 `import()` 映射表 `src/templates/client-loaders.ts`（覆盖全部 174 个模板，正确处理 5 个文件名与 `templateId` 不一致的模板及命名导出）。 | 待评审 (Ready for Review) |

---

## 二、 需求草案 (Draft Proposals)

| 草案文件 | 涉及模块 | 核心目标 | 状态 |
| :--- | :--- | :--- | :--- |

---

## 三、 历史已完成归档任务 (Archived Tasks)

> 共归档 **0** 项任务，详见 [`docs/tasks/archive/`](archive/)。
