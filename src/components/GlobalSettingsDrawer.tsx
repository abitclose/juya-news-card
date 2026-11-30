import React from 'react';
import {
  Box,
  Typography,
  TextField,
  Chip,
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
import { md3Colors } from '../theme/md3-theme';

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
          bgcolor: md3Colors.surface.surfaceContainerLow,
          borderLeft: '1px solid',
          borderColor: md3Colors.surface.outlineVariant,
          p: 2,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
        },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Tune sx={{ fontSize: 18, color: md3Colors.primary.main }} />
        <Typography variant="subtitle2" sx={{ color: md3Colors.surface.onSurface }}>
          全局设置
        </Typography>
        <Box sx={{ flex: 1 }} />
        <Chip
          label="重置"
          size="small"
          variant="outlined"
          onClick={onReset}
          sx={{ cursor: 'pointer', height: 24, fontSize: 12 }}
        />
        <Chip
          label="关闭"
          size="small"
          onClick={onClose}
          sx={{ cursor: 'pointer', height: 24, fontSize: 12 }}
        />
      </Box>

      <Typography variant="caption" sx={{ color: md3Colors.surface.onSurfaceVariant }}>
        这些设置将全局影响预览、导出与 LLM 生成。
      </Typography>

      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
          overflowY: 'auto',
          pr: 0.5,
        }}
      >
        <Typography
          variant="caption"
          sx={{
            color: md3Colors.surface.onSurfaceVariant,
            fontWeight: 500,
            letterSpacing: '0.4px',
            mt: 0.5,
          }}
        >
          布局
        </Typography>
        <TextField
          size="small"
          fullWidth
          type="number"
          label="底部预留高度（像素）"
          value={settings.bottomReservedPx}
          onChange={(event) => {
            const value = parseIntInput(event.target.value);
            if (value === null) return;
            onUpdateSettings(prev => ({ ...prev, bottomReservedPx: value }));
          }}
        />

        <Typography
          variant="caption"
          sx={{
            color: md3Colors.surface.onSurfaceVariant,
            fontWeight: 500,
            letterSpacing: '0.4px',
            mt: 1,
          }}
        >
          导出
        </Typography>
        <FormControl size="small" fullWidth>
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
                  <Typography variant="caption" sx={{ color: md3Colors.surface.onSurfaceVariant }}>
                    {opt.description}
                  </Typography>
                </Box>
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" fullWidth disabled={settings.exportFormat !== 'png'}>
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
                  <Typography variant="caption" sx={{ color: md3Colors.surface.onSurfaceVariant }}>
                    {opt.description}
                  </Typography>
                </Box>
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Typography
          variant="caption"
          sx={{
            color: md3Colors.surface.onSurfaceVariant,
            fontWeight: 500,
            letterSpacing: '0.4px',
            mt: 0.5,
          }}
        >
          生成请求（应用后端）
        </Typography>
        <Typography variant="caption" sx={{ color: md3Colors.surface.onSurfaceVariant }}>
          这里配置的是本项目后端 `/api/generate` 的地址，不是上游 LLM 的 Base URL。
        </Typography>
        <TextField
          size="small"
          fullWidth
          label="应用后端 API 地址"
          value={settings.llm.baseURL}
          onChange={(event) => onUpdateApiBaseUrl(event.target.value)}
          helperText="例如 `/api` 或 `http://127.0.0.1:3000/api`；默认仅允许同源地址。"
        />
        <Typography
          variant="caption"
          sx={{
            color: md3Colors.surface.onSurfaceVariant,
            fontWeight: 500,
            letterSpacing: '0.4px',
            mt: 1,
          }}
        >
          LLM 运行时（服务端只读）
        </Typography>
        {backendLlmConfigLoading && (
          <Typography variant="caption" sx={{ color: md3Colors.surface.onSurfaceVariant }}>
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
        />
        <Box sx={{ display: 'flex', gap: 1 }}>
          <TextField
            size="small"
            fullWidth
            label="温度"
            value={readOnlyValue(backendLlmConfig?.temperature)}
            InputProps={{ readOnly: true }}
          />
          <TextField
            size="small"
            fullWidth
            label="Top P（核采样）"
            value={readOnlyValue(backendLlmConfig?.topP)}
            InputProps={{ readOnly: true }}
          />
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <TextField
            size="small"
            fullWidth
            label="最大 Token 数（0 为自动）"
            value={readOnlyValue(backendLlmConfig?.maxTokens)}
            InputProps={{ readOnly: true }}
          />
          <TextField
            size="small"
            fullWidth
            label="超时（毫秒）"
            value={readOnlyValue(backendLlmConfig?.timeoutMs)}
            InputProps={{ readOnly: true }}
          />
        </Box>
        <TextField
          size="small"
          fullWidth
          label="最大重试次数"
          value={readOnlyValue(backendLlmConfig?.maxRetries)}
          InputProps={{ readOnly: true }}
        />
        <TextField
          size="small"
          fullWidth
          label="服务端 LLM 接口地址"
          value={readOnlyValue(backendLlmConfig?.baseURL)}
          InputProps={{ readOnly: true }}
        />
        <TextField
          size="small"
          fullWidth
          label="允许的模型"
          value={readOnlyValue((backendLlmConfig?.allowedModels || []).join(', '))}
          InputProps={{ readOnly: true }}
        />
        <TextField
          size="small"
          fullWidth
          label="允许前端覆盖 LLM 设置"
          value={backendLlmConfig?.allowClientLlmSettings ? '已启用' : '已禁用'}
          InputProps={{ readOnly: true }}
        />

        <Typography
          variant="caption"
          sx={{
            color: md3Colors.surface.onSurfaceVariant,
            fontWeight: 500,
            letterSpacing: '0.4px',
            mt: 1,
          }}
        >
          图标库覆盖
        </Typography>
        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={settings.iconMapping?.enabled || false}
              onChange={(event) => onUpdateIconMappingSetting('enabled', event.target.checked)}
            />
          }
          label={
            <Typography variant="body2" sx={{ color: md3Colors.surface.onSurfaceVariant }}>
              启用 CDN 图标匹配
            </Typography>
          }
        />
        {settings.iconMapping?.enabled && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 0.5 }}>
            <TextField
              size="small"
              fullWidth
              label="CDN 地址（JSON 数组）"
              value={settings.iconMapping.cdnUrl}
              onChange={(event) => onUpdateIconMappingSetting('cdnUrl', event.target.value)}
            />
            <TextField
              size="small"
              fullWidth
              label="兜底图标"
              value={settings.iconMapping.fallbackIcon}
              onChange={(event) => onUpdateIconMappingSetting('fallbackIcon', event.target.value)}
            />
            <Typography variant="caption" sx={{ color: md3Colors.surface.onSurfaceVariant }}>
              已加载图标：{cdnIconCount}
            </Typography>
          </Box>
        )}
      </Box>
    </Drawer>
  );
};

export default GlobalSettingsDrawer;
