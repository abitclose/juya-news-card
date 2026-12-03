import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  Paper,
  CircularProgress,
  Chip,
  IconButton,
  Tooltip,
  Tabs,
  Tab,
  Divider,
} from '@mui/material';
import {
  AutoAwesome,
  Download,
  Style,
  CheckCircle,
  ContentCopy,
  Check,
  PlayArrow,
  Key,
  Tune,
  Image as ImageIcon,
  ViewSidebar,
  EditNote,
} from '@mui/icons-material';
import { generateCardContent } from './services/openaiService';
import {
  fetchBackendLlmRuntimeConfig,
  type BackendLlmRuntimeConfig,
} from './services/backend-config-service';
import { GeneratedContent } from './types';
import Canvas from './components/Canvas';
import ApiKeyDialog from './components/ApiKeyDialog';
import GlobalSettingsDrawer from './components/GlobalSettingsDrawer';
import TemplateSelector from './components/TemplateSelector';
import type { TemplateConfig } from './templates/types';
import {
  DEFAULT_TEMPLATE,
  getTemplateIds,
  getTemplateSummaries,
  loadTemplateConfig,
} from './templates/client-registry';
import { md3Colors } from './theme/md3-theme';
import { contentToMarkdown, parseMarkdownToContent } from './utils/markdown-content';
import type { AppGlobalSettings } from './utils/global-settings';
import {
  createDefaultGlobalSettings,
  loadGlobalSettings,
  saveGlobalSettings,
} from './utils/global-settings';
import { useAppKeyboardShortcuts } from './hooks/use-app-keyboard-shortcuts';
import { useCdnIconList } from './hooks/use-cdn-icon-list';
import mockData from '../tests/mock-data.json';

const SIDEBAR_WIDTH = 352;
const TEMPLATE_PANEL_WIDTH = 260;
const MOCK_SCENARIOS = mockData as GeneratedContent[];
const EXAMPLE_TEXT = `DeepSeek-V3 是一款拥有 6710 亿参数的混合专家（MoE）语言模型，每 token 激活参数为 370 亿。它在高达 14.8 万亿 token 的数据集上进行了训练。在训练过程中，采用多头潜在注意力机制（MLA）来提高推理效率，并利用 DeepSeekMoE 架构进行具有辅助无损负载均衡的训练。
DeepSeek-V3 在多个基准测试中表现出色，性能与某些顶尖的闭源模型相当。在数学代码、长文本处理等领域有显著优势。
该模型现已在 Hugging Face 上开源，允许研究和商业用途（需遵循相关许可证）。开发者还通过其 API 平台提供服务。
成本方面，DeepSeek-V3 仅耗费 278.8 万 H800 GPU 小时，总训练成本约 557.6 万美元，远低于同类顶级模型。`;

const App: React.FC = () => {
  const defaultMockIndex = MOCK_SCENARIOS.length > 6 ? 6 : MOCK_SCENARIOS.length > 0 ? 0 : null;
  const [inputText, setInputText] = useState('');
  const [generatedText, setGeneratedText] = useState('');
  const [editorTab, setEditorTab] = useState<'input' | 'markdown'>('input');
  const [loading, setLoading] = useState(false);
  const [downloadingHtml, setDownloadingHtml] = useState(false);
  const [downloadingImage, setDownloadingImage] = useState(false);
  const [data, setData] = useState<GeneratedContent | null>(
    defaultMockIndex !== null ? MOCK_SCENARIOS[defaultMockIndex] : null
  );
  const [scale, setScale] = useState(0.5);
  const [templateId, setTemplateId] = useState(DEFAULT_TEMPLATE);
  const [currentTemplate, setCurrentTemplate] = useState<TemplateConfig | null>(null);
  const [templateLoading, setTemplateLoading] = useState(false);
  const [templateLoadError, setTemplateLoadError] = useState<string | null>(null);
  const [selectedMockIndex, setSelectedMockIndex] = useState<number | null>(defaultMockIndex);
  const [showTemplatePanel, setShowTemplatePanel] = useState(true);
  const [showSidebar, setShowSidebar] = useState(true);
  const [copiedTemplateId, setCopiedTemplateId] = useState(false);
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);
  const [globalSettings, setGlobalSettings] = useState<AppGlobalSettings>(() => loadGlobalSettings());
  const [backendLlmConfig, setBackendLlmConfig] = useState<BackendLlmRuntimeConfig | null>(null);
  const [backendLlmConfigLoading, setBackendLlmConfigLoading] = useState(false);
  const [backendLlmConfigError, setBackendLlmConfigError] = useState<string | null>(null);
  const [showApiKeyDialog, setShowApiKeyDialog] = useState(false);
  const [apiKeyDialogNotice, setApiKeyDialogNotice] = useState<string | null>(null);
  const [backendConfigRefresh, setBackendConfigRefresh] = useState(0);
  const autoApiKeyPromptedRef = useRef(false);
  const cdnIconList = useCdnIconList(
    Boolean(globalSettings.iconMapping?.enabled),
    globalSettings.iconMapping?.cdnUrl || ''
  );
  const containerRef = useRef<HTMLDivElement>(null);

  const updateGlobalSettings = useCallback((updater: (prev: AppGlobalSettings) => AppGlobalSettings) => {
    setGlobalSettings(prev => saveGlobalSettings(updater(prev)));
  }, []);

  const updateIconMappingSetting = useCallback(<K extends keyof AppGlobalSettings['iconMapping']>(key: K, value: AppGlobalSettings['iconMapping'][K]) => {
    updateGlobalSettings(prev => ({
      ...prev,
      iconMapping: {
        ...prev.iconMapping,
        [key]: value,
      } as AppGlobalSettings['iconMapping'],
    }));
  }, [updateGlobalSettings]);

  const updateApiBaseUrl = useCallback((value: string) => {
    updateGlobalSettings(prev => ({
      ...prev,
      llm: {
        ...prev.llm,
        baseURL: value,
      },
    }));
  }, [updateGlobalSettings]);

  const handleResetGlobalSettings = useCallback(() => {
    const resetSettings = saveGlobalSettings(createDefaultGlobalSettings());
    setGlobalSettings(resetSettings);
  }, []);

  const templateSummaries = useMemo(() => getTemplateSummaries(), []);
  const templateIds = useMemo(() => getTemplateIds(), []);
  const currentTemplateIndex = templateIds.indexOf(templateId);
  const cdnIconSet = useMemo(() => new Set(cdnIconList), [cdnIconList]);

  useEffect(() => {
    let canceled = false;
    setTemplateLoading(true);
    setTemplateLoadError(null);

    loadTemplateConfig(templateId)
      .then(template => {
        if (canceled) return;
        setCurrentTemplate(template);
        setTemplateLoading(false);
      })
      .catch(error => {
        if (canceled) return;
        const message = error instanceof Error ? error.message : String(error);
        console.error(`Failed to load template "${templateId}":`, error);
        setTemplateLoadError(message);
        setTemplateLoading(false);
      });

    return () => {
      canceled = true;
    };
  }, [templateId]);

  useEffect(() => {
    setGeneratedText(data ? contentToMarkdown(data) : '');
  }, [data]);

  useEffect(() => {
    let canceled = false;
    setBackendLlmConfigLoading(true);
    setBackendLlmConfigError(null);

    fetchBackendLlmRuntimeConfig(globalSettings.llm.baseURL)
      .then(config => {
        if (canceled) return;
        setBackendLlmConfig(config);
        // First run of the portable package: no key anywhere yet -> guide the user once.
        if (!config.apiKeyConfigured && !autoApiKeyPromptedRef.current) {
          autoApiKeyPromptedRef.current = true;
          setApiKeyDialogNotice('这是首次使用：请先填写 API 密钥，保存后即可生成卡片（密钥仅保存在本机）。');
          setShowApiKeyDialog(true);
        }
      })
      .catch(error => {
        if (canceled) return;
        const message = error instanceof Error ? error.message : String(error);
        setBackendLlmConfig(null);
        setBackendLlmConfigError(`加载后端配置失败：${message}`);
      })
      .finally(() => {
        if (canceled) return;
        setBackendLlmConfigLoading(false);
      });

    return () => {
      canceled = true;
    };
  }, [globalSettings.llm.baseURL, backendConfigRefresh]);

  const currentTemplateSummary = templateSummaries[templateId];
  const isCurrentTemplateReady = Boolean(currentTemplate && currentTemplate.id === templateId && !templateLoading);
  const templateDisplayName =
    (isCurrentTemplateReady ? currentTemplate?.name : undefined) ||
    currentTemplateSummary?.name ||
    templateId;
  const canDownloadCurrentTemplate = Boolean(isCurrentTemplateReady && currentTemplate?.downloadable);

  useEffect(() => {
    const updateScale = () => {
      const container = containerRef.current;
      if (!container) return;
      const availableWidth = Math.max(container.clientWidth - 48, 240);
      const availableHeight = Math.max(container.clientHeight - 48, 135);
      const newScale = Math.max(0.2, Math.min(availableWidth / 1920, availableHeight / 1080, 1));
      setScale(newScale);
    };

    updateScale();
    const container = containerRef.current;
    let resizeObserver: ResizeObserver | null = null;
    if (container && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        updateScale();
      });
      resizeObserver.observe(container);
    }

    window.addEventListener('resize', updateScale);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, []);

  const handleCopyTemplateId = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(templateId);
      setCopiedTemplateId(true);
      window.setTimeout(() => setCopiedTemplateId(false), 1800);
    } catch (error) {
      console.error('Failed to copy template id:', error);
    }
  }, [templateId]);

  const resolveIcons = useCallback((content: GeneratedContent | null) => {
    if (!content) return content;
    if (!globalSettings.iconMapping?.enabled) return content;

    const fallback = globalSettings.iconMapping.fallbackIcon || 'article';

    return {
      ...content,
      cards: content.cards.map(card => {
        const iconOptions = card.icon.split(',').map(s => s.trim().replaceAll('-', '_').toLowerCase());
        let matched = '';
        if (cdnIconSet.size > 0) {
          matched = iconOptions.find(opt => cdnIconSet.has(opt)) || '';
        } else {
          matched = iconOptions[0] || '';
        }
        return {
          ...card,
          icon: matched || fallback,
        };
      })
    };
  }, [cdnIconSet, globalSettings.iconMapping]);

  const handleSelectMock = useCallback((index: number) => {
    const mock = MOCK_SCENARIOS[index];
    if (!mock) return;
    setSelectedMockIndex(index);
    setData(mock);
  }, []);

  const handleGenerate = useCallback(async () => {
    if (!inputText.trim()) return;
    setLoading(true);
    try {
      const result = await generateCardContent(inputText, { baseURL: globalSettings.llm.baseURL });
      setData(resolveIcons(result));
      setSelectedMockIndex(null);
      setEditorTab('markdown');
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? error.message : String(error);
      if (/(401|403|unauthorized|未授权|not configured|api key|api 密钥|未配置|密钥)/i.test(message)) {
        setApiKeyDialogNotice(`生成失败：${message}`);
        setShowApiKeyDialog(true);
      } else {
        alert(`生成失败：${message}`);
      }
    } finally {
      setLoading(false);
    }
  }, [globalSettings.llm.baseURL, inputText, resolveIcons]);

  const triggerGenerate = useCallback(() => {
    void handleGenerate();
  }, [handleGenerate]);

  useAppKeyboardShortcuts({
    templateIds,
    currentTemplateIndex,
    selectedMockIndex,
    mockCount: MOCK_SCENARIOS.length,
    onTemplateChange: setTemplateId,
    onMockChange: handleSelectMock,
    onGenerate: triggerGenerate,
  });

  const handleApply = useCallback(() => {
    if (!generatedText.trim()) return;
    const parsed = parseMarkdownToContent(generatedText);
    if (parsed) {
      setData(resolveIcons(parsed));
      setSelectedMockIndex(null);
    } else {
      alert('无法解析内容，请检查格式是否正确。');
    }
  }, [generatedText, resolveIcons]);

  const triggerBlobDownload = useCallback((blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }, []);

  const handleDownload = async () => {
    if (!data) return;
    if (!currentTemplate || currentTemplate.id !== templateId || templateLoading) {
      alert('模板仍在加载，请稍后重试。');
      return;
    }
    if (!currentTemplate.downloadable) {
      alert(`"${templateDisplayName}" 模板暂不支持下载。`);
      return;
    }

    setDownloadingHtml(true);
    try {
      const { generateDownloadableHtmlFromPreview } = await import('./utils/export-preview-html');
      const html = await generateDownloadableHtmlFromPreview({
        template: currentTemplate,
        data,
        scale: 1,
        waitForLayoutMs: 320,
        bottomReservedPx: globalSettings.bottomReservedPx,
      });
      const blob = new Blob([html], { type: 'text/html' });
      triggerBlobDownload(blob, `card-${templateId}-${Date.now()}.html`);
    } finally {
      setDownloadingHtml(false);
    }
  };

  const handleDownloadImage = async () => {
    if (!data) return;
    if (!currentTemplate || currentTemplate.id !== templateId || templateLoading) {
      alert('模板仍在加载，请稍后重试。');
      return;
    }
    if (!currentTemplate.downloadable) {
      alert(`"${templateDisplayName}" 模板暂不支持下载。`);
      return;
    }

    setDownloadingImage(true);
    try {
      // Optionally align PNG export with batch-generate path: SSR HTML + Playwright (render-api).
      if (globalSettings.exportFormat === 'png' && globalSettings.pngRenderer === 'render-api') {
        try {
          const { generatePngBlobFromRenderApi } = await import('./utils/export-render-api-image');
          const blob = await generatePngBlobFromRenderApi({
            templateId,
            data,
            dpr: 2,
          });
          triggerBlobDownload(blob, `${templateId}-${Date.now()}.png`);
          return;
        } catch (error) {
          console.warn('[export] render-api PNG failed, falling back to browser renderer.', error);
        }
      }

      const { generateImageFromPreview } = await import('./utils/export-preview-image');
      const result = await generateImageFromPreview({
        template: currentTemplate,
        data,
        scale: 1,
        format: globalSettings.exportFormat,
        pixelRatio: 2,
        waitForLayoutMs: 420,
        bottomReservedPx: globalSettings.bottomReservedPx,
      });
      triggerBlobDownload(result.blob, result.filename);
    } catch (error) {
      console.error('Image export failed.', error);
      alert('导出图片失败，请稍后重试。');
    } finally {
      setDownloadingImage(false);
    }
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        bgcolor: md3Colors.surface.surface,
        overflow: 'hidden',
      }}
    >
      {/* 顶部全局导航栏 */}
      <Box
        sx={{
          height: 52,
          flexShrink: 0,
          bgcolor: '#FFFFFF',
          borderBottom: '1px solid #E5E7EB',
          px: 2,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
        }}
      >
        {/* 左侧：品牌标识与面板折叠控制 */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexShrink: 0 }}>
          <Box
            sx={{
              width: 30,
              height: 30,
              borderRadius: 1.5,
              bgcolor: '#07C160',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Style sx={{ color: '#FFFFFF', fontSize: 18 }} />
          </Box>
          <Typography
            variant="subtitle1"
            sx={{
              fontWeight: 600,
              fontSize: 15,
              color: '#191919',
              letterSpacing: '-0.1px',
              whiteSpace: 'nowrap',
            }}
          >
            NewsCard AI
          </Typography>
        </Box>

        <Divider orientation="vertical" flexItem sx={{ my: 1.5, borderColor: '#E5E7EB' }} />

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
          <Tooltip title={showTemplatePanel ? '收起主题库' : '展开主题库'}>
            <IconButton
              size="small"
              onClick={() => setShowTemplatePanel(prev => !prev)}
              aria-label={showTemplatePanel ? '收起主题库' : '展开主题库'}
              sx={{
                width: 30,
                height: 30,
                bgcolor: showTemplatePanel ? '#E7F8EE' : 'transparent',
                color: showTemplatePanel ? '#04783A' : '#606266',
                '&:hover': {
                  bgcolor: showTemplatePanel ? '#D1F2DF' : '#F2F3F5',
                },
              }}
            >
              <ViewSidebar sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
          <Tooltip title={showSidebar ? '收起编辑栏' : '展开编辑栏'}>
            <IconButton
              size="small"
              onClick={() => setShowSidebar(prev => !prev)}
              aria-label={showSidebar ? '收起编辑栏' : '展开编辑栏'}
              sx={{
                width: 30,
                height: 30,
                bgcolor: showSidebar ? '#E7F8EE' : 'transparent',
                color: showSidebar ? '#04783A' : '#606266',
                '&:hover': {
                  bgcolor: showSidebar ? '#D1F2DF' : '#F2F3F5',
                },
              }}
            >
              <EditNote sx={{ fontSize: 19 }} />
            </IconButton>
          </Tooltip>
        </Box>

        {/* 中部：当前模板与画布元信息 */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            minWidth: 0,
            ml: 0.5,
            overflow: 'hidden',
          }}
        >
          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.5,
              height: 28,
              pl: 1.25,
              pr: 0.5,
              borderRadius: 1.5,
              bgcolor: '#F5F6F7',
              border: '1px solid #E5E7EB',
              minWidth: 0,
              maxWidth: 240,
            }}
          >
            <Typography
              variant="caption"
              noWrap
              sx={{
                color: '#191919',
                fontWeight: 500,
                fontSize: 12,
              }}
            >
              {templateDisplayName}
            </Typography>
            <Tooltip title={copiedTemplateId ? `已复制 ${templateId}` : `复制模板 ID (${templateId})`}>
              <IconButton
                size="small"
                onClick={handleCopyTemplateId}
                aria-label="复制模板 ID"
                sx={{
                  width: 22,
                  height: 22,
                  color: copiedTemplateId ? '#07C160' : '#606266',
                }}
              >
                {copiedTemplateId ? (
                  <Check sx={{ fontSize: 13 }} />
                ) : (
                  <ContentCopy sx={{ fontSize: 13 }} />
                )}
              </IconButton>
            </Tooltip>
          </Box>

          <Typography
            variant="caption"
            sx={{
              color: '#606266',
              fontSize: 12,
              whiteSpace: 'nowrap',
              display: { xs: 'none', lg: 'block' },
            }}
          >
            1920 x 1080
          </Typography>

          <Chip
            label={`${Math.round(scale * 100)}%`}
            size="small"
            sx={{
              height: 24,
              fontSize: 12,
              bgcolor: '#F2F3F5',
              color: '#606266',
              fontWeight: 500,
            }}
          />

          {data && (
            <Chip
              icon={<CheckCircle sx={{ fontSize: 14, color: '#07C160 !important' }} />}
              label="已就绪"
              size="small"
              sx={{
                height: 24,
                fontSize: 12,
                bgcolor: '#E7F8EE',
                color: '#04783A',
                fontWeight: 500,
                '&:hover': {
                  bgcolor: '#E7F8EE',
                },
              }}
            />
          )}
        </Box>

        {/* 右侧：密钥配置、全局设置与导出操作 */}
        <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
          <Tooltip
            title={
              backendLlmConfig?.apiKeyConfigured
                ? 'API 密钥 已配置，点击可更换或修改'
                : 'API 密钥 未配置，点击填写'
            }
          >
            <Chip
              icon={
                backendLlmConfig?.apiKeyConfigured ? (
                  <Box
                    component="span"
                    sx={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      bgcolor: '#07C160',
                      ml: '8px !important',
                    }}
                  />
                ) : (
                  <Key sx={{ fontSize: 14 }} />
                )
              }
              label={backendLlmConfig?.apiKeyConfigured ? 'API 密钥' : 'API 密钥 未配置'}
              size="small"
              variant="outlined"
              color={backendLlmConfig?.apiKeyConfigured ? 'default' : 'warning'}
              onClick={() => {
                setApiKeyDialogNotice(null);
                setShowApiKeyDialog(true);
              }}
              sx={{
                height: 28,
                fontSize: 12,
                cursor: 'pointer',
                borderColor: backendLlmConfig?.apiKeyConfigured ? '#DCDFE6' : undefined,
              }}
            />
          </Tooltip>

          <Tooltip title="全局设置 · Ctrl/Cmd+Enter 生成 · Shift+Alt+←/→ 切换模板 · Shift+Alt+↑/↓ 切换示例">
            <IconButton
              size="small"
              onClick={() => setShowSettingsPanel(true)}
              aria-label="全局设置"
              sx={{
                width: 30,
                height: 30,
                color: '#606266',
              }}
            >
              <Tune sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>

          <Divider orientation="vertical" flexItem sx={{ my: 1.5, borderColor: '#E5E7EB' }} />

          <Button
            variant="outlined"
            size="small"
            disabled={!data || !canDownloadCurrentTemplate || downloadingHtml || downloadingImage}
            onClick={handleDownload}
            startIcon={
              downloadingHtml ? (
                <CircularProgress size={14} color="inherit" />
              ) : (
                <Download sx={{ fontSize: 16 }} />
              )
            }
            sx={{
              height: 30,
              px: 1.5,
              fontSize: 13,
              whiteSpace: 'nowrap',
            }}
          >
            {downloadingHtml ? '准备中...' : '下载 HTML'}
          </Button>

          <Button
            variant="contained"
            size="small"
            disabled={!data || !canDownloadCurrentTemplate || downloadingImage || downloadingHtml}
            onClick={handleDownloadImage}
            startIcon={
              downloadingImage ? (
                <CircularProgress size={14} color="inherit" />
              ) : (
                <ImageIcon sx={{ fontSize: 16 }} />
              )
            }
            sx={{
              height: 30,
              px: 1.75,
              fontSize: 13,
              whiteSpace: 'nowrap',
            }}
          >
            {downloadingImage ? '渲染中...' : `下载 ${globalSettings.exportFormat.toUpperCase()}`}
          </Button>
        </Box>
      </Box>

      {/* 主工作区主体 */}
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        {/* 左侧：可折叠主题选择器 */}
        <Box
          sx={{
            width: showTemplatePanel ? TEMPLATE_PANEL_WIDTH : 0,
            flexShrink: 0,
            overflow: 'hidden',
            display: 'flex',
            transition: 'width 0.24s cubic-bezier(0.4, 0, 0.2, 1)',
            '& > *': {
              width: TEMPLATE_PANEL_WIDTH,
              height: '100%',
            },
          }}
        >
          <TemplateSelector
            currentTemplate={templateId}
            onTemplateChange={setTemplateId}
            hasData={!!data}
            templates={templateSummaries}
          />
        </Box>

        {/* 中部：创作编辑面板 */}
        <Box
          sx={{
            width: showSidebar ? SIDEBAR_WIDTH : 0,
            flexShrink: 0,
            bgcolor: '#FFFFFF',
            borderRight: showSidebar ? '1px solid #E5E7EB' : 'none',
            display: 'flex',
            flexDirection: 'column',
            transition: 'width 0.24s cubic-bezier(0.4, 0, 0.2, 1)',
            overflow: 'hidden',
          }}
        >
          <Box
            sx={{
              width: SIDEBAR_WIDTH,
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
            }}
          >
            {/* 顶部编辑模式切换 Tabs */}
            <Box sx={{ borderBottom: '1px solid #E5E7EB', px: 1 }}>
              <Tabs
                value={editorTab}
                onChange={(_, nextTab: 'input' | 'markdown') => setEditorTab(nextTab)}
                variant="fullWidth"
                aria-label="内容编辑切换"
              >
                <Tab value="input" label="输入原文" />
                <Tab
                  value="markdown"
                  label={
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
                      <span>编辑内容</span>
                      {generatedText.trim().length > 0 && (
                        <Box
                          component="span"
                          sx={{
                            width: 6,
                            height: 6,
                            borderRadius: '50%',
                            bgcolor: '#07C160',
                          }}
                        />
                      )}
                    </Box>
                  }
                />
              </Tabs>
            </Box>

            {/* 编辑主区域 */}
            <Box
              sx={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                p: 2,
                gap: 1,
                minHeight: 0,
                overflow: 'hidden',
              }}
            >
              {editorTab === 'input' ? (
                <>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Typography variant="caption" sx={{ color: '#606266' }}>
                      粘贴新闻或要点，AI 自动提炼为多卡摘要
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Button
                        size="small"
                        variant="text"
                        onClick={() => {
                          setInputText(EXAMPLE_TEXT);
                          setSelectedMockIndex(null);
                        }}
                        sx={{ minWidth: 'auto', px: 1, py: 0.25, minHeight: 24, fontSize: 12 }}
                      >
                        填入示例
                      </Button>
                      <Button
                        size="small"
                        variant="text"
                        onClick={() => setInputText('')}
                        disabled={!inputText}
                        sx={{
                          minWidth: 'auto',
                          px: 1,
                          py: 0.25,
                          minHeight: 24,
                          fontSize: 12,
                          color: '#606266',
                        }}
                      >
                        清空
                      </Button>
                    </Box>
                  </Box>
                  <TextField
                    multiline
                    fullWidth
                    placeholder="在此粘贴新闻、文章或要点文本，点击下方按钮由 AI 自动提炼为卡片..."
                    value={inputText}
                    onChange={e => setInputText(e.target.value)}
                    sx={{
                      flex: 1,
                      '& .MuiInputBase-root': {
                        height: '100%',
                        fontSize: 13,
                        lineHeight: 1.6,
                        alignItems: 'flex-start',
                        bgcolor: '#FFFFFF',
                        p: 0,
                      },
                      '& .MuiInputBase-input': {
                        height: '100% !important',
                        overflow: 'auto !important',
                        resize: 'none',
                        p: 1.5,
                        boxSizing: 'border-box',
                      },
                    }}
                    inputProps={{
                      style: { overflow: 'auto' },
                    }}
                  />
                </>
              ) : (
                <>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                    <Typography variant="caption" sx={{ color: '#606266' }}>
                      可直接微调结构化 Markdown 内容
                    </Typography>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<PlayArrow sx={{ fontSize: 15 }} />}
                      onClick={handleApply}
                      disabled={!generatedText.trim()}
                      sx={{
                        height: 26,
                        minHeight: 26,
                        px: 1.25,
                        fontSize: 12,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      应用修改
                    </Button>
                  </Box>
                  <TextField
                    multiline
                    fullWidth
                    placeholder="结构化 Markdown 内容将显示在这里..."
                    value={generatedText}
                    onChange={e => setGeneratedText(e.target.value)}
                    sx={{
                      flex: 1,
                      '& .MuiInputBase-root': {
                        height: '100%',
                        fontSize: 12,
                        lineHeight: 1.55,
                        alignItems: 'flex-start',
                        bgcolor: '#FAFAFB',
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                        p: 0,
                      },
                      '& .MuiInputBase-input': {
                        height: '100% !important',
                        overflow: 'auto !important',
                        resize: 'none',
                        p: 1.5,
                        boxSizing: 'border-box',
                      },
                    }}
                    inputProps={{
                      style: { overflow: 'auto' },
                    }}
                  />
                </>
              )}
            </Box>

            {/* 快捷示例卡片栏 */}
            <Box
              sx={{
                px: 2,
                py: 1.25,
                borderTop: '1px solid #E5E7EB',
                bgcolor: '#FAFAFB',
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                flexWrap: 'wrap',
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 500,
                  color: '#606266',
                  whiteSpace: 'nowrap',
                }}
              >
                示例卡片
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap', flex: 1 }}>
                {MOCK_SCENARIOS.map((item, index) => {
                  const isSelected = selectedMockIndex === index;
                  return (
                    <Tooltip key={index} title={`${item.cards.length} 张卡片示例`}>
                      <Box
                        component="button"
                        type="button"
                        onClick={() => handleSelectMock(index)}
                        sx={{
                          width: 26,
                          height: 24,
                          borderRadius: 1,
                          border: '1px solid',
                          borderColor: isSelected ? '#07C160' : '#DCDFE6',
                          bgcolor: isSelected ? '#E7F8EE' : '#FFFFFF',
                          color: isSelected ? '#04783A' : '#606266',
                          fontSize: 12,
                          fontWeight: isSelected ? 600 : 500,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          p: 0,
                          fontFamily: 'inherit',
                          transition: 'all 0.15s',
                          '&:hover': {
                            borderColor: '#07C160',
                            color: '#04783A',
                            bgcolor: '#E7F8EE',
                          },
                        }}
                      >
                        {index + 1}
                      </Box>
                    </Tooltip>
                  );
                })}
              </Box>
            </Box>

            {/* 底部固定生成操作栏 */}
            <Box
              sx={{
                p: 2,
                pt: 1.5,
                borderTop: '1px solid #E5E7EB',
                bgcolor: '#FFFFFF',
              }}
            >
              <Button
                fullWidth
                variant="contained"
                size="medium"
                onClick={handleGenerate}
                disabled={loading || !inputText.trim()}
                startIcon={
                  loading ? (
                    <CircularProgress size={16} color="inherit" />
                  ) : (
                    <AutoAwesome sx={{ fontSize: 18 }} />
                  )
                }
                sx={{
                  height: 38,
                  fontWeight: 500,
                  fontSize: 14,
                }}
              >
                {loading ? '正在生成卡片...' : 'AI 生成卡片'}
              </Button>
            </Box>
          </Box>
        </Box>

        {/* 右侧：画布预览舞台 */}
        <Box
          ref={containerRef}
          sx={{
            flex: 1,
            minWidth: 0,
            bgcolor: '#F5F6F7',
            backgroundImage: 'radial-gradient(#D5D9E0 1px, transparent 1px)',
            backgroundSize: '20px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            p: 3,
            overflow: 'hidden',
          }}
        >
          <Paper
            elevation={0}
            sx={{
              position: 'relative',
              width: 1920 * scale,
              height: 1080 * scale,
              borderRadius: 0,
              overflow: 'hidden',
              border: '1px solid #E5E7EB',
              boxShadow: '0 8px 30px rgba(0, 0, 0, 0.08)',
              bgcolor: md3Colors.surface.surfaceContainerLowest,
            }}
          >
            {templateLoadError && !templateLoading ? (
              <Box
                sx={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: md3Colors.surface.onSurfaceVariant,
                  flexDirection: 'column',
                  gap: 1,
                  px: 3,
                  textAlign: 'center',
                }}
              >
                <Typography variant="caption" color="error">
                  {`模板加载失败：${templateLoadError}`}
                </Typography>
              </Box>
            ) : currentTemplate ? (
              <>
                <Canvas
                  data={data}
                  template={currentTemplate}
                  scale={scale}
                  bottomReservedPx={globalSettings.bottomReservedPx}
                />
                {templateLoading && (
                  <Box
                    sx={{
                      position: 'absolute',
                      top: 12,
                      right: 12,
                      zIndex: 10,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 1,
                      px: 1.5,
                      py: 0.75,
                      borderRadius: 999,
                      bgcolor: 'rgba(255, 255, 255, 0.92)',
                      color: md3Colors.surface.onSurfaceVariant,
                      border: '1px solid #E5E7EB',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
                      pointerEvents: 'none',
                    }}
                  >
                    <CircularProgress size={14} />
                    <Typography variant="caption">正在切换模板...</Typography>
                  </Box>
                )}
              </>
            ) : (
              <Box
                sx={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: md3Colors.surface.onSurfaceVariant,
                  flexDirection: 'column',
                  gap: 1,
                }}
              >
                <CircularProgress size={22} />
                <Typography variant="caption">正在加载模板...</Typography>
              </Box>
            )}
          </Paper>
        </Box>
      </Box>

      <GlobalSettingsDrawer
        open={showSettingsPanel}
        settings={globalSettings}
        cdnIconCount={cdnIconList.length}
        backendLlmConfig={backendLlmConfig}
        backendLlmConfigLoading={backendLlmConfigLoading}
        backendLlmConfigError={backendLlmConfigError}
        onClose={() => setShowSettingsPanel(false)}
        onReset={handleResetGlobalSettings}
        onUpdateApiBaseUrl={updateApiBaseUrl}
        onUpdateSettings={updateGlobalSettings}
        onUpdateIconMappingSetting={updateIconMappingSetting}
      />

      <ApiKeyDialog
        open={showApiKeyDialog}
        config={backendLlmConfig}
        apiBaseUrl={globalSettings.llm.baseURL}
        notice={apiKeyDialogNotice}
        onClose={() => {
          setShowApiKeyDialog(false);
          setApiKeyDialogNotice(null);
        }}
        onSaved={config => {
          setBackendLlmConfig(config);
          setBackendLlmConfigError(null);
          setApiKeyDialogNotice(null);
          setBackendConfigRefresh(prev => prev + 1);
        }}
      />
    </Box>
  );
};

export default App;
