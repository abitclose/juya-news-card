import React from 'react';
import {
  Box,
  Button,
  Divider,
  Typography,
  TextField,
  Drawer,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
} from '@mui/material';
import { Tune } from '@mui/icons-material';
import type { AppGlobalSettings } from '../utils/global-settings';
import { EXPORT_FORMAT_OPTIONS, PNG_RENDERER_OPTIONS } from '../utils/global-settings';
import type { BackendLlmRuntimeConfig } from '../services/backend-config-service';

const sectionCardSx = {
  bgcolor: '#F7F8FA',
  border: '1px solid #E5E7EB',
  borderRadius: '8px',
  p: 1.5,
  display: 'flex',
  flexDirection: 'column',
  gap: 1.25,
} as const;

const sectionTitleSx = {
  color: '#303133',
  fontWeight: 600,
  fontSize: 12,
  letterSpacing: '0.2px',
} as const;

const editableFieldSx = {
  '& .MuiOutlinedInput-root': {
    bgcolor: '#FFFFFF',
  },
} as const;

const readOnlyFieldSx = {
  '& .MuiOutlinedInput-root': {
    bgcolor: '#F2F3F5',
    '& .MuiOutlinedInput-notchedOutline': {
      borderColor: '#E5E7EB',
    },
    '&:hover .MuiOutlinedInput-notchedOutline': {
      borderColor: '#E5E7EB',
    },
    '&.Mui-focused': {
      boxShadow: 'none',
      '& .MuiOutlinedInput-notchedOutline': {
        borderColor: '#DCDFE6',
      },
    },
  },
  '& .MuiInputBase-input': {
    color: '#606266',
    cursor: 'default',
  },
  '& .MuiInputLabel-root': {
    color: '#909399',
    '&.Mui-focused': {
      color: '#606266',
    },
  },
} as const;

interface GlobalSettingsDrawerProps {
  open: boolean;
  settings: AppGlobalSettings;
  cdnIconCount: number;
  backendLlmConfig: BackendLlmRuntimeConfig | null;
  backendLlmConfigLoading: boolean;
  backendLlmConfigError: string | null;
  onClose: () => void;
  onReset: () => void;
  onUpdateApiBaseUrl: (value: string) => void;
  onUpdateSettings: (updater: (prev: AppGlobalSettings) => AppGlobalSettings) => void;
  onUpdateIconMappingSetting: <K extends keyof AppGlobalSettings['iconMapping']>(
    key: K,
    value: AppGlobalSettings['iconMapping'][K]
  ) => void;
}

const GlobalSettingsDrawer: React.FC<GlobalSettingsDrawerProps> = ({
  open,
  settings,
  cdnIconCount,
  backendLlmConfig,
  backendLlmConfigLoading,
  backendLlmConfigError,
  onClose,
  onReset,
  onUpdateApiBaseUrl,
  onUpdateSettings,
  onUpdateIconMappingSetting,
}) => {
  const parseIntInput = (value: string): number | null => {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const readOnlyValue = (value: unknown, fallback = '暂无'): string => {
    const text = String(value ?? '').trim();
    return text || fallback;
  };

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: 420 },
          bgcolor: '#FFFFFF',
          borderLeft: '1px solid #E5E7EB',
          p: 0,
          display: 'flex',
          flexDirection: 'column',
        },
      }}
    >
      {/* Header */}
      <Box sx={{ px: 2.5, pt: 2, pb: 1.5, bgcolor: '#FFFFFF' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box
            sx={{
              width: 28,
              height: 28,
              borderRadius: '8px',
              bgcolor: '#E7F8EE',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Tune sx={{ fontSize: 16, color: '#07C160' }} />
          </Box>
          <Typography variant="subtitle1" sx={{ color: '#191919', fontWeight: 600, fontSize: 15 }}>
            全局设置
          </Typography>
          <Box sx={{ flex: 1 }} />
          <Button
            size="small"
            variant="outlined"
            onClick={onReset}
            sx={{
              minWidth: 'auto',
              px: 1.25,
              height: 28,
              minHeight: 28,
              fontSize: 12,
              color: '#606266',
              borderColor: '#DCDFE6',
              '&:hover': {
                borderColor: '#C0C4CC',
                bgcolor: '#F5F6F7',
                color: '#191919',
              },
            }}
          >
            重置
          </Button>
          <Button
            size="small"
            variant="text"
            onClick={onClose}
            sx={{
              minWidth: 'auto',
              px: 1.25,
              height: 28,
              minHeight: 28,
              fontSize: 12,
              color: '#303133',
              bgcolor: '#F2F3F5',
              '&:hover': {
                bgcolor: '#EAECEF',
              },
            }}
          >
            关闭
          </Button>
        </Box>
        <Typography variant="caption" sx={{ display: 'block', mt: 1, color: '#606266' }}>
          这些设置将全局影响预览、导出与 LLM 生成。
        </Typography>
      </Box>

      <Divider sx={{ m: 0, borderColor: '#E5E7EB' }} />

      {/* Scrollable Sections */}
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          overflowY: 'auto',
          p: 2,
          bgcolor: '#FFFFFF',
        }}
      >
        {/* 布局 */}
        <Box sx={sectionCardSx}>
          <Typography variant="caption" sx={sectionTitleSx}>
            布局
          </Typography>
          <TextField
            size="small"
            fullWidth
            type="number"
            label="底部预留高度（像素）"
            value={settings.bottomReservedPx}
            sx={editableFieldSx}
            onChange={(event) => {
              const value = parseIntInput(event.target.value);
              if (value === null) return;
              onUpdateSettings(prev => ({ ...prev, bottomReservedPx: value }));
            }}
          />
        </Box>

        {/* 导出 */}
        <Box sx={sectionCardSx}>
          <Typography variant="caption" sx={sectionTitleSx}>
            导出
          </Typography>
          <FormControl size="small" fullWidth sx={editableFieldSx}>
            <InputLabel>图片格式</InputLabel>
            <Select
              value={settings.exportFormat}
              label="图片格式"
              onChange={(event) =>
                onUpdateSettings(prev => ({
                  ...prev,
                  exportFormat: event.target.value as 'png' | 'svg',
                }))
              }
            >
              {EXPORT_FORMAT_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  <Box>
                    <Typography variant="body2">{opt.label}</Typography>
                    <Typography variant="caption" sx={{ color: '#606266' }}>
                      {opt.description}
                    </Typography>
                  </Box>
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl
            size="small"
            fullWidth
            disabled={settings.exportFormat !== 'png'}
            sx={settings.exportFormat === 'png' ? editableFieldSx : undefined}
          >
            <InputLabel>PNG 渲染方式</InputLabel>
            <Select
              value={settings.pngRenderer}
              label="PNG 渲染方式"
              onChange={(event) =>
                onUpdateSettings(prev => ({
                  ...prev,
                  pngRenderer: event.target.value as AppGlobalSettings['pngRenderer'],
                }))
              }
            >
              {PNG_RENDERER_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  <Box>
                    <Typography variant="body2">{opt.label}</Typography>
                    <Typography variant="caption" sx={{ color: '#606266' }}>
                      {opt.description}
                    </Typography>
                  </Box>
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>

        {/* 应用后端 */}
        <Box sx={sectionCardSx}>
          <Typography variant="caption" sx={sectionTitleSx}>
            生成请求（应用后端）
          </Typography>
          <Typography variant="caption" sx={{ color: '#606266', mt: -0.5 }}>
            这里配置的是本项目后端 `/api/generate` 的地址，不是上游 LLM 的 Base URL。
          </Typography>
          <TextField
            size="small"
            fullWidth
            label="应用后端 API 地址"
            value={settings.llm.baseURL}
            sx={editableFieldSx}
            onChange={(event) => onUpdateApiBaseUrl(event.target.value)}
            helperText="例如 `/api` 或 `http://127.0.0.1:3000/api`；默认仅允许同源地址。"
          />
        </Box>

        {/* LLM 运行时（服务端只读） */}
        <Box sx={sectionCardSx}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography variant="caption" sx={sectionTitleSx}>
              LLM 运行时（服务端只读）
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontSize: 11,
                color: '#606266',
                bgcolor: '#EAECEF',
                px: 0.75,
                py: 0.125,
                borderRadius: '4px',
              }}
            >
              只读
            </Typography>
          </Box>
          {backendLlmConfigLoading && (
            <Typography variant="caption" sx={{ color: '#606266' }}>
              正在加载后端配置...
            </Typography>
          )}
          {backendLlmConfigError && (
            <Typography variant="caption" sx={{ color: 'error.main' }}>
              {backendLlmConfigError}
            </Typography>
          )}
          <TextField
            size="small"
            fullWidth
            label="模型"
            value={readOnlyValue(backendLlmConfig?.model)}
            InputProps={{ readOnly: true }}
            sx={readOnlyFieldSx}
          />
          <Box sx={{ display: 'flex', gap: 1 }}>
            <TextField
              size="small"
              fullWidth
              label="温度"
              value={readOnlyValue(backendLlmConfig?.temperature)}
              InputProps={{ readOnly: true }}
              sx={readOnlyFieldSx}
            />
            <TextField
              size="small"
              fullWidth
              label="Top P（核采样）"
              value={readOnlyValue(backendLlmConfig?.topP)}
              InputProps={{ readOnly: true }}
              sx={readOnlyFieldSx}
            />
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <TextField
              size="small"
              fullWidth
              label="最大 Token 数（0 为自动）"
              value={readOnlyValue(backendLlmConfig?.maxTokens)}
              InputProps={{ readOnly: true }}
              sx={readOnlyFieldSx}
            />
            <TextField
              size="small"
              fullWidth
              label="超时（毫秒）"
              value={readOnlyValue(backendLlmConfig?.timeoutMs)}
              InputProps={{ readOnly: true }}
              sx={readOnlyFieldSx}
            />
          </Box>
          <TextField
            size="small"
            fullWidth
            label="最大重试次数"
            value={readOnlyValue(backendLlmConfig?.maxRetries)}
            InputProps={{ readOnly: true }}
            sx={readOnlyFieldSx}
          />
          <TextField
            size="small"
            fullWidth
            label="服务端 LLM 接口地址"
            value={readOnlyValue(backendLlmConfig?.baseURL)}
            InputProps={{ readOnly: true }}
            sx={readOnlyFieldSx}
          />
          <TextField
            size="small"
            fullWidth
            label="允许的模型"
            value={readOnlyValue((backendLlmConfig?.allowedModels || []).join(', '))}
            InputProps={{ readOnly: true }}
            sx={readOnlyFieldSx}
          />
          <TextField
            size="small"
            fullWidth
            label="允许前端覆盖 LLM 设置"
            value={backendLlmConfig?.allowClientLlmSettings ? '已启用' : '已禁用'}
            InputProps={{ readOnly: true }}
            sx={readOnlyFieldSx}
          />
        </Box>

        {/* 图标库覆盖 */}
        <Box sx={sectionCardSx}>
          <Typography variant="caption" sx={sectionTitleSx}>
            图标库覆盖
          </Typography>
          <FormControlLabel
            sx={{ mx: 0, gap: 1 }}
            control={
              <Switch
                size="small"
                checked={settings.iconMapping?.enabled || false}
                onChange={(event) => onUpdateIconMappingSetting('enabled', event.target.checked)}
              />
            }
            label={
              <Typography variant="body2" sx={{ color: '#303133', fontSize: 13 }}>
                启用 CDN 图标匹配
              </Typography>
            }
          />
          {settings.iconMapping?.enabled && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              <TextField
                size="small"
                fullWidth
                label="CDN 地址（JSON 数组）"
                value={settings.iconMapping.cdnUrl}
                sx={editableFieldSx}
                onChange={(event) => onUpdateIconMappingSetting('cdnUrl', event.target.value)}
              />
              <TextField
                size="small"
                fullWidth
                label="兜底图标"
                value={settings.iconMapping.fallbackIcon}
                sx={editableFieldSx}
                onChange={(event) => onUpdateIconMappingSetting('fallbackIcon', event.target.value)}
              />
              <Typography variant="caption" sx={{ color: '#606266' }}>
                已加载图标：{cdnIconCount}
              </Typography>
            </Box>
          )}
        </Box>
      </Box>
    </Drawer>
  );
};

export default GlobalSettingsDrawer;
