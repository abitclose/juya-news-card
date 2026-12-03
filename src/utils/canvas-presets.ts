import type { GeneratedContent } from '../types';

export type CanvasPresetId = 'pc-16-9' | 'xhs-3-4' | 'mobile-9-16' | 'square-1-1';
export type IconDisplayMode = 'icon' | 'number-pad' | 'number';
export type MobileFrameMode = 'full-bleed' | 'framed';
export type GalleryColumnsMode = 'auto' | 1 | 2 | 3;
export type CanvasZoomPreset = 'fit' | 0.25 | 0.33 | 0.5 | 0.75 | 1;

export const DEFAULT_MOBILE_FRAME_MODE: MobileFrameMode = 'full-bleed';

export const CANVAS_ZOOM_PRESETS: readonly CanvasZoomPreset[] = [
  'fit',
  0.25,
  0.33,
  0.5,
  0.75,
  1,
];

export const DEFAULT_MOBILE_ZOOM_PRESET: CanvasZoomPreset = 0.33;
export const DEFAULT_PC_ZOOM_PRESET: CanvasZoomPreset = 'fit';

export interface CanvasPreset {
  id: CanvasPresetId;
  label: string;
  shortLabel: string;
  ratioLabel: string;
  width: number;
  height: number;
  isMobile: boolean;
}

export const DEFAULT_CANVAS_PRESET_ID: CanvasPresetId = 'pc-16-9';

export const CANVAS_PRESETS: Record<CanvasPresetId, CanvasPreset> = {
  'pc-16-9': {
    id: 'pc-16-9',
    label: 'PC 横版 16:9',
    shortLabel: 'PC 16:9',
    ratioLabel: '16:9',
    width: 1920,
    height: 1080,
    isMobile: false,
  },
  'xhs-3-4': {
    id: 'xhs-3-4',
    label: '小红书 3:4',
    shortLabel: '小红书 3:4',
    ratioLabel: '3:4',
    width: 1080,
    height: 1440,
    isMobile: true,
  },
  'mobile-9-16': {
    id: 'mobile-9-16',
    label: '微信竖屏 9:16',
    shortLabel: '竖屏 9:16',
    ratioLabel: '9:16',
    width: 1080,
    height: 1920,
    isMobile: true,
  },
  'square-1-1': {
    id: 'square-1-1',
    label: '微信方图 1:1',
    shortLabel: '方图 1:1',
    ratioLabel: '1:1',
    width: 1080,
    height: 1080,
    isMobile: true,
  },
};

export const CANVAS_PRESET_LIST: CanvasPreset[] = [
  CANVAS_PRESETS['pc-16-9'],
  CANVAS_PRESETS['xhs-3-4'],
  CANVAS_PRESETS['mobile-9-16'],
  CANVAS_PRESETS['square-1-1'],
];

export interface CardRenderOptions {
  presetId?: CanvasPresetId;
  iconMode?: IconDisplayMode;
  mobileFrameMode?: MobileFrameMode;
  showMainTitle?: boolean;
  showPageBadge?: boolean;
  cardNumberStart?: number;
  pageIndex?: number;
  pageTotal?: number;
  slideKind?: 'card' | 'cover';
}

export interface ResolvedCardRenderOptions {
  preset: CanvasPreset;
  iconMode: IconDisplayMode;
  mobileFrameMode: MobileFrameMode;
  showMainTitle: boolean;
  showPageBadge: boolean;
  cardNumberStart: number;
  pageIndex?: number;
  pageTotal?: number;
  slideKind: 'card' | 'cover';
}

export function resolveCanvasPreset(presetId?: unknown): CanvasPreset {
  if (
    typeof presetId === 'string' &&
    Object.prototype.hasOwnProperty.call(CANVAS_PRESETS, presetId)
  ) {
    return CANVAS_PRESETS[presetId as CanvasPresetId];
  }
  return CANVAS_PRESETS[DEFAULT_CANVAS_PRESET_ID];
}

export function normalizeIconDisplayMode(mode?: unknown): IconDisplayMode {
  if (mode === 'icon' || mode === 'number-pad' || mode === 'number') {
    return mode;
  }
  return 'icon';
}

export function normalizeMobileFrameMode(mode?: unknown): MobileFrameMode {
  if (mode === 'framed') {
    return 'framed';
  }
  return DEFAULT_MOBILE_FRAME_MODE;
}

export function resolveCardRenderOptions(
  options?: CardRenderOptions
): ResolvedCardRenderOptions {
  const preset = resolveCanvasPreset(options?.presetId);
  const iconMode = normalizeIconDisplayMode(options?.iconMode);
  const mobileFrameMode = normalizeMobileFrameMode(options?.mobileFrameMode);
  const showMainTitle =
    options?.showMainTitle !== undefined ? Boolean(options.showMainTitle) : true;
  const showPageBadge =
    options?.showPageBadge !== undefined ? Boolean(options.showPageBadge) : false;
  const cardNumberStart =
    typeof options?.cardNumberStart === 'number' &&
    Number.isFinite(options.cardNumberStart)
      ? Math.max(1, Math.floor(options.cardNumberStart))
      : 1;
  const pageIndex =
    typeof options?.pageIndex === 'number' &&
    Number.isInteger(options.pageIndex) &&
    options.pageIndex >= 1
      ? options.pageIndex
      : undefined;
  const pageTotal =
    typeof options?.pageTotal === 'number' &&
    Number.isInteger(options.pageTotal) &&
    options.pageTotal >= 1
      ? options.pageTotal
      : undefined;
  const slideKind: 'card' | 'cover' = options?.slideKind === 'cover' ? 'cover' : 'card';

  return {
    preset,
    iconMode,
    mobileFrameMode,
    showMainTitle,
    showPageBadge,
    cardNumberStart,
    pageIndex,
    pageTotal,
    slideKind,
  };
}

export function formatCardNumber(
  num: number,
  mode: Exclude<IconDisplayMode, 'icon'>
): string {
  const normalized = Number.isFinite(num) ? Math.max(1, Math.floor(num)) : 1;
  if (mode === 'number-pad') {
    return String(normalized).padStart(2, '0');
  }
  return String(normalized);
}

export function formatPageBadgeText(pageIndex?: number, pageTotal?: number): string {
  if (
    typeof pageIndex !== 'number' ||
    typeof pageTotal !== 'number' ||
    !Number.isInteger(pageIndex) ||
    !Number.isInteger(pageTotal) ||
    pageIndex < 1 ||
    pageTotal < 1
  ) {
    return '';
  }
  const padWidth = Math.max(2, String(pageTotal).length);
  return `${String(pageIndex).padStart(padWidth, '0')} / ${String(pageTotal).padStart(padWidth, '0')}`;
}

export function applyRenderOptionsToContent(
  data: GeneratedContent,
  options?: CardRenderOptions
): GeneratedContent {
  const resolved = resolveCardRenderOptions(options);
  if (resolved.iconMode === 'icon') {
    return {
      ...data,
      cards: data.cards.map((card) => ({ ...card })),
    };
  }

  const numberMode = resolved.iconMode;
  return {
    ...data,
    cards: data.cards.map((card, index) => ({
      ...card,
      icon: formatCardNumber(resolved.cardNumberStart + index, numberMode),
    })),
  };
}

export function sanitizeExportFilenameSegment(
  text: string,
  fallback = 'card'
): string {
  const cleaned = String(text ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.\s]+|[-.\s]+$/g, '')
    .slice(0, 36)
    .replace(/[-.\s]+$/g, '');

  return cleaned || fallback;
}

export function buildCanvasOverrideCss(
  options: ResolvedCardRenderOptions,
  scopeAttrSelector = '[data-p2v-canvas-root="true"]'
): string {
  const scope = scopeAttrSelector.trim() || '[data-p2v-canvas-root="true"]';
  const rules: string[] = [];

  if (options.iconMode !== 'icon') {
    rules.push(
      `${scope} .material-icons,\n${scope} .material-symbols-rounded {\n` +
        `  font-family: "PingFang SC", "Inter", "Noto Sans SC", system-ui, -apple-system, sans-serif !important;\n` +
        `  font-weight: 700 !important;\n` +
        `  font-variant-numeric: tabular-nums !important;\n` +
        `  letter-spacing: -0.02em !important;\n` +
        `  font-variation-settings: normal !important;\n` +
        `}`
    );
  }

  if (!options.showMainTitle) {
    rules.push(
      `${scope} h1,\n${scope} .main-title,\n${scope} .title-effect {\n` +
        `  display: none !important;\n` +
        `}`
    );
  }

  if (options.preset.isMobile) {
    const isSquare = options.preset.id === 'square-1-1';
    const isFramed = options.mobileFrameMode === 'framed';

    rules.push(
      `${scope} > div:first-child {\n` +
        `  width: ${options.preset.width}px !important;\n` +
        `  height: ${options.preset.height}px !important;\n` +
        `  max-width: none !important;\n` +
        `  max-height: none !important;\n` +
        `  overflow: hidden !important;\n` +
        `}`
    );
    rules.push(
      `${scope} > div:first-child > div,\n${scope} .main-container {\n` +
        `  width: 100% !important;\n` +
        `  height: 100% !important;\n` +
        `  min-height: 100% !important;\n` +
        `  max-width: none !important;\n` +
        `  max-height: none !important;\n` +
        `  box-sizing: border-box !important;\n` +
        `  display: flex !important;\n` +
        `  flex-direction: column !important;\n` +
        `  justify-content: stretch !important;\n` +
        `  align-items: stretch !important;\n` +
        `  padding: ${isFramed ? (isSquare ? '28px' : '36px') : '0px'} !important;\n` +
        `}`
    );
    rules.push(
      `${scope} .content-wrapper {\n` +
        `  width: 100% !important;\n` +
        `  height: 100% !important;\n` +
        `  max-width: none !important;\n` +
        `  max-height: none !important;\n` +
        `  flex: 1 1 auto !important;\n` +
        `  display: flex !important;\n` +
        `  flex-direction: column !important;\n` +
        `  justify-content: stretch !important;\n` +
        `  align-items: stretch !important;\n` +
        `  gap: ${options.showMainTitle ? '20px' : '0px'} !important;\n` +
        `}`
    );
    if (options.showMainTitle) {
      rules.push(
        `${scope} h1,\n${scope} .main-title,\n${scope} .title-effect {\n` +
          `  font-size: ${isSquare ? '26px' : '30px'} !important;\n` +
          `  line-height: 1.3 !important;\n` +
          `  white-space: normal !important;\n` +
          `  text-align: center !important;\n` +
          `  max-width: 100% !important;\n` +
          `  word-break: break-word !important;\n` +
          `  margin: ${isFramed ? '4px 0 0 0' : '28px 48px 0 48px'} !important;\n` +
          `  flex: 0 0 auto !important;\n` +
          `  opacity: 0.85;\n` +
          `}`
      );
    }
    rules.push(
      `${scope} .card-zone,\n${scope} .cards-container,\n${scope} .card-grid,\n${scope} [style*="--container-gap"] {\n` +
        `  width: 100% !important;\n` +
        `  height: 100% !important;\n` +
        `  max-width: none !important;\n` +
        `  max-height: none !important;\n` +
        `  flex: 1 1 auto !important;\n` +
        `  display: flex !important;\n` +
        `  flex-direction: column !important;\n` +
        `  align-items: stretch !important;\n` +
        `  justify-content: stretch !important;\n` +
        `  grid-template-columns: 1fr !important;\n` +
        `  gap: 0px !important;\n` +
        `  margin: 0 !important;\n` +
        `  padding: 0 !important;\n` +
        `}`
    );
    rules.push(
      `${scope} .card-width-2col,\n${scope} .card-width-2col-wide,\n${scope} .card-width-3col,\n${scope} .card-width-4col,\n${scope} .card-item,\n${scope} [style*="--container-gap"] > div:first-child {\n` +
        `  width: 100% !important;\n` +
        `  height: 100% !important;\n` +
        `  min-width: 0 !important;\n` +
        `  min-height: 0 !important;\n` +
        `  max-width: none !important;\n` +
        `  max-height: none !important;\n` +
        `  flex: 1 1 auto !important;\n` +
        `  box-sizing: border-box !important;\n` +
        `  display: flex !important;\n` +
        `  flex-direction: column !important;\n` +
        `  justify-content: center !important;\n` +
        `  padding: ${isSquare ? '56px 56px 96px' : '72px 72px 144px'} !important;\n` +
        (isFramed
          ? `  border-radius: 28px !important;\n  margin: 0 !important;\n`
          : `  border-radius: 0 !important;\n  box-shadow: none !important;\n  border: none !important;\n  margin: 0 !important;\n`) +
        `}`
    );
    rules.push(
      `${scope} .card-item .material-icons,\n${scope} .card-item .material-symbols-rounded,\n${scope} [style*="--container-gap"] > div .material-icons,\n${scope} [style*="--container-gap"] > div .material-symbols-rounded {\n` +
        `  font-size: ${isSquare ? '56px' : '68px'} !important;\n` +
        `  line-height: 1.1 !important;\n` +
        `}`
    );
    rules.push(
      `${scope} .card-item h3,\n${scope} .card-item .js-title,\n${scope} .card-item .card-title,\n${scope} [style*="--container-gap"] > div h3 {\n` +
        `  font-size: ${isSquare ? '46px' : '54px'} !important;\n` +
        `  line-height: 1.25 !important;\n` +
        `  white-space: normal !important;\n` +
        `  word-break: break-word !important;\n` +
        `  margin-bottom: ${isSquare ? '20px' : '28px'} !important;\n` +
        `}`
    );
    rules.push(
      `${scope} .card-item .js-desc,\n${scope} .card-item p,\n${scope} [style*="--container-gap"] > div p {\n` +
        `  font-size: ${isSquare ? '34px' : '40px'} !important;\n` +
        `  line-height: 1.7 !important;\n` +
        `  word-break: break-word !important;\n` +
        `}`
    );
  }

  if (options.preset.isMobile || options.showPageBadge) {
    rules.push(
      `${scope} .p2v-page-badge {\n` +
        `  position: absolute;\n` +
        `  left: 50%;\n` +
        `  bottom: 40px;\n` +
        `  transform: translateX(-50%);\n` +
        `  z-index: 50;\n` +
        `  padding: 8px 20px;\n` +
        `  border-radius: 9999px;\n` +
        `  background: rgba(15, 23, 42, 0.56);\n` +
        `  color: #f8fafc;\n` +
        `  border: 1px solid rgba(255, 255, 255, 0.22);\n` +
        `  backdrop-filter: blur(8px);\n` +
        `  font-family: "PingFang SC", "Inter", "Noto Sans SC", system-ui, -apple-system, sans-serif;\n` +
        `  font-size: 22px;\n` +
        `  font-weight: 600;\n` +
        `  line-height: 1.2;\n` +
        `  letter-spacing: 0.08em;\n` +
        `  font-variant-numeric: tabular-nums;\n` +
        `  pointer-events: none;\n` +
        `  user-select: none;\n` +
        `}`
    );
  }

  return rules.join('\n');
}
