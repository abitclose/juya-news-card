import {
  isCrossOriginApiAllowed,
  resolveBearerToken,
  resolveEndpoint,
} from '../utils/request-security';
import { readPublicEnv } from '../utils/runtime-env';

export type LlmApiKeySource = 'settings' | 'env' | 'none';

export interface BackendLlmRuntimeConfig {
  allowClientLlmSettings: boolean;
  model: string;
  temperature: number;
  topP: number;
  maxTokens: number;
  timeoutMs: number;
  maxRetries: number;
  baseURL: string;
  allowedModels: string[];
  apiKeyConfigured: boolean;
  apiKeyMasked: string;
  apiKeySource: LlmApiKeySource;
}

export interface UpdateBackendLlmSettingsInput {
  llmApiKey?: string;
  llmBaseUrl?: string;
  llmModel?: string;
}

function toFiniteNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return parsed;
}

function toBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  return fallback;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map(item => String(item || '').trim()).filter(Boolean);
}

function toStringValue(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim();
}

function getApiBearerToken(): string {
  return readPublicEnv('VITE_API_BEARER_TOKEN');
}

async function parseErrorMessage(response: Response): Promise<string> {
  const contentType = (response.headers.get('content-type') || '').toLowerCase();

  if (contentType.includes('application/json')) {
    try {
      const body = await response.json() as { message?: string; error?: string };
      if (body?.message) return body.message;
      if (body?.error) return body.error;
    } catch {
      return `HTTP ${response.status}`;
    }
  }

  try {
    const text = (await response.text()).trim();
    return text || `HTTP ${response.status}`;
  } catch {
    return `HTTP ${response.status}`;
  }
}

function parseLlmRuntimeConfig(llm: Record<string, unknown>): BackendLlmRuntimeConfig {
  const rawSource = toStringValue(llm.apiKeySource, 'none');
  const apiKeySource: LlmApiKeySource = rawSource === 'settings' || rawSource === 'env' ? rawSource : 'none';

  return {
    allowClientLlmSettings: toBoolean(llm.allowClientLlmSettings, false),
    model: toStringValue(llm.model, ''),
    temperature: toFiniteNumber(llm.temperature, 0.7),
    topP: toFiniteNumber(llm.topP, 1),
    maxTokens: Math.max(0, Math.round(toFiniteNumber(llm.maxTokens, 0))),
    timeoutMs: Math.max(1000, Math.round(toFiniteNumber(llm.timeoutMs, 60000))),
    maxRetries: Math.max(0, Math.round(toFiniteNumber(llm.maxRetries, 0))),
    baseURL: toStringValue(llm.baseURL, ''),
    allowedModels: toStringArray(llm.allowedModels),
    apiKeyConfigured: toBoolean(llm.apiKeyConfigured, false),
    apiKeyMasked: toStringValue(llm.apiKeyMasked, ''),
    apiKeySource,
  };
}

export async function fetchBackendLlmRuntimeConfig(configuredBaseUrl?: string): Promise<BackendLlmRuntimeConfig> {
  const primary = resolveEndpoint({
    configuredBaseUrl: configuredBaseUrl?.trim(),
    fallbackBaseUrl: '/api',
    actionPath: '/config',
    allowCrossOriginApi: isCrossOriginApiAllowed(),
  });
  const fallback = resolveEndpoint({
    configuredBaseUrl: '/api',
    fallbackBaseUrl: '/api',
    actionPath: '/config',
    allowCrossOriginApi: true,
  });

  const doRequest = async (target: { endpoint: string; sameOrigin: boolean }) => {
    const headers: Record<string, string> = {};
    const token = resolveBearerToken(getApiBearerToken(), target.sameOrigin);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return fetch(target.endpoint, {
      method: 'GET',
      headers,
    });
  };

  let response: Response;
  try {
    response = await doRequest(primary);
  } catch (error) {
    const canFallback = Boolean(configuredBaseUrl?.trim()) && primary.endpoint !== fallback.endpoint;
    const isNetworkError = error instanceof TypeError;
    if (!canFallback || !isNetworkError) {
      throw error;
    }
    response = await doRequest(fallback);
  }

  if (!response.ok) {
    const message = await parseErrorMessage(response);
    throw new Error(`获取后端配置失败（HTTP ${response.status}）：${message}`);
  }

  const payload = await response.json() as { llm?: Record<string, unknown> };
  return parseLlmRuntimeConfig(payload?.llm ?? {});
}

/**
 * Saves LLM credentials (API key / base URL / model) through `POST /api/settings`.
 * The backend validates the key against `${baseURL}/models` before persisting it to
 * data/settings.json, so the next Generate request works without a restart.
 */
export async function updateBackendLlmSettings(
  input: UpdateBackendLlmSettingsInput,
  configuredBaseUrl?: string
): Promise<BackendLlmRuntimeConfig> {
  const primary = resolveEndpoint({
    configuredBaseUrl: configuredBaseUrl?.trim(),
    fallbackBaseUrl: '/api',
    actionPath: '/settings',
    allowCrossOriginApi: isCrossOriginApiAllowed(),
  });
  const fallback = resolveEndpoint({
    configuredBaseUrl: '/api',
    fallbackBaseUrl: '/api',
    actionPath: '/settings',
    allowCrossOriginApi: true,
  });

  const doRequest = async (target: { endpoint: string; sameOrigin: boolean }) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const token = resolveBearerToken(getApiBearerToken(), target.sameOrigin);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return fetch(target.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    });
  };

  let response: Response;
  try {
    response = await doRequest(primary);
  } catch (error) {
    const canFallback = Boolean(configuredBaseUrl?.trim()) && primary.endpoint !== fallback.endpoint;
    const isNetworkError = error instanceof TypeError;
    if (!canFallback || !isNetworkError) {
      throw error;
    }
    response = await doRequest(fallback);
  }

  if (!response.ok) {
    const message = await parseErrorMessage(response);
    throw new Error(`保存 API 设置失败（HTTP ${response.status}）：${message}`);
  }

  const payload = await response.json() as { llm?: Record<string, unknown> };
  return parseLlmRuntimeConfig(payload?.llm ?? {});
}
