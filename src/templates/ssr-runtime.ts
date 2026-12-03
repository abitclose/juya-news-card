import type { GeneratedContent } from '../types';
import { ensureTemplateResolverRegistered } from './runtime-resolver';
import { generateDownloadableHtml, type HtmlRenderOptions } from '../utils/template';

export type { HtmlRenderOptions };

export function generateTemplateHtml(
  data: GeneratedContent,
  templateId?: string,
  options?: HtmlRenderOptions,
): string {
  ensureTemplateResolverRegistered();
  return generateDownloadableHtml(data, templateId, options);
}
