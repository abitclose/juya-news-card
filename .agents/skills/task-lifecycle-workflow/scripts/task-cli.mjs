#!/usr/bin/env node
/**
 * Task CLI - juya-news-card Task Lifecycle Management Tool
 * Zero-dependency ESM CLI for task allocation, scaffolding, context extraction,
 * baseline locking, archival, dashboard sync, and health auditing.
 *
 * Zero-Emoji Constraint: No Unicode Emoji characters permitted.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function findRepoRoot(startDir) {
  let curr = path.resolve(startDir || __dirname);
  while (curr !== path.dirname(curr)) {
    if (
      fs.existsSync(path.join(curr, '.git')) ||
      (fs.existsSync(path.join(curr, 'package.json')) && fs.existsSync(path.join(curr, 'src')))
    ) {
      return curr;
    }
    curr = path.dirname(curr);
  }
  return path.resolve(__dirname, '../../../../');
}

const REPO_ROOT = findRepoRoot();
const SKILL_DIR = path.resolve(__dirname, '..');
const TEMPLATE_PATH = path.join(SKILL_DIR, 'resources', 'TEMPLATE-TASK.md');
const TASKS_DIR = path.join(REPO_ROOT, 'docs', 'tasks');
const ARCHIVE_DIR = path.join(TASKS_DIR, 'archive');
const STANDARDS_DIR = path.join(REPO_ROOT, 'docs', 'standards');
const README_PATH = path.join(TASKS_DIR, 'README.md');

const EMOJI_RE = /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]|[\u2300-\u23FF]|[\u2600-\u27BF]|[\u2B50-\u2B55]|[\uFE00-\uFE0F]/g;

function sanitizeEmoji(text) {
  if (!text) return '';
  return String(text).replace(EMOJI_RE, '').trim();
}

function createStyler() {
  const isColor = Boolean(
    process.stdout.isTTY &&
      !process.env.NO_COLOR &&
      !process.argv.includes('--no-color')
  );
  const wrap = (open, close) => (isColor ? (s) => `${open}${s}${close}` : (s) => String(s));
  return {
    bold: wrap('\x1b[1m', '\x1b[22m'),
    dim: wrap('\x1b[2m', '\x1b[22m'),
    green: wrap('\x1b[32m', '\x1b[39m'),
    yellow: wrap('\x1b[33m', '\x1b[39m'),
    cyan: wrap('\x1b[36m', '\x1b[39m'),
    red: wrap('\x1b[31m', '\x1b[39m'),
    gray: wrap('\x1b[90m', '\x1b[39m'),
  };
}

function getStatusCode(status) {
  const s = String(status || '').trim();
  if (/已完成|Completed|DONE/i.test(s)) return 'COMPLETED';
  if (/进行中|实施中|In Progress/i.test(s)) return 'PROGRESS';
  if (/待评审|待确认|Ready for Review|Review/i.test(s)) return 'REVIEW';
  if (/待实施|Pending|Planned/i.test(s)) return 'PENDING';
  if (/草稿|草案|Drafting|Draft/i.test(s)) return 'DRAFT';
  return 'INFO';
}

function formatStatusTag(status, styler) {
  switch (getStatusCode(status)) {
    case 'COMPLETED':
      return styler.green('[COMPLETED]');
    case 'PROGRESS':
      return styler.yellow('[PROGRESS]');
    case 'REVIEW':
      return styler.cyan('[REVIEW]');
    case 'PENDING':
      return styler.cyan('[PENDING]');
    case 'DRAFT':
      return styler.gray('[DRAFT]');
    default:
      return styler.dim('[INFO]');
  }
}

function runGit(cmd) {
  try {
    return execSync(`git ${cmd}`, {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseArgs(argv) {
  const flags = {};
  const positionals = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--all' || arg === '-a') flags.all = true;
    else if (arg === '--full' || arg === '-f') flags.full = true;
    else if (arg === '--create') flags.create = true;
    else if (arg === '--topic') flags.topic = true;
    else if (arg === '--sync') flags.sync = true;
    else if (arg === '--json') flags.json = true;
    else if (arg === '--dry-run') flags.dryRun = true;
    else if (arg === '--force') flags.force = true;
    else if (arg === '--fix') flags.fix = true;
    else if (arg === '--no-color') flags.noColor = true;
    else if ((arg === '-s' || arg === '--search') && argv[i + 1]) {
      flags.search = argv[++i];
    } else if (arg === '--status' && argv[i + 1]) {
      flags.status = argv[++i];
    } else if (!arg.startsWith('-')) {
      positionals.push(arg);
    }
  }
  return { flags, positionals };
}

function parseTaskMarkdown(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);
  const titleLine = lines.find((l) => /^#\s+/.test(l)) || '';
  const title = sanitizeEmoji(titleLine.replace(/^#\s+/, '').trim());

  const extractMeta = (labelRegex) => {
    for (const line of lines.slice(0, 35)) {
      const m = line.match(labelRegex);
      if (m) return sanitizeEmoji(m[1].replace(/`/g, '').trim());
    }
    return '';
  };

  const status = extractMeta(/\*\*任务状态\*\*[：:]\s*(.+)$/) || '草稿中 (Drafting)';
  const modules = extractMeta(/\*\*涉及模块\*\*[：:]\s*(.+)$/) || '';
  const initialBaseline = extractMeta(/\*\*初始基线\*\*[：:]\s*(.+)$/) || '';
  const deliveryBaseline = extractMeta(/\*\*交付基线\*\*[：:]\s*(.+)$/) || '';
  const createdAt = extractMeta(/\*\*创建时间\*\*[：:]\s*(.+)$/) || '';

  // Extract deliverables under ### 1.3
  const goals = [];
  let inGoals = false;
  for (const line of lines) {
    if (/^###\s+1\.3/.test(line) || /^##\s+核心交付目标/.test(line)) {
      inGoals = true;
      continue;
    }
    if (inGoals && /^#{2,3}\s+/.test(line)) break;
    if (inGoals && /^\s*(\d+\.|-)\s+/.test(line)) {
      goals.push(sanitizeEmoji(line.replace(/^\s*(\d+\.|-)\s+/, '').trim()));
    }
  }

  // Extract intent lock lines
  const intentLocks = [];
  for (const line of lines) {
    if (/\[(ENHANCE|CREATE|REFACTOR|COMPAT|DELETE|CLEANUP)\]/.test(line)) {
      intentLocks.push(sanitizeEmoji(line.trim()));
    }
  }

  // Extract checklists
  const checklists = [];
  for (const line of lines) {
    if (/^\s*-\s+\[[ xX]\]\s+/.test(line)) {
      checklists.push(sanitizeEmoji(line.trim()));
    }
  }

  return {
    title,
    status,
    modules,
    initialBaseline,
    deliveryBaseline,
    createdAt,
    goals,
    intentLocks,
    checklists,
    raw,
  };
}

function scanDirectoryTasks(baseDir, archived) {
  const items = [];
  if (!fs.existsSync(baseDir)) return items;

  const entries = fs.readdirSync(baseDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name === 'README.md' || entry.name === 'archive') continue;
    const fullPath = path.join(baseDir, entry.name);

    if (entry.isFile() && entry.name.endsWith('.md')) {
      const draftMatch = entry.name.match(/^draft-(.+)\.md$/i);
      if (draftMatch) {
        const meta = parseTaskMarkdown(fullPath);
        items.push({
          id: `draft-${draftMatch[1]}`,
          num: -1,
          kind: 'draft',
          archived,
          filePath: fullPath,
          relPath: path.relative(TASKS_DIR, fullPath).replace(/\\/g, '/'),
          slug: draftMatch[1],
          ...meta,
        });
        continue;
      }
      const taskMatch = entry.name.match(/^(\d{3})-(.+)\.md$/);
      if (taskMatch) {
        const meta = parseTaskMarkdown(fullPath);
        items.push({
          id: taskMatch[1],
          num: Number(taskMatch[1]),
          kind: 'single',
          archived,
          filePath: fullPath,
          relPath: path.relative(TASKS_DIR, fullPath).replace(/\\/g, '/'),
          slug: taskMatch[2],
          ...meta,
        });
      }
    } else if (entry.isDirectory()) {
      const topicMatch = entry.name.match(/^(\d{3})-(.+)$/);
      if (!topicMatch) continue;
      const topicId = topicMatch[1];
      const topicReadme = path.join(fullPath, 'README.md');
      const topicMeta = fs.existsSync(topicReadme)
        ? parseTaskMarkdown(topicReadme)
        : { title: entry.name, status: '进行中 (In Progress)', modules: '', goals: [], intentLocks: [], checklists: [], raw: '' };

      const subtasks = [];
      const subEntries = fs.readdirSync(fullPath, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
      for (const sub of subEntries) {
        if (!sub.isFile() || !sub.name.endsWith('.md')) continue;
        const subMatch = sub.name.match(/^(\d{2})-(.+)\.md$/);
        if (!subMatch) continue;
        const subFull = path.join(fullPath, sub.name);
        const subMeta = parseTaskMarkdown(subFull);
        subtasks.push({
          id: `${topicId}-${subMatch[1]}`,
          topicId,
          subNum: Number(subMatch[1]),
          kind: 'subtask',
          archived,
          filePath: subFull,
          relPath: path.relative(TASKS_DIR, subFull).replace(/\\/g, '/'),
          slug: subMatch[2],
          ...subMeta,
        });
      }

      const completedCount = subtasks.filter((s) => getStatusCode(s.status) === 'COMPLETED').length;
      const computedStatus =
        subtasks.length > 0 && completedCount === subtasks.length
          ? '已完成 (Completed)'
          : topicMeta.status;

      items.push({
        id: topicId,
        num: Number(topicId),
        kind: 'topic',
        archived,
        dirPath: fullPath,
        filePath: fs.existsSync(topicReadme) ? topicReadme : fullPath,
        relPath: path.relative(TASKS_DIR, fs.existsSync(topicReadme) ? topicReadme : fullPath).replace(/\\/g, '/'),
        slug: topicMatch[2],
        subtasks,
        completedCount,
        ...topicMeta,
        status: computedStatus,
      });
    }
  }
  return items;
}

function loadAllTasks() {
  const active = scanDirectoryTasks(TASKS_DIR, false);
  const archived = scanDirectoryTasks(ARCHIVE_DIR, true);
  return [...active, ...archived];
}

function findTaskById(allTasks, rawId) {
  const normalized = String(rawId || '').trim().replace(/^task[-\s]*/i, '');
  const pad3 = /^\d+$/.test(normalized) ? normalized.padStart(3, '0') : normalized;
  for (const item of allTasks) {
    if (item.id === normalized || item.id === pad3) return item;
    if (item.kind === 'topic') {
      for (const sub of item.subtasks) {
        if (sub.id === normalized) return sub;
        const m = normalized.match(/^(\d+)-(\d+)$/);
        if (m && sub.id === `${m[1].padStart(3, '0')}-${m[2].padStart(2, '0')}`) {
          return sub;
        }
      }
    }
  }
  return null;
}

function collectUsedMainIds(allTasks) {
  const ids = new Set();
  for (const t of allTasks) {
    if (t.num > 0) ids.add(t.num);
  }
  const branches = runGit('branch -a');
  for (const line of branches.split(/\r?\n/)) {
    const m = line.match(/(?:feature|fix|task)\/(\d{3})-/);
    if (m) ids.add(Number(m[1]));
  }
  return ids;
}

function cmdInit(args) {
  const styler = createStyler();
  const { flags } = parseArgs(args);
  const dryRun = Boolean(flags.dryRun);

  console.log(styler.bold('\nTask Lifecycle Workflow - Repository Initialization'));
  console.log(`Repository Root: ${REPO_ROOT}`);

  for (const dir of [TASKS_DIR, ARCHIVE_DIR]) {
    if (!fs.existsSync(dir)) {
      if (!dryRun) fs.mkdirSync(dir, { recursive: true });
      console.log(`  ${styler.green('[CREATED]')} ${path.relative(REPO_ROOT, dir)}/`);
    } else {
      console.log(`  ${styler.dim('[EXISTS]')}  ${path.relative(REPO_ROOT, dir)}/`);
    }
  }

  // Root ./task runner
  const runnerPath = path.join(REPO_ROOT, 'task');
  const relEngine = path.relative(REPO_ROOT, __filename).replace(/\\/g, '/');
  const runnerBody = `#!/usr/bin/env bash
# Universal Task Runner - juya-news-card task-lifecycle-workflow
DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd)"
exec node "$DIR/${relEngine}" "$@"
`;
  if (!fs.existsSync(runnerPath) || flags.force) {
    if (!dryRun) {
      fs.writeFileSync(runnerPath, runnerBody, { encoding: 'utf8', mode: 0o755 });
      try {
        fs.chmodSync(runnerPath, 0o755);
      } catch {
        // ignore on platforms without chmod support
      }
    }
    console.log(`  ${styler.green('[CREATED]')} ./task (mode 755)`);
  } else {
    console.log(`  ${styler.dim('[EXISTS]')}  ./task`);
  }

  // Delegate shim scripts/task-cli.mjs
  const scriptsDir = path.join(REPO_ROOT, 'scripts');
  const shimPath = path.join(scriptsDir, 'task-cli.mjs');
  const relFromScripts = path.relative(scriptsDir, __filename).replace(/\\/g, '/');
  const shimBody = `#!/usr/bin/env node
import '${relFromScripts}';
`;
  if (!fs.existsSync(shimPath) || flags.force) {
    if (!dryRun) {
      fs.mkdirSync(scriptsDir, { recursive: true });
      fs.writeFileSync(shimPath, shimBody, 'utf8');
    }
    console.log(`  ${styler.green('[CREATED]')} scripts/task-cli.mjs`);
  } else {
    console.log(`  ${styler.dim('[EXISTS]')}  scripts/task-cli.mjs`);
  }

  // Inject "task" script into package.json
  const pkgPath = path.join(REPO_ROOT, 'package.json');
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    pkg.scripts = pkg.scripts || {};
    if (!pkg.scripts.task || flags.force) {
      pkg.scripts.task = 'node scripts/task-cli.mjs';
      if (!dryRun) {
        fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
      }
      console.log(`  ${styler.green('[INJECTED]')} package.json scripts.task -> "node scripts/task-cli.mjs"`);
    } else {
      console.log(`  ${styler.dim('[EXISTS]')}  package.json scripts.task`);
    }
  }

  if (!dryRun) {
    syncDashboard({ silent: true });
    console.log(`  ${styler.green('[SYNCED]')}  docs/tasks/README.md`);
  }

  console.log(styler.green('\n[SUCCESS] Task lifecycle workflow initialized.\n'));
}

function cmdList(args) {
  const styler = createStyler();
  const { flags } = parseArgs(args);
  let tasks = loadAllTasks();
  if (!flags.all) {
    tasks = tasks.filter((t) => !t.archived);
  }
  if (flags.search) {
    const kw = flags.search.toLowerCase();
    tasks = tasks.filter(
      (t) =>
        t.id.toLowerCase().includes(kw) ||
        t.title.toLowerCase().includes(kw) ||
        t.slug.toLowerCase().includes(kw) ||
        t.modules.toLowerCase().includes(kw)
    );
  }
  if (flags.status) {
    const st = flags.status.toLowerCase();
    tasks = tasks.filter(
      (t) => t.status.toLowerCase().includes(st) || getStatusCode(t.status).toLowerCase().includes(st)
    );
  }

  console.log(styler.bold('\njuya-news-card Tasks Overview:'));
  if (tasks.length === 0) {
    console.log(styler.dim('  (暂无符合条件的任务。使用 "./task new" 规划新任务)\n'));
    return;
  }

  for (const t of tasks.sort((a, b) => b.num - a.num)) {
    const archiveTag = t.archived ? styler.dim('[ARCHIVE] ') : '';
    const topicTag = t.kind === 'topic' ? styler.cyan(`[TOPIC ${t.completedCount}/${t.subtasks.length}] `) : '';
    console.log(`  ${archiveTag}${formatStatusTag(t.status, styler)} ${styler.bold(`Task ${t.id}`)} ${topicTag}${t.title}`);
    console.log(styler.dim(`    path: docs/tasks/${t.relPath}`));
    if (t.kind === 'topic' && t.subtasks.length > 0) {
      for (const sub of t.subtasks) {
        console.log(`      |- ${formatStatusTag(sub.status, styler)} ${sub.id}: ${sub.title}`);
      }
    }
  }
  console.log();
}

function cmdShow(args) {
  const styler = createStyler();
  const { flags, positionals } = parseArgs(args);
  const allTasks = loadAllTasks();
  let target = positionals[0]
    ? findTaskById(allTasks, positionals[0])
    : allTasks.filter((t) => !t.archived && t.num > 0).sort((a, b) => b.num - a.num)[0];

  if (!target) {
    console.error(styler.red(`[FAIL] Task not found${positionals[0] ? `: ${positionals[0]}` : ' (no active tasks)'}`));
    process.exit(1);
  }

  if (flags.full) {
    console.log(target.raw);
    return;
  }

  console.log(styler.bold(`\nTask ${target.id} - ${target.title}`));
  console.log(`  Status:   ${formatStatusTag(target.status, styler)} ${target.status}`);
  console.log(`  File:     docs/tasks/${target.relPath}`);
  if (target.modules) console.log(`  Modules:  ${target.modules}`);
  if (target.initialBaseline) console.log(`  Initial:  ${target.initialBaseline}`);
  if (target.deliveryBaseline) console.log(`  Delivery: ${target.deliveryBaseline}`);
  if (target.goals.length > 0) {
    console.log(styler.bold('\n  Deliverables:'));
    for (const g of target.goals) console.log(`    - ${g}`);
  }
  if (target.checklists.length > 0) {
    console.log(styler.bold(`\n  Checklists (${target.checklists.length}):`));
    for (const c of target.checklists.slice(0, 12)) console.log(`    ${c}`);
    if (target.checklists.length > 12) {
      console.log(styler.dim(`    ... (${target.checklists.length - 12} more, use -f to view all)`));
    }
  }
  console.log();
}

function cmdNew(args) {
  const styler = createStyler();
  const { flags, positionals } = parseArgs(args);
  const allTasks = loadAllTasks();
  const usedMain = collectUsedMainIds(allTasks);

  let nextMainNum = 1;
  while (usedMain.has(nextMainNum)) nextMainNum++;
  const nextMainId = String(nextMainNum).padStart(3, '0');

  const first = positionals[0];
  const second = positionals[1];

  // Mode A: No args -> recommend next global task ID
  if (!first) {
    console.log(styler.bold('\nNext Available Global Task ID:'));
    console.log(`  Task ID:       ${styler.green(nextMainId)}`);
    console.log(`  Branch Hint:   ${styler.cyan(`feature/${nextMainId}-<slug>`)}`);
    console.log(`  Create Single: ${styler.cyan(`./task new ${nextMainId} <slug> --create`)}`);
    console.log(`  Create Topic:  ${styler.cyan(`./task new ${nextMainId} <slug> --topic --create`)}\n`);
    return;
  }

  // Mode B: Subtask under existing topic (e.g., `./task new 001` or `./task new 001-01 slug --create`)
  const existingTopic = allTasks.find((t) => t.kind === 'topic' && t.id === first.padStart(3, '0'));
  const subPattern = first.match(/^(\d{1,3})-(\d{2}|XX)$/i);

  if (existingTopic || subPattern) {
    const topicId = existingTopic ? existingTopic.id : subPattern[1].padStart(3, '0');
    const topic = allTasks.find((t) => t.kind === 'topic' && t.id === topicId);
    if (!topic) {
      console.error(styler.red(`[FAIL] Topic ${topicId} does not exist. Create it first with: ./task new ${topicId} <slug> --topic --create`));
      process.exit(1);
    }
    const usedSubs = new Set(topic.subtasks.map((s) => s.subNum));
    let subNum = 1;
    if (subPattern && /^\d{2}$/.test(subPattern[2])) {
      subNum = Number(subPattern[2]);
      if (usedSubs.has(subNum)) {
        let suggested = 1;
        while (usedSubs.has(suggested)) suggested++;
        console.error(styler.red(`[COLLISION OCCUPIED] Subtask ${topicId}-${String(subNum).padStart(2, '0')} already exists. Next free: ${topicId}-${String(suggested).padStart(2, '0')}`));
        process.exit(1);
      }
    } else {
      while (usedSubs.has(subNum)) subNum++;
    }

    const subIdStr = String(subNum).padStart(2, '0');
    const fullSubId = `${topicId}-${subIdStr}`;
    const slug = second;

    if (!flags.create) {
      console.log(styler.bold(`\nNext Subtask Under Topic ${topicId} (${topic.slug}):`));
      console.log(`  Subtask ID: ${styler.green(fullSubId)}`);
      console.log(`  Create Cmd: ${styler.cyan(`./task new ${fullSubId} <slug> --create`)}\n`);
      return;
    }

    if (!slug) {
      console.error(styler.red(`[FAIL] Slug is required with --create. Example: ./task new ${fullSubId} my-subtask --create`));
      process.exit(1);
    }
    if (/-plan$|phase-\d|stage-\d/i.test(slug)) {
      console.error(styler.red('[FAIL] Slug must not end with "-plan" or contain "phase-X" / "stage-X".'));
      process.exit(1);
    }

    const targetPath = path.join(topic.dirPath, `${subIdStr}-${slug}.md`);
    const content = renderTaskTemplate({
      id: fullSubId,
      slug,
      relPath: path.relative(REPO_ROOT, targetPath).replace(/\\/g, '/'),
      topicRel: `docs/tasks/${topic.relPath}`,
    });
    fs.writeFileSync(targetPath, content, 'utf8');
    console.log(styler.green(`[CREATED] ${path.relative(REPO_ROOT, targetPath)}`));
    if (flags.sync) {
      syncDashboard({ silent: true });
      console.log(styler.green('[SYNCED]  docs/tasks/README.md'));
    }
    return;
  }

  // Mode C: Explicit main ID or slug
  let requestedNum = null;
  let slug = second;
  if (/^\d{1,3}$/.test(first)) {
    requestedNum = Number(first);
  } else {
    requestedNum = nextMainNum;
    slug = first;
  }

  const targetId = String(requestedNum).padStart(3, '0');
  if (usedMain.has(requestedNum)) {
    console.error(styler.red(`[COLLISION OCCUPIED] Task ${targetId} is already in use. Next available ID: ${nextMainId}`));
    process.exit(1);
  }

  if (!flags.create) {
    console.log(styler.bold('\nTask ID Available:'));
    console.log(`  Task ID:       ${styler.green(targetId)}`);
    console.log(`  Branch Hint:   ${styler.cyan(`feature/${targetId}-${slug || '<slug>'}`)}`);
    console.log(`  Create Single: ${styler.cyan(`./task new ${targetId} ${slug || '<slug>'} --create`)}`);
    console.log(`  Create Topic:  ${styler.cyan(`./task new ${targetId} ${slug || '<slug>'} --topic --create`)}\n`);
    return;
  }

  if (!slug) {
    console.error(styler.red(`[FAIL] Slug is required with --create. Example: ./task new ${targetId} frontend-template-lazy-loading --create`));
    process.exit(1);
  }
  if (/-plan$|phase-\d|stage-\d/i.test(slug)) {
    console.error(styler.red('[FAIL] Slug must not end with "-plan" or contain "phase-X" / "stage-X".'));
    process.exit(1);
  }

  fs.mkdirSync(TASKS_DIR, { recursive: true });
  if (flags.topic) {
    const dirPath = path.join(TASKS_DIR, `${targetId}-${slug}`);
    fs.mkdirSync(dirPath, { recursive: true });
    const readmePath = path.join(dirPath, 'README.md');
    const head = runGit('rev-parse --short=8 HEAD') || 'unknown';
    const topicBody = `# Task ${targetId}: ${slug} (专题导航)

> **任务编号**：\`docs/tasks/${targetId}-${slug}/README.md\`  
> **任务状态**：\`进行中 (In Progress)\`  
> **涉及模块**：[待补充]  
> **初始基线**：Commit \`${head}\`  
> **创建时间**：${todayStr()}  

---

## 背景与总体目标

- [简述专题背景与拆分边界]

## 子任务目录清单 (Task Manifest)

| 子任务编号 | 方案文档 | 核心目标 | 状态 |
| :--- | :--- | :--- | :--- |
`;
    fs.writeFileSync(readmePath, topicBody, 'utf8');
    console.log(styler.green(`[CREATED] ${path.relative(REPO_ROOT, readmePath)}`));
  } else {
    const targetPath = path.join(TASKS_DIR, `${targetId}-${slug}.md`);
    const content = renderTaskTemplate({
      id: targetId,
      slug,
      relPath: path.relative(REPO_ROOT, targetPath).replace(/\\/g, '/'),
      topicRel: '无（独立任务）',
    });
    fs.writeFileSync(targetPath, content, 'utf8');
    console.log(styler.green(`[CREATED] ${path.relative(REPO_ROOT, targetPath)}`));
  }

  if (flags.sync) {
    syncDashboard({ silent: true });
    console.log(styler.green('[SYNCED]  docs/tasks/README.md'));
  }
}

function renderTaskTemplate({ id, slug, relPath, topicRel }) {
  const head = runGit('rev-parse --short=8 HEAD') || 'unknown';
  const branch = runGit('branch --show-current') || 'main';
  const date = todayStr();

  if (fs.existsSync(TEMPLATE_PATH)) {
    let tpl = fs.readFileSync(TEMPLATE_PATH, 'utf8');
    tpl = tpl.replace('# [任务编号]-[任务名称] 实施方案', `# Task ${id}: ${slug}`);
    tpl = tpl.replace(
      /> \*\*任务编号\*\*：.*$/m,
      `> **任务编号**：\`${relPath}\`  `
    );
    tpl = tpl.replace(
      /> \*\*所属专题\*\*：.*$/m,
      `> **所属专题**：${topicRel}  `
    );
    tpl = tpl.replace(/\[起点 Commit ID\]/g, head);
    tpl = tpl.replace(/YYYY-MM-DD/g, date);
    tpl = tpl.replace(/`main`（或按需创建的特性分支 `feature\/<NNN>-<slug>` \/ `fix\/<NNN>-<slug>`）/g, `\`${branch}\``);
    return sanitizeEmoji(tpl) + '\n';
  }

  return `# Task ${id}: ${slug}

> **任务编号**：\`${relPath}\`  
> **所属专题**：${topicRel}  
> **任务状态**：\`草稿中 (Drafting)\`  
> **涉及模块**：\`src/\`  
> **初始基线**：Commit \`${head}\`  
> **交付基线**：待锁定  
> **创建时间**：${date}  
`;
}

function cmdPrompt(args) {
  const styler = createStyler();
  const { flags, positionals } = parseArgs(args);
  if (!positionals[0]) {
    console.error(styler.red('[FAIL] Task ID is required. Example: ./task prompt 001'));
    process.exit(1);
  }
  const allTasks = loadAllTasks();
  const target = findTaskById(allTasks, positionals[0]);
  if (!target) {
    console.error(styler.red(`[FAIL] Task not found: ${positionals[0]}`));
    process.exit(1);
  }

  const guardrails = [
    '1. 严格 0 Unicode Emoji：代码、配置、注释、文档与提交信息严禁包含任何 Emoji。',
    '2. 确认门禁：未获得用户明确“开始实施”许可前，严禁修改业务代码。',
    '3. 定向验证门禁：实施后执行 npm run typecheck、npm run test；涉及模板改动执行 npm run audit-themes:strict；交付前执行 npm run check。',
    '4. 安全与隐私红线：严禁提交 .env、data/settings.json 或真实 API Key。',
    '5. 完成后执行 ./task finish <id> 锁定交付基线，经四维审计后执行 ./task archive <id> 与 ./task check。',
  ];

  if (flags.json) {
    console.log(
      JSON.stringify(
        {
          id: target.id,
          title: target.title,
          path: `docs/tasks/${target.relPath}`,
          status: target.status,
          modules: target.modules,
          goals: target.goals,
          intentLocks: target.intentLocks,
          checklists: target.checklists,
          guardrails,
        },
        null,
        2
      )
    );
    return;
  }

  const out = [
    `# Agent Task Context - Task ${target.id}`,
    '',
    '## 1. 任务元信息',
    `- 标题: ${target.title}`,
    `- 方案路径: docs/tasks/${target.relPath}`,
    `- 当前状态: ${target.status}`,
    `- 涉及模块: ${target.modules || '参见方案正文'}`,
    `- 初始基线: ${target.initialBaseline || '参见方案正文'}`,
    '',
    '## 2. 核心交付目标 (Delivery Goals)',
    ...(target.goals.length > 0 ? target.goals.map((g) => `- ${g}`) : ['- 参见方案正文']),
    '',
    '## 3. 操作意图锁与文件变更范围',
    ...(target.intentLocks.length > 0
      ? target.intentLocks.map((l) => `- ${l}`)
      : ['- [ENHANCE] 对存量代码执行最小增量改造，保持向下兼容']),
    '',
    '## 4. 验收清单 (Checklists)',
    ...(target.checklists.length > 0 ? target.checklists : ['- 参见方案正文']),
    '',
    '## 5. 实施铁律与质量门禁',
    ...guardrails,
  ].join('\n');

  console.log(out);
}

function cmdFinish(args) {
  const styler = createStyler();
  const { flags, positionals } = parseArgs(args);
  if (!positionals[0]) {
    console.error(styler.red('[FAIL] Task ID is required. Example: ./task finish 001'));
    process.exit(1);
  }
  const allTasks = loadAllTasks();
  const target = findTaskById(allTasks, positionals[0]);
  if (!target || target.kind === 'topic') {
    console.error(styler.red(`[FAIL] Concrete task document not found: ${positionals[0]}`));
    process.exit(1);
  }

  const head = runGit('rev-parse --short=8 HEAD') || 'unknown';
  const date = todayStr();
  let content = fs.readFileSync(target.filePath, 'utf8');

  if (/> \*\*任务状态\*\*[：:]/.test(content)) {
    content = content.replace(/> \*\*任务状态\*\*[：:].*$/m, '> **任务状态**：`已完成 (Completed)`  ');
  }
  if (/> \*\*交付基线\*\*[：:]/.test(content)) {
    content = content.replace(
      /> \*\*交付基线\*\*[：:].*$/m,
      `> **交付基线**：Commit \`${head}\` (${date})  `
    );
  }

  fs.writeFileSync(target.filePath, content, 'utf8');
  console.log(styler.green(`[FINISHED] Task ${target.id} marked as Completed at Commit ${head} (${date})`));
  if (flags.sync) {
    syncDashboard({ silent: true });
    console.log(styler.green('[SYNCED]   docs/tasks/README.md'));
  }
}

function cmdArchive(args) {
  const styler = createStyler();
  const { flags, positionals } = parseArgs(args);
  if (!positionals[0]) {
    console.error(styler.red('[FAIL] Task ID is required. Example: ./task archive 001'));
    process.exit(1);
  }
  const allTasks = loadAllTasks();
  const target = findTaskById(allTasks, positionals[0]);
  if (!target) {
    console.error(styler.red(`[FAIL] Task not found: ${positionals[0]}`));
    process.exit(1);
  }
  if (target.archived) {
    console.log(styler.yellow(`[SKIP] Task ${target.id} is already archived.`));
    return;
  }
  if (target.kind === 'subtask') {
    console.error(
      styler.red(
        `[FAIL] Subtask ${target.id} belongs to topic ${target.topicId}. Archive the whole topic with "./task archive ${target.topicId}" once all subtasks are completed.`
      )
    );
    process.exit(1);
  }
  if (getStatusCode(target.status) !== 'COMPLETED' && !flags.force) {
    console.error(
      styler.red(
        `[FAIL] Task ${target.id} status is "${target.status}", not Completed. Run "./task finish ${target.id}" first or pass --force.`
      )
    );
    process.exit(1);
  }

  const srcPath = target.kind === 'topic' ? target.dirPath : target.filePath;
  const dstPath = path.join(ARCHIVE_DIR, path.basename(srcPath));

  if (flags.dryRun) {
    console.log(styler.cyan(`[DRY-RUN] Would move ${path.relative(REPO_ROOT, srcPath)} -> ${path.relative(REPO_ROOT, dstPath)}`));
    return;
  }

  fs.mkdirSync(ARCHIVE_DIR, { recursive: true });
  const isTracked = Boolean(runGit(`ls-files --error-unmatch "${srcPath}"`));
  if (isTracked) {
    execSync(`git mv "${srcPath}" "${dstPath}"`, { cwd: REPO_ROOT, stdio: 'inherit' });
  } else {
    fs.renameSync(srcPath, dstPath);
  }

  console.log(styler.green(`[ARCHIVED] ${path.relative(REPO_ROOT, srcPath)} -> ${path.relative(REPO_ROOT, dstPath)}`));
  if (flags.sync) {
    syncDashboard({ silent: true });
    console.log(styler.green('[SYNCED]   docs/tasks/README.md'));
  }
}

function syncDashboard({ silent = false } = {}) {
  fs.mkdirSync(TASKS_DIR, { recursive: true });
  fs.mkdirSync(ARCHIVE_DIR, { recursive: true });

  const active = scanDirectoryTasks(TASKS_DIR, false);
  const archived = scanDirectoryTasks(ARCHIVE_DIR, true);

  const activeTasks = active.filter((t) => t.kind !== 'draft').sort((a, b) => b.num - a.num);
  const drafts = active.filter((t) => t.kind === 'draft');
  const archivedTasks = archived.filter((t) => t.kind !== 'draft').sort((a, b) => b.num - a.num);

  const lines = [
    '# 任务与研发方案大盘 (Tasks Hub)',
    '',
    '> 本文件由 `./task sync` 自动生成与维护。**严禁手动编辑本文件**，请通过 `./task` 脚手架管理任务生命周期。  ',
    '> 权威规范：[`docs/standards/task-document-standard.md`](../standards/task-document-standard.md) | 技能 SOP：[`.agents/skills/task-lifecycle-workflow/SKILL.md`](../../.agents/skills/task-lifecycle-workflow/SKILL.md)',
    '',
    '---',
    '',
    '## 一、 进行中活跃任务 (Active Tasks)',
    '',
    '| 任务编号 | 方案文档 | 涉及模块 | 核心交付目标 | 状态 |',
    '| :--- | :--- | :--- | :--- | :--- |',
  ];

  for (const t of activeTasks) {
    if (t.kind === 'topic') {
      const subLines = t.subtasks.map(
        (s, idx) =>
          `${idx === t.subtasks.length - 1 ? '└' : '├'} **${s.id}**: [\`${path.basename(s.filePath)}\`](${s.relPath}) (${s.status})`
      );
      const docCell = [`[\`${t.relPath}\`](${t.relPath})`, ...subLines].join('<br>');
      const goalCell = `${t.title}（子任务进度：${t.completedCount}/${t.subtasks.length}）`;
      lines.push(`| **Task ${t.id} (专题)** | ${docCell} | ${t.modules || '-'} | ${goalCell} | ${t.status} |`);
    } else {
      const goalCell = t.goals[0] || t.title;
      lines.push(`| **Task ${t.id}** | [\`${path.basename(t.filePath)}\`](${t.relPath}) | ${t.modules || '-'} | ${goalCell} | ${t.status} |`);
    }
  }

  lines.push(
    '',
    '---',
    '',
    '## 二、 需求草案 (Draft Proposals)',
    '',
    '| 草案文件 | 涉及模块 | 核心目标 | 状态 |',
    '| :--- | :--- | :--- | :--- |'
  );

  for (const d of drafts) {
    lines.push(`| [\`${path.basename(d.filePath)}\`](${d.relPath}) | ${d.modules || '-'} | ${d.title} | ${d.status} |`);
  }

  lines.push(
    '',
    '---',
    '',
    '## 三、 历史已完成归档任务 (Archived Tasks)',
    '',
    `> 共归档 **${archivedTasks.length}** 项任务，详见 [\`docs/tasks/archive/\`](archive/)。`,
    ''
  );

  if (archivedTasks.length > 0) {
    lines.push('| 任务编号 | 归档文档 | 核心目标 | 状态 |', '| :--- | :--- | :--- | :--- |');
    for (const a of archivedTasks) {
      lines.push(`| **Task ${a.id}** | [\`${a.relPath}\`](${a.relPath}) | ${a.title} | ${a.status} |`);
    }
    lines.push('');
  }

  const output = sanitizeEmoji(lines.join('\n')) + '\n';
  fs.writeFileSync(README_PATH, output, 'utf8');
  if (!silent) {
    const styler = createStyler();
    console.log(styler.green(`[SYNCED] docs/tasks/README.md (active: ${activeTasks.length}, drafts: ${drafts.length}, archived: ${archivedTasks.length})`));
  }
}

function collectMarkdownFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...collectMarkdownFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.md')) results.push(full);
  }
  return results;
}

function cmdCheck(args) {
  const styler = createStyler();
  const { flags } = parseArgs(args);

  console.log(styler.bold('\njuya-news-card Task Health Audit:'));

  // 1. Check broken relative links in docs/tasks/README.md
  const brokenLinks = [];
  if (fs.existsSync(README_PATH)) {
    const readme = fs.readFileSync(README_PATH, 'utf8');
    const linkRe = /\]\(([^)]+)\)/g;
    let m;
    while ((m = linkRe.exec(readme)) !== null) {
      const target = m[1].trim();
      if (/^(https?:|mailto:|file:|#)/.test(target)) continue;
      const resolved = path.resolve(TASKS_DIR, target.split('#')[0]);
      if (!fs.existsSync(resolved)) {
        brokenLinks.push(target);
      }
    }
  }

  // 2. Check Unicode Emoji violations across docs/tasks and docs/standards
  const mdFiles = [
    ...collectMarkdownFiles(TASKS_DIR),
    ...collectMarkdownFiles(STANDARDS_DIR),
    path.join(SKILL_DIR, 'SKILL.md'),
    TEMPLATE_PATH,
  ].filter((f) => fs.existsSync(f));

  let fixedEmojiFiles = 0;
  const emojiViolations = [];
  for (const file of mdFiles) {
    const raw = fs.readFileSync(file, 'utf8');
    const matches = raw.match(EMOJI_RE);
    if (matches && matches.length > 0) {
      if (flags.fix) {
        fs.writeFileSync(file, raw.replace(EMOJI_RE, ''), 'utf8');
        fixedEmojiFiles++;
      } else {
        emojiViolations.push({ file: path.relative(REPO_ROOT, file), count: matches.length });
      }
    }
  }

  // 3. Check completed tasks still in active directory
  const active = scanDirectoryTasks(TASKS_DIR, false);
  const pendingArchive = active.filter(
    (t) => t.kind !== 'draft' && getStatusCode(t.status) === 'COMPLETED'
  );

  console.log(
    `  [1/3] Dashboard Links:   ${brokenLinks.length === 0 ? styler.green('[PASS] 0 broken links') : styler.red(`[FAIL] ${brokenLinks.length} broken link(s)`)}`
  );
  for (const b of brokenLinks) console.log(`        - ${b}`);

  if (fixedEmojiFiles > 0) {
    console.log(`  [2/3] Unicode Emoji:     ${styler.green(`[FIXED] Cleaned ${fixedEmojiFiles} file(s)`)}`);
  } else {
    console.log(
      `  [2/3] Unicode Emoji:     ${emojiViolations.length === 0 ? styler.green('[PASS] 0 violations') : styler.red(`[FAIL] ${emojiViolations.length} file(s) with Emoji`)}`
    );
    for (const v of emojiViolations) console.log(`        - ${v.file} (${v.count})`);
  }

  console.log(
    `  [3/3] Pending Archival:  ${pendingArchive.length === 0 ? styler.green('[PASS] 0 pending') : styler.yellow(`[WARN] ${pendingArchive.length} completed task(s) not yet archived`)}`
  );
  for (const p of pendingArchive) console.log(`        - Task ${p.id}: docs/tasks/${p.relPath}`);

  console.log();
  if (brokenLinks.length > 0 || emojiViolations.length > 0) {
    process.exit(1);
  }
}

function cmdStats() {
  const styler = createStyler();
  const all = loadAllTasks();
  const active = all.filter((t) => !t.archived && t.kind !== 'draft');
  const drafts = all.filter((t) => !t.archived && t.kind === 'draft');
  const archived = all.filter((t) => t.archived);

  console.log(styler.bold('\njuya-news-card Task Statistics:'));
  console.log(`  Active Tasks:   ${active.length}`);
  console.log(`  Drafts:         ${drafts.length}`);
  console.log(`  Archived Tasks: ${archived.length}`);
  console.log(`  Total:          ${all.length}\n`);
}

function printHelp() {
  const styler = createStyler();
  console.log(`
${styler.bold('Task CLI')} - juya-news-card Task Lifecycle Workflow

Usage:
  ./task <command> [options]
  npm run task -- <command> [options]

Commands:
  init                                        Initialize docs/tasks/, ./task, and package.json script
  list [--all] [-s <kw>] [--status <st>]      List active (or all) tasks
  show [id] [-f]                              Show task details (default: latest active task)
  new [id|topic] [slug] [--topic] [--create]  Allocate next ID and optionally scaffold task file
  prompt <id> [--json]                        Extract structured context & guardrails for implementation
  finish <id> [--sync]                        Mark task Completed and record Git HEAD baseline
  archive <id> [--dry-run] [--force] [--sync] Move completed task/topic into docs/tasks/archive/
  sync                                        Rebuild docs/tasks/README.md from physical files
  check [--fix]                               Audit broken links, Emoji violations, and pending archival
  stats                                       Show task summary statistics
`);
}

const [, , cmd, ...rest] = process.argv;
switch (cmd) {
  case 'init':
    cmdInit(rest);
    break;
  case 'list':
    cmdList(rest);
    break;
  case 'show':
    cmdShow(rest);
    break;
  case 'new':
    cmdNew(rest);
    break;
  case 'prompt':
    cmdPrompt(rest);
    break;
  case 'finish':
    cmdFinish(rest);
    break;
  case 'archive':
    cmdArchive(rest);
    break;
  case 'sync':
    syncDashboard();
    break;
  case 'check':
    cmdCheck(rest);
    break;
  case 'stats':
    cmdStats();
    break;
  case '--help':
  case '-h':
  case undefined:
    printHelp();
    break;
  default:
    console.error(`Unknown command: ${cmd}`);
    printHelp();
    process.exit(1);
}
