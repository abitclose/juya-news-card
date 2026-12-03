import OpenAI from 'openai';
import { chromium } from 'playwright';
import { TEMPLATES } from '../src/templates';
import type { GeneratedContent } from '../src/types';
import { parseJsonToContent, parseMarkdownToContent } from '../src/utils/markdown-content';
import { sanitizeDescHtml } from '../src/utils/desc-format';
import { DEFAULT_SYSTEM_PROMPT } from '../src/services/llm-prompt';
import {
  CANVAS_PRESETS,
  type CanvasPresetId,
  type CardRenderOptions,
  resolveCardRenderOptions,
} from '../src/utils/canvas-presets';
import { generateHtmlFromReactComponent } from './ssr-helper';
import { maskApiKey, readPersistedSettings, writePersistedSettings } from './app-settings';

type Json = Record<string, unknown>;

type RenderCard = { title: string; desc: string; icon: string };

export type RenderRequestBody = {
  templateId: string;
  mainTitle: string;
  cards: RenderCard[];
  dpr?: 1 | 2;
  renderOptions?: CardRenderOptions;
};

function readEnv(name: string): string {
  return String(process.env[name] || '').trim();
}

function parseIntEnv(name: string, fallback: number, min: number, max: number): number {
  const raw = readEnv(name);
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < min || n > max) return fallback;
  return n;
}

function parseNumberEnv(name: string, fallback: number, min: number, max: number): number {
  const raw = readEnv(name);
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min || n > max) return fallback;
  return n;
}

function parseBoolEnv(name: string, fallback: boolean): boolean {
  const raw = readEnv(name).toLowerCase();
  if (!raw) return fallback;
  if (['1', 'true', 'yes', 'on'].includes(raw)) return true;
  if (['0', 'false', 'no', 'off'].includes(raw)) return false;
  return fallback;
}

function parseCsvEnv(name: string): string[] {
  const raw = readEnv(name);
  if (!raw) return [];
  return raw.split(',').map(x => x.trim()).filter(Boolean);
}

const ENV_LLM_API_KEY = readEnv('LLM_API_KEY');
const ENV_LLM_API_BASE_URL = readEnv('LLM_API_BASE_URL');
const ENV_LLM_MODEL = readEnv('LLM_MODEL') || 'gpt-4o-mini';
const LLM_TIMEOUT_MS_DEFAULT = parseIntEnv('LLM_TIMEOUT_MS', 120_000, 1000, 300_000);
const LLM_MAX_RETRIES_DEFAULT = parseIntEnv('LLM_MAX_RETRIES', 0, 0, 10);
const LLM_TEMPERATURE_DEFAULT = parseNumberEnv('LLM_TEMPERATURE', 0.7, 0, 2);
const LLM_TOP_P_DEFAULT = parseNumberEnv('LLM_TOP_P', 1, 0, 1);
const ALLOW_CLIENT_LLM_SETTINGS = parseBoolEnv('ALLOW_CLIENT_LLM_SETTINGS', false);
const LLM_MAX_TOKENS_CAP = parseIntEnv('LLM_MAX_TOKENS_CAP', 4096, 0, 200000);
const LLM_MAX_TOKENS_DEFAULT = parseIntEnv('LLM_MAX_TOKENS_DEFAULT', 0, 0, LLM_MAX_TOKENS_CAP);
const LLM_ALLOWED_MODELS = (() => {
  const values = parseCsvEnv('LLM_ALLOWED_MODELS');
  if (!values.includes(ENV_LLM_MODEL)) values.unshift(ENV_LLM_MODEL);
  return values;
})();
const ALLOW_UNAUTHENTICATED_WRITE = parseBoolEnv('ALLOW_UNAUTHENTICATED_WRITE', process.env.NODE_ENV !== 'production');
const API_BEARER_TOKEN = readEnv('API_BEARER_TOKEN');
const MAX_INPUT_TEXT_CHARS = parseIntEnv('MAX_INPUT_TEXT_CHARS', 12000, 100, 100000);

export type LlmApiKeySource = 'settings' | 'env' | 'none';

export type LlmRuntimeConfig = {
  apiKey: string;
  baseURL: string;
  model: string;
  apiKeySource: LlmApiKeySource;
};

/**
 * Resolves the LLM runtime configuration on every call.
 *
 * Priority: settings.json (written from the in-app "API Key" dialog) > .env / process env.
 * Because it is resolved per request, a key saved from the UI takes effect immediately
 * without restarting the server.
 */
export function resolveLlmRuntimeConfig(): LlmRuntimeConfig {
  const persisted = readPersistedSettings();
  const apiKey = (persisted.llmApiKey || ENV_LLM_API_KEY).trim();
  const baseURL = (persisted.llmBaseUrl || ENV_LLM_API_BASE_URL).trim();
  const model = (persisted.llmModel || ENV_LLM_MODEL).trim() || ENV_LLM_MODEL;
  const apiKeySource: LlmApiKeySource = persisted.llmApiKey
    ? 'settings'
    : ENV_LLM_API_KEY
      ? 'env'
      : 'none';
  return { apiKey, baseURL, model, apiKeySource };
}

function normalizeIcon(value: string, fallback = 'article'): string {
  const token = String(value || '').trim().toLowerCase().replaceAll('-', '_');
  return /^[a-z0-9_,\s]{2,150}$/i.test(token) ? token : fallback;
}

function extractLlmText(response: unknown): string {
  if (!response || typeof response !== 'object') return '';
  const data = response as Json;
  const choices = Array.isArray(data.choices) ? data.choices : [];
  const first = choices[0];
  if (!first || typeof first !== 'object') return '';

  const message = (first as Json).message;
  if (message && typeof message === 'object') {
    const content = (message as Json).content;
    if (typeof content === 'string') return content.trim();
    if (Array.isArray(content)) {
      const text = content
        .map(item => {
          if (typeof item === 'string') return item;
          if (!item || typeof item !== 'object') return '';
          return String((item as Json).text || '');
        })
        .join('\n')
        .trim();
      if (text) return text;
    }
  }

  const rawText = (first as Json).text;
  return typeof rawText === 'string' ? rawText.trim() : '';
}

function parseBearerToken(authHeader: string | null): string {
  const header = String(authHeader || '').trim();
  if (!header.toLowerCase().startsWith('bearer ')) return '';
  return header.slice(7).trim();
}

function isWriteAllowed(authHeader: string | null): boolean {
  if (ALLOW_UNAUTHENTICATED_WRITE) return true;
  if (!API_BEARER_TOKEN) return false;
  return parseBearerToken(authHeader) === API_BEARER_TOKEN;
}

export function buildPublicConfig(): Json {
  const llm = resolveLlmRuntimeConfig();
  return {
    llm: {
      allowClientLlmSettings: ALLOW_CLIENT_LLM_SETTINGS,
      model: llm.model,
      temperature: LLM_TEMPERATURE_DEFAULT,
      topP: LLM_TOP_P_DEFAULT,
      maxTokens: LLM_MAX_TOKENS_DEFAULT,
      timeoutMs: LLM_TIMEOUT_MS_DEFAULT,
      maxRetries: LLM_MAX_RETRIES_DEFAULT,
      baseURL: llm.baseURL,
      allowedModels: [...LLM_ALLOWED_MODELS],
      apiKeyConfigured: Boolean(llm.apiKey),
      apiKeyMasked: maskApiKey(llm.apiKey),
      apiKeySource: llm.apiKeySource,
    },
  };
}

export function buildThemesPayload(): Json {
  const themes = Object.values(TEMPLATES)
    .filter(t => t.ssrReady)
    .map(t => ({
      id: t.id,
      name: t.name,
      downloadable: t.downloadable !== false,
      ssrReady: t.ssrReady === true,
    }));
  return { themes };
}

export function healthPayload(): Json {
  return {
    status: 'ok',
    service: 'juya-news-card-next',
    now: new Date().toISOString(),
  };
}

export async function generateContent(inputTextRaw: unknown, authHeader: string | null): Promise<GeneratedContent> {
  if (!isWriteAllowed(authHeader)) {
    throw new Error('未授权');
  }
  const llm = resolveLlmRuntimeConfig();
  if (!llm.apiKey) {
    throw new Error('服务端未配置 LLM API 密钥。请在页面右上角「API 密钥」中填写并保存。');
  }

  const inputText = String(inputTextRaw || '').trim();
  if (!inputText) throw new Error('缺少输入文本（inputText）');
  if (inputText.length > MAX_INPUT_TEXT_CHARS) {
    throw new Error(`输入文本过长（超过 ${MAX_INPUT_TEXT_CHARS} 个字符）`);
  }

  const client = new OpenAI({
    apiKey: llm.apiKey,
    baseURL: llm.baseURL || undefined,
    timeout: LLM_TIMEOUT_MS_DEFAULT,
    maxRetries: LLM_MAX_RETRIES_DEFAULT,
  });

  let response: unknown;
  try {
    response = await client.chat.completions.create({
      model: llm.model,
      temperature: LLM_TEMPERATURE_DEFAULT,
      top_p: LLM_TOP_P_DEFAULT,
      ...(LLM_MAX_TOKENS_DEFAULT > 0 ? { max_tokens: LLM_MAX_TOKENS_DEFAULT } : {}),
      messages: [
        { role: 'system', content: DEFAULT_SYSTEM_PROMPT },
        { role: 'user', content: inputText },
      ],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `LLM 上游请求失败：${message}。` +
      `baseURL=${llm.baseURL || 'default'} model=${llm.model}`,
    );
  }

  const rawText = extractLlmText(response);
  const content = parseMarkdownToContent(rawText) || parseJsonToContent(rawText);
  if (!content) {
    throw new Error('LLM 返回了无法解析的数据格式');
  }
  return content;
}

export type UpdateLlmSettingsInput = {
  llmApiKey?: string;
  llmBaseUrl?: string;
  llmModel?: string;
};

type CredentialCheckResult = { ok: true } | { ok: false; message: string; status?: number };

async function validateLlmCredentials(apiKey: string, baseUrl: string): Promise<CredentialCheckResult> {
  const timeoutMs = Math.min(LLM_TIMEOUT_MS_DEFAULT, 30_000);
  const endpoint = `${(baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '')}/models`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: controller.signal,
    });
    if (response.ok) return { ok: true };

    let detail = '';
    try {
      detail = (await response.text()).slice(0, 300);
    } catch {
      // ignore body read errors
    }
    return {
      ok: false,
      status: response.status,
      message: `HTTP ${response.status}${detail ? `: ${detail}` : ''}`,
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { ok: false, message: `验证请求超时（${timeoutMs}ms）` };
    }
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, message };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Validates the credentials against `${baseURL}/models` (no tokens are consumed,
 * just an authenticated list request) and, on success, persists them to data/settings.json.
 * The next generation request picks the new values up immediately.
 */
export async function updateLlmSettings(input: UpdateLlmSettingsInput, authHeader: string | null): Promise<void> {
  if (!isWriteAllowed(authHeader)) {
    throw new Error('未授权');
  }

  const hasKey = input.llmApiKey !== undefined;
  const hasBase = input.llmBaseUrl !== undefined;
  const hasModel = input.llmModel !== undefined;
  if (!hasKey && !hasBase && !hasModel) {
    throw new Error('没有需要保存的改动');
  }

  const current = resolveLlmRuntimeConfig();
  const nextKey = hasKey ? String(input.llmApiKey || '').trim() : current.apiKey;
  if (!nextKey) throw new Error('API Key 不能为空');
  const nextBase = hasBase ? String(input.llmBaseUrl || '').trim() : current.baseURL;
  if (nextBase && !/^https?:\/\//i.test(nextBase)) {
    throw new Error('API 地址必须以 http:// 或 https:// 开头');
  }
  const nextModel = hasModel ? String(input.llmModel || '').trim() : current.model;
  if (!nextModel) throw new Error('模型名称不能为空');

  const validation = await validateLlmCredentials(nextKey, nextBase);
  if (!validation.ok) {
    const suffix = validation.status === 401 || validation.status === 403 ? '（API Key 无效或无权限）' : '';
    throw new Error(`API Key 校验失败${suffix}：${validation.message}`);
  }

  const persisted = readPersistedSettings();
  writePersistedSettings({
    ...persisted,
    llmApiKey: nextKey,
    llmBaseUrl: nextBase,
    llmModel: nextModel,
  });
}

function parseRenderOptions(raw: unknown): CardRenderOptions | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }

  const obj = raw as Json;
  const parsed: CardRenderOptions = {};

  if (
    typeof obj.presetId === 'string' &&
    Object.prototype.hasOwnProperty.call(CANVAS_PRESETS, obj.presetId)
  ) {
    parsed.presetId = obj.presetId as CanvasPresetId;
  }

  if (
    obj.iconMode === 'icon' ||
    obj.iconMode === 'number-pad' ||
    obj.iconMode === 'number'
  ) {
    parsed.iconMode = obj.iconMode;
  }

  if (obj.mobileFrameMode === 'full-bleed' || obj.mobileFrameMode === 'framed') {
    parsed.mobileFrameMode = obj.mobileFrameMode;
  }

  if (typeof obj.showMainTitle === 'boolean') {
    parsed.showMainTitle = obj.showMainTitle;
  }

  if (typeof obj.showPageBadge === 'boolean') {
    parsed.showPageBadge = obj.showPageBadge;
  }

  if (
    typeof obj.cardNumberStart === 'number' &&
    Number.isInteger(obj.cardNumberStart) &&
    obj.cardNumberStart >= 1
  ) {
    parsed.cardNumberStart = obj.cardNumberStart;
  }

  if (
    typeof obj.pageIndex === 'number' &&
    Number.isInteger(obj.pageIndex) &&
    obj.pageIndex >= 1
  ) {
    parsed.pageIndex = obj.pageIndex;
  }

  if (
    typeof obj.pageTotal === 'number' &&
    Number.isInteger(obj.pageTotal) &&
    obj.pageTotal >= 1
  ) {
    parsed.pageTotal = obj.pageTotal;
  }

  if (obj.slideKind === 'card' || obj.slideKind === 'cover') {
    parsed.slideKind = obj.slideKind;
  }

  return Object.keys(parsed).length > 0 ? parsed : undefined;
}

function parseRenderRequest(body: Json): RenderRequestBody {
  const cardsRaw = Array.isArray(body.cards) ? body.cards : [];
  const renderOptions = parseRenderOptions(body.renderOptions);
  return {
    templateId: String(body.templateId || '').trim(),
    mainTitle: String(body.mainTitle || '').trim(),
    cards: cardsRaw.map(item => {
      const card = (item || {}) as Json;
      return {
        title: String(card.title || '').trim(),
        desc: sanitizeDescHtml(String(card.desc || '').trim()),
        icon: normalizeIcon(String(card.icon || '').trim()),
      };
    }),
    dpr: body.dpr === 2 ? 2 : 1,
    ...(renderOptions ? { renderOptions } : {}),
  };
}

function validateRenderRequest(req: RenderRequestBody): string | null {
  if (!req.templateId) return '缺少模板 ID（templateId）';
  if (!TEMPLATES[req.templateId]) return `未知模板 ID：${req.templateId}`;
  if (!TEMPLATES[req.templateId]?.ssrReady) return `模板不支持服务端渲染：${req.templateId}`;
  if (!req.mainTitle) return '缺少主标题（mainTitle）';
  if (!Array.isArray(req.cards) || req.cards.length < 1 || req.cards.length > 8) {
    return 'cards 必须是长度为 1~8 的数组';
  }
  for (const [idx, c] of req.cards.entries()) {
    if (!c.title) return `cards[${idx}].title 不能为空`;
    if (!c.desc) return `cards[${idx}].desc 不能为空`;
    if (!c.icon) return `cards[${idx}].icon 不能为空`;
  }
  return null;
}

export async function renderPng(body: Json, authHeader: string | null): Promise<Buffer> {
  if (!isWriteAllowed(authHeader)) {
    throw new Error('未授权');
  }

  const req = parseRenderRequest(body);
  const validationError = validateRenderRequest(req);
  if (validationError) {
    throw new Error(validationError);
  }

  const resolvedRenderOptions = resolveCardRenderOptions(req.renderOptions);
  const { width: viewportWidth, height: viewportHeight } = resolvedRenderOptions.preset;

  const html = generateHtmlFromReactComponent(
    {
      mainTitle: req.mainTitle,
      cards: req.cards.map(card => ({ ...card })),
    },
    req.templateId,
    req.renderOptions ? { renderOptions: req.renderOptions } : undefined,
  );

  const browser = await chromium.launch({
    headless: true,
    args: [
      ...(parseBoolEnv('CHROMIUM_NO_SANDBOX', false) ? ['--no-sandbox', '--disable-setuid-sandbox'] : []),
      ...(parseBoolEnv('CHROMIUM_DISABLE_DEV_SHM', true) ? ['--disable-dev-shm-usage'] : []),
      ...(parseBoolEnv('CHROMIUM_DISABLE_GPU', true) ? ['--disable-gpu'] : []),
    ],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: viewportWidth, height: viewportHeight },
      deviceScaleFactor: req.dpr === 2 ? 2 : 1,
    });
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: 'load', timeout: 12_000 });
    await page.evaluate(async () => {
      const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
      if (fonts) {
        await fonts.ready;
      }
    });
    await page.waitForTimeout(180);
    const png = await page.screenshot({
      type: 'png',
      clip: { x: 0, y: 0, width: viewportWidth, height: viewportHeight },
    });
    await context.close();
    return Buffer.from(png);
  } finally {
    await browser.close();
  }
}
