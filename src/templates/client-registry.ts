import metaJson from './meta.json';
import { TEMPLATE_LOADERS } from './client-loaders';
import type { TemplateConfig } from './types';
export { DEFAULT_TEMPLATE } from './catalog';

type TemplateMetaEntry = {
  name?: string;
  description?: string;
  icon?: string;
  downloadable?: boolean;
  ssrReady?: boolean;
};

type TemplateMetaJson = {
  templates: Record<string, TemplateMetaEntry>;
};

export type TemplateSummary = {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  downloadable: boolean;
  ssrReady: boolean;
};

const TEMPLATE_META = metaJson as TemplateMetaJson;

const TEMPLATE_SUMMARIES: Record<string, TemplateSummary> = Object.fromEntries(
  Object.entries(TEMPLATE_META.templates).map(([id, entry]) => [
    id,
    {
      id,
      name: entry.name || id,
      ...(entry.description ? { description: entry.description } : {}),
      ...(entry.icon ? { icon: entry.icon } : {}),
      downloadable: entry.downloadable !== false,
      ssrReady: entry.ssrReady === true,
    },
  ]),
);

export function getTemplateSummaries(): Record<string, TemplateSummary> {
  return TEMPLATE_SUMMARIES;
}

export function getTemplateSummary(templateId: string): TemplateSummary | undefined {
  return TEMPLATE_SUMMARIES[templateId];
}

export function getTemplateIds(): string[] {
  return Object.keys(TEMPLATE_SUMMARIES);
}

const templatePromiseCache = new Map<string, Promise<TemplateConfig>>();

export function loadTemplateConfig(templateId: string): Promise<TemplateConfig> {
  const summary = TEMPLATE_SUMMARIES[templateId];
  const loader = TEMPLATE_LOADERS[templateId];
  if (!summary || !loader) {
    return Promise.reject(new Error(`未知模板 ID：${templateId}`));
  }

  const cached = templatePromiseCache.get(templateId);
  if (cached) {
    return cached;
  }

  const pending = Promise.resolve()
    .then(() => loader())
    .then((template) => {
      if (!template) {
        throw new Error(`模板加载失败：${templateId}`);
      }
      return {
        ...summary,
        ...template,
      };
    })
    .catch((error) => {
      templatePromiseCache.delete(templateId);
      throw error;
    });

  templatePromiseCache.set(templateId, pending);
  return pending;
}
