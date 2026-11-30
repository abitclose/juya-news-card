#!/usr/bin/env node
/**
 * 组装 Windows「免安装便携版」一键包。
 *
 * 前置：先执行 `npm run build`（next.config.ts 已开启 output: 'standalone'）。
 * 产物：../免安装版/juya-news-card-portable/（与本「项目源码」文件夹同级）
 *       可用环境变量 PORTABLE_OUT_DIR 覆盖输出目录。
 *
 *   juya-news-card-portable/
 *     启动.bat            双击启动（内置 Node + 应用 + 浏览器）
 *     使用说明.txt
 *     THIRD-PARTY-NOTICES.txt  第三方组件许可说明（Node/Chromium/Playwright 等）
 *     launcher.mjs        启动器（设置数据目录/浏览器目录并拉起 standalone 服务）
 *     runtime/node.exe    当前 Node 运行时副本
 *     app/                .next/standalone + .next/static + public
 *     browsers/           Playwright chromium_headless_shell（渲染 PNG 用）
 *     data/               运行时生成（API Key 等本机设置）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sanitizePortablePaths } from './sanitize-portable-paths.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_ROOT = process.env.PORTABLE_OUT_DIR
  ? path.resolve(process.env.PORTABLE_OUT_DIR)
  : path.join(ROOT, '..', '免安装版');
const PKG_NAME = 'juya-news-card-portable';
const PKG_DIR = path.join(OUT_ROOT, PKG_NAME);

const STANDALONE_DIR = path.join(ROOT, '.next', 'standalone');
const STATIC_DIR = path.join(ROOT, '.next', 'static');
const PUBLIC_DIR = path.join(ROOT, 'public');
const BROWSERS_SRC = path.join(ROOT, '.playwright-browsers');
const TEMPLATE_DIR = path.join(ROOT, 'scripts', 'portable');
const HEADLESS_BROWSER_DIR = 'chromium_headless_shell-1200';

const APP_DIR = path.join(PKG_DIR, 'app');
const RUNTIME_DIR = path.join(PKG_DIR, 'runtime');
const BROWSERS_DST = path.join(PKG_DIR, 'browsers');
const DATA_DIR = path.join(PKG_DIR, 'data');

function fail(message) {
  console.error(`[portable] ERROR: ${message}`);
  process.exit(1);
}

function ensure(condition, message) {
  if (!condition) fail(message);
}

// 注意：Windows + Node 24.14 上 fs.cpSync 拷贝本项目的 .next/static 会直接崩溃
// （STATUS_STACK_BUFFER_OVERRUN / 0xC0000409），因此这里用显式递归实现，兼容符号链接。
function copyEntry(src, dst) {
  const stat = fs.lstatSync(src);
  if (stat.isSymbolicLink()) {
    const real = fs.realpathSync(src);
    if (fs.statSync(real).isDirectory()) {
      copyDir(real, dst);
    } else {
      fs.copyFileSync(real, dst);
    }
    return;
  }
  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
      copyEntry(path.join(src, entry.name), path.join(dst, entry.name));
    }
    return;
  }
  fs.copyFileSync(src, dst);
}

function copyDir(src, dst, filter) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    if (filter && !filter(from)) continue;
    copyEntry(from, to);
  }
}

function dirSize(dir) {
  if (!fs.existsSync(dir)) return { files: 0, bytes: 0 };
  let files = 0;
  let bytes = 0;
  const walk = current => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const stat = fs.statSync(full);
        files += 1;
        bytes += stat.size;
      }
    }
  };
  walk(dir);
  return { files, bytes };
}

function formatSize(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function readProjectApiKey() {
  const envFile = path.join(ROOT, '.env');
  if (!fs.existsSync(envFile)) return '';
  const match = fs
    .readFileSync(envFile, 'utf8')
    .match(/^\s*LLM_API_KEY\s*=\s*(.*)$/m);
  return match && match[1] ? match[1].trim().replace(/^["']|["']$/g, '') : '';
}

/** 安全检查：确保开发用的真实 API Key 没有被打进便携包。 */
function assertNoSecretLeak(apiKey) {
  if (!apiKey || apiKey.length < 8) return;
  const exts = new Set(['.js', '.mjs', '.cjs', '.json', '.map', '.env', '.txt', '.bat']);
  const skipDirs = new Set(['node_modules', 'browsers']);
  const offenders = [];

  const scan = current => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (skipDirs.has(entry.name)) continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        scan(full);
        continue;
      }
      if (!entry.isFile() || !exts.has(path.extname(entry.name).toLowerCase())) continue;
      const stat = fs.statSync(full);
      if (stat.size > 4 * 1024 * 1024) continue;
      const text = fs.readFileSync(full, 'utf8');
      if (text.includes(apiKey)) offenders.push(path.relative(PKG_DIR, full));
    }
  };
  scan(PKG_DIR);
  if (offenders.length > 0) {
    fail(`检测到真实 API Key 被打入便携包，已中止。涉及文件：\n  ${offenders.join('\n  ')}`);
  }
}

function writePortableEnv() {
  const content = [
    '# juya-news-card 便携版配置',
    '# 一般不需要修改：首次启动后在页面右上角「API Key」中填写即可。',
    '# 这里的空 LLM_API_KEY 表示「未配置」，程序会使用 data/settings.json 中保存的 Key。',
    '',
    'LLM_API_KEY=',
    'LLM_API_BASE_URL=https://api.deepseek.com/v1',
    'LLM_MODEL=deepseek-chat',
    '',
    '# 本机单机运行：允许本机页面直接调用本地 API（不暴露到局域网）',
    'ALLOW_UNAUTHENTICATED_WRITE=true',
    '',
    '# 浏览器 -> 本项目后端',
    'NEXT_PUBLIC_API_BASE_URL=/api',
    '',
    'MAX_INPUT_TEXT_CHARS=12000',
    'LLM_TIMEOUT_MS=120000',
    'LLM_MAX_RETRIES=0',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(APP_DIR, '.env'), content, 'utf8');
}

async function main() {
  console.log('[portable] 检查构建产物...');
  ensure(fs.existsSync(path.join(STANDALONE_DIR, 'server.js')), '缺少 .next/standalone/server.js，请先执行 npm run build');
  ensure(fs.existsSync(STATIC_DIR), '缺少 .next/static，请先执行 npm run build');
  ensure(fs.existsSync(path.join(BROWSERS_SRC, HEADLESS_BROWSER_DIR)), `缺少 Playwright 浏览器：${HEADLESS_BROWSER_DIR}`);
  ensure(fs.existsSync(path.join(TEMPLATE_DIR, 'launcher.mjs')), '缺少 scripts/portable/launcher.mjs');
  ensure(fs.existsSync(path.join(TEMPLATE_DIR, '启动.bat')), '缺少 scripts/portable/启动.bat');
  ensure(fs.existsSync(path.join(TEMPLATE_DIR, '使用说明.txt')), '缺少 scripts/portable/使用说明.txt');
  ensure(fs.existsSync(path.join(TEMPLATE_DIR, 'THIRD-PARTY-NOTICES.txt')), '缺少 scripts/portable/THIRD-PARTY-NOTICES.txt');

  console.log(`[portable] 清理输出目录：${path.relative(ROOT, PKG_DIR)}`);
  fs.rmSync(PKG_DIR, { recursive: true, force: true });
  fs.mkdirSync(APP_DIR, { recursive: true });
  fs.mkdirSync(RUNTIME_DIR, { recursive: true });
  fs.mkdirSync(BROWSERS_DST, { recursive: true });
  fs.mkdirSync(DATA_DIR, { recursive: true });

  console.log('[portable] 复制 standalone 应用...');
  copyDir(STANDALONE_DIR, APP_DIR, src => {
    const rel = path.relative(STANDALONE_DIR, src);
    if (!rel) return true;
    const segments = rel.split(path.sep);
    if (segments[0] === '.env') return false;
    if (segments[0] === 'data') return false;
    return true;
  });

  console.log('[portable] 复制 .next/static 与 public...');
  fs.mkdirSync(path.join(APP_DIR, '.next'), { recursive: true });
  copyDir(STATIC_DIR, path.join(APP_DIR, '.next', 'static'));
  if (fs.existsSync(PUBLIC_DIR)) {
    copyDir(PUBLIC_DIR, path.join(APP_DIR, 'public'));
  }

  console.log('[portable] 复制 Chromium 浏览器（headless shell）...');
  copyDir(path.join(BROWSERS_SRC, HEADLESS_BROWSER_DIR), path.join(BROWSERS_DST, HEADLESS_BROWSER_DIR));

  console.log('[portable] 复制 Node 运行时...');
  fs.copyFileSync(process.execPath, path.join(RUNTIME_DIR, 'node.exe'));

  console.log('[portable] 写入启动器、说明与默认配置...');
  fs.copyFileSync(path.join(TEMPLATE_DIR, 'launcher.mjs'), path.join(PKG_DIR, 'launcher.mjs'));
  fs.copyFileSync(path.join(TEMPLATE_DIR, '启动.bat'), path.join(PKG_DIR, '启动.bat'));
  fs.copyFileSync(path.join(TEMPLATE_DIR, '使用说明.txt'), path.join(PKG_DIR, '使用说明.txt'));
  fs.copyFileSync(path.join(TEMPLATE_DIR, 'THIRD-PARTY-NOTICES.txt'), path.join(PKG_DIR, 'THIRD-PARTY-NOTICES.txt'));
  writePortableEnv();

  console.log('[portable] 清理构建时嵌入的本机绝对路径...');
  sanitizePortablePaths(PKG_DIR);

  console.log('[portable] 安全检查：确认开发用 API Key 未被打入便携包...');
  assertNoSecretLeak(readProjectApiKey());

  const playwrightPkg = path.join(APP_DIR, 'node_modules', 'playwright', 'package.json');
  const playwrightVersion = fs.existsSync(playwrightPkg)
    ? JSON.parse(fs.readFileSync(playwrightPkg, 'utf8')).version
    : 'missing';
  ensure(fs.existsSync(path.join(APP_DIR, 'node_modules', 'playwright', 'index.js')), 'standalone 未包含 playwright，请检查 next.config.ts 的 serverExternalPackages');

  const rows = [
    ['app（应用+依赖）', dirSize(APP_DIR)],
    ['browsers（无头浏览器）', dirSize(BROWSERS_DST)],
    ['runtime（node.exe）', dirSize(RUNTIME_DIR)],
  ];
  const total = rows.reduce((acc, [, info]) => ({ files: acc.files + info.files, bytes: acc.bytes + info.bytes }), { files: 0, bytes: 0 });

  console.log('');
  console.log('[portable] 完成 ✅');
  console.log(`  输出目录：${PKG_DIR}`);
  console.log(`  Node 运行时：${process.version}（${path.basename(process.execPath)}）`);
  console.log(`  Playwright：${playwrightVersion}`);
  for (const [label, info] of rows) {
    console.log(`  ${label}: ${formatSize(info.bytes)} / ${info.files} 个文件`);
  }
  console.log(`  合计: ${formatSize(total.bytes)} / ${total.files} 个文件`);
  console.log('');
  console.log('  下一步：双击 启动.bat 验证，或运行 node scripts/zip-portable.mjs 生成 zip。');
}

main().catch(error => {
  console.error('[portable] 组装失败：', error);
  process.exit(1);
});
