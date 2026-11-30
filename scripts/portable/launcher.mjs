#!/usr/bin/env node
/**
 * juya-news-card 便携版启动器
 *
 * 职责：
 *  1. 准备数据目录（data/，保存 API Key 等本机设置）
 *  2. 指定 Playwright 浏览器目录（browsers/）、Node 与 Next 的运行环境
 *  3. 启动内置的 Next.js standalone 服务（app/server.js）
 *  4. 等待服务就绪后自动打开默认浏览器
 *
 * 仅使用 Node 内置模块，不依赖任何 npm 包。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.join(ROOT, 'app');
const DATA_DIR = path.join(ROOT, 'data');
const BROWSERS_DIR = path.join(ROOT, 'browsers');
const BASE_PORT = Number(process.env.JUYA_PORT || 3921);
const NO_BROWSER = process.env.JUYA_NO_BROWSER === '1';

function log(message) {
  console.log(`[juya-news-card] ${message}`);
}

function canListen(port) {
  return new Promise(resolve => {
    const server = net.createServer();
    server.unref();
    server.once('error', () => resolve(false));
    server.listen(port, '127.0.0.1', () => {
      server.close(() => resolve(true));
    });
  });
}

async function pickPort(startPort) {
  for (let port = startPort; port < startPort + 10; port += 1) {
    if (await canListen(port)) return port;
  }
  return startPort;
}

function checkHealth(url) {
  return new Promise(resolve => {
    const request = http.get(`${url}/api/healthz`, response => {
      response.resume();
      resolve(response.statusCode === 200);
    });
    request.on('error', () => resolve(false));
    request.setTimeout(1500, () => {
      request.destroy();
      resolve(false);
    });
  });
}

async function waitForHealth(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await checkHealth(url)) return true;
    await new Promise(resolve => setTimeout(resolve, 400));
  }
  return false;
}

function openBrowser(url) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '""', url], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch (error) {
    log(`自动打开浏览器失败，请手动访问 ${url}`);
  }
}

function maybeOpenBrowser(url) {
  if (NO_BROWSER) {
    log('已跳过自动打开浏览器（JUYA_NO_BROWSER=1），请手动访问上面的网址。');
    return;
  }
  openBrowser(url);
}

async function main() {
  if (!fs.existsSync(path.join(APP_DIR, 'server.js'))) {
    console.error('[juya-news-card] 便携包不完整：缺少 app\\server.js，请重新解压完整的压缩包。');
    process.exit(1);
  }
  if (!fs.existsSync(path.join(BROWSERS_DIR, 'chromium_headless_shell-1200'))) {
    console.error('[juya-news-card] 便携包不完整：缺少 browsers 目录（PNG 渲染需要）。');
    process.exit(1);
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });

  // 已有一个实例在默认端口运行时，直接打开浏览器即可。
  const defaultUrl = `http://127.0.0.1:${BASE_PORT}`;
  if (await checkHealth(defaultUrl)) {
    log(`检测到服务已在运行：${defaultUrl}`);
    maybeOpenBrowser(defaultUrl);
    return;
  }

  const port = await pickPort(BASE_PORT);
  const url = `http://127.0.0.1:${port}`;

  process.env.NODE_ENV = 'production';
  process.env.PORT = String(port);
  process.env.HOSTNAME = '127.0.0.1';
  process.env.JUYA_DATA_DIR = DATA_DIR;
  process.env.PLAYWRIGHT_BROWSERS_PATH = BROWSERS_DIR;
  process.env.NEXT_TELEMETRY_DISABLED = '1';
  process.env.NO_UPDATE_NOTIFIER = '1';

  log('正在启动本地服务，首次启动大约需要 3~10 秒...');
  process.chdir(APP_DIR);
  await import(pathToFileURL(path.join(APP_DIR, 'server.js')).href);

  if (!(await waitForHealth(url, 90000))) {
    console.error('[juya-news-card] 服务启动超时。请检查是否有安全软件拦截，或换一个端口重试。');
    process.exit(1);
  }

  log(`服务已就绪：${url}`);
  log('浏览器将自动打开；若没有打开，请手动复制上面的网址访问。');
  log('保持此窗口开启即可使用；关闭此窗口（或按 Ctrl+C）将停止服务。');
  maybeOpenBrowser(url);
}

main().catch(error => {
  console.error('[juya-news-card] 启动失败：', error);
  process.exit(1);
});
