#!/usr/bin/env node
/**
 * 把已组装好的 ../免安装版/juya-news-card-portable 打包成 zip。
 *
 * 前置：先执行 `npm run portable`。
 * 产物：../免安装版/juya-news-card-portable-win64.zip
 *       可用环境变量 PORTABLE_OUT_DIR 覆盖输出目录。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_ROOT = process.env.PORTABLE_OUT_DIR
  ? path.resolve(process.env.PORTABLE_OUT_DIR)
  : path.join(ROOT, '..', '免安装版');
const PKG_NAME = 'juya-news-card-portable';
const PKG_DIR = path.join(OUT_ROOT, PKG_NAME);
const ZIP_DIR = OUT_ROOT;
const ZIP_PATH = path.join(ZIP_DIR, `${PKG_NAME}-win64.zip`);

function fail(message) {
  console.error(`[portable:zip] ERROR: ${message}`);
  process.exit(1);
}

function dirStats(dir) {
  let files = 0;
  let bytes = 0;
  const walk = current => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        files += 1;
        bytes += fs.statSync(full).size;
      }
    }
  };
  walk(dir);
  return { files, bytes };
}

function sha256(file) {
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(file, 'r');
  const buffer = Buffer.alloc(4 * 1024 * 1024);
  try {
    let bytesRead;
    while ((bytesRead = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) {
      hash.update(buffer.subarray(0, bytesRead));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest('hex');
}

function run(command, args) {
  return spawnSync(command, args, { stdio: 'inherit', windowsHide: true });
}

function zipWithPowerShell() {
  const script = `Compress-Archive -LiteralPath '${PKG_DIR}' -DestinationPath '${ZIP_PATH}' -CompressionLevel Optimal -Force`;
  return run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script]);
}

function zipWithTar() {
  return run('tar', ['-a', '-c', '-f', ZIP_PATH, '-C', path.dirname(PKG_DIR), PKG_NAME]);
}

async function main() {
  if (!fs.existsSync(path.join(PKG_DIR, '启动.bat'))) {
    fail(`未找到便携包目录 ${PKG_DIR}，请先执行 npm run portable`);
  }
  fs.mkdirSync(ZIP_DIR, { recursive: true });
  if (fs.existsSync(ZIP_PATH)) fs.rmSync(ZIP_PATH, { force: true });

  const source = dirStats(PKG_DIR);
  console.log(`[portable:zip] 源目录 ${source.files} 个文件 / ${(source.bytes / 1024 / 1024).toFixed(1)} MB`);
  console.log(`[portable:zip] 正在压缩 -> ${path.relative(ROOT, ZIP_PATH)} ...`);

  const startedAt = Date.now();
  let result = zipWithPowerShell();
  if (result.status !== 0) {
    console.warn('[portable:zip] Compress-Archive 失败，改用 tar 重试...');
    result = zipWithTar();
  }
  if (result.status !== 0 || !fs.existsSync(ZIP_PATH)) {
    fail('zip 创建失败');
  }

  const zipBytes = fs.statSync(ZIP_PATH).size;
  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log('[portable:zip] 完成 ✅');
  console.log(`  zip 路径：${ZIP_PATH}`);
  console.log(`  zip 大小：${(zipBytes / 1024 / 1024).toFixed(1)} MB（源 ${(source.bytes / 1024 / 1024).toFixed(1)} MB，压缩比 ${(zipBytes / source.bytes * 100).toFixed(1)}%）`);
  console.log(`  sha256：${sha256(ZIP_PATH)}`);
  console.log(`  耗时：${seconds}s`);
}

main().catch(error => {
  console.error('[portable:zip] 打包失败：', error);
  process.exit(1);
});
