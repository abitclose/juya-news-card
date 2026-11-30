import fs from 'node:fs';
import path from 'node:path';

export interface PersistedLlmSettings {
  llmApiKey?: string;
  llmBaseUrl?: string;
  llmModel?: string;
  updatedAt?: string;
}

const DATA_DIR_ENV = 'JUYA_DATA_DIR';
const SETTINGS_FILENAME = 'settings.json';

let cache: PersistedLlmSettings | null = null;
let cachedFile = '';

function cleanString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function sanitizeSettings(raw: unknown): PersistedLlmSettings {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const result: PersistedLlmSettings = {};
  const apiKey = cleanString(source.llmApiKey);
  const baseUrl = cleanString(source.llmBaseUrl);
  const model = cleanString(source.llmModel);
  const updatedAt = cleanString(source.updatedAt);
  if (apiKey) result.llmApiKey = apiKey;
  if (baseUrl) result.llmBaseUrl = baseUrl;
  if (model) result.llmModel = model;
  if (updatedAt) result.updatedAt = updatedAt;
  return result;
}

export function resolveSettingsDir(): string {
  const override = String(process.env[DATA_DIR_ENV] || '').trim();
  if (override) return path.resolve(override);
  return path.join(process.cwd(), 'data');
}

export function resolveSettingsFile(): string {
  return path.join(resolveSettingsDir(), SETTINGS_FILENAME);
}

export function readPersistedSettings(): PersistedLlmSettings {
  const file = resolveSettingsFile();
  if (cache && cachedFile === file) return cache;

  cachedFile = file;
  try {
    const raw = fs.readFileSync(file, 'utf8');
    cache = sanitizeSettings(JSON.parse(raw));
  } catch {
    // Missing or unreadable settings file: fall back to environment defaults.
    cache = {};
  }
  return cache;
}

export function writePersistedSettings(next: PersistedLlmSettings): PersistedLlmSettings {
  const dir = resolveSettingsDir();
  const file = resolveSettingsFile();
  const payload = sanitizeSettings({
    ...next,
    updatedAt: new Date().toISOString(),
  });

  fs.mkdirSync(dir, { recursive: true });
  const tmpFile = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpFile, file);

  cache = payload;
  cachedFile = file;
  return payload;
}

export function maskApiKey(key: string): string {
  const trimmed = String(key || '').trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return `${trimmed.slice(0, 2)}...${trimmed.slice(-2)}`;
  return `${trimmed.slice(0, 3)}...${trimmed.slice(-4)}`;
}
