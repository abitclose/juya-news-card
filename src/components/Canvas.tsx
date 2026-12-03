import React, { useCallback, useLayoutEffect, useRef } from 'react';
import { Box, Typography } from '@mui/material';
import { Style } from '@mui/icons-material';
import { GeneratedContent } from '../types';
import { TemplateConfig } from '../templates/types';
import { BOTTOM_RESERVED_PX } from '../utils/layout-calculator';
import { md3Colors } from '../theme/md3-theme';
import {
  type CardRenderOptions,
  applyRenderOptionsToContent,
  buildCanvasOverrideCss,
  formatPageBadgeText,
  resolveCardRenderOptions,
} from '../utils/canvas-presets';

interface CanvasProps {
  data: GeneratedContent | null;
  template: TemplateConfig;
  scale: number;
  bottomReservedPx?: number;
  exportRef?: React.MutableRefObject<HTMLDivElement | null>;
  renderOptions?: CardRenderOptions;
}

const Canvas: React.FC<CanvasProps> = ({
  data,
  template,
  scale,
  bottomReservedPx = BOTTOM_RESERVED_PX,
  exportRef,
  renderOptions,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const setHostRef = useCallback((node: HTMLDivElement | null) => {
    hostRef.current = node;
    if (exportRef) {
      exportRef.current = node;
    }
  }, [exportRef]);

  const resolvedOptions = resolveCardRenderOptions(renderOptions);
  const { width: canvasWidth, height: canvasHeight, isMobile } = resolvedOptions.preset;
  const effectiveData = data ? applyRenderOptionsToContent(data, renderOptions) : null;
  const overrideCss = buildCanvasOverrideCss(resolvedOptions);
  const pageBadgeText = resolvedOptions.showPageBadge
    ? formatPageBadgeText(resolvedOptions.pageIndex, resolvedOptions.pageTotal)
    : '';

  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    document.documentElement.dataset.p2vBottomReserved = String(isMobile ? 0 : bottomReservedPx);
    const host = hostRef.current;
    if (!host) return;

    const mainContainer = host.querySelector<HTMLElement>('.main-container');
    let target: HTMLElement | null = mainContainer;
    if (!target) {
      const all = host.querySelectorAll<HTMLElement>('*');
      for (const el of all) {
        const cn = el.className;
        if (typeof cn !== 'string') continue;
        const matched =
          cn.includes('container') &&
          cn.includes('flex') &&
          cn.includes('flex-col') &&
          cn.includes('items-center') &&
          cn.includes('justify-center') &&
          cn.includes('w-full') &&
          cn.includes('h-full');
        if (matched) {
          target = el;
          break;
        }
      }
    }

    if (!target) return;
    const reserve = Number.isFinite(bottomReservedPx) ? Math.max(0, bottomReservedPx) : BOTTOM_RESERVED_PX;

    if (isMobile) {
      if (target.dataset.bottomReserved !== undefined || target.dataset.p2vBasePaddingBottom !== undefined) {
        target.style.paddingBottom = '';
        delete target.dataset.p2vBasePaddingBottom;
        delete target.dataset.bottomReserved;
      }
    } else {
      const previousReserve = Number.parseFloat(target.dataset.bottomReserved || '0');
      let basePaddingBottom = Number.parseFloat(target.dataset.p2vBasePaddingBottom || '');

      if (!Number.isFinite(basePaddingBottom)) {
        const computedPaddingBottom = Number.parseFloat(window.getComputedStyle(target).paddingBottom) || 0;
        basePaddingBottom = computedPaddingBottom - (Number.isFinite(previousReserve) ? previousReserve : 0);
        if (!Number.isFinite(basePaddingBottom) || basePaddingBottom < 0) {
          basePaddingBottom = computedPaddingBottom;
        }
      }

      target.style.paddingBottom = `${basePaddingBottom + reserve}px`;
      target.style.boxSizing = 'border-box';
      target.dataset.p2vBasePaddingBottom = String(basePaddingBottom);
      target.dataset.bottomReserved = String(reserve);
    }

    const applyViewportFit = () => {
      const wrapper = host.querySelector<HTMLElement>('.content-wrapper') || target;
      const contentH = wrapper.scrollHeight;
      if (isMobile) {
        const maxH = canvasHeight;
        if (contentH > maxH + 4) {
          const scaleVal = Math.max(0.6, maxH / contentH);
          wrapper.style.transform = `scale(${scaleVal})`;
          wrapper.dataset.p2vViewportFitScaled = 'true';
          return;
        }
        wrapper.style.transform = '';
        delete wrapper.dataset.p2vViewportFitScaled;
        return;
      }

      const maxH = Math.max(0, canvasHeight - 40 - reserve);
      if (contentH > maxH) {
        const scaleVal = Math.max(0.6, maxH / contentH);
        wrapper.style.transform = `scale(${scaleVal})`;
        wrapper.dataset.p2vViewportFitScaled = 'true';
        return;
      }
      if (wrapper.dataset.p2vViewportFitScaled === 'true') {
        wrapper.style.transform = '';
        delete wrapper.dataset.p2vViewportFitScaled;
      }
    };

    applyViewportFit();
    const timer = window.setTimeout(applyViewportFit, 60);
    const secondTimer = window.setTimeout(applyViewportFit, 260);

    try {
      if (typeof window.CustomEvent === 'function') {
        window.dispatchEvent(new window.CustomEvent('p2v:layout-change'));
      } else {
        window.dispatchEvent(new Event('p2v:layout-change'));
      }
    } catch {
      // ignore
    }

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(secondTimer);
    };
  }, [
    data,
    template.id,
    bottomReservedPx,
    canvasWidth,
    canvasHeight,
    isMobile,
    resolvedOptions.mobileFrameMode,
    resolvedOptions.iconMode,
    resolvedOptions.showMainTitle,
    resolvedOptions.showPageBadge,
    resolvedOptions.cardNumberStart,
  ]);

  if (!effectiveData) {
    if (exportRef) {
      exportRef.current = null;
    }
    return (
      <Box
        sx={{
          width: canvasWidth,
          height: canvasHeight,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: md3Colors.surface.surfaceContainerLowest,
        }}
      >
        <Box sx={{ textAlign: 'center' }}>
          <Style
            sx={{
              fontSize: 56,
              color: md3Colors.surface.outlineVariant,
              mb: 2
            }}
          />
          <Typography
            variant="h6"
            sx={{
              fontWeight: 400,
              color: md3Colors.surface.onSurfaceVariant,
            }}
          >
            生成卡片后在此预览
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <div
      ref={setHostRef}
      data-p2v-canvas-root="true"
      style={{
        width: `${canvasWidth * scale}px`,
        height: `${canvasHeight * scale}px`,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {template.render(effectiveData, scale)}
      {overrideCss ? <style>{overrideCss}</style> : null}
      {pageBadgeText ? (
        <div
          className="p2v-page-badge"
          style={{
            bottom: `${Math.round(32 * scale)}px`,
            transform: `translateX(-50%) scale(${scale})`,
            transformOrigin: 'bottom center',
          }}
        >
          {pageBadgeText}
        </div>
      ) : null}
    </div>
  );
};

export default Canvas;
