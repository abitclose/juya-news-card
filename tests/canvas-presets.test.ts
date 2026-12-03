import assert from 'node:assert/strict';
import test from 'node:test';
import type { GeneratedContent } from '../src/types';
import {
  CANVAS_PRESETS,
  CANVAS_PRESET_LIST,
  CANVAS_ZOOM_PRESETS,
  DEFAULT_CANVAS_PRESET_ID,
  DEFAULT_MOBILE_FRAME_MODE,
  DEFAULT_MOBILE_ZOOM_PRESET,
  DEFAULT_PC_ZOOM_PRESET,
  applyRenderOptionsToContent,
  buildCanvasOverrideCss,
  formatCardNumber,
  formatPageBadgeText,
  normalizeIconDisplayMode,
  normalizeMobileFrameMode,
  resolveCanvasPreset,
  resolveCardRenderOptions,
  sanitizeExportFilenameSegment,
} from '../src/utils/canvas-presets';

const sampleContent: GeneratedContent = {
  mainTitle: '今日科技早报',
  cards: [
    { title: '模型发布', desc: '新一代模型推理性能翻倍', icon: 'bolt' },
    { title: '芯片突破', desc: '先进制程良率稳步提升', icon: 'memory' },
    { title: '开源生态', desc: '社区工具链全面升级', icon: 'hub' },
  ],
};

test('CANVAS_PRESETS defines all 4 presets with accurate dimensions and mobile flags', () => {
  assert.equal(DEFAULT_CANVAS_PRESET_ID, 'pc-16-9');
  assert.equal(CANVAS_PRESET_LIST.length, 4);
  assert.deepEqual(CANVAS_ZOOM_PRESETS, ['fit', 0.25, 0.33, 0.5, 0.75, 1]);
  assert.equal(DEFAULT_PC_ZOOM_PRESET, 'fit');
  assert.equal(DEFAULT_MOBILE_ZOOM_PRESET, 0.33);

  assert.deepEqual(
    {
      width: CANVAS_PRESETS['pc-16-9'].width,
      height: CANVAS_PRESETS['pc-16-9'].height,
      isMobile: CANVAS_PRESETS['pc-16-9'].isMobile,
    },
    { width: 1920, height: 1080, isMobile: false }
  );

  assert.deepEqual(
    {
      width: CANVAS_PRESETS['xhs-3-4'].width,
      height: CANVAS_PRESETS['xhs-3-4'].height,
      isMobile: CANVAS_PRESETS['xhs-3-4'].isMobile,
    },
    { width: 1080, height: 1440, isMobile: true }
  );

  assert.deepEqual(
    {
      width: CANVAS_PRESETS['mobile-9-16'].width,
      height: CANVAS_PRESETS['mobile-9-16'].height,
      isMobile: CANVAS_PRESETS['mobile-9-16'].isMobile,
    },
    { width: 1080, height: 1920, isMobile: true }
  );

  assert.deepEqual(
    {
      width: CANVAS_PRESETS['square-1-1'].width,
      height: CANVAS_PRESETS['square-1-1'].height,
      isMobile: CANVAS_PRESETS['square-1-1'].isMobile,
    },
    { width: 1080, height: 1080, isMobile: true }
  );
});

test('resolveCanvasPreset and normalizeIconDisplayMode safely fall back on invalid input', () => {
  assert.equal(resolveCanvasPreset('xhs-3-4').id, 'xhs-3-4');
  assert.equal(resolveCanvasPreset('unknown-preset').id, 'pc-16-9');
  assert.equal(resolveCanvasPreset(undefined).id, 'pc-16-9');
  assert.equal(resolveCanvasPreset(null).id, 'pc-16-9');
  assert.equal(resolveCanvasPreset(123).id, 'pc-16-9');
  assert.equal(resolveCanvasPreset('toString').id, 'pc-16-9');

  assert.equal(normalizeIconDisplayMode('icon'), 'icon');
  assert.equal(normalizeIconDisplayMode('number-pad'), 'number-pad');
  assert.equal(normalizeIconDisplayMode('number'), 'number');
  assert.equal(normalizeIconDisplayMode('invalid'), 'icon');
  assert.equal(normalizeIconDisplayMode(undefined), 'icon');

  assert.equal(DEFAULT_MOBILE_FRAME_MODE, 'full-bleed');
  assert.equal(normalizeMobileFrameMode('full-bleed'), 'full-bleed');
  assert.equal(normalizeMobileFrameMode('framed'), 'framed');
  assert.equal(normalizeMobileFrameMode('invalid'), 'full-bleed');
  assert.equal(normalizeMobileFrameMode(undefined), 'full-bleed');
  assert.equal(normalizeMobileFrameMode(null), 'full-bleed');
  assert.equal(resolveCardRenderOptions().mobileFrameMode, 'full-bleed');
  assert.equal(resolveCardRenderOptions({ mobileFrameMode: 'framed' }).mobileFrameMode, 'framed');
});

test('applyRenderOptionsToContent handles icon, number-pad, number, and cardNumberStart', () => {
  const iconResult = applyRenderOptionsToContent(sampleContent, { iconMode: 'icon' });
  assert.deepEqual(
    iconResult.cards.map((card) => card.icon),
    ['bolt', 'memory', 'hub']
  );

  const paddedResult = applyRenderOptionsToContent(sampleContent, { iconMode: 'number-pad' });
  assert.deepEqual(
    paddedResult.cards.map((card) => card.icon),
    ['01', '02', '03']
  );

  const plainResult = applyRenderOptionsToContent(sampleContent, { iconMode: 'number' });
  assert.deepEqual(
    plainResult.cards.map((card) => card.icon),
    ['1', '2', '3']
  );

  const singleSlice: GeneratedContent = {
    mainTitle: sampleContent.mainTitle,
    cards: [sampleContent.cards[2]],
  };

  const offsetPadded = applyRenderOptionsToContent(singleSlice, {
    iconMode: 'number-pad',
    cardNumberStart: 3,
  });
  assert.equal(offsetPadded.cards[0].icon, '03');

  const offsetPlain = applyRenderOptionsToContent(singleSlice, {
    iconMode: 'number',
    cardNumberStart: 3,
  });
  assert.equal(offsetPlain.cards[0].icon, '3');

  assert.equal(formatCardNumber(10, 'number-pad'), '10');
  assert.equal(formatCardNumber(0, 'number-pad'), '01');
  assert.equal(formatCardNumber(10, 'number'), '10');
});

test('formatPageBadgeText and sanitizeExportFilenameSegment handle normal and edge cases', () => {
  assert.equal(formatPageBadgeText(1, 6), '01 / 06');
  assert.equal(formatPageBadgeText(10, 12), '10 / 12');
  assert.equal(formatPageBadgeText(0, 6), '');
  assert.equal(formatPageBadgeText(1, 0), '');
  assert.equal(formatPageBadgeText(1.5, 6), '');
  assert.equal(formatPageBadgeText(undefined, 6), '');

  assert.equal(sanitizeExportFilenameSegment('科技巨头: AI / 财报 * 2026?'), '科技巨头-AI-财报-2026');
  assert.equal(sanitizeExportFilenameSegment('  hello   world \u0007\n\t '), 'hello-world');
  assert.equal(sanitizeExportFilenameSegment('///:::***', 'fallback-name'), 'fallback-name');
  assert.equal(
    sanitizeExportFilenameSegment('a'.repeat(50)).length,
    36
  );
});

test('buildCanvasOverrideCss emits targeted rules for number modes, hidden title, and mobile presets', () => {
  const defaultResolved = resolveCardRenderOptions({
    presetId: 'pc-16-9',
    iconMode: 'icon',
    showMainTitle: true,
    showPageBadge: false,
  });
  assert.equal(buildCanvasOverrideCss(defaultResolved), '');

  const numberCss = buildCanvasOverrideCss(
    resolveCardRenderOptions({
      presetId: 'pc-16-9',
      iconMode: 'number-pad',
      showMainTitle: true,
    })
  );
  assert.match(numberCss, /\.material-icons/);
  assert.match(numberCss, /\.material-symbols-rounded/);
  assert.match(numberCss, /font-family:/);
  assert.match(numberCss, /font-variant-numeric:\s*tabular-nums/);
  assert.equal(numberCss.includes('display: none'), false);

  const hiddenTitleCss = buildCanvasOverrideCss(
    resolveCardRenderOptions({
      presetId: 'pc-16-9',
      iconMode: 'icon',
      showMainTitle: false,
    })
  );
  assert.match(hiddenTitleCss, /display:\s*none\s*!important/);

  const mobileCss = buildCanvasOverrideCss(
    resolveCardRenderOptions({
      presetId: 'xhs-3-4',
      iconMode: 'number',
      showMainTitle: true,
      showPageBadge: true,
    })
  );
  assert.match(mobileCss, /width:\s*1080px\s*!important/);
  assert.match(mobileCss, /height:\s*1440px\s*!important/);
  assert.match(mobileCss, /\.main-container/);
  assert.match(mobileCss, /\.card-width-3col/);
  assert.match(mobileCss, /\.p2v-page-badge/);
});

test('buildCanvasOverrideCss supports full-bleed, framed, and square-1-1 mobile full-canvas layouts', () => {
  const xhsFullBleedCss = buildCanvasOverrideCss(
    resolveCardRenderOptions({
      presetId: 'xhs-3-4',
      mobileFrameMode: 'full-bleed',
      showMainTitle: false,
    })
  );
  assert.match(xhsFullBleedCss, /max-height:\s*none\s*!important/);
  assert.match(xhsFullBleedCss, /\[style\*="--container-gap"\]/);
  assert.match(xhsFullBleedCss, /border-radius:\s*0\s*!important/);
  assert.match(xhsFullBleedCss, /border:\s*none\s*!important/);
  assert.match(xhsFullBleedCss, /padding:\s*72px 72px 144px\s*!important/);
  assert.match(xhsFullBleedCss, /grid-template-columns:\s*1fr\s*!important/);
  assert.match(xhsFullBleedCss, /\.card-item h3/);
  assert.match(xhsFullBleedCss, /font-size:\s*54px\s*!important/);
  assert.match(xhsFullBleedCss, /\.card-item \.js-desc/);
  assert.match(xhsFullBleedCss, /font-size:\s*40px\s*!important/);

  const xhsFramedCss = buildCanvasOverrideCss(
    resolveCardRenderOptions({
      presetId: 'xhs-3-4',
      mobileFrameMode: 'framed',
      showMainTitle: true,
    })
  );
  assert.match(xhsFramedCss, /padding:\s*36px\s*!important/);
  assert.match(xhsFramedCss, /border-radius:\s*28px\s*!important/);
  assert.equal(xhsFramedCss.includes('border: none !important'), false);

  const squareCss = buildCanvasOverrideCss(
    resolveCardRenderOptions({
      presetId: 'square-1-1',
      mobileFrameMode: 'full-bleed',
      showMainTitle: true,
    })
  );
  assert.match(squareCss, /padding:\s*56px 56px 96px\s*!important/);
  assert.match(squareCss, /font-size:\s*46px\s*!important/);
  assert.match(squareCss, /font-size:\s*34px\s*!important/);
});
