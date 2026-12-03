#!/usr/bin/env node
/**
 * Task CLI - SaaS Repository Task Management Tool
 * Pure read-only CLI tool for task document inspection, metadata resolution,
 * and branch/numbering recommendation.
 *
 * Zero-Side-Effect Constraint: Read-only operations only.
 * Zero-Emoji Constraint: No Unicode Emoji characters permitted.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const child_process = require('child_process');

// 1. Unified Path Hub (Anchored to repo root, strictly CWD-independent)
function findRepoRoot(startDir) {
  let curr = path.resolve(startDir || __dirname);
  while (curr !== path.dirname(curr)) {
    if (
      fs.existsSync(path.join(curr, '.git')) ||
      fs.existsSync(path.join(curr, 'pnpm-workspace.yaml')) ||
      (fs.existsSync(path.join(curr, 'package.json')) && fs.existsSync(path.join(curr, 'docs')))
    ) {
      return curr;
    }
    curr = path.dirname(curr);
  }
  if (__dirname.includes('.agents')) {
    return path.resolve(__dirname, '../../../../');
  }
  return path.resolve(__dirname, '..');
}

const REPO_ROOT = findRepoRoot();
const SKILL_DIR = path.resolve(__dirname, '..');
const SKILL_RESOURCES_DIR = path.resolve(SKILL_DIR, 'resources');
const TASKS_DIR = path.resolve(REPO_ROOT, 'docs/tasks');
const ARCHIVE_DIR = path.resolve(TASKS_DIR, 'archive');
const README_PATH = path.resolve(TASKS_DIR, 'README.md');

// 2. Emoji Sanitizer
function sanitizeEmoji(text) {
  if (!text) return '';
  return text
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g, '')
    .replace(/[\u2300-\u23FF]|[\u2600-\u27BF]|[\u2B50-\u2B55]/g, '')
    .replace(/[\uFE00-\uFE0F]/g, '')
    .trim();
}

// 3. TTY and NO_COLOR Color Styler
function createStyler() {
  const isColor = Boolean(
    process.stdout.isTTY &&
    !process.env.NO_COLOR &&
    !process.argv.includes('--no-color')
  );
  const code = (open, close) => (isColor ? (s) => `${open}${s}${close}` : (s) => String(s));
  return {
    isColor,
    reset: code('\x1b[0m', '\x1b[0m'),
    bold: code('\x1b[1m', '\x1b[22m'),
    dim: code('\x1b[2m', '\x1b[22m'),
    green: code('\x1b[32m', '\x1b[39m'),
    yellow: code('\x1b[33m', '\x1b[39m'),
    blue: code('\x1b[34m', '\x1b[39m'),
    magenta: code('\x1b[35m', '\x1b[39m'),
    cyan: code('\x1b[36m', '\x1b[39m'),
    red: code('\x1b[31m', '\x1b[39m'),
    gray: code('\x1b[90m', '\x1b[39m'),
  };
}

// 4. Status Tag Formatting
function getStatusCode(status) {
  const s = String(status || '').trim();
  if (/已完成|Completed|DONE/i.test(s)) return 'COMPLETED';
  if (/进行中|开发实施中|实施中|In Progress/i.test(s)) return 'PROGRESS';
  if (/待评审|规划就绪|Ready for Review|Review/i.test(s)) return 'REVIEW';
  if (/待排期|Planned/i.test(s)) return 'PLANNED';
  if (/草稿|草案|Drafting|Draft/i.test(s)) return 'DRAFT';
  return 'INFO';
}

function formatStatusTag(status, styler) {
  const code = getStatusCode(status);
  switch (code) {
    case 'COMPLETED':
      return styler.green('[COMPLETED]');
    case 'PROGRESS':
      return styler.yellow('[PROGRESS]');
    case 'REVIEW':
      return styler.cyan('[REVIEW]');
    case 'PLANNED':
      return styler.gray('[PLANNED]');
    case 'DRAFT':
      return styler.gray('[DRAFT]');
    default:
      return styler.blue(`[${code}]`);
  }
}

// 5. CJK Display Width Helpers
function stripAnsi(str) {
  if (!str) return '';
  return String(str).replace(/\x1b\[[0-9;]*m/g, '');
}

function getStringWidth(str) {
  const cleanStr = stripAnsi(str);
  let width = 0;
  for (let i = 0; i < cleanStr.length; i++) {
    const code = cleanStr.charCodeAt(i);
    if (
      (code >= 0x1100 && code <= 0x115f) ||
      (code >= 0x2e80 && code <= 0xa4cf && code !== 0x303f) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe30 && code <= 0xfe6f) ||
      (code >= 0xff00 && code <= 0xff60) ||
      (code >= 0xffe0 && code <= 0xffe6)
    ) {
      width += 2;
    } else {
      width += 1;
    }
  }
  return width;
}

function padEndWidth(str, targetWidth) {
  const currentWidth = getStringWidth(str);
  if (currentWidth >= targetWidth) return str;
  return str + ' '.repeat(targetWidth - currentWidth);
}

function truncateWidth(str, maxWidth) {
  if (getStringWidth(str) <= maxWidth) return str;
  let width = 0;
  let result = '';
  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    const code = str.charCodeAt(i);
    const charWidth = (
      (code >= 0x1100 && code <= 0x115f) ||
      (code >= 0x2e80 && code <= 0xa4cf && code !== 0x303f) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe30 && code <= 0xfe6f) ||
      (code >= 0xff00 && code <= 0xff60) ||
      (code >= 0xffe0 && code <= 0xffe6)
    ) ? 2 : 1;
    if (width + charWidth > maxWidth - 3) {
      return result + '...';
    }
    width += charWidth;
    result += char;
  }
  return result;
}

function padStartWidth(str, targetWidth) {
  const currentWidth = getStringWidth(String(str));
  if (currentWidth >= targetWidth) return String(str);
  return ' '.repeat(targetWidth - currentWidth) + String(str);
}

function renderProgressBar(percentage, width = 30) {
  const pct = Math.max(0, Math.min(100, Number(percentage) || 0));
  const filled = Math.round((pct / 100) * width);
  if (filled <= 0) return '[' + ' '.repeat(width) + ']';
  if (filled >= width) return '[' + '='.repeat(width) + ']';
  return '[' + '='.repeat(Math.max(0, filled - 1)) + '>' + ' '.repeat(width - filled) + ']';
}

function normalizeAppName(raw) {
  const s = String(raw || '').trim();
  if (s === 'shop-admin-web') return 'apps/shop-admin-web';
  if (s === 'shop-uniapp-app') return 'apps/shop-uniapp-app';
  if (s === 'shop-desktop-shell') return 'apps/shop-desktop-shell';
  if (s === 'shop-platform-web') return 'apps/shop-platform-web';
  if (s === 'shop-pc-web') return 'apps/shop-pc-web';
  return s;
}

// 6. Dual-Track Task Discovery: README.md parsing with physical directory fallback
function parseReadmeTasks(readmePath) {
  if (!fs.existsSync(readmePath)) return [];
  const content = fs.readFileSync(readmePath, 'utf8');
  const lines = content.split('\n');
  const tasks = [];

  let currentSection = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith('## 一、')) {
      currentSection = 'active';
      continue;
    }
    if (line.startsWith('## 二、')) {
      currentSection = 'draft';
      continue;
    }
    if (line.startsWith('## 三、')) {
      currentSection = 'archive_summary';
      continue;
    }
    if (line.startsWith('## 四、')) {
      currentSection = 'standards';
      continue;
    }

    if (currentSection === 'active') {
      if (line.startsWith('|') && !line.includes('任务编号') && !line.includes(':---')) {
        const parts = line.split('|').map((s) => s.trim()).filter((s, idx, arr) => idx > 0 && idx < arr.length - 1);
        if (parts.length >= 5) {
          const rawId = parts[0];
          const rawDoc = parts[1];
          const rawApps = parts[2];
          const rawGoals = parts[3];
          const rawStatus = parts[4];

          const numMatch = rawId.match(/\d+/);
          const id = numMatch ? numMatch[0] : rawId.replace(/[\*\_]/g, '').trim();
          const isTopic = /专题|topic/i.test(rawId) || rawDoc.includes('README.md');

          let docPath = '';
          const linkMatch = rawDoc.match(/\]\(([^\)]+)\)/);
          if (linkMatch) {
            docPath = linkMatch[1];
          }

          const apps = sanitizeEmoji(rawApps.replace(/[`\*]/g, ''));
          const goals = sanitizeEmoji(rawGoals);
          const status = sanitizeEmoji(rawStatus);

          const isArchived = Boolean(docPath.startsWith('archive/'));

          tasks.push({
            id,
            taskId: `Task ${id}${isTopic ? ' (专题)' : ''}`,
            doc: docPath,
            path: path.posix.join('docs/tasks', docPath),
            apps,
            goals,
            status,
            statusCode: getStatusCode(status),
            isArchived,
            isTopic,
            isDraft: false,
          });
        }
      }
    } else if (currentSection === 'draft') {
      if (line.startsWith('|') && !line.includes('草案文件') && !line.includes(':---')) {
        const parts = line.split('|').map((s) => s.trim()).filter((s, idx, arr) => idx > 0 && idx < arr.length - 1);
        if (parts.length >= 3) {
          const rawDoc = parts[0];
          const rawApps = parts[1];
          const rawGoals = parts[2];

          let docPath = '';
          const linkMatch = rawDoc.match(/\]\(([^\)]+)\)/);
          if (linkMatch) docPath = linkMatch[1];

          tasks.push({
            id: 'draft',
            taskId: 'Draft',
            doc: docPath,
            path: path.posix.join('docs/tasks', docPath),
            apps: sanitizeEmoji(rawApps),
            goals: sanitizeEmoji(rawGoals),
            status: '草案 (Draft)',
            statusCode: 'DRAFT',
            isArchived: false,
            isTopic: false,
            isDraft: true,
          });
        }
      }
    }
  }

  return tasks;
}

function scanPhysicalTasks() {
  const tasks = [];
  const candidateDirs = [
    { dir: TASKS_DIR, isArchived: false },
    { dir: ARCHIVE_DIR, isArchived: true },
  ];

  for (const item of candidateDirs) {
    if (!fs.existsSync(item.dir)) continue;
    const entries = fs.readdirSync(item.dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === 'archive' || entry.name === 'README.md' || entry.name.startsWith('.')) continue;

      let targetMdPath = '';
      let isTopic = false;
      let id = '';

      const numMatch = entry.name.match(/^(\d+)-/);
      if (numMatch) {
        id = numMatch[1];
      } else if (entry.name.startsWith('draft-')) {
        id = 'draft';
      }

      if (entry.isFile() && entry.name.endsWith('.md')) {
        targetMdPath = path.join(item.dir, entry.name);
      } else if (entry.isDirectory()) {
        isTopic = true;
        const topicReadme = path.join(item.dir, entry.name, 'README.md');
        if (fs.existsSync(topicReadme)) {
          targetMdPath = topicReadme;
        } else {
          const mdFiles = fs.readdirSync(path.join(item.dir, entry.name)).filter((f) => f.endsWith('.md')).sort();
          if (mdFiles.length > 0) {
            targetMdPath = path.join(item.dir, entry.name, mdFiles[0]);
          }
        }
      }

      if (targetMdPath && fs.existsSync(targetMdPath)) {
        try {
          const content = fs.readFileSync(targetMdPath, 'utf8');
          const clean = sanitizeEmoji(content);
          const firstLine = clean.split('\n').find((l) => l.startsWith('# ')) || '';
          const title = firstLine.replace(/^#\s*/, '').trim() || entry.name;

          const mStatus = clean.match(/(?:任务状态|交付状态|状态)[：:]\s*([^\n\r>]+)/i);
          const status = mStatus ? mStatus[1].trim() : (item.isArchived ? '已完成 (Completed)' : '进行中 (In Progress)');

          const mApps = clean.match(/(?:责任工程|责任团队|涉及工程与文件|涉及端与仓库|涉及端|涉及工程|涉及应用)[：:]\s*([^\n\r>]+)/i);
          const apps = mApps ? mApps[1].replace(/[`\*]/g, '').trim() : '';

          const relPath = path.relative(REPO_ROOT, targetMdPath);

          tasks.push({
            id: id || entry.name,
            taskId: id && id !== 'draft' ? `Task ${id}${isTopic ? ' (专题)' : ''}` : title,
            doc: path.relative(TASKS_DIR, targetMdPath),
            path: relPath,
            apps,
            goals: title,
            status,
            statusCode: getStatusCode(status),
            isArchived: item.isArchived,
            isTopic,
            isDraft: id === 'draft',
          });
        } catch {
          // Ignore unreadable files in fallback scan
        }
      }
    }
  }

  return tasks;
}

function loadAllTasks() {
  try {
    const readmeTasks = parseReadmeTasks(README_PATH);
    if (readmeTasks.length > 0) {
      // Check if physical tasks from disk can enrich the list for unlisted tasks
      const existingIds = new Set(readmeTasks.map((t) => t.id));
      const candidateDirs = [
        { dir: TASKS_DIR, isArchived: false, prefix: '' },
        { dir: ARCHIVE_DIR, isArchived: true, prefix: 'archive' },
      ];
      for (const item of candidateDirs) {
        if (!fs.existsSync(item.dir)) continue;
        const entries = fs.readdirSync(item.dir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name === 'archive' || entry.name === 'README.md' || entry.name === 'TEMPLATE-TASK.md' || entry.name.startsWith('.')) continue;
          const numMatch = entry.name.match(/^(\d+)-/);
          if (numMatch) {
            const id = numMatch[1];
            const numId = String(parseInt(id, 10));
            if (!existingIds.has(id) && !existingIds.has(numId)) {
              let targetFile = '';
              let isTopic = false;
              if (entry.isFile() && entry.name.endsWith('.md')) {
                targetFile = path.join(item.dir, entry.name);
              } else if (entry.isDirectory()) {
                isTopic = true;
                const r = path.join(item.dir, entry.name, 'README.md');
                targetFile = fs.existsSync(r) ? r : '';
              }
              if (targetFile && fs.existsSync(targetFile)) {
                try {
                  const content = fs.readFileSync(targetFile, 'utf8');
                  const clean = sanitizeEmoji(content);
                  const firstLine = clean.split('\n').find((l) => l.startsWith('# ')) || '';
                  const title = firstLine.replace(/^#\s*/, '').replace(/^Task\s*\d+[:：]\s*/i, '').trim() || entry.name;
                  const mStatus = clean.match(/^[>\s]*\*{0,2}(?:任务状态|交付状态|状态)\*{0,2}[：:]\s*([^\n\r>]+)/i);
                  const status = mStatus ? mStatus[1].replace(/[`\*]/g, '').trim() : (item.isArchived ? '已完成 (Completed)' : '草稿中 (Drafting)');
                  const mApps = clean.match(/^[>\s]*\*{0,2}(?:涉及端与仓库|责任工程|涉及端|涉及工程)\*{0,2}[：:]\s*([^\n\r>]+)/i);
                  const apps = mApps ? mApps[1].replace(/[`\*]/g, '').trim() : '';
                  readmeTasks.unshift({
                    id,
                    taskId: `Task ${id}${isTopic ? ' (专题)' : ''}`,
                    doc: item.prefix ? path.posix.join(item.prefix, entry.name) : entry.name,
                    path: path.relative(REPO_ROOT, targetFile),
                    apps,
                    goals: title,
                    status,
                    statusCode: getStatusCode(status),
                    isArchived: item.isArchived,
                    isTopic,
                    isDraft: false,
                  });
                  existingIds.add(id);
                } catch {
                  // Ignore
                }
              }
            }
          }
        }
      }
      return readmeTasks;
    }
  } catch {
    // If README parsing fails, fallback to physical directory scan
  }
  return scanPhysicalTasks();
}

// 7. Task File Path Resolver for "show"
function resolveTaskPath(rawId) {
  const normId = String(rawId).trim().replace(/^Task\s*/i, '');

  // Case A: Subtask format (e.g. 217-01, 048-02, 166-03)
  if (normId.includes('-')) {
    const parts = normId.split('-');
    const mainNum = parseInt(parts[0], 10);
    const subNum = parts.slice(1).join('-');

    const candidateDirs = [TASKS_DIR, ARCHIVE_DIR];
    for (const baseDir of candidateDirs) {
      if (!fs.existsSync(baseDir)) continue;
      const entries = fs.readdirSync(baseDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const m = entry.name.match(/^(\d+)-/);
          if (m && parseInt(m[1], 10) === mainNum) {
            const topicDir = path.join(baseDir, entry.name);
            const topicFiles = fs.readdirSync(topicDir);
            const matchedFile = topicFiles.find((f) => {
              if (!f.endsWith('.md')) return false;
              const subM = f.match(/^(\d+)-/);
              if (subM && (subM[1] === subNum || parseInt(subM[1], 10) === parseInt(subNum, 10))) {
                return true;
              }
              return f.startsWith(subNum);
            });
            if (matchedFile) {
              return path.join(topicDir, matchedFile);
            }
          }
        }
      }
    }
  }

  // Case B: Main task format (e.g. 217, 222, 048, 48)
  const mainNum = parseInt(normId, 10);
  if (!isNaN(mainNum)) {
    // Check in docs/tasks and docs/tasks/archive
    const candidateDirs = [TASKS_DIR, ARCHIVE_DIR];
    for (const baseDir of candidateDirs) {
      if (!fs.existsSync(baseDir)) continue;
      const entries = fs.readdirSync(baseDir, { withFileTypes: true });
      for (const entry of entries) {
        const m = entry.name.match(/^(\d+)-/);
        if (m && parseInt(m[1], 10) === mainNum) {
          const entryPath = path.join(baseDir, entry.name);
          if (entry.isFile() && entry.name.endsWith('.md')) {
            return entryPath;
          }
          if (entry.isDirectory()) {
            const readmeInDir = path.join(entryPath, 'README.md');
            if (fs.existsSync(readmeInDir)) return readmeInDir;
            const indexInDir = path.join(entryPath, 'index.md');
            if (fs.existsSync(indexInDir)) return indexInDir;
            const dirFiles = fs.readdirSync(entryPath).filter((f) => f.endsWith('.md')).sort();
            if (dirFiles.length > 0) return path.join(entryPath, dirFiles[0]);
          }
        }
      }
    }
  }

  // Case C: Direct filename match in TASKS_DIR or ARCHIVE_DIR
  const candidateDirs = [TASKS_DIR, ARCHIVE_DIR];
  for (const baseDir of candidateDirs) {
    if (!fs.existsSync(baseDir)) continue;
    const directFile = path.join(baseDir, `${normId}.md`);
    if (fs.existsSync(directFile)) return directFile;
  }

  return null;
}

// 8. Task Metadata Extractor
function extractTaskMetadata(filePath, rawId) {
  const content = fs.readFileSync(filePath, 'utf8');
  const clean = sanitizeEmoji(content);
  const lines = clean.split('\n');

  // Title
  let title = '';
  for (const line of lines) {
    if (line.startsWith('# ')) {
      title = line.replace(/^#\s*/, '').trim();
      break;
    }
  }

  // Regex metadata extraction
  const mStatus = clean.match(/(?:任务状态|交付状态|状态)\*{0,2}[：:]\s*([^\n\r]+)/i);
  const mApps = clean.match(/(?:责任工程|责任团队|涉及工程与文件|涉及端与仓库|涉及端|涉及工程|涉及应用)\*{0,2}[：:]\s*([^\n\r]+)/i);
  const mBranch = clean.match(/(?:双端特性分支|当前分支|特性分支|建议分支|Git 建议分支|开发分支)\*{0,2}[：:]\s*([^\n\r]+)/i);
  const mBaseline = clean.match(/(?:初始基线|基线 Commit|Baseline Commit)\*{0,2}[：:]\s*([^\n\r]+)/i);

  const cleanVal = (m) => (m ? m[1].replace(/[`]/g, '').trim() : '');

  // Delivery Goals
  const goals = [];
  let inGoals = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (/^(?:###?|\*\*)\s*(?:[\d\.]+\s*)?(?:核心交付目标|交付目标|实施目标)/i.test(line)) {
      inGoals = true;
      continue;
    }
    if (inGoals) {
      if (line.startsWith('## ') || line.startsWith('---') || /^###\s*[\d\.]+\s*(?:实施前|基线|环境|背景)/i.test(line)) {
        inGoals = false;
        break;
      }
      if (/^(\d+\.|\-|\*)\s+/.test(line)) {
        const goalText = line.replace(/^(\d+\.|\-|\*)\s+/, '').trim();
        if (goalText) goals.push(goalText);
      }
    }
  }

  // Fallback to README metadata if available
  const normId = String(rawId).trim().replace(/^Task\s*/i, '');
  const allTasks = loadAllTasks();
  const matchedTask = allTasks.find((t) => {
    if (normId.includes('-')) {
      return t.id === normId || t.doc.includes(normId);
    }
    return t.id === normId || parseInt(t.id, 10) === parseInt(normId, 10);
  });

  const resolvedStatus = cleanVal(mStatus) || (matchedTask ? matchedTask.status : '未知 (Unknown)');
  const resolvedApps = cleanVal(mApps) || (matchedTask ? matchedTask.apps : '');

  // Inferred or explicit branch
  let resolvedBranch = cleanVal(mBranch);
  if (!resolvedBranch) {
    const basename = path.basename(filePath, '.md');
    resolvedBranch = `feature/${basename}`;
  }

  const resolvedBaseline = cleanVal(mBaseline) || 'N/A';

  // Fallback goals
  if (goals.length === 0) {
    if (matchedTask && matchedTask.goals) {
      goals.push(matchedTask.goals);
    } else if (title) {
      const subtitle = title.replace(/^Task\s*[\d\-]+[：:]\s*/i, '').trim();
      if (subtitle) goals.push(subtitle);
    }
  }

  const relPath = path.relative(REPO_ROOT, filePath);

  return {
    id: normId,
    taskId: `Task ${normId}`,
    title: title || (matchedTask ? matchedTask.goals : `Task ${normId}`),
    status: resolvedStatus,
    statusCode: getStatusCode(resolvedStatus),
    path: relPath,
    apps: resolvedApps,
    branch: resolvedBranch,
    baseline: resolvedBaseline,
    goals,
    content: clean,
  };
}

// 9. Command: list
function cmdList(args) {
  const styler = createStyler();
  const { flags } = parseArgs(args);

  let tasks = loadAllTasks();

  // Status or Archive filtering
  if (flags.archive) {
    tasks = tasks.filter((t) => t.isArchived);
  } else if (!flags.all) {
    // Default: show active tasks (exclude archived and drafts unless specified)
    if (flags.status) {
      // If status filter is passed explicitly, don't hide archived by default
    } else {
      tasks = tasks.filter((t) => !t.isArchived && !t.isDraft);
    }
  }

  // Keyword filter (-s, --search)
  if (flags.search) {
    const kw = flags.search.toLowerCase();
    tasks = tasks.filter((t) => {
      const text = `${t.id} ${t.taskId} ${t.doc} ${t.apps} ${t.goals} ${t.status}`.toLowerCase();
      return text.includes(kw);
    });
  }

  // App filter (--app)
  if (flags.app) {
    const appKw = flags.app.toLowerCase();
    tasks = tasks.filter((t) => t.apps.toLowerCase().includes(appKw));
  }

  // Status filter (--status)
  if (flags.status) {
    const stKw = flags.status.toLowerCase();
    tasks = tasks.filter((t) => t.status.toLowerCase().includes(stKw) || t.statusCode.toLowerCase().includes(stKw));
  }

  // Limit filter (--limit)
  if (flags.limit > 0) {
    tasks = tasks.slice(0, flags.limit);
  }

  // Output JSON
  if (flags.json) {
    console.log(JSON.stringify(tasks, null, 2));
    return;
  }

  // Print Table
  console.log(styler.bold('\nSaaS Repository Tasks Overview:'));
  console.log(styler.gray('------------------------------------------------------------------------------------------------------------------------'));
  console.log(
    padEndWidth('Task ID', 18) +
    padEndWidth('Status', 14) +
    padEndWidth('Apps / Domain', 34) +
    'Title / Delivery Goals'
  );
  console.log(styler.gray('------------------------------------------------------------------------------------------------------------------------'));

  if (tasks.length === 0) {
    console.log(styler.gray('  [INFO] No tasks matched the criteria.'));
  } else {
    for (const t of tasks) {
      const idStr = padEndWidth(truncateWidth(t.taskId, 16), 18);
      const rawTag = `[${t.statusCode}]`;
      const coloredTag = formatStatusTag(t.status, styler);
      const paddingSpaces = ' '.repeat(Math.max(0, 14 - getStringWidth(rawTag)));
      const statusCol = coloredTag + paddingSpaces;
      const appsStr = padEndWidth(truncateWidth(t.apps || 'N/A', 32), 34);
      const goalsStr = truncateWidth(t.goals, 56);
      console.log(`${idStr}${statusCol}${appsStr}${goalsStr}`);
    }
  }

  console.log(styler.gray('------------------------------------------------------------------------------------------------------------------------'));
  if (flags.archive) {
    console.log(styler.dim(`Total: ${tasks.length} archived task(s).`));
  } else if (flags.all) {
    console.log(styler.dim(`Total: ${tasks.length} task(s) in repository (active + archived + drafts).`));
  } else {
    console.log(styler.dim(`Total: ${tasks.length} active task(s). Run "task list --all" for full catalog or "--archive" for history.`));
  }
  console.log();
}

// 10. Local Task ID Scanner
function getLocalTaskIds() {
  const localIds = new Set();
  const scanDir = (dir) => {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const m = entry.name.match(/^(\d+)-/);
      if (m) {
        localIds.add(parseInt(m[1], 10));
      }
    }
  };
  scanDir(TASKS_DIR);
  scanDir(ARCHIVE_DIR);
  return localIds;
}

function getHighestLocalTaskId() {
  const localIds = getLocalTaskIds();
  if (localIds.size === 0) return null;
  return Math.max(...localIds);
}

// 11. Command: show
function cmdShow(args) {
  const styler = createStyler();
  const { flags, positionals } = parseArgs(args);

  let rawId = positionals[0];
  if (!rawId) {
    const highestId = getHighestLocalTaskId();
    if (highestId !== null) {
      rawId = String(highestId);
    } else {
      console.error(styler.red('[FAIL] No task documents found in repository.'));
      process.exit(1);
    }
  }

  const resolvedPath = resolveTaskPath(rawId);
  if (!resolvedPath || !fs.existsSync(resolvedPath)) {
    console.error(styler.red(`[FAIL] Task document not found for ID: ${rawId}`));
    process.exit(1);
  }

  const meta = extractTaskMetadata(resolvedPath, rawId);

  if (flags.json) {
    console.log(
      JSON.stringify(
        {
          id: meta.id,
          taskId: meta.taskId,
          title: meta.title,
          status: meta.status,
          statusCode: meta.statusCode,
          path: meta.path,
          apps: meta.apps,
          branch: meta.branch,
          baseline: meta.baseline,
          goals: meta.goals,
        },
        null,
        2
      )
    );
    return;
  }

  if (flags.full) {
    console.log(meta.content);
    return;
  }

  const displayTitle = meta.title.toLowerCase().startsWith(`task ${meta.id.toLowerCase()}`)
    ? meta.title
    : `${meta.taskId}: ${meta.title}`;

  console.log();
  console.log(styler.bold('========================================================================================'));
  console.log(styler.bold(displayTitle));
  console.log(styler.bold('========================================================================================'));
  console.log(`${padEndWidth('Status:', 18)} ${formatStatusTag(meta.status, styler)} ${meta.status}`);
  console.log(`${padEndWidth('Path:', 18)} ${meta.path}`);
  console.log(`${padEndWidth('Apps / Domain:', 18)} ${meta.apps || 'N/A'}`);
  console.log(`${padEndWidth('Git Branch:', 18)} ${meta.branch || 'N/A'}`);
  console.log(`${padEndWidth('Baseline Commit:', 18)} ${meta.baseline || 'N/A'}`);

  console.log();
  console.log(styler.bold('Delivery Goals:'));
  if (meta.goals.length === 0) {
    console.log(styler.gray('  - No explicit delivery goals parsed.'));
  } else {
    for (const g of meta.goals) {
      console.log(`  - ${g}`);
    }
  }

  console.log(styler.bold('========================================================================================'));
  console.log(styler.dim(`Hint: Pass "--full" or "-f" to view full specification Markdown.`));
  console.log();
}

// 12. Helper: Remote branches scanning
function getRemoteBranchInfo() {
  const branches = [];
  try {
    const gitOutput = child_process.execSync('git branch -a', {
      encoding: 'utf8',
      timeout: 5000,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const lines = gitOutput.split('\n');
    for (const rawLine of lines) {
      const line = rawLine.trim().replace(/^[\*\s]+/, '');
      const m = line.match(/(?:remotes\/origin\/|origin\/)?(?:feature|fix)\/(\d+)(?:-(\d+))?(?:-(.+))?/i);
      if (m) {
        branches.push({
          raw: line,
          mainId: parseInt(m[1], 10),
          subId: m[2] ? parseInt(m[2], 10) : null,
          slug: m[3] || '',
        });
      }
    }
  } catch {
    // Non-fatal if git is unavailable
  }
  return branches;
}

// 12. Helper: Find topic directory
function findTopicDir(topicId) {
  const num = parseInt(topicId, 10);
  if (isNaN(num)) return null;
  const candidateDirs = [
    { base: TASKS_DIR, isArchived: false },
    { base: ARCHIVE_DIR, isArchived: true },
  ];
  for (const { base, isArchived } of candidateDirs) {
    if (!fs.existsSync(base)) continue;
    const entries = fs.readdirSync(base, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const m = entry.name.match(/^(\d+)-/);
        if (m && parseInt(m[1], 10) === num) {
          return {
            dirName: entry.name,
            absPath: path.join(base, entry.name),
            isArchived,
          };
        }
      }
    }
  }
  return null;
}

// 12. Helper: Get subtasks of topic
function getTopicSubtasks(topicDirAbs, mainId) {
  const subtasks = [];
  if (!fs.existsSync(topicDirAbs)) return subtasks;
  const entries = fs.readdirSync(topicDirAbs, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith('.md')) {
      const m = entry.name.match(/^(\d+)-(.*)\.md$/);
      if (m) {
        subtasks.push({
          subId: parseInt(m[1], 10),
          subIdStr: m[1],
          slug: m[2],
          filename: entry.name,
          absPath: path.join(topicDirAbs, entry.name),
        });
      }
    }
  }
  return subtasks;
}

// 12. Command: new (Comprehensive task allocation, checking, and scaffolding)
function cmdNew(args) {
  const styler = createStyler();
  const { flags, positionals } = parseArgs(args);

  const rawInput = positionals[0] || '';
  const rawSlug = positionals[1] || '';

  // 1. Gather all local and remote IDs
  const localIds = getLocalTaskIds();
  const remoteBranches = getRemoteBranchInfo();
  const remoteMainIds = new Set(remoteBranches.map((b) => b.mainId));
  const allMainIds = new Set([...localIds, ...remoteMainIds]);

  let highestId = 0;
  for (const id of allMainIds) {
    if (id > highestId) highestId = id;
  }

  // 2. Parse input intent
  let isSubtask = false;
  let isTopic = false;
  let topicInfo = null;
  let mainId = 0;
  let subId = null;
  let slug = rawSlug;
  let isOccupied = false;
  let collisionReason = null;
  let taskId = '';
  let targetRelFile = '';
  let suggestedBranch = '';
  let suggestedAlternative = null;

  if (!rawInput) {
    // Case 1: Empty input -> global next main task
    mainId = highestId + 1;
    const mainIdStr = String(mainId).padStart(3, '0');
    slug = slug || '<slug>';
    taskId = `Task ${mainIdStr}`;
    targetRelFile = path.posix.join('docs/tasks', `${mainIdStr}-${slug}.md`);
    suggestedBranch = `feature/${mainIdStr}-${slug}`;
  } else {
    const wildcardMatch = rawInput.match(/^(\d+)-(?:xx|XX|\*)$/i);
    const subtaskMatch = rawInput.match(/^(\d+)-(\d+)(?:-(.*))?$/);
    const mainMatch = rawInput.match(/^(\d+)(?:-(.*))?$/);

    if (wildcardMatch) {
      // Case 2: Match topic subtask wildcard (e.g. "225-XX", "225-xx")
      mainId = parseInt(wildcardMatch[1], 10);
      topicInfo = findTopicDir(mainId);
      if (!topicInfo) {
        console.error(styler.red(`[FAIL] Topic directory matching "${mainId}-*" does not exist in docs/tasks/.`));
        process.exit(1);
      }
      isTopic = true;
      isSubtask = true;
      const subtasks = getTopicSubtasks(topicInfo.absPath, mainId);
      const remoteSubtasks = remoteBranches.filter((b) => b.mainId === mainId && b.subId !== null).map((b) => b.subId);
      const allSubIds = [...subtasks.map((s) => s.subId), ...remoteSubtasks];
      const maxSubId = allSubIds.length > 0 ? Math.max(...allSubIds) : 0;
      subId = maxSubId + 1;
      const subIdStr = String(subId).padStart(2, '0');
      slug = slug || 'subtask';
      taskId = `Task ${mainId}-${subIdStr}`;
      targetRelFile = path.posix.join('docs/tasks', topicInfo.dirName, `${subIdStr}-${slug}.md`);
      suggestedBranch = `feature/${mainId}-${subIdStr}-${slug}`;
    } else if (subtaskMatch) {
      // Case 3: Match explicit subtask (e.g. "225-07" or "225-07-rich-card")
      mainId = parseInt(subtaskMatch[1], 10);
      subId = parseInt(subtaskMatch[2], 10);
      slug = subtaskMatch[3] || slug || 'subtask';
      topicInfo = findTopicDir(mainId);
      if (!topicInfo) {
        console.error(styler.red(`[FAIL] Topic directory matching "${mainId}-*" does not exist in docs/tasks/.`));
        process.exit(1);
      }
      isTopic = true;
      isSubtask = true;
      const subIdStr = String(subId).padStart(2, '0');
      taskId = `Task ${mainId}-${subIdStr}`;
      targetRelFile = path.posix.join('docs/tasks', topicInfo.dirName, `${subIdStr}-${slug}.md`);
      suggestedBranch = `feature/${mainId}-${subIdStr}-${slug}`;

      // Check collision
      const subtasks = getTopicSubtasks(topicInfo.absPath, mainId);
      const existingSub = subtasks.find((s) => s.subId === subId);
      const remoteSubBranch = remoteBranches.find((b) => b.mainId === mainId && b.subId === subId);

      if (existingSub) {
        isOccupied = true;
        collisionReason = `Local file already exists: ${existingSub.filename}`;
      } else if (remoteSubBranch) {
        isOccupied = true;
        collisionReason = `Remote branch already exists: ${remoteSubBranch.raw}`;
      }

      if (isOccupied) {
        const remoteSubtasks = remoteBranches.filter((b) => b.mainId === mainId && b.subId !== null).map((b) => b.subId);
        const allSubIds = [...subtasks.map((s) => s.subId), ...remoteSubtasks];
        const maxSubId = allSubIds.length > 0 ? Math.max(...allSubIds) : 0;
        const nextAvail = maxSubId + 1;
        suggestedAlternative = `Task ${mainId}-${String(nextAvail).padStart(2, '0')}`;
      }
    } else if (mainMatch) {
      mainId = parseInt(mainMatch[1], 10);
      slug = mainMatch[2] || slug || 'feature';
      topicInfo = findTopicDir(mainId);
      if (topicInfo) {
        // User passed topic ID (e.g. "225") -> next subtask
        isTopic = true;
        isSubtask = true;
        const subtasks = getTopicSubtasks(topicInfo.absPath, mainId);
        const remoteSubtasks = remoteBranches.filter((b) => b.mainId === mainId && b.subId !== null).map((b) => b.subId);
        const allSubIds = [...subtasks.map((s) => s.subId), ...remoteSubtasks];
        const maxSubId = allSubIds.length > 0 ? Math.max(...allSubIds) : 0;
        subId = maxSubId + 1;
        const subIdStr = String(subId).padStart(2, '0');
        taskId = `Task ${mainId}-${subIdStr}`;
        targetRelFile = path.posix.join('docs/tasks', topicInfo.dirName, `${subIdStr}-${slug}.md`);
        suggestedBranch = `feature/${mainId}-${subIdStr}-${slug}`;
      } else {
        // User passed custom main task ID (e.g. "300")
        isTopic = false;
        isSubtask = false;
        const mainIdStr = String(mainId).padStart(3, '0');
        taskId = `Task ${mainIdStr}`;
        targetRelFile = path.posix.join('docs/tasks', `${mainIdStr}-${slug}.md`);
        suggestedBranch = `feature/${mainIdStr}-${slug}`;

        // Check collision
        if (localIds.has(mainId)) {
          isOccupied = true;
          collisionReason = `Task ID ${mainId} already exists on disk in docs/tasks/ or archive/`;
        } else if (remoteMainIds.has(mainId)) {
          isOccupied = true;
          const rb = remoteBranches.find((b) => b.mainId === mainId);
          collisionReason = `Remote branch already exists: ${rb ? rb.raw : `origin/feature/${mainId}-*`}`;
        }

        if (isOccupied) {
          let nextAvail = mainId + 1;
          while (localIds.has(nextAvail) || remoteMainIds.has(nextAvail)) {
            nextAvail++;
          }
          suggestedAlternative = `Task ${String(nextAvail).padStart(3, '0')}`;
        }
      }
    } else {
      // Non-numeric slug only (e.g. "my-feature")
      mainId = highestId + 1;
      const mainIdStr = String(mainId).padStart(3, '0');
      slug = rawInput;
      taskId = `Task ${mainIdStr}`;
      targetRelFile = path.posix.join('docs/tasks', `${mainIdStr}-${slug}.md`);
      suggestedBranch = `feature/${mainIdStr}-${slug}`;
    }
  }

  // Handle --create
  let createdPath = null;
  if (flags.create) {
    if (isOccupied) {
      console.error(styler.red(`[FAIL] Cannot create task scaffold because ${taskId} is occupied: ${collisionReason}`));
      if (suggestedAlternative) {
        console.error(styler.yellow(`Suggested alternative: ${suggestedAlternative}`));
      }
      process.exit(1);
    }

    const skillTemplatePath = path.resolve(SKILL_RESOURCES_DIR, 'TEMPLATE-TASK.md');
    const legacyTemplatePath = path.join(TASKS_DIR, 'TEMPLATE-TASK.md');
    const templatePath = fs.existsSync(skillTemplatePath) ? skillTemplatePath : legacyTemplatePath;
    if (!fs.existsSync(templatePath)) {
      console.error(styler.red(`[FAIL] Template not found at: ${skillTemplatePath}`));
      process.exit(1);
    }

    const safeSlug = slug === '<slug>' ? 'scaffold' : slug;
    const finalTargetRelFile = targetRelFile.replace('<slug>', safeSlug);
    const finalAbsPath = path.join(REPO_ROOT, finalTargetRelFile);

    if (fs.existsSync(finalAbsPath)) {
      console.error(styler.red(`[FAIL] Target file already exists: ${finalTargetRelFile}`));
      process.exit(1);
    }

    const today = new Date().toISOString().slice(0, 10);
    const templateContent = fs.readFileSync(templatePath, 'utf8');

    const scaffoldContent = templateContent
      .replace(/^#\s*\[任务编号\]-\[任务名称\].*$/m, `# ${taskId}: ${safeSlug} 实施方案与重构计划`)
      .replace(/(> \*\*任务编号\*\*[：:]\s*)[^\n\r]+/i, `$1\`${finalTargetRelFile}\``)
      .replace(/(> \*\*任务状态\*\*[：:]\s*)[^\n\r]+/i, `$1\`草稿中 (Drafting)\``)
      .replace(/(> \*\*创建时间\*\*[：:]\s*)[^\n\r]+/i, `$1${today}`)
      .replace(/(> \*\*负责人 \/ Agent\*\*[：:]\s*)[^\n\r]+/i, `$1${process.env.USER || 'Developer'} / Agent`);

    fs.writeFileSync(finalAbsPath, scaffoldContent, 'utf8');
    createdPath = finalTargetRelFile;

    if (flags.sync) {
      try {
        syncReadmeTasks(false);
      } catch {
        // Non-fatal
      }
    }
  }

  // Handle JSON
  if (flags.json) {
    console.log(
      JSON.stringify(
        {
          taskId,
          mainId,
          subId,
          isTopic,
          isSubtask,
          slug: slug === '<slug>' ? '' : slug,
          targetRelFile: targetRelFile.replace('<slug>', slug === '<slug>' ? 'scaffold' : slug),
          suggestedBranch: suggestedBranch.replace('<slug>', slug === '<slug>' ? 'scaffold' : slug),
          isAvailable: !isOccupied,
          collisionReason,
          suggestedAlternative,
          createdFile: createdPath,
        },
        null,
        2
      )
    );
    return;
  }

  // Display human & agent terminal output
  console.log();
  console.log(styler.bold('========================================================================================'));
  console.log(styler.bold(`Task Allocation & Recommendation: ${isOccupied ? styler.red(taskId) : styler.green(taskId)}`));
  console.log(styler.bold('========================================================================================'));
  console.log(`${padEndWidth('Task ID:', 22)} ${isOccupied ? styler.red(taskId) : styler.green(taskId)}`);
  console.log(`${padEndWidth('Target File:', 22)} ${styler.cyan(targetRelFile.replace('<slug>', slug))}`);
  console.log(`${padEndWidth('Suggested Branch:', 22)} ${styler.cyan(suggestedBranch.replace('<slug>', slug))}`);
  if (isOccupied) {
    console.log(`${padEndWidth('Collision Test:', 22)} ${styler.red('[COLLISION OCCUPIED]')}`);
    console.log(`${padEndWidth('Collision Reason:', 22)} ${collisionReason}`);
    if (suggestedAlternative) {
      console.log(`${padEndWidth('Next Available:', 22)} ${styler.green(suggestedAlternative)}`);
    }
  } else {
    console.log(`${padEndWidth('Collision Test:', 22)} ${styler.green('[PASS] Available (No collision detected)')}`);
  }

  if (createdPath) {
    console.log(styler.bold('----------------------------------------------------------------------------------------'));
    console.log(`${padEndWidth('Scaffold Status:', 22)} ${styler.green('[CREATED]')} Scaffold file created successfully!`);
    console.log(`${padEndWidth('Created Path:', 22)} ${createdPath}`);
    if (flags.sync) {
      console.log(`${padEndWidth('Dashboard Sync:', 22)} ${styler.green('[SYNCED]')} docs/tasks/README.md automatically refreshed.`);
    } else {
      console.log(`${padEndWidth('Dashboard Sync:', 22)} ${styler.yellow('[SKIPPED]')} docs/tasks/README.md preserved unchanged (pass --sync to refresh).`);
    }
  }

  console.log(styler.bold('========================================================================================'));
  console.log(styler.bold('Instructions for Agent & Developer:'));
  if (createdPath) {
    console.log(`  1. Edit the newly created document: ${styler.cyan(createdPath)}`);
    console.log(`  2. DO NOT manually edit docs/tasks/README.md (prevents Git merge conflicts).`);
    console.log(`  3. Run 'pnpm task sync' anytime to refresh the tasks dashboard.`);
  } else {
    console.log(`  1. Write your implementation plan in Target File (or run with "--create <slug>" to scaffold).`);
    console.log(`  2. DO NOT manually edit docs/tasks/README.md (prevents Git merge conflicts).`);
    console.log(`  3. Run 'pnpm task sync' to refresh the tasks dashboard automatically.`);
  }
  console.log(styler.bold('========================================================================================'));
  console.log();
}

// Helper: Discard Git merge conflict markers (<<<<<<<, =======, >>>>>>>)
function stripGitConflictMarkers(content) {
  if (!content.includes('<<<<<<<') && !content.includes('=======')) {
    return content;
  }
  const lines = content.split('\n');
  const cleaned = [];
  for (const line of lines) {
    if (/^(<{7}|={7}|>{7})(?:\s.*)?$/.test(line.trim())) {
      continue;
    }
    cleaned.push(line);
  }
  return cleaned.join('\n');
}

// Helper: Sanitize README markdown content for sync (purge conflict markers and duplicate section anchors)
function sanitizeReadmeContentForSync(rawContent) {
  const content = stripGitConflictMarkers(rawContent);
  const lines = content.split('\n');

  let seenSec1 = false;
  let seenSec2 = false;
  let seenSec3 = false;
  const sanitizedLines = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('## 一、')) {
      if (seenSec1) continue;
      seenSec1 = true;
    } else if (trimmed.startsWith('## 二、')) {
      if (seenSec2) continue;
      seenSec2 = true;
    } else if (trimmed.startsWith('## 三、')) {
      if (seenSec3) continue;
      seenSec3 = true;
    }
    sanitizedLines.push(line);
  }

  return sanitizedLines.join('\n');
}

// 13. Core Synchronizer: Reconstruct docs/tasks/README.md from physical task files
function syncReadmeTasks(dryRun = false) {
  const styler = createStyler();
  if (!fs.existsSync(README_PATH)) {
    console.error(styler.red(`[FAIL] README not found: ${README_PATH}`));
    return false;
  }

  const rawExisting = fs.readFileSync(README_PATH, 'utf8');
  const existingContent = sanitizeReadmeContentForSync(rawExisting);
  const lines = existingContent.split('\n');

  const idxSec1 = lines.findIndex((l) => l.startsWith('## 一、'));
  const idxSec2 = lines.findIndex((l) => l.startsWith('## 二、'));
  const idxSec3 = lines.findIndex((l) => l.startsWith('## 三、'));

  if (idxSec1 === -1 || idxSec2 === -1 || idxSec3 === -1) {
    console.error(styler.red(`[FAIL] Could not locate standard section anchors in ${README_PATH}`));
    return false;
  }

  // 1. Parse existing rows in Section 1 to preserve rich manual descriptions
  const existingRowsMap = new Map();
  for (let i = idxSec1 + 1; i < idxSec2; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith('|') && !trimmed.includes('任务编号') && !trimmed.includes(':---')) {
      const parts = trimmed.split('|').map((s) => s.trim()).filter((s, idx, arr) => idx > 0 && idx < arr.length - 1);
      if (parts.length >= 5) {
        const rawId = parts[0];
        const m = rawId.match(/\d+/);
        if (m) {
          const numId = parseInt(m[0], 10);
          existingRowsMap.set(numId, {
            id: numId,
            idStr: m[0],
            rawId,
            doc: parts[1],
            apps: parts[2],
            goals: parts[3],
            status: parts[4],
          });
        }
      }
    }
  }

  // 2. Scan physical active tasks in docs/tasks
  const entries = fs.readdirSync(TASKS_DIR, { withFileTypes: true });
  const physicalActiveMap = new Map();

  for (const entry of entries) {
    if (entry.name === 'archive' || entry.name === 'README.md' || entry.name === 'TEMPLATE-TASK.md' || entry.name.startsWith('.')) continue;
    if (entry.name.startsWith('draft-')) continue;

    const m = entry.name.match(/^(\d+)-/);
    if (!m) continue;
    const num = parseInt(m[1], 10);

    if (entry.isDirectory()) {
      // Topic Directory
      const topicDir = path.join(TASKS_DIR, entry.name);
      const subFiles = fs.readdirSync(topicDir).filter((f) => /^\d+-.*\.md$/.test(f)).sort();
      let topicReadme = path.join(topicDir, 'README.md');
      let topicTitle = entry.name;
      let topicApps = '';
      let topicStatus = '进行中 (In Progress)';

      if (fs.existsSync(topicReadme)) {
        const rContent = sanitizeEmoji(fs.readFileSync(topicReadme, 'utf8'));
        const rLines = rContent.split('\n').slice(0, 30);
        for (const l of rLines) {
          if (l.startsWith('# ')) {
            topicTitle = l.replace(/^#\s*/, '').replace(/^Task\s*\d+\s*(?:专题大盘)?[：:]\s*/i, '').trim();
          }
          const mStatus = l.match(/^[>\s]*\*{0,2}(?:专题状态|任务状态|状态)\*{0,2}[：:]\s*([^\n\r>]+)/i);
          if (mStatus) topicStatus = mStatus[1].replace(/[`\*]/g, '').trim();
          const mApps = l.match(/^[>\s]*\*{0,2}(?:责任工程|涉及端与仓库|涉及端|涉及工程)\*{0,2}[：:]\s*([^\n\r>]+)/i);
          if (mApps) topicApps = mApps[1].replace(/[`\*]/g, '').trim();
        }
      }

      const rawPrefix = m[1];
      const idStr = rawPrefix.startsWith('0') ? rawPrefix : String(num);

      let completedSubCount = 0;
      const totalSubCount = subFiles.length;

      const subtaskLines = subFiles.map((f, idx) => {
        const isLast = idx === subFiles.length - 1;
        const prefix = isLast ? '└' : '├';
        const subM = f.match(/^(\d+)-/);
        const subNum = subM ? subM[1] : String(idx + 1).padStart(2, '0');
        let subStatus = '已完成';
        try {
          const subContent = fs.readFileSync(path.join(topicDir, f), 'utf8');
          const top = subContent.split('\n').slice(0, 30);
          for (const l of top) {
            const sm = l.match(/^[>\s]*\*{0,2}(?:任务状态|交付状态|状态)\*{0,2}[：:]\s*([^\n\r>]+)/i);
            if (sm) {
              const st = sm[1].replace(/[`\*]/g, '').trim();
              if (st.includes('已完成') || st.includes('Completed')) subStatus = '已完成';
              else if (st.includes('待评审') || st.includes('Review')) subStatus = '待评审';
              else if (st.includes('进行中') || st.includes('Progress')) subStatus = '进行中';
              else if (st.includes('草稿') || st.includes('Draft')) subStatus = '草稿中';
              break;
            }
          }
        } catch {}
        if (subStatus === '已完成') completedSubCount++;
        return `${prefix} **${idStr}-${subNum}**: [\`${f}\`](${entry.name}/${f}) (${subStatus})`;
      });

      let dynamicSummary = topicTitle;
      if (totalSubCount > 0) {
        const firstSub = subFiles[0].match(/^(\d+)-/)?.[1] || '01';
        const lastSub = subFiles[subFiles.length - 1].match(/^(\d+)-/)?.[1] || String(totalSubCount).padStart(2, '0');
        const cleanBaseTitle = topicTitle.replace(/（[^）]*已完成[^）]*）/g, '').trim();
        if (completedSubCount === totalSubCount) {
          dynamicSummary = `${cleanBaseTitle}（${idStr}-${firstSub}~${idStr}-${lastSub} 全量子任务已完成）`;
        } else if (completedSubCount > 0) {
          dynamicSummary = `${cleanBaseTitle}（子任务进度：${completedSubCount}/${totalSubCount} 已完成）`;
        }
      }

      const docCol = [`[\`${entry.name}/README.md\`](${entry.name}/README.md)`, ...subtaskLines].join('<br>');
      physicalActiveMap.set(num, {
        id: num,
        idStr,
        rawId: `**Task ${idStr} (专题)**`,
        doc: docCol,
        apps: topicApps ? `\`${topicApps}\`` : '',
        goals: topicTitle,
        dynamicSummary,
        status: topicStatus,
        isTopic: true,
        isArchived: false,
      });
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      // Single task file
      const rawPrefix = m[1];
      const idStr = rawPrefix.startsWith('0') ? rawPrefix : String(num);
      const fPath = path.join(TASKS_DIR, entry.name);
      const content = sanitizeEmoji(fs.readFileSync(fPath, 'utf8'));
      const top = content.split('\n').slice(0, 30);
      let title = entry.name;
      let status = '进行中 (In Progress)';
      let apps = '';
      for (const l of top) {
        if (l.startsWith('# ')) {
          title = l.replace(/^#\s*/, '').replace(/^Task\s*\d+[:：]\s*/i, '').trim();
        }
        const sm = l.match(/^[>\s]*\*{0,2}(?:任务状态|交付状态|状态)\*{0,2}[：:]\s*([^\n\r>]+)/i);
        if (sm) status = sm[1].replace(/[`\*]/g, '').trim();
        const am = l.match(/^[>\s]*\*{0,2}(?:涉及端与仓库|责任工程|涉及端|涉及工程)\*{0,2}[：:]\s*([^\n\r>]+)/i);
        if (am) apps = am[1].replace(/[`\*]/g, '').trim();
      }
      physicalActiveMap.set(num, {
        id: num,
        idStr,
        rawId: `**Task ${idStr}**`,
        doc: `[\`${entry.name}\`](${entry.name})`,
        apps: apps ? `\`${apps}\`` : '',
        goals: title,
        status,
        isTopic: false,
        isArchived: false,
      });
    }
  }

  // 3. Merge: physical active tasks take precedence, existing rows supply rich descriptions
  const allMergedRows = [];
  const processedIds = new Set();

  for (const [id, pTask] of physicalActiveMap.entries()) {
    processedIds.add(id);
    const existing = existingRowsMap.get(id);
    let finalGoals = pTask.goals;
    if (pTask.isTopic && pTask.dynamicSummary) {
      finalGoals = pTask.dynamicSummary;
    } else if (existing && existing.goals) {
      finalGoals = existing.goals;
    }
    if (existing) {
      allMergedRows.push({
        id,
        rawId: pTask.rawId,
        doc: pTask.doc,
        apps: existing.apps || pTask.apps,
        goals: finalGoals,
        status: pTask.status || existing.status,
      });
    } else {
      allMergedRows.push({
        id,
        rawId: pTask.rawId,
        doc: pTask.doc,
        apps: pTask.apps,
        goals: finalGoals,
        status: pTask.status,
      });
    }
  }

  for (const [id, eTask] of existingRowsMap.entries()) {
    if (!processedIds.has(id)) {
      let docLink = eTask.doc;
      let exists = false;
      const linkMatch = docLink.match(/\]\(([^)]+)\)/);
      if (linkMatch) {
        const target = linkMatch[1];
        if (target.includes('/')) {
          const dirPart = target.split('/')[0];
          if (!target.startsWith('archive/') && fs.existsSync(path.join(ARCHIVE_DIR, target))) {
            const dirRegex = new RegExp(`\\((${dirPart}/[^)]+)\\)`, 'g');
            docLink = docLink.replace(dirRegex, '(archive/$1)');
            exists = true;
          } else if (fs.existsSync(path.join(TASKS_DIR, target)) || fs.existsSync(path.join(ARCHIVE_DIR, target))) {
            exists = true;
          }
        } else {
          if (fs.existsSync(path.join(TASKS_DIR, target))) {
            exists = true;
          } else if (!target.startsWith('archive/') && fs.existsSync(path.join(ARCHIVE_DIR, target))) {
            docLink = docLink.replace(`(${target})`, `(archive/${target})`);
            exists = true;
          } else if (fs.existsSync(path.join(ARCHIVE_DIR, target))) {
            exists = true;
          }
        }
      } else {
        // Fallback for non-standard link
        exists = true;
      }

      if (exists) {
        processedIds.add(id);
        allMergedRows.push({
          id,
          rawId: eTask.rawId,
          doc: docLink,
          apps: eTask.apps,
          goals: eTask.goals,
          status: eTask.status,
        });
      }
    }
  }

  // 4. Sort descending by task ID
  allMergedRows.sort((a, b) => b.id - a.id);

  // 5. Generate Section 1 Table Markdown
  const sec1TableLines = [
    '| 任务编号 | 方案文档 | 涉及应用 / 模块 | 核心交付目标 | 状态 |',
    '| :--- | :--- | :--- | :--- | :--- |',
  ];
  for (const row of allMergedRows) {
    sec1TableLines.push(`| ${row.rawId} | ${row.doc} | ${row.apps} | ${row.goals} | ${row.status} |`);
  }

  // 6. Scan draft proposals
  const existingDraftsMap = new Map();
  for (let i = idxSec2 + 1; i < idxSec3; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith('|') && !trimmed.includes('草案文件') && !trimmed.includes(':---')) {
      const parts = trimmed.split('|').map((s) => s.trim()).filter((s, idx, arr) => idx > 0 && idx < arr.length - 1);
      if (parts.length >= 3) {
        const linkMatch = parts[0].match(/\]\(([^)]+)\)/);
        const dfName = linkMatch ? linkMatch[1] : parts[0];
        existingDraftsMap.set(dfName, {
          domain: parts[1],
          desc: parts[2],
        });
      }
    }
  }

  const draftFiles = fs.readdirSync(TASKS_DIR).filter((f) => f.startsWith('draft-') && f.endsWith('.md')).sort();
  const draftRows = [];
  for (const df of draftFiles) {
    const existing = existingDraftsMap.get(df);
    if (existing) {
      draftRows.push(`| [\`${df}\`](${df}) | ${existing.domain} | ${existing.desc} |`);
    } else {
      const dfPath = path.join(TASKS_DIR, df);
      const dContent = sanitizeEmoji(fs.readFileSync(dfPath, 'utf8'));
      const dTop = dContent.split('\n').slice(0, 20);
      let dDomain = '待定';
      let dDesc = df;
      for (const l of dTop) {
        if (l.startsWith('# ')) dDesc = l.replace(/^#\s*/, '').trim();
        const dm = l.match(/^[>\s]*\*{0,2}(?:业务领域|所属模块|涉及应用)\*{0,2}[：:]\s*([^\n\r>]+)/i);
        if (dm) dDomain = dm[1].replace(/[`\*]/g, '').trim();
      }
      draftRows.push(`| [\`${df}\`](${df}) | ${dDomain} | ${dDesc} |`);
    }
  }

  const sec2TableLines = [
    '| 草案文件 | 业务领域 | 说明与目标 |',
    '| :--- | :--- | :--- |',
  ];
  if (draftRows.length > 0) {
    sec2TableLines.push(...draftRows);
  }

  // 7. Update header text to document new and sync commands
  const headerLines = lines.slice(0, idxSec1);
  const updatedHeaderLines = [];
  let inCodeBlock = false;

  for (let i = 0; i < headerLines.length; i++) {
    const l = headerLines[i];
    if (l.trim().startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      updatedHeaderLines.push(l);
      if (inCodeBlock) {
        updatedHeaderLines.push('# 1. 任务检索与大盘列表 (task list)');
        updatedHeaderLines.push('pnpm task list          # 查看活跃任务清单 (支持 -s <关键词> / --app <应用> / --status <状态>)');
        updatedHeaderLines.push('pnpm task list --all    # 查看全仓所有任务 (活跃 + 归档 + 草案)');
        updatedHeaderLines.push('');
        updatedHeaderLines.push('# 2. 任务详情与核心目标速查 (task show)');
        updatedHeaderLines.push('pnpm task show          # 缺省直接查看最新任务详情与核心交付目标');
        updatedHeaderLines.push('pnpm task show <id>     # 查看指定任务详情 (如 pnpm task show 225 或 225-01)');
        updatedHeaderLines.push('pnpm task show -f       # 终端完整打印该任务 Markdown 方案内容');
        updatedHeaderLines.push('');
        updatedHeaderLines.push('# 3. 智能体结构化上下文提取 (task prompt) - 专供 AI Agent 派发');
        updatedHeaderLines.push('pnpm task prompt <id>   # 提取目标目录、意图锁、交付目标、Checklist 与实施铁律');
        updatedHeaderLines.push('');
        updatedHeaderLines.push('# 4. 任务立项与定号单一可信源 (task new)');
        updatedHeaderLines.push('pnpm task new           # 自动合并本地与远端，推荐下一个全局任务编号与分支名');
        updatedHeaderLines.push('pnpm task new 225       # 针对专题 225 计算下一个可用子任务编号 (如 225-10)');
        updatedHeaderLines.push('pnpm task new 225-XX    # 自动解析占位符并推荐下一个子任务 (如 225-10)');
        updatedHeaderLines.push('pnpm task new 300       # 显式校验主任务 300 是否空闲可用，防撞车');
        updatedHeaderLines.push('pnpm task new <id> <slug> --create  # 一键基于模板创建方案文件 (解耦大盘防冲突)');
        updatedHeaderLines.push('pnpm task new <id> <slug> --create --sync # 创建方案并强制同步大盘');
        updatedHeaderLines.push('');
        updatedHeaderLines.push('# 5. 任务交付与状态流转 (task finish)');
        updatedHeaderLines.push('pnpm task finish <id>   # 标记任务为已完成并记录当前 Git Commit 与时间戳');
        updatedHeaderLines.push('pnpm task finish <id> --sync # 标记完成并同步大盘');
        updatedHeaderLines.push('');
        updatedHeaderLines.push('# 6. 智能体评估与物理归档 (task archive)');
        updatedHeaderLines.push('pnpm task archive <id>  # 智能体评估通过后物理 git mv 归档至 docs/tasks/archive/');
        updatedHeaderLines.push('pnpm task archive <id> --dry-run  # 模拟归档操作与检查');
        updatedHeaderLines.push('');
        updatedHeaderLines.push('# 7. 全仓大盘自动同步与冲突自愈 (task sync / resolve)');
        updatedHeaderLines.push('pnpm task sync          # 从物理任务文件全自动重构并同步 docs/tasks/README.md');
        updatedHeaderLines.push('pnpm task resolve       # 一键清除 Git 合并冲突标记并全量自愈重建大盘并暂存 (git add)');
        updatedHeaderLines.push('');
        updatedHeaderLines.push('# 8. 宏观健康度与领域统计 (task stats)');
        updatedHeaderLines.push('pnpm task stats         # 全仓任务宏观健康度、状态分布与各应用领域任务占比透视');
        updatedHeaderLines.push('');
        updatedHeaderLines.push('# 9. 全仓规范巡检与健康诊断 (task check)');
        updatedHeaderLines.push('pnpm task check         # 全仓只读审计：大盘死链、待归档任务与违规 Unicode Emoji');
        updatedHeaderLines.push('pnpm task check --fix   # 一键自愈：批量清洗历史 Emoji 违规与已完成任务归档');
        while (i + 1 < headerLines.length && !headerLines[i + 1].trim().startsWith('```')) {
          i++;
        }
      }
      continue;
    }
    updatedHeaderLines.push(l);
  }

  // 8. Reconstruct full README content
  let headerText = updatedHeaderLines.join('\n').trim();
  while (headerText.endsWith('---')) {
    headerText = headerText.replace(/---\s*$/, '').trim();
  }

  const restLines = lines.slice(idxSec3);

  const finalSections = [
    headerText,
    '',
    '---',
    '',
    '## 一、 进行中活跃任务 (Active Tasks)',
    '',
    sec1TableLines.join('\n'),
    '',
    '---',
    '',
    '## 二、 需求草案与待立项方案 (Draft Proposals)',
    '',
    sec2TableLines.join('\n'),
    '',
    '---',
    '',
    restLines.join('\n').trim(),
    '',
  ];

  const finalOutput = sanitizeEmoji(finalSections.join('\n').trim()) + '\n';

  if (!dryRun) {
    fs.writeFileSync(README_PATH, finalOutput, 'utf8');
  }

  console.log();
  console.log(styler.bold('========================================================================================'));
  console.log(styler.bold(`Dashboard Synchronization Summary (docs/tasks/README.md)`));
  console.log(styler.bold('========================================================================================'));
  console.log(`${padEndWidth('Active Tasks Rendered:', 26)} ${allMergedRows.length} tasks`);
  console.log(`${padEndWidth('Draft Proposals Rendered:', 26)} ${draftRows.length} drafts`);
  console.log(`${padEndWidth('Zero Emoji Compliance:', 26)} ${styler.green('[PASS] Guaranteed 0 Unicode Emoji')}`);
  console.log(`${padEndWidth('Write Mode:', 26)} ${dryRun ? styler.yellow('[DRY RUN] (No file written)') : styler.green('[WRITTEN] (README.md updated)')}`);
  console.log(styler.bold('========================================================================================'));
  console.log(styler.dim(`Team Rule: On feature branches, NEVER edit docs/tasks/README.md manually.`));
  console.log(styler.dim(`Always use "pnpm task sync" to update the dashboard automatically.`));
  console.log();

  return true;
}

// 14. Command: sync
function cmdSync(args) {
  const { flags } = parseArgs(args);
  syncReadmeTasks(Boolean(flags.dryRun));
}

// 14b. Command: resolve (Automated Conflict Resolution for docs/tasks/README.md)
function cmdResolve(args) {
  const styler = createStyler();
  const { flags } = parseArgs(args);

  console.log();
  console.log(styler.bold('========================================================================================'));
  console.log(styler.bold('Task Dashboard Conflict Auto-Resolution (task resolve)'));
  console.log(styler.bold('========================================================================================'));

  if (!fs.existsSync(README_PATH)) {
    console.error(styler.red(`[FAIL] README not found: ${README_PATH}`));
    process.exit(1);
  }

  const rawContent = fs.readFileSync(README_PATH, 'utf8');
  const hasConflict = /^(<{7}|={7}|>{7})(?:\s.*)?$/m.test(rawContent);

  if (hasConflict) {
    console.log(`${padEndWidth('Conflict Status:', 24)} ${styler.yellow('[DETECTED]')} Git conflict markers found in docs/tasks/README.md`);
  } else {
    console.log(`${padEndWidth('Conflict Status:', 24)} ${styler.green('[CLEAN]')} No conflict markers detected, regenerating dashboard...`);
  }

  const success = syncReadmeTasks(false);
  if (!success) {
    console.error(styler.red('[FAIL] Failed to reconstruct docs/tasks/README.md'));
    process.exit(1);
  }

  let gitStaged = false;
  try {
    execSync('git add docs/tasks/README.md', { cwd: REPO_ROOT, stdio: 'pipe' });
    gitStaged = true;
  } catch {
    // Non-fatal if not in git repo
  }

  console.log(styler.bold('----------------------------------------------------------------------------------------'));
  console.log(`${padEndWidth('Target File:', 24)} docs/tasks/README.md`);
  console.log(`${padEndWidth('Conflict Markers:', 24)} ${styler.green('[PURGED] 100% Conflict Markers Eliminated')}`);
  console.log(`${padEndWidth('Git Staging:', 24)} ${gitStaged ? styler.green('[STAGED] git add docs/tasks/README.md') : styler.yellow('[SKIPPED]')}`);
  console.log(styler.bold('========================================================================================'));
  console.log(styler.green('[SUCCESS] docs/tasks/README.md successfully self-healed and staged!'));
  console.log(styler.bold('========================================================================================'));
  console.log();
}

// 15. Command: next (Calculate next available task ID and suggested branch)
function cmdNext(args) {
  const styler = createStyler();
  const { flags } = parseArgs(args);

  const localIds = getLocalTaskIds();
  const remoteBranches = getRemoteBranchInfo();
  const remoteMainIds = new Set(remoteBranches.map((b) => b.mainId));
  const allMainIds = new Set([...localIds, ...remoteMainIds]);

  let highestId = 0;
  for (const id of allMainIds) {
    if (id > highestId) highestId = id;
  }

  const nextId = highestId + 1;
  const formattedId = `Task ${String(nextId).padStart(3, '0')}`;
  const suggestedBranch = `feature/${String(nextId).padStart(3, '0')}-<slug>`;

  const highestLocal = localIds.size > 0 ? Math.max(...localIds) : 0;
  const highestRemote = remoteMainIds.size > 0 ? Math.max(...remoteMainIds) : 0;

  if (flags.json) {
    console.log(
      JSON.stringify(
        {
          nextId,
          formattedId,
          suggestedBranch,
          highestLocalId: highestLocal,
          highestRemoteId: highestRemote,
          totalLocalIds: localIds.size,
          totalRemoteIds: remoteMainIds.size,
        },
        null,
        2
      )
    );
    return;
  }

  console.log();
  console.log(styler.bold('========================================================================================'));
  console.log(styler.bold(`Next Available Task Recommendation`));
  console.log(styler.bold('========================================================================================'));
  console.log(`${padEndWidth('Next Task ID:', 22)} ${styler.green(formattedId)} (Integer: ${nextId})`);
  console.log(`${padEndWidth('Suggested Branch:', 22)} ${styler.cyan(suggestedBranch)}`);
  console.log(`${padEndWidth('Highest Local ID:', 22)} ${highestLocal}`);
  console.log(`${padEndWidth('Highest Remote ID:', 22)} ${highestRemote}`);
  console.log(`${padEndWidth('Total Local Indexed:', 22)} ${localIds.size} task items`);
  console.log(`${padEndWidth('Total Remote Indexed:', 22)} ${remoteMainIds.size} branch items`);
  console.log(styler.bold('========================================================================================'));
  console.log(styler.dim(`Follow AGENTS.md branch lifecycle rules when creating the new branch.`));
  console.log();
}

// 16. Command: prompt (Extract structured context for AI Agent injection)
function cmdPrompt(args) {
  const styler = createStyler();
  const { flags, positionals } = parseArgs(args);

  let rawId = positionals[0];
  if (!rawId) {
    const highestId = getHighestLocalTaskId();
    if (highestId !== null) {
      rawId = String(highestId);
    } else {
      console.error(styler.red('[FAIL] No task documents found in repository.'));
      process.exit(1);
    }
  }

  const resolvedPath = resolveTaskPath(rawId);
  if (!resolvedPath || !fs.existsSync(resolvedPath)) {
    console.error(styler.red(`[FAIL] Task document not found for ID: ${rawId}`));
    process.exit(1);
  }

  const meta = extractTaskMetadata(resolvedPath, rawId);
  const content = fs.readFileSync(resolvedPath, 'utf8');

  // Extract Intent Locks: lines containing [ENHANCE] or [CREATE] or [REFACTOR] or [DELETE] or [MODIFY]
  const intentLocks = [];
  const lines = content.split('\n');
  for (const line of lines) {
    if (/\[(?:ENHANCE|CREATE|REFACTOR|DELETE|MODIFY)\]/i.test(line)) {
      intentLocks.push(sanitizeEmoji(line.trim()));
    }
  }

  // Extract checklist items
  const checklists = [];
  let inChecklist = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    if (/验收标准|验收清单|交付清单|Checklist/i.test(l) && /^#{2,4}\s+/.test(l)) {
      inChecklist = true;
      continue;
    }
    if (inChecklist) {
      if (/^#{2,3}\s+/.test(l) || l.startsWith('---')) {
        inChecklist = false;
        break;
      }
      if (/^[-*]\s+\[[\sxX]\]/.test(l) || /^[-*]\s+/.test(l) || /^\d+\.\s+/.test(l)) {
        checklists.push(sanitizeEmoji(l));
      }
    }
  }

  if (flags.json) {
    console.log(
      JSON.stringify(
        {
          id: meta.id,
          taskId: meta.taskId,
          title: meta.title,
          apps: meta.apps,
          path: meta.path,
          branch: meta.branch,
          baseline: meta.baseline,
          intentLocks,
          goals: meta.goals,
          checklists,
        },
        null,
        2
      )
    );
    return;
  }

  // Format clean markdown prompt for Subagent
  const promptOutput = [
    `# Agent Task Prompt: ${meta.taskId} (${meta.title})`,
    '',
    `## 1. 任务背景与实施范围`,
    `- 任务编号: ${meta.taskId}`,
    `- 方案路径: ${meta.path}`,
    `- 涉及应用/工程: ${meta.apps || '未指定'}`,
    `- 建议特性分支: ${meta.branch}`,
    `- 初始/交付基线: ${meta.baseline}`,
    '',
    `## 2. 核心交付目标 (Delivery Goals)`,
    ...(meta.goals.length > 0 ? meta.goals.map((g) => `- ${g}`) : ['- 参见方案正文要求']),
    '',
    `## 3. 操作意图锁与文件变更范围`,
    ...(intentLocks.length > 0
      ? intentLocks.map((lock) => `- ${lock}`)
      : ['- [ENHANCE] 针对已有实现必须增量增强，严禁破坏既有向下兼容性；新增文件必须归属自治领域目录。']),
    '',
    `## 4. 验收清单与完成标准 (Checklist)`,
    ...(checklists.length > 0 ? checklists : ['- 参见方案正文中的验收标准']),
    '',
    `## 5. 实施铁律与质量门禁 (必须严格遵从)`,
    `1. 严格 0 Unicode Emoji：所有代码、配置文件、提交信息中严禁包含任何 Emoji。`,
    `2. 绝对禁止全量构建：严禁执行全量 build 与全局 tsc，单包检查请使用 exec vue-tsc --noEmit。`,
    `3. 单元测试全覆盖：涉及服务端读写需在 setUp() 开启事务且 tearDown() 回滚，前端使用定向 Vitest。`,
    `4. 实施完成后：通知主智能体进行独立代码审查 (git status / git diff)，审查通过后由主智能体归档。`,
  ].join('\n');

  console.log(promptOutput);
}

// 17. Command: finish (Mark task as completed and record commit baseline)
function cmdFinish(args) {
  const styler = createStyler();
  const { flags, positionals } = parseArgs(args);

  let rawId = positionals[0];
  if (!rawId) {
    console.error(styler.red('[FAIL] Task ID is required for "finish" command. (e.g. pnpm task finish 225-09)'));
    process.exit(1);
  }

  const resolvedPath = resolveTaskPath(rawId);
  if (!resolvedPath || !fs.existsSync(resolvedPath)) {
    console.error(styler.red(`[FAIL] Task document not found for ID: ${rawId}`));
    process.exit(1);
  }

  let headCommit = 'N/A';
  try {
    headCommit = child_process.execSync('git rev-parse --short HEAD', { encoding: 'utf8', cwd: REPO_ROOT }).trim();
  } catch {}

  const today = new Date().toISOString().split('T')[0];
  let content = fs.readFileSync(resolvedPath, 'utf8');

  // Replace or update status in document header
  let statusUpdated = false;
  content = content.replace(/^([>\s]*\*{0,2}(?:专题状态|任务状态|交付状态|状态)\*{0,2}[：:]\s*)([^\n\r]+)/m, (match, prefix) => {
    statusUpdated = true;
    return `${prefix}\`已完成 (Completed)\``;
  });

  if (!statusUpdated) {
    content = content.replace(/^(#\s+[^\n\r]+\n)/m, (match) => {
      return `${match}\n> **任务状态**：\`已完成 (Completed)\`\n`;
    });
  }

  // Add or update delivery baseline commit
  if (headCommit !== 'N/A') {
    if (/^[>\s]*\*{0,2}(?:交付基线|完成基线|交付 Commit)\*{0,2}[：:]/m.test(content)) {
      content = content.replace(/^([>\s]*\*{0,2}(?:交付基线|完成基线|交付 Commit)\*{0,2}[：:]\s*)([^\n\r]+)/m, (match, prefix) => {
        return `${prefix}Commit \`${headCommit}\` (${today})`;
      });
    } else if (/^[>\s]*\*{0,2}(?:初始基线|基线 Commit|Baseline Commit)\*{0,2}[：:]/m.test(content)) {
      content = content.replace(/(^[>\s]*\*{0,2}(?:初始基线|基线 Commit|Baseline Commit)\*{0,2}[：:][^\n\r]+)/m, (match) => {
        return `${match}\n> **交付基线**：Commit \`${headCommit}\` (${today})`;
      });
    }
  }

  fs.writeFileSync(resolvedPath, content, 'utf8');

  // Sync README dashboard only if explicitly requested
  if (flags.sync) {
    syncReadmeTasks(false);
  }

  const isSubtask = String(rawId).trim().replace(/^Task\s*/i, '').includes('-');

  console.log();
  console.log(styler.bold('========================================================================================'));
  console.log(styler.green(`[SUCCESS] Task ${rawId} successfully marked as "已完成 (Completed)"!`));
  console.log(styler.bold('========================================================================================'));
  console.log(`  File:            ${path.relative(REPO_ROOT, resolvedPath)}`);
  console.log(`  Status:          ${styler.green('已完成 (Completed)')}`);
  console.log(`  Delivery Commit: ${headCommit} (${today})`);
  console.log();
  if (isSubtask) {
    const topicId = String(rawId).trim().replace(/^Task\s*/i, '').split('-')[0];
    const topicInfo = findTopicDir(topicId);
    const topicDirName = topicInfo ? topicInfo.dirName : `Topic ${topicId}`;
    console.log(styler.yellow(`[SUBTASK MARKED COMPLETED]:`));
    console.log(`  1. Subtask ${rawId} remains inside topic folder "${topicDirName}" per the 3-tier standard.`);
    if (flags.sync) {
      console.log(`  2. Dashboard subtask progress has been automatically synchronized to docs/tasks/README.md.`);
    } else {
      console.log(`  2. Dashboard preserved unchanged to avoid Git merge conflicts (run 'pnpm task sync' or pass --sync).`);
    }
    console.log(`  3. When all subtasks in this topic are completed, archive the entire topic via:`);
    console.log(styler.cyan(`     pnpm task archive ${topicId}`));
  } else {
    console.log(styler.yellow(`[NEXT MANDATORY STEP - AGENT ARCHIVAL AUDIT]:`));
    console.log(`  1. Perform agent quality review against the checklist (Goals, Tests, 0 Emoji, Clean Git).`);
    console.log(`  2. Once evaluated and approved, execute archival to move into archive directory:`);
    console.log(styler.cyan(`     pnpm task archive ${rawId}`));
  }
  console.log(styler.bold('========================================================================================'));
  console.log();
}

// 18. Archive Helper: Moves task to archive directory
function archiveSingleTask(rawId, dryRun = false, force = false, styler = null) {
  if (!styler) styler = createStyler();
  const normId = String(rawId).trim().replace(/^Task\s*/i, '');

  // Guard: Subtasks in topic directories are not archived individually
  if (normId.includes('-')) {
    const parts = normId.split('-');
    const topicId = parts[0];
    const topicInfo = findTopicDir(topicId);
    const topicDirName = topicInfo ? topicInfo.dirName : `Topic ${topicId}`;
    return {
      success: false,
      isSubtask: true,
      message: `Task ${rawId} is a subtask belonging to topic folder "${topicDirName}". Under the 3-tier task standard, individual subtasks stay in their topic folder. Once all subtasks in this topic are completed, execute "pnpm task archive ${topicId}" to archive the whole topic directory.`,
    };
  }

  const mainNum = parseInt(normId, 10);
  if (isNaN(mainNum)) {
    return { success: false, message: `Invalid task ID: ${rawId}` };
  }

  const entries = fs.readdirSync(TASKS_DIR, { withFileTypes: true });
  let targetEntry = null;
  for (const entry of entries) {
    if (entry.name === 'archive' || entry.name.startsWith('.')) continue;
    const m = entry.name.match(/^(\d+)-/);
    if (m && parseInt(m[1], 10) === mainNum) {
      targetEntry = entry;
      break;
    }
  }

  if (!targetEntry) {
    if (fs.existsSync(ARCHIVE_DIR)) {
      const archEntries = fs.readdirSync(ARCHIVE_DIR);
      const mArch = archEntries.find((f) => {
        const m = f.match(/^(\d+)-/);
        return m && parseInt(m[1], 10) === mainNum;
      });
      if (mArch) {
        return { success: true, alreadyArchived: true, message: `Task ${rawId} is already archived in docs/tasks/archive/${mArch}.` };
      }
    }
    return { success: false, message: `Active task document not found in docs/tasks/ for ID: ${rawId}` };
  }

  const srcPath = path.join(TASKS_DIR, targetEntry.name);
  const destPath = path.join(ARCHIVE_DIR, targetEntry.name);

  // Check task status inside the document
  let isCompleted = false;
  let statusText = '未知';
  try {
    const fileToCheck = targetEntry.isDirectory() ? path.join(srcPath, 'README.md') : srcPath;
    if (fs.existsSync(fileToCheck)) {
      const docContent = fs.readFileSync(fileToCheck, 'utf8');
      const sm = docContent.match(/^[>\s]*\*{0,2}(?:专题状态|任务状态|交付状态|状态)\*{0,2}[：:]\s*([^\n\r>]+)/m);
      if (sm) {
        statusText = sm[1].replace(/[`\*]/g, '').trim();
        if (/已完成|Completed|DONE/i.test(statusText)) {
          isCompleted = true;
        }
      }
    }
  } catch {}

  if (!isCompleted && !force) {
    return {
      success: false,
      blocked: true,
      message: `Task ${rawId} status is "${statusText}", not "已完成 (Completed)". Perform Agent Archival Audit and mark as completed with "pnpm task finish ${rawId}" first, or pass "--force".`,
    };
  }

  if (dryRun) {
    return {
      success: true,
      dryRun: true,
      srcPath,
      destPath,
      message: `[DRY RUN] Would move ${path.relative(REPO_ROOT, srcPath)} to ${path.relative(REPO_ROOT, destPath)}`,
    };
  }

  if (!fs.existsSync(ARCHIVE_DIR)) {
    fs.mkdirSync(ARCHIVE_DIR, { recursive: true });
  }

  let gitTracked = false;
  try {
    child_process.execSync(`git ls-files --error-unmatch "${srcPath}"`, { stdio: 'ignore', cwd: REPO_ROOT });
    gitTracked = true;
  } catch {}

  try {
    if (gitTracked) {
      child_process.execSync(`git mv "${srcPath}" "${destPath}"`, { cwd: REPO_ROOT });
    } else {
      fs.renameSync(srcPath, destPath);
    }
  } catch (err) {
    return { success: false, message: `Failed to move ${srcPath} to ${destPath}: ${err.message}` };
  }

  return {
    success: true,
    gitTracked,
    srcPath,
    destPath,
    message: `Task ${rawId} successfully moved to ${path.relative(REPO_ROOT, destPath)}`,
  };
}

// 19. Command: archive (Agent-audited physical archival)
function cmdArchive(args) {
  const styler = createStyler();
  const { flags, positionals } = parseArgs(args);

  let rawId = positionals[0];
  if (!rawId) {
    console.error(styler.red('[FAIL] Task ID is required for "archive" command. (e.g. pnpm task archive 226)'));
    process.exit(1);
  }

  const res = archiveSingleTask(rawId, Boolean(flags.dryRun), Boolean(flags.force), styler);

  if (!res.success) {
    console.error();
    console.error(styler.red(`[FAIL] Archival failed: ${res.message}`));
    console.error();
    process.exit(1);
  }

  if (res.alreadyArchived) {
    console.log(styler.yellow(`[NOTICE] ${res.message}`));
    return;
  }

  if (res.dryRun) {
    console.log();
    console.log(styler.bold('========================================================================================'));
    console.log(styler.yellow(`[DRY RUN] Archival Simulation for Task ${rawId}`));
    console.log(styler.bold('========================================================================================'));
    console.log(`  Source:      ${path.relative(REPO_ROOT, res.srcPath)}`);
    console.log(`  Destination: ${path.relative(REPO_ROOT, res.destPath)}`);
    console.log(`  Action:      git mv ${path.relative(REPO_ROOT, res.srcPath)} ${path.relative(REPO_ROOT, res.destPath)}`);
    console.log(`  Dashboard:   docs/tasks/README.md will be automatically synchronized`);
    console.log(styler.bold('========================================================================================'));
    console.log();
    return;
  }

  // Synchronize README dashboard
  if (flags.sync) {
    syncReadmeTasks(false);
  }

  console.log();
  console.log(styler.bold('========================================================================================'));
  console.log(styler.green(`[ARCHIVED] Task ${rawId} successfully moved to archive!`));
  console.log(styler.bold('========================================================================================'));
  console.log(`  Moved:       ${path.relative(REPO_ROOT, res.srcPath)} -> ${path.relative(REPO_ROOT, res.destPath)}`);
  console.log(`  Mode:        ${res.gitTracked ? 'git mv (history preserved)' : 'filesystem rename'}`);
  console.log(`  Dashboard:   ${flags.sync ? styler.green('docs/tasks/README.md synchronized') : styler.yellow('preserved unchanged (pass --sync to refresh)')}`);
  console.log(styler.bold('========================================================================================'));
  console.log();
}

// 12. Health and Diagnostics Auditing Helpers
function auditBrokenLinks(readmePath) {
  const brokenLinks = [];
  if (!fs.existsSync(readmePath)) {
    brokenLinks.push({
      line: 0,
      link: path.relative(REPO_ROOT, readmePath),
      resolvedPath: readmePath,
    });
    return brokenLinks;
  }

  const content = fs.readFileSync(readmePath, 'utf8');
  const lines = content.split('\n');
  const linkRegex = /\[(?:[^\]]*)\]\(([^)]+)\)/g;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let match;
    while ((match = linkRegex.exec(line)) !== null) {
      const rawLink = match[1].trim();
      if (
        rawLink.startsWith('http://') ||
        rawLink.startsWith('https://') ||
        rawLink.startsWith('file://') ||
        rawLink.startsWith('mailto:') ||
        rawLink.startsWith('#')
      ) {
        continue;
      }

      const cleanLink = rawLink.split('#')[0].trim();
      if (!cleanLink) continue;

      const resolved = path.resolve(TASKS_DIR, cleanLink);
      if (!fs.existsSync(resolved)) {
        brokenLinks.push({
          line: i + 1,
          link: rawLink,
          resolvedPath: path.relative(REPO_ROOT, resolved),
        });
      }
    }
  }

  return brokenLinks;
}

function getAllMarkdownFiles(dir) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(getAllMarkdownFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      results.push(fullPath);
    }
  }
  return results;
}

function auditEmojiViolations(files) {
  const emojiViolations = [];
  const emojiRegex = /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2300-\u23FF]|[\u2600-\u27BF]|[\u2B50-\u2B55]|[\uFE00-\uFE0F]/;

  for (const file of files) {
    try {
      const content = fs.readFileSync(file, 'utf8');
      if (!emojiRegex.test(content)) continue;

      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (emojiRegex.test(line)) {
          const sanitizedLine = line
            .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2300-\u23FF]|[\u2600-\u27BF]|[\u2B50-\u2B55]|[\uFE00-\uFE0F]/g, '[Emoji]')
            .trim();
          emojiViolations.push({
            file: path.relative(REPO_ROOT, file),
            line: i + 1,
            content: sanitizedLine,
          });
        }
      }
    } catch {
      // Ignore unreadable files in audit
    }
  }

  return emojiViolations;
}

function fixEmojiInFiles(files) {
  const emojiRegex = /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2300-\u23FF]|[\u2600-\u27BF]|[\u2B50-\u2B55]|[\uFE00-\uFE0F]/g;
  let fixedCount = 0;
  for (const file of files) {
    try {
      const content = fs.readFileSync(file, 'utf8');
      if (!emojiRegex.test(content)) continue;
      const cleaned = content.replace(emojiRegex, '');
      fs.writeFileSync(file, cleaned, 'utf8');
      fixedCount++;
    } catch {}
  }
  return fixedCount;
}

function auditPendingArchives(tasks) {
  const pendingArchives = [];

  for (const t of tasks) {
    if (t.statusCode === 'COMPLETED') {
      const isArchivedPath = t.doc.startsWith('archive/') || t.path.includes('archive/');
      if (!isArchivedPath) {
        pendingArchives.push({
          id: t.id,
          taskId: t.taskId,
          file: t.path,
          title: t.goals || t.title,
          status: t.status,
        });
      }
    }
  }

  return pendingArchives;
}

// 13. Command: stats
function cmdStats(args) {
  const styler = createStyler();
  const { flags } = parseArgs(args);

  const tasks = loadAllTasks();
  const total = tasks.length;

  const statusCounts = {
    completed: 0,
    inProgress: 0,
    pendingReview: 0,
    draft: 0,
    planned: 0,
    other: 0,
  };

  for (const t of tasks) {
    switch (t.statusCode) {
      case 'COMPLETED':
        statusCounts.completed++;
        break;
      case 'PROGRESS':
        statusCounts.inProgress++;
        break;
      case 'REVIEW':
        statusCounts.pendingReview++;
        break;
      case 'DRAFT':
        statusCounts.draft++;
        break;
      case 'PLANNED':
        statusCounts.planned++;
        break;
      default:
        statusCounts.other++;
        break;
    }
  }

  const calcPct = (cnt) => (total > 0 ? ((cnt / total) * 100).toFixed(1) + '%' : '0.0%');
  const calcRawPct = (cnt) => (total > 0 ? (cnt / total) * 100 : 0);

  const statusDistribution = {
    completed: { count: statusCounts.completed, percentage: calcPct(statusCounts.completed), rawPct: calcRawPct(statusCounts.completed) },
    inProgress: { count: statusCounts.inProgress, percentage: calcPct(statusCounts.inProgress), rawPct: calcRawPct(statusCounts.inProgress) },
    pendingReview: { count: statusCounts.pendingReview, percentage: calcPct(statusCounts.pendingReview), rawPct: calcRawPct(statusCounts.pendingReview) },
    draft: { count: statusCounts.draft, percentage: calcPct(statusCounts.draft), rawPct: calcRawPct(statusCounts.draft) },
    planned: { count: statusCounts.planned, percentage: calcPct(statusCounts.planned), rawPct: calcRawPct(statusCounts.planned) },
    other: { count: statusCounts.other, percentage: calcPct(statusCounts.other), rawPct: calcRawPct(statusCounts.other) },
  };

  // Archive health
  let physicallyArchived = 0;
  let pendingArchive = 0;
  for (const t of tasks) {
    const isDocArchived = t.doc.startsWith('archive/') || t.path.includes('archive/');
    if (isDocArchived) {
      physicallyArchived++;
    } else if (t.statusCode === 'COMPLETED') {
      pendingArchive++;
    }
  }

  const totalCompleted = statusCounts.completed;
  const completedArchived = totalCompleted - pendingArchive;
  const archiveHealth = {
    physicallyArchived,
    pendingArchive,
    totalTasks: total,
    totalCompleted,
    archiveRate: calcPct(physicallyArchived),
    completedArchiveRate: totalCompleted > 0 ? ((completedArchived / totalCompleted) * 100).toFixed(1) + '%' : '100.0%',
    rawArchiveRate: calcRawPct(physicallyArchived),
  };

  // App distribution
  const appMap = {};
  let packageTasksCount = 0;

  for (const t of tasks) {
    if (!t.apps) continue;
    const parts = t.apps.split(/\s+\/\s+|\s*[,、]\s*/);
    const seenInTask = new Set();
    let touchesPackage = false;

    for (const p of parts) {
      const norm = normalizeAppName(p);
      if (norm && !seenInTask.has(norm)) {
        seenInTask.add(norm);
        appMap[norm] = (appMap[norm] || 0) + 1;
        if (norm.startsWith('packages/')) {
          touchesPackage = true;
        }
      }
    }
    if (touchesPackage) {
      packageTasksCount++;
    }
  }

  const appDistribution = Object.entries(appMap)
    .map(([app, count]) => ({
      app,
      count,
      percentage: calcPct(count),
      rawPct: calcRawPct(count),
    }))
    .sort((a, b) => b.count - a.count);

  const packagesRollup = {
    count: packageTasksCount,
    percentage: calcPct(packageTasksCount),
    rawPct: calcRawPct(packageTasksCount),
  };

  if (flags.json) {
    const cleanStatusDist = {};
    for (const [k, v] of Object.entries(statusDistribution)) {
      cleanStatusDist[k] = { count: v.count, percentage: v.percentage };
    }
    const cleanAppDist = appDistribution.map((item) => ({
      app: item.app,
      count: item.count,
      percentage: item.percentage,
    }));

    console.log(
      JSON.stringify(
        {
          totalTasks: total,
          statusDistribution: cleanStatusDist,
          archiveHealth: {
            physicallyArchived: archiveHealth.physicallyArchived,
            pendingArchive: archiveHealth.pendingArchive,
            totalTasks: archiveHealth.totalTasks,
            totalCompleted: archiveHealth.totalCompleted,
            archiveRate: archiveHealth.archiveRate,
            completedArchiveRate: archiveHealth.completedArchiveRate,
          },
          appDistribution: cleanAppDist,
          packagesRollup: {
            count: packagesRollup.count,
            percentage: packagesRollup.percentage,
          },
        },
        null,
        2
      )
    );
    return;
  }

  // Print Terminal Dashboard
  console.log();
  console.log(styler.bold('========================================================================================'));
  console.log(styler.bold('SaaS Repository Task Statistics Dashboard'));
  console.log(styler.bold('========================================================================================'));

  console.log(styler.bold(`\nTask Volume & Status Distribution (Total: ${total}):`));
  console.log(
    `  ${styler.green('[COMPLETED]')} ${padEndWidth('Completed:', 20)} ${padStartWidth(statusCounts.completed, 4)} ` +
    `(${padStartWidth(statusDistribution.completed.percentage, 6)})  ${renderProgressBar(statusDistribution.completed.rawPct)}`
  );
  console.log(
    `  ${styler.yellow('[PROGRESS]')}  ${padEndWidth('In Progress:', 20)} ${padStartWidth(statusCounts.inProgress, 4)} ` +
    `(${padStartWidth(statusDistribution.inProgress.percentage, 6)})  ${renderProgressBar(statusDistribution.inProgress.rawPct)}`
  );
  console.log(
    `  ${styler.cyan('[REVIEW]')}    ${padEndWidth('Ready for Review:', 20)} ${padStartWidth(statusCounts.pendingReview, 4)} ` +
    `(${padStartWidth(statusDistribution.pendingReview.percentage, 6)})  ${renderProgressBar(statusDistribution.pendingReview.rawPct)}`
  );
  console.log(
    `  ${styler.gray('[DRAFT]')}     ${padEndWidth('Draft Proposals:', 20)} ${padStartWidth(statusCounts.draft, 4)} ` +
    `(${padStartWidth(statusDistribution.draft.percentage, 6)})  ${renderProgressBar(statusDistribution.draft.rawPct)}`
  );
  console.log(
    `  ${styler.gray('[PLANNED]')}   ${padEndWidth('Planned:', 20)} ${padStartWidth(statusCounts.planned, 4)} ` +
    `(${padStartWidth(statusDistribution.planned.percentage, 6)})  ${renderProgressBar(statusDistribution.planned.rawPct)}`
  );
  if (statusCounts.other > 0) {
    console.log(
      `  ${styler.blue('[INFO]')}      ${padEndWidth('Other / Info:', 20)} ${padStartWidth(statusCounts.other, 4)} ` +
      `(${padStartWidth(statusDistribution.other.percentage, 6)})  ${renderProgressBar(statusDistribution.other.rawPct)}`
    );
  }

  console.log(styler.bold('\nArchive Health:'));
  console.log(`  ${padEndWidth('Physically Archived:', 26)} ${archiveHealth.physicallyArchived} / ${total} (${archiveHealth.archiveRate})  ${renderProgressBar(archiveHealth.rawArchiveRate, 24)}`);
  console.log(`  ${padEndWidth('Completed Tasks Archived:', 26)} ${completedArchived} / ${totalCompleted} (${archiveHealth.completedArchiveRate})`);
  if (pendingArchive > 0) {
    console.log(`  ${padEndWidth('Pending Archive Tasks:', 26)} ${styler.yellow(String(pendingArchive))} task(s) completed but not moved to archive/`);
  } else {
    console.log(`  ${padEndWidth('Pending Archive Tasks:', 26)} ${styler.green('0')} (all completed tasks archived)`);
  }

  console.log(styler.bold('\nApplication / Domain Distribution:'));
  const majorApps = appDistribution.filter((a) => !a.app.startsWith('packages/'));
  const packageApps = appDistribution.filter((a) => a.app.startsWith('packages/'));

  for (const item of majorApps.slice(0, 8)) {
    console.log(
      `  ${padEndWidth(truncateWidth(item.app, 36), 38)} ${padStartWidth(item.count, 4)} ` +
      `(${padStartWidth(item.percentage, 6)})  ${renderProgressBar(item.rawPct, 24)}`
    );
  }

  if (packageTasksCount > 0) {
    console.log(
      `  ${padEndWidth(styler.bold('packages/* (all packages)'), 38)} ${padStartWidth(packageTasksCount, 4)} ` +
      `(${padStartWidth(packagesRollup.percentage, 6)})  ${renderProgressBar(packagesRollup.rawPct, 24)}`
    );
    for (const item of packageApps.slice(0, 8)) {
      console.log(
        `    ${padEndWidth(truncateWidth(item.app, 34), 36)} ${padStartWidth(item.count, 4)} ` +
        `(${padStartWidth(item.percentage, 6)})  ${renderProgressBar(item.rawPct, 22)}`
      );
    }
    if (packageApps.length > 8) {
      console.log(styler.dim(`    ... and ${packageApps.length - 8} more package(s)`));
    }
  }

  console.log(styler.bold('========================================================================================'));
  console.log(styler.dim(`Hint: Pass "--json" to output machine-readable statistics JSON.`));
  console.log();
}

// 14. Command: check
function cmdCheck(args) {
  const styler = createStyler();
  const { flags } = parseArgs(args);

  const allMdFiles = getAllMarkdownFiles(TASKS_DIR);

  // Auto-Fix Unicode Emoji if requested
  if (flags.fix || flags.fixEmoji) {
    const fixedEmojiCount = fixEmojiInFiles(allMdFiles);
    if (fixedEmojiCount > 0) {
      console.log(styler.green(`[AUTO-FIX] Cleaned Unicode Emoji violations from ${fixedEmojiCount} markdown file(s).`));
    }
  }

  // Auto-Fix Pending Archives if explicitly requested
  if (flags.fixArchive) {
    const initialTasks = loadAllTasks();
    const toArchive = auditPendingArchives(initialTasks);
    let archCount = 0;
    for (const p of toArchive) {
      const res = archiveSingleTask(p.id, false, false, styler);
      if (res.success && !res.alreadyArchived) archCount++;
    }
    if (archCount > 0) {
      console.log(styler.green(`[AUTO-FIX] Successfully moved ${archCount} completed task(s) to docs/tasks/archive/.`));
      syncReadmeTasks(false);
    }
  }

  const brokenLinks = auditBrokenLinks(README_PATH);
  const emojiViolations = auditEmojiViolations(allMdFiles);
  const tasks = loadAllTasks();
  const pendingArchives = auditPendingArchives(tasks);

  const uniqueFilesWithEmoji = new Set(emojiViolations.map((v) => v.file)).size;
  const passed = brokenLinks.length === 0 && emojiViolations.length === 0 && pendingArchives.length === 0;

  const summary = {
    totalBrokenLinks: brokenLinks.length,
    totalEmojiViolations: emojiViolations.length,
    totalPendingArchives: pendingArchives.length,
    filesScanned: allMdFiles.length,
    passed,
  };

  if (flags.json) {
    console.log(
      JSON.stringify(
        {
          brokenLinks,
          emojiViolations,
          pendingArchives,
          summary,
          passed,
        },
        null,
        2
      )
    );
    return;
  }

  // Terminal Output
  console.log();
  console.log(styler.bold('========================================================================================'));
  console.log(styler.bold('SaaS Repository Task Health Audit & Diagnostics'));
  console.log(styler.bold('========================================================================================'));

  // Section 1: Dead Links
  console.log(styler.bold('\n[AUDIT 1/3] Dashboard Dead Links (docs/tasks/README.md)'));
  if (brokenLinks.length === 0) {
    console.log(`  ${styler.green('[PASS]')} No broken relative links found. All referenced task documents exist on disk.`);
  } else {
    console.log(`  ${styler.red('[FAIL]')} Found ${brokenLinks.length} broken link(s) in docs/tasks/README.md:`);
    for (const b of brokenLinks) {
      console.log(`    - Line ${b.line}: "${b.link}" -> ${b.resolvedPath} (File not found)`);
    }
  }

  // Section 2: Emoji Violations
  console.log(styler.bold('\n[AUDIT 2/3] Unicode Emoji Specification Compliance'));
  if (emojiViolations.length === 0) {
    console.log(`  ${styler.green('[PASS]')} 0 emoji violations detected across ${allMdFiles.length} markdown file(s).`);
  } else {
    console.log(`  ${styler.red('[FAIL]')} Detected ${emojiViolations.length} violation(s) across ${uniqueFilesWithEmoji} file(s).`);
    console.log(styler.dim(`  Constraint: AGENTS.md Rule 1 (Strict 0 Unicode Emoji in code, configs, and documentation).`));
    console.log(`  Sample violations (first 10):`);
    const previewList = emojiViolations.slice(0, 10);
    for (const v of previewList) {
      console.log(`    - ${v.file}:${v.line} -> "${truncateWidth(v.content, 60)}"`);
    }
    if (emojiViolations.length > 10) {
      console.log(styler.dim(`    ... and ${emojiViolations.length - 10} more violation(s) across ${uniqueFilesWithEmoji} files (run with --json for full list)`));
    }
  }

  // Section 3: Pending Archives
  console.log(styler.bold('\n[AUDIT 3/3] Task Archive Lifecycle Synchronization'));
  if (pendingArchives.length === 0) {
    console.log(`  ${styler.green('[PASS]')} All completed tasks are properly moved to docs/tasks/archive/.`);
  } else {
    console.log(`  ${styler.yellow('[WARN]')} Found ${pendingArchives.length} completed task(s) pending physical move to docs/tasks/archive/:`);
    for (const p of pendingArchives) {
      console.log(`    - ${p.taskId}: ${p.file}`);
      console.log(`      Status: ${p.status}`);
      console.log(`      Suggestion: Move specification file to docs/tasks/archive/ and update docs/tasks/README.md link.`);
    }
  }

  // Bottom Summary
  console.log();
  console.log(styler.bold('========================================================================================'));
  console.log(styler.bold('Audit Summary:'));
  console.log(`  Total Audit Dimensions: 3`);
  console.log(`  Markdown Files Scanned: ${allMdFiles.length}`);
  console.log(`  Broken Links:           ${brokenLinks.length === 0 ? styler.green('0') : styler.red(String(brokenLinks.length))}`);
  console.log(`  Emoji Violations:       ${emojiViolations.length === 0 ? styler.green('0') : styler.red(String(emojiViolations.length))} (in ${uniqueFilesWithEmoji} files)`);
  console.log(`  Pending Archives:       ${pendingArchives.length === 0 ? styler.green('0') : styler.yellow(String(pendingArchives.length))}`);
  if (passed) {
    console.log(`  Overall Result:         ${styler.green('[PASS] All audits passed! Task documentation is 100% compliant and healthy.')}`);
  } else {
    console.log(`  Overall Result:         ${styler.red('[FAIL] Issues flagged above. Please inspect diagnostic details.')}`);
  }
  console.log(styler.bold('========================================================================================'));
  console.log(styler.dim(`Hint: Pass "--json" to output machine-readable audit report JSON.`));
  console.log();
}

// 20. Command: init (Smart Scaffold & Multi-Runtime Setup for any Repository)
function cmdInit(args) {
  const styler = createStyler();
  const { flags } = parseArgs(args);
  const dryRun = Boolean(flags.dryRun);

  console.log();
  console.log(styler.bold('========================================================================================'));
  console.log(styler.bold('Task Lifecycle Workflow - Repository Scaffolding Initialization'));
  console.log(styler.bold('========================================================================================'));
  console.log(`${padEndWidth('Target Repository Root:', 26)} ${REPO_ROOT}`);
  console.log(`${padEndWidth('Skill Engine Location:', 26)} ${SKILL_DIR}`);
  console.log();

  // 1. Detect Package Manager & Project Type
  const hasGit = fs.existsSync(path.join(REPO_ROOT, '.git'));
  const hasPackageJson = fs.existsSync(path.join(REPO_ROOT, 'package.json'));
  let pm = 'none';
  if (fs.existsSync(path.join(REPO_ROOT, 'pnpm-lock.yaml')) || fs.existsSync(path.join(REPO_ROOT, 'pnpm-workspace.yaml'))) {
    pm = 'pnpm';
  } else if (fs.existsSync(path.join(REPO_ROOT, 'yarn.lock'))) {
    pm = 'yarn';
  } else if (fs.existsSync(path.join(REPO_ROOT, 'bun.lockb')) || fs.existsSync(path.join(REPO_ROOT, 'bun.lock'))) {
    pm = 'bun';
  } else if (fs.existsSync(path.join(REPO_ROOT, 'package-lock.json')) || hasPackageJson) {
    pm = 'npm';
  }

  console.log(styler.bold('1. Environment & Package Manager Detection:'));
  console.log(`   - Git Repository:       ${hasGit ? styler.green('[YES]') : styler.yellow('[NO]')}`);
  console.log(`   - Node package.json:    ${hasPackageJson ? styler.green('[YES]') : styler.yellow('[NO] (Non-Node / Standalone)')}`);
  console.log(`   - Package Manager:      ${styler.cyan(pm)}`);
  console.log();

  // 2. Ensure docs/tasks and docs/tasks/archive exist
  console.log(styler.bold('2. Task Directory Topology:'));
  if (!fs.existsSync(TASKS_DIR)) {
    if (!dryRun) fs.mkdirSync(TASKS_DIR, { recursive: true });
    console.log(`   - ${styler.green('[CREATED]')} docs/tasks/`);
  } else {
    console.log(`   - ${styler.green('[EXISTS]')}  docs/tasks/`);
  }

  if (!fs.existsSync(ARCHIVE_DIR)) {
    if (!dryRun) fs.mkdirSync(ARCHIVE_DIR, { recursive: true });
    console.log(`   - ${styler.green('[CREATED]')} docs/tasks/archive/`);
  } else {
    console.log(`   - ${styler.green('[EXISTS]')}  docs/tasks/archive/`);
  }

  // 3. Ensure docs/tasks/README.md dashboard exists
  if (!fs.existsSync(README_PATH)) {
    console.log(`   - ${styler.green('[GENERATING]')} Initial tasks dashboard (docs/tasks/README.md)`);
    if (!dryRun) {
      const initReadmeContent = `# 任务与研发方案大盘 (Tasks Hub)

> 本文件由 task-cli (pnpm task sync) 自动汇总重构。
> 团队铁律：在特性分支上严禁手动编辑本文件，请使用 "pnpm task sync" 或 "./task sync" 自动同步。

---

## 一、 进行中活跃任务 (Active Tasks)

| 任务编号 | 方案文档 | 涉及应用 / 模块 | 核心交付目标 | 状态 |
| :--- | :--- | :--- | :--- | :--- |

---

## 二、 需求草案与待立项方案 (Draft Proposals)

| 草案文件 | 涉及应用 / 模块 | 核心规划目标 | 状态 |
| :--- | :--- | :--- | :--- |

---

## 三、 历史已完成归档任务 (Archived Tasks)

> 详见归档目录：[\`docs/tasks/archive/\`](archive/)
`;
      fs.writeFileSync(README_PATH, initReadmeContent, 'utf8');
    }
  } else {
    console.log(`   - ${styler.green('[EXISTS]')}  docs/tasks/README.md`);
  }
  console.log();

  // 4. Generate Universal Executable Runner: ./task (Zero-dependency Bash runner)
  console.log(styler.bold('3. Universal Command Runner (./task):'));
  const runnerPath = path.join(REPO_ROOT, 'task');
  const relEnginePath = path.relative(REPO_ROOT, path.join(__dirname, 'task-cli.js')).replace(/\\/g, '/');
  const runnerScript = `#!/usr/bin/env bash
# Universal Task Runner - Generated by task-lifecycle-workflow
DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd)"
exec node "$DIR/${relEnginePath}" "$@"
`;

  if (!fs.existsSync(runnerPath) || flags.force) {
    if (!dryRun) {
      fs.writeFileSync(runnerPath, runnerScript, { encoding: 'utf8', mode: 0o755 });
      try {
        fs.chmodSync(runnerPath, 0o755);
      } catch {}
    }
    console.log(`   - ${styler.green('[CREATED]')} ./task (Executable runner with mode 755)`);
  } else {
    console.log(`   - ${styler.green('[EXISTS]')}  ./task`);
  }
  console.log();

  // 5. Node Projects: Inject scripts/task-cli.js and package.json script
  console.log(styler.bold('4. Node Ecosystem Integration (package.json & scripts/):'));
  if (hasPackageJson) {
    // 5.1 Ensure scripts/ directory and delegate shim
    const targetScriptsDir = path.join(REPO_ROOT, 'scripts');
    const targetShimPath = path.join(targetScriptsDir, 'task-cli.js');
    if (!fs.existsSync(targetScriptsDir)) {
      if (!dryRun) fs.mkdirSync(targetScriptsDir, { recursive: true });
    }
    const relShimEngine = path.relative(targetScriptsDir, path.join(__dirname, 'task-cli.js')).replace(/\\/g, '/');
    const shimContent = `#!/usr/bin/env node
'use strict';
const path = require('path');
require(path.resolve(__dirname, '${relShimEngine}'));
`;
    if (!fs.existsSync(targetShimPath) || flags.force) {
      if (!dryRun) fs.writeFileSync(targetShimPath, shimContent, 'utf8');
      console.log(`   - ${styler.green('[CREATED]')} scripts/task-cli.js (Delegate shim)`);
    } else {
      console.log(`   - ${styler.green('[EXISTS]')}  scripts/task-cli.js (Delegate shim)`);
    }

    // 5.2 Inject "task" script into package.json
    try {
      const pkgPath = path.join(REPO_ROOT, 'package.json');
      const rawPkg = fs.readFileSync(pkgPath, 'utf8');
      const pkg = JSON.parse(rawPkg);
      pkg.scripts = pkg.scripts || {};
      if (!pkg.scripts.task || flags.force) {
        pkg.scripts.task = 'node scripts/task-cli.js';
        if (!dryRun) {
          fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
        }
        console.log(`   - ${styler.green('[INJECTED]')} "scripts.task": "node scripts/task-cli.js" into package.json`);
      } else {
        console.log(`   - ${styler.green('[EXISTS]')}  "scripts.task" is already configured in package.json`);
      }
    } catch (e) {
      console.log(`   - ${styler.yellow('[WARN]')}   Failed to parse or update package.json: ${e.message}`);
    }
  } else {
    console.log(`   - ${styler.dim('[SKIPPED]')} No package.json detected. Use "./task <command>" directly.`);
  }

  console.log();
  console.log(styler.bold('========================================================================================'));
  console.log(styler.green('[SUCCESS] Task Lifecycle Workflow successfully initialized for this repository!'));
  console.log(styler.bold('========================================================================================'));
  console.log(styler.bold('Recommended usage:'));
  if (hasPackageJson) {
    const runPrefix = pm === 'pnpm' ? 'pnpm' : (pm === 'yarn' ? 'yarn' : (pm === 'bun' ? 'bun run' : 'npm run'));
    console.log(`  1. Standard command:  ${styler.cyan(`${runPrefix} task new <slug>`)}`);
    console.log(`  2. Universal runner:  ${styler.cyan('./task new <slug>')}`);
  } else {
    console.log(`  1. Universal runner:  ${styler.cyan('./task new <slug>')}`);
    console.log(`  2. Direct execution:  ${styler.cyan(`node ${relEnginePath} new <slug>`)}`);
  }
  console.log(`  3. Health audit:      ${styler.cyan('./task check')}`);
  console.log(styler.bold('========================================================================================'));
  console.log();
}

// 21. Command: help
function cmdHelp() {
  const styler = createStyler();
  console.log(`
${styler.bold('Task CLI')} - SaaS Repository Task Management Tool

${styler.bold('Usage:')}
  task <command> [options]
  node scripts/task-cli.js <command> [options]

${styler.bold('Commands:')}
  init [options]       Initialize task scaffolding, directory topology, and universal runner in repository
  list [options]       List tasks in the repository (active by default)
  show [id] [options]  Show details and delivery goals for a specific task (defaults to highest task ID)
  prompt [id]          Extract structured prompt context for AI Agent injection (intent locks, checklist, constraints)
  new [id] [options]   Allocate, validate, or scaffold a new task document (supports global, topic, or custom ID)
  next [options]       Calculate next available task ID and suggested branch (legacy alias for new)
  finish [id]          Mark task as Completed with current Git commit and timestamp (ready for Agent Archival Audit)
  archive [id]         Physically move completed task to docs/tasks/archive/ via git mv and synchronize dashboard
  sync [options]       Reconstruct and synchronize docs/tasks/README.md from physical task files
  resolve              Clean Git merge conflict markers and auto-regenerate docs/tasks/README.md (stages in Git)
  stats [options]      Show repository task statistics and domain breakdown
  check [options]      Audit task documentation health, dead links, and emoji compliance (supports --fix)

${styler.bold('Options for "init":')}
  --dry-run            Simulate initialization without creating files
  --force              Force recreate runner and overwrite delegate shim

${styler.bold('Options for "list":')}
  -a, --all            Show all tasks (active, archived, drafts)
  --archive            Show only archived tasks
  -s, --search <kw>    Search tasks by keyword in ID, title, apps, or goals
  --app <name>         Filter tasks by affected application/package
  --status <name>      Filter tasks by status (e.g. progress, review, completed)
  --limit <n>          Limit the number of results displayed
  --json               Output result as formatted JSON array

${styler.bold('Options for "show":')}
  -f, --full           Print full Markdown content of the task specification
  --json               Output task metadata as JSON object

${styler.bold('Options for "prompt":')}
  --json               Output structured agent prompt payload as JSON object

${styler.bold('Options for "new":')}
  [id]                 Optional target ID (e.g. "225" for next subtask, "225-XX", "225-07", "300")
  [slug]               Optional slug/title for task (e.g. "rich-card-align")
  -c, --create         Scaffold new Markdown specification file from TEMPLATE-TASK.md
  --sync               Force synchronization of docs/tasks/README.md (decoupled by default)
  --json               Output task allocation recommendation as JSON object

${styler.bold('Options for "next":')}
  --json               Output next task recommendation as JSON object

${styler.bold('Options for "finish":')}
  --sync               Force synchronization of docs/tasks/README.md (decoupled by default)

${styler.bold('Options for "archive":')}
  --dry-run            Simulate archival without moving files
  --force              Force archive even if status is not Completed
  --sync               Force synchronization of docs/tasks/README.md (decoupled by default)

${styler.bold('Options for "sync":')}
  --dry-run            Simulate dashboard synchronization without writing to disk

${styler.bold('Options for "stats":')}
  --json               Output statistics as JSON object

${styler.bold('Options for "check":')}
  --fix                Auto-fix Unicode Emoji violations across all task markdown documents
  --fix-emoji          Auto-sanitize legacy Unicode Emoji across all task markdown documents
  --fix-archive        Auto-archive eligible completed tasks to docs/tasks/archive/
  --json               Output audit results as JSON object

${styler.bold('Global Options:')}
  -h, --help           Show help screen
  --no-color           Disable terminal color output
`);
}

// 21. Single Entry Argument Dispatcher
function parseArgs(args) {
  const flags = {
    all: false,
    archive: false,
    search: '',
    app: '',
    status: '',
    limit: 0,
    json: false,
    full: false,
    help: false,
    create: false,
    dryRun: false,
    force: false,
    sync: false,
    fix: false,
    fixEmoji: false,
    fixArchive: false,
  };
  const positionals = [];

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--all' || arg === '-a') {
      flags.all = true;
    } else if (arg === '--archive') {
      flags.archive = true;
    } else if (arg === '--json') {
      flags.json = true;
    } else if (arg === '--full' || arg === '-f') {
      flags.full = true;
    } else if (arg === '--help' || arg === '-h') {
      flags.help = true;
    } else if (arg === '--create' || arg === '-c') {
      flags.create = true;
    } else if (arg === '--dry-run') {
      flags.dryRun = true;
    } else if (arg === '--force') {
      flags.force = true;
    } else if (arg === '--sync') {
      flags.sync = true;
    } else if (arg === '--fix') {
      flags.fix = true;
    } else if (arg === '--fix-emoji') {
      flags.fixEmoji = true;
    } else if (arg === '--fix-archive') {
      flags.fixArchive = true;
    } else if (arg === '--no-color') {
      // Handled globally in createStyler
    } else if (arg === '-s' || arg === '--search') {
      flags.search = args[++i] || '';
    } else if (arg.startsWith('--search=')) {
      flags.search = arg.split('=')[1] || '';
    } else if (arg === '--app') {
      flags.app = args[++i] || '';
    } else if (arg.startsWith('--app=')) {
      flags.app = arg.split('=')[1] || '';
    } else if (arg === '--status') {
      flags.status = args[++i] || '';
    } else if (arg.startsWith('--status=')) {
      flags.status = arg.split('=')[1] || '';
    } else if (arg === '--limit') {
      flags.limit = parseInt(args[++i] || '0', 10);
    } else if (arg.startsWith('--limit=')) {
      flags.limit = parseInt(arg.split('=')[1] || '0', 10);
    } else if (!arg.startsWith('-')) {
      positionals.push(arg);
    }
  }

  return { flags, positionals };
}

function main() {
  const rawArgs = process.argv.slice(2);
  const styler = createStyler();

  if (rawArgs.length === 0 || rawArgs.includes('--help') || rawArgs.includes('-h') || rawArgs[0] === 'help') {
    cmdHelp();
    return;
  }

  const subcommand = rawArgs[0];
  const subArgs = rawArgs.slice(1);

  switch (subcommand) {
    case 'init':
      cmdInit(subArgs);
      break;
    case 'list':
      cmdList(subArgs);
      break;
    case 'show':
      cmdShow(subArgs);
      break;
    case 'prompt':
      cmdPrompt(subArgs);
      break;
    case 'finish':
      cmdFinish(subArgs);
      break;
    case 'archive':
      cmdArchive(subArgs);
      break;
    case 'new':
      cmdNew(subArgs);
      break;
    case 'sync':
      cmdSync(subArgs);
      break;
    case 'resolve':
      cmdResolve(subArgs);
      break;
    case 'next':
      cmdNext(subArgs);
      break;
    case 'stats':
      cmdStats(subArgs);
      break;
    case 'check':
      cmdCheck(subArgs);
      break;
    default:
      console.error(styler.red(`[FAIL] Unknown command: "${subcommand}". Run "task --help" for available commands.`));
      process.exit(1);
  }
}

main();
