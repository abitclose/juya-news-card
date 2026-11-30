#!/usr/bin/env node
/**
 * 清理便携包中构建时嵌入的本机绝对路径。
 *
 * Next.js 的构建产物（server.js / required-server-files.json / *client-reference-manifest.js /
 * 部分 server chunk）会把构建机的项目绝对路径写进 JS/JSON 文本里。该脚本读取
 * app/.next/required-server-files.json 的 appDir，把包内所有出现该路径的地方替换为
 * 一个通用占位路径（默认 C:\juya-news-card-portable），并删除 Chromium 运行产生的
 * debug.log 等日志（其中可能包含本机用户名路径）。
 *
 * 用法：
 *   node scripts/sanitize-portable-paths.mjs [pkgDir] [--placeholder C:\juya-news-card-portable]
 *   pkgDir 省略时默认 ../免安装版/juya-news-card-portable（相对本脚本所在仓库）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_PKG = path.join(ROOT, '..', '免安装版', 'juya-news-card-portable');
const DEFAULT_PLACEHOLDER = 'C:\\juya-news-card-portable';
const MAX_TEXT_FILE_BYTES = 20 * 1024 * 1024;

/** 以 latin1 视角做字节级替换，避免 UTF-8 解码/再编码破坏文件。pairs = [needle, replacement][]。 */
function byteReplace(file, pairs) {
  const buf = fs.readFileSync(file);
  let text = buf.toString('latin1');
  let changed = 0;
  for (const [needle, replacement] of pairs) {
    if (!needle) continue;
    const count = text.split(needle).length - 1;
    if (count > 0) {
      text = text.split(needle).join(replacement);
      changed += count;
    }
  }
  if (changed > 0) fs.writeFileSync(file, Buffer.from(text, 'latin1'));
  return changed;
}

/** 递归遍历目录下的文本候选文件。 */
function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile()) yield full;
  }
}

export function sanitizePortablePaths(pkgDir = DEFAULT_PKG, placeholder = DEFAULT_PLACEHOLDER) {
  const appDir = path.join(pkgDir, 'app');
  const requiredServerFiles = path.join(appDir, '.next', 'required-server-files.json');
  if (!fs.existsSync(requiredServerFiles)) {
    throw new Error(`缺少 ${requiredServerFiles}，无法确定构建路径`);
  }
  const serverFiles = JSON.parse(fs.readFileSync(requiredServerFiles, 'utf8'));
  const buildRoot = serverFiles.appDir || serverFiles.relativeAppDir;
  if (!buildRoot) throw new Error('required-server-files.json 中没有 appDir');

  // 两种出现形式：原样（单反斜杠）与 JSON/JS 字符串中的转义形式（反斜杠加倍）。
  // 必须成对替换「原样→原样、转义→转义」，否则会把 JSON 的转义序列写坏。
  const escapePath = (value) => JSON.stringify(value).slice(1, -1);
  const latin1 = (value) => Buffer.from(value, 'utf8').toString('latin1');
  const pairs = [
    [latin1(buildRoot), latin1(placeholder)],
    [latin1(escapePath(buildRoot)), latin1(escapePath(placeholder))],
  ];

  let filesChanged = 0;
  let occurrences = 0;
  for (const file of walk(appDir)) {
    const stat = fs.statSync(file);
    if (stat.size === 0 || stat.size > MAX_TEXT_FILE_BYTES) continue;
    const changed = byteReplace(file, pairs);
    if (changed > 0) {
      filesChanged += 1;
      occurrences += changed;
    }
  }

  // 校验：替换后 required-server-files.json 必须仍是合法 JSON（防止转义被破坏）。
  try {
    JSON.parse(fs.readFileSync(requiredServerFiles, 'utf8'));
  } catch (err) {
    throw new Error(`替换后 ${requiredServerFiles} 不是合法 JSON：${err instanceof Error ? err.message : String(err)}`);
  }

  // 删除浏览器运行日志（Chromium 的 debug.log 可能包含用户名路径）。
  let removedLogs = 0;
  const browsersDir = path.join(pkgDir, 'browsers');
  if (fs.existsSync(browsersDir)) {
    for (const file of walk(browsersDir)) {
      if (path.basename(file).toLowerCase() === 'debug.log') {
        fs.rmSync(file, { force: true });
        removedLogs += 1;
      }
    }
  }

  console.log(`[sanitize] buildRoot = ${buildRoot}`);
  console.log(`[sanitize] 替换为 placeholder = ${placeholder}`);
  console.log(`[sanitize] 修改文件 ${filesChanged} 个 / 替换 ${occurrences} 处 / 删除日志 ${removedLogs} 个`);
  return { buildRoot, placeholder, filesChanged, occurrences, removedLogs };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  let pkgDir = DEFAULT_PKG;
  let placeholder = DEFAULT_PLACEHOLDER;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--placeholder') {
      placeholder = args[i + 1];
      i += 1;
    } else if (!args[i].startsWith('--')) {
      pkgDir = path.resolve(args[i]);
    }
  }
  try {
    sanitizePortablePaths(pkgDir, placeholder);
    process.exit(0);
  } catch (err) {
    console.error(`[sanitize] 失败：${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
