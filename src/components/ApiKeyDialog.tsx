import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Key, Visibility, VisibilityOff } from '@mui/icons-material';
import {
  updateBackendLlmSettings,
  type BackendLlmRuntimeConfig,
} from '../services/backend-config-service';

const DEFAULT_BASE_URL = 'https://api.deepseek.com/v1';
const DEFAULT_MODEL = 'deepseek-chat';

interface ApiKeyDialogProps {
  open: boolean;
  /** Latest backend config ('' when the request failed). */
  config: BackendLlmRuntimeConfig | null;
  /** App Backend API Base URL used by the rest of the client (usually '' -> /api). */
  apiBaseUrl?: string;
  /** Extra hint shown as an alert, e.g. "API Key 未配置" or a 401 message. */
  notice?: string | null;
  onClose: () => void;
  onSaved: (config: BackendLlmRuntimeConfig) => void;
}

const ApiKeyDialog: React.FC<ApiKeyDialogProps> = ({
  open,
  config,
  apiBaseUrl,
  notice,
  onClose,
  onSaved,
}) => {
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState(DEFAULT_BASE_URL);
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const existingKey = Boolean(config?.apiKeyConfigured);
  const maskedKey = config?.apiKeyMasked || '';

  useEffect(() => {
    if (!open) return;
    setApiKey('');
    setBaseUrl(config?.baseURL?.trim() || DEFAULT_BASE_URL);
    setModel(config?.model?.trim() || DEFAULT_MODEL);
    setShowKey(false);
    setSaving(false);
    setError(null);
    setSuccess(null);
  }, [open, config]);

  const handleSave = useCallback(async () => {
    setError(null);
    setSuccess(null);

    const trimmedKey = apiKey.trim();
    const trimmedBase = baseUrl.trim();
    const trimmedModel = model.trim();

    if (!trimmedKey && !existingKey) {
      setError('请输入 API 密钥（例如 DeepSeek 平台的 sk-...）。');
      return;
    }
    if (!trimmedModel) {
      setError('请输入模型名称，例如 deepseek-chat。');
      return;
    }
    if (trimmedBase && !/^https?:\/\//i.test(trimmedBase)) {
      setError('API 地址必须以 http:// 或 https:// 开头。');
      return;
    }

    setSaving(true);
    try {
      const saved = await updateBackendLlmSettings(
        {
          ...(trimmedKey ? { llmApiKey: trimmedKey } : {}),
          llmBaseUrl: trimmedBase,
          llmModel: trimmedModel,
        },
        apiBaseUrl
      );
      onSaved(saved);
      setSuccess('API Key 已保存并生效，可以直接开始生成卡片了。');
      window.setTimeout(() => {
        onClose();
      }, 900);
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : String(saveError);
      setError(message);
    } finally {
      setSaving(false);
    }
  }, [apiBaseUrl, apiKey, baseUrl, existingKey, model, onClose, onSaved]);

  return (
    <Dialog
      open={open}
      onClose={saving ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          bgcolor: '#FFFFFF',
          borderRadius: '12px',
          border: '1px solid #E5E7EB',
        },
      }}
    >
      <DialogTitle
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          px: 3,
          py: 2,
          bgcolor: '#FFFFFF',
        }}
      >
        <Box
          sx={{
            width: 32,
            height: 32,
            borderRadius: '8px',
            bgcolor: '#E7F8EE',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Key sx={{ fontSize: 18, color: '#07C160' }} />
        </Box>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#191919', fontSize: 16 }}>
          API 密钥设置
        </Typography>
      </DialogTitle>
      <DialogContent
        dividers
        sx={{
          px: 3,
          py: 2.5,
          borderColor: '#E5E7EB',
          bgcolor: '#FFFFFF',
        }}
      >
        <Stack spacing={2.25}>
          {notice && !success && !error ? (
            <Alert severity="warning">{notice}</Alert>
          ) : null}
          {error ? <Alert severity="error">{error}</Alert> : null}
          {success ? <Alert severity="success">{success}</Alert> : null}

          <Typography variant="body2" sx={{ color: '#606266', lineHeight: 1.6 }}>
            填写大模型平台的 API 密钥，保存后会立即用于生成卡片；密钥仅保存在本机
            <Box
              component="code"
              sx={{
                mx: 0.5,
                px: 0.75,
                py: 0.125,
                borderRadius: '4px',
                bgcolor: '#F2F3F5',
                color: '#191919',
                fontSize: 12,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              }}
            >
              data\settings.json
            </Box>
            中，不会上传到其他服务。
          </Typography>

          <TextField
            size="small"
            label="API 密钥"
            type={showKey ? 'text' : 'password'}
            value={apiKey}
            onChange={event => setApiKey(event.target.value)}
            fullWidth
            autoFocus
            placeholder={existingKey ? `${maskedKey}（留空则保持不变）` : 'sk-...'}
            helperText={
              existingKey
                ? `当前已配置：${maskedKey}（来源：${config?.apiKeySource === 'env' ? '内置 .env' : '本地设置'}）。留空则沿用当前密钥。`
                : '首次使用请填写，例如 DeepSeek 平台申请的 sk-...'
            }
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    aria-label={showKey ? '隐藏密钥' : '显示密钥'}
                    onClick={() => setShowKey(prev => !prev)}
                    edge="end"
                    size="small"
                  >
                    {showKey ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />

          <TextField
            size="small"
            label="API 地址（Base URL）"
            value={baseUrl}
            onChange={event => setBaseUrl(event.target.value)}
            fullWidth
            placeholder={DEFAULT_BASE_URL}
            helperText="OpenAI 兼容接口地址。DeepSeek 默认 https://api.deepseek.com/v1；官方 OpenAI 为 https://api.openai.com/v1。"
          />

          <TextField
            size="small"
            label="模型名称"
            value={model}
            onChange={event => setModel(event.target.value)}
            fullWidth
            placeholder={DEFAULT_MODEL}
            helperText="例如 deepseek-chat（DeepSeek）、gpt-4o-mini（OpenAI）。"
          />

          <Box
            sx={{
              px: 1.5,
              py: 1,
              borderRadius: '8px',
              bgcolor: '#F7F8FA',
              border: '1px solid #E5E7EB',
            }}
          >
            <Typography variant="caption" sx={{ color: '#606266' }}>
              保存时会自动调用一次接口校验密钥有效性，校验失败不会覆盖现有配置。
            </Typography>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions
        sx={{
          px: 3,
          py: 2,
          gap: 1,
          bgcolor: '#FAFAFB',
        }}
      >
        <Button
          onClick={onClose}
          disabled={saving}
          variant="outlined"
          sx={{
            color: '#606266',
            borderColor: '#DCDFE6',
            bgcolor: '#FFFFFF',
            '&:hover': {
              bgcolor: '#F2F3F5',
              borderColor: '#C0C4CC',
              color: '#191919',
            },
          }}
        >
          取消
        </Button>
        <Button
          onClick={handleSave}
          variant="contained"
          disabled={saving || Boolean(success)}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <Key sx={{ fontSize: 17 }} />}
          sx={{
            bgcolor: '#07C160',
            color: '#FFFFFF',
            '&:hover': {
              bgcolor: '#06AD56',
            },
          }}
        >
          {saving ? '校验并保存中...' : '测试并保存'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ApiKeyDialog;
