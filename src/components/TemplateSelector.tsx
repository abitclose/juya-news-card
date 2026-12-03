import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  TextField,
  InputAdornment,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Tooltip,
} from '@mui/material';
import {
  Search,
  Close,
  ChevronRight,
  ExpandMore,
  Style,
  ContentCopy,
  Check,
  Star,
  StarBorder,
  Apps,
} from '@mui/icons-material';
import { type TemplateSummary } from '../templates/client-registry';
import { DEFAULT_TEMPLATE, THEME_CATEGORIES } from '../templates/catalog';
import { md3Colors } from '../theme/md3-theme';

const FAVORITES_STORAGE_KEY = 'prompt2view_favorites';

const getStoredFavorites = (): Set<string> => {
  try {
    const stored = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (stored) {
      return new Set(JSON.parse(stored));
    }
  } catch {
    // ignore
  }
  return new Set();
};

const saveFavorites = (favorites: Set<string>): void => {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify([...favorites]));
  } catch {
    // ignore
  }
};

const DRAWER_WIDTH = 260;

interface TemplateSelectorProps {
  currentTemplate: string;
  onTemplateChange: (id: string) => void;
  hasData: boolean;
  templates: Record<string, TemplateSummary>;
}

const TemplateSelector: React.FC<TemplateSelectorProps> = ({
  currentTemplate,
  onTemplateChange,
  hasData,
  templates,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(['product']));
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<Set<string>>(() => getStoredFavorites());
  const [showFavorites, setShowFavorites] = useState(false);

  useEffect(() => {
    saveFavorites(favorites);
  }, [favorites]);

  // 当切换到收藏 Tab 时，自动展开收藏分类
  useEffect(() => {
    if (showFavorites) {
      setExpandedCategories(prev => {
        const next = new Set(prev);
        next.add('favorites');
        return next;
      });
    }
  }, [showFavorites]);

  const toggleFavorite = useCallback((templateId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    setFavorites(prev => {
      const next = new Set(prev);
      if (next.has(templateId)) {
        next.delete(templateId);
      } else {
        next.add(templateId);
      }
      return next;
    });
  }, []);

  const handleCopyId = async (templateId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(templateId);
      setCopiedId(templateId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (error) {
      console.error('Failed to copy template id:', error);
    }
  };

  const filteredCategories = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();

    if (showFavorites) {
      let favoriteIds = [...favorites].filter(id => templates[id]);

      if (query) {
        favoriteIds = favoriteIds.filter(id => {
          const template = templates[id];
          return template && (
            template.name.toLowerCase().includes(query) ||
            template.description?.toLowerCase().includes(query) ||
            template.id.toLowerCase().includes(query)
          );
        });
      }

      if (favoriteIds.length === 0) {
        return [];
      }
      return [{ id: 'favorites', name: '收藏', icon: 'star', themeIds: favoriteIds }];
    }

    if (!query) {
      return THEME_CATEGORIES;
    }

    return THEME_CATEGORIES.map(cat => ({
      ...cat,
      themeIds: cat.themeIds.filter(id => {
        const template = templates[id];
        return template && (
          template.name.toLowerCase().includes(query) ||
          template.description?.toLowerCase().includes(query) ||
          template.id.toLowerCase().includes(query)
        );
      })
    })).filter(cat => cat.themeIds.length > 0);
  }, [favorites, searchQuery, showFavorites, templates]);

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(categoryId)) next.delete(categoryId);
      else next.add(categoryId);
      return next;
    });
  };

  const handleTemplateClick = (templateId: string) => {
    const template = templates[templateId];
    if (template && (hasData || templateId === DEFAULT_TEMPLATE)) {
      onTemplateChange(templateId);
    }
  };

  const templateCount = Object.keys(templates).length;

  return (
    <Box
      sx={{
        width: '100%',
        minWidth: DRAWER_WIDTH,
        height: '100%',
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        bgcolor: '#FFFFFF',
        borderRight: '1px solid #E5E7EB',
        overflow: 'hidden',
      }}
    >
      {/* Header + Controls */}
      <Box
        sx={{
          px: 2,
          pt: 1.75,
          pb: 1.5,
          borderBottom: '1px solid #E5E7EB',
          bgcolor: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          gap: 1.25,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Style sx={{ color: '#07C160', fontSize: 18 }} />
          <Typography
            variant="subtitle2"
            sx={{ fontWeight: 600, color: '#191919', fontSize: 14 }}
          >
            主题
          </Typography>
        </Box>

        {/* Segmented Switcher */}
        <Box
          role="tablist"
          aria-label="主题筛选"
          sx={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '3px',
            p: '3px',
            bgcolor: '#F2F3F5',
            borderRadius: '8px',
          }}
        >
          <Box
            component="button"
            type="button"
            role="tab"
            aria-selected={!showFavorites}
            onClick={() => setShowFavorites(false)}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 0.5,
              height: 28,
              px: 1,
              border: 'none',
              borderRadius: '6px',
              bgcolor: !showFavorites ? '#FFFFFF' : 'transparent',
              color: !showFavorites ? '#07C160' : '#606266',
              boxShadow: !showFavorites ? '0 1px 2px rgba(0, 0, 0, 0.06)' : 'none',
              fontSize: 12,
              fontWeight: !showFavorites ? 600 : 500,
              fontFamily: 'inherit',
              cursor: 'pointer',
              transition: 'all 0.15s',
              whiteSpace: 'nowrap',
              '&:hover': {
                color: !showFavorites ? '#07C160' : '#191919',
              },
            }}
          >
            <Apps sx={{ fontSize: 14, color: !showFavorites ? '#07C160' : '#606266' }} />
            <span>{`全部 (${templateCount})`}</span>
          </Box>
          <Box
            component="button"
            type="button"
            role="tab"
            aria-selected={showFavorites}
            onClick={() => setShowFavorites(true)}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 0.5,
              height: 28,
              px: 1,
              border: 'none',
              borderRadius: '6px',
              bgcolor: showFavorites ? '#FFFFFF' : 'transparent',
              color: showFavorites ? '#07C160' : '#606266',
              boxShadow: showFavorites ? '0 1px 2px rgba(0, 0, 0, 0.06)' : 'none',
              fontSize: 12,
              fontWeight: showFavorites ? 600 : 500,
              fontFamily: 'inherit',
              cursor: 'pointer',
              transition: 'all 0.15s',
              whiteSpace: 'nowrap',
              '&:hover': {
                color: showFavorites ? '#07C160' : '#191919',
              },
            }}
          >
            <Star sx={{ fontSize: 14, color: showFavorites ? '#07C160' : '#606266' }} />
            <span>{`收藏 (${favorites.size})`}</span>
          </Box>
        </Box>

        {/* Search */}
        <TextField
          fullWidth
          size="small"
          placeholder="搜索主题..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          sx={{
            '& .MuiOutlinedInput-root': {
              bgcolor: '#FFFFFF',
              borderRadius: '6px',
              fontSize: 13,
              '& .MuiOutlinedInput-input': {
                py: '6px',
                fontSize: 13,
              },
            },
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start" sx={{ mr: 0.5 }}>
                <Search sx={{ fontSize: 16, color: '#909399' }} />
              </InputAdornment>
            ),
            endAdornment: searchQuery ? (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  onClick={() => setSearchQuery('')}
                  edge="end"
                  aria-label="清空搜索"
                >
                  <Close sx={{ fontSize: 15, color: '#909399' }} />
                </IconButton>
              </InputAdornment>
            ) : undefined,
          }}
        />
      </Box>

      {/* Theme List */}
      <Box sx={{ flex: 1, overflowY: 'auto', bgcolor: '#FFFFFF' }}>
        {filteredCategories.map(category => {
          const isExpanded = expandedCategories.has(category.id) || !!searchQuery;
          const categoryTemplates = category.themeIds.map(id => templates[id]).filter(Boolean);
          if (categoryTemplates.length === 0) return null;

          return (
            <Box key={category.id}>
              {/* Category Header */}
              <Box
                component="button"
                type="button"
                onClick={() => toggleCategory(category.id)}
                aria-expanded={isExpanded}
                sx={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.75,
                  px: 1.5,
                  py: 1,
                  border: 'none',
                  borderBottom: '1px solid #F2F3F5',
                  bgcolor: '#FAFAFB',
                  color: '#191919',
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  fontSize: 'inherit',
                  outline: 'none',
                  transition: 'background-color 0.15s',
                  position: 'sticky',
                  top: 0,
                  zIndex: 1,
                  '&:hover': {
                    bgcolor: '#F2F3F5',
                  },
                }}
              >
                {isExpanded ? (
                  <ExpandMore sx={{ fontSize: 16, color: '#606266' }} />
                ) : (
                  <ChevronRight sx={{ fontSize: 16, color: '#606266' }} />
                )}
                <span className="material-icons" style={{ fontSize: 16, color: '#606266' }}>
                  {category.icon}
                </span>
                <Typography
                  variant="caption"
                  sx={{
                    flex: 1,
                    fontWeight: 600,
                    color: '#303133',
                    fontSize: 12,
                    letterSpacing: '0.1px',
                  }}
                >
                  {category.name}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: '#909399',
                    fontSize: 11,
                    fontWeight: 500,
                    bgcolor: '#F2F3F5',
                    px: 0.75,
                    py: 0.125,
                    borderRadius: '4px',
                    lineHeight: 1.4,
                  }}
                >
                  {categoryTemplates.length}
                </Typography>
              </Box>

              {/* Template Items */}
              {isExpanded && (
                <List dense disablePadding sx={{ py: 0.5, px: 1 }}>
                  {categoryTemplates.map(template => {
                    const isActive = currentTemplate === template.id;
                    const isDisabled = !hasData && template.id !== DEFAULT_TEMPLATE;

                    return (
                      <ListItemButton
                        key={template.id}
                        selected={isActive}
                        disabled={isDisabled}
                        onClick={() => handleTemplateClick(template.id)}
                        sx={{
                          py: 0.875,
                          px: 1.25,
                          borderRadius: '8px',
                          mx: 0,
                          my: 0.25,
                          '&.Mui-selected': {
                            bgcolor: '#E7F8EE',
                            color: '#04783A',
                            '&:hover': {
                              bgcolor: '#D1F2DF',
                            },
                          },
                          '&:hover': {
                            bgcolor: '#F5F6F7',
                          },
                        }}
                      >
                        {template.icon && (
                          <span
                            className="material-icons"
                            style={{
                              fontSize: 17,
                              marginRight: 10,
                              color: isActive ? '#07C160' : '#606266',
                            }}
                          >
                            {template.icon}
                          </span>
                        )}
                        <ListItemText
                          sx={{ my: 0 }}
                          primary={
                            <Typography
                              variant="body2"
                              noWrap
                              sx={{
                                fontSize: 13,
                                fontWeight: isActive ? 600 : 400,
                                color: isActive ? '#04783A' : '#191919',
                                lineHeight: 1.35,
                              }}
                            >
                              {template.name}
                            </Typography>
                          }
                          secondary={
                            <Box
                              component="button"
                              type="button"
                              onClick={(e) => handleCopyId(template.id, e)}
                              aria-label={`复制 ${template.id}`}
                              sx={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 0.5,
                                mt: 0.25,
                                px: 0.5,
                                py: 0.125,
                                ml: -0.5,
                                borderRadius: '4px',
                                bgcolor: 'transparent',
                                color: copiedId === template.id
                                  ? '#07C160'
                                  : isActive
                                    ? '#04783A'
                                    : '#909399',
                                fontSize: '0.7rem',
                                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                                cursor: 'pointer',
                                border: 'none',
                                outline: 'none',
                                transition: 'background-color 0.15s, color 0.15s',
                                '&:hover': {
                                  bgcolor: isActive ? 'rgba(7, 193, 96, 0.12)' : '#EAECEF',
                                  color: isActive ? '#04783A' : '#303133',
                                },
                              }}
                            >
                              {copiedId === template.id ? '已复制' : template.id}
                              {copiedId === template.id ? (
                                <Check sx={{ fontSize: 10 }} />
                              ) : (
                                <ContentCopy sx={{ fontSize: 10 }} />
                              )}
                            </Box>
                          }
                          secondaryTypographyProps={{ component: 'div' }}
                        />
                        <Tooltip title={favorites.has(template.id) ? '取消收藏' : '添加到收藏'}>
                          <IconButton
                            size="small"
                            onClick={(e) => toggleFavorite(template.id, e)}
                            sx={{
                              p: 0.5,
                              color: favorites.has(template.id) ? '#FA9D3B' : '#C0C4CC',
                              '&:hover': {
                                color: '#FA9D3B',
                                bgcolor: isActive ? 'rgba(7, 193, 96, 0.1)' : '#EAECEF',
                              },
                            }}
                          >
                            {favorites.has(template.id) ? (
                              <Star sx={{ fontSize: 15 }} />
                            ) : (
                              <StarBorder sx={{ fontSize: 15 }} />
                            )}
                          </IconButton>
                        </Tooltip>
                      </ListItemButton>
                    );
                  })}
                </List>
              )}
            </Box>
          );
        })}

        {filteredCategories.length === 0 && (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              py: 5,
              px: 3,
              color: md3Colors.surface.onSurfaceVariant,
              textAlign: 'center',
            }}
          >
            <span
              className="material-icons"
              style={{ fontSize: 32, marginBottom: 8, opacity: 0.45 }}
            >
              {showFavorites ? 'star_border' : 'search_off'}
            </span>
            <Typography variant="body2" sx={{ color: '#606266' }}>
              {showFavorites ? '还没有收藏' : '未找到匹配主题'}
            </Typography>
            {showFavorites && (
              <Typography variant="caption" sx={{ mt: 0.5, color: '#909399' }}>
                点击任意主题右侧的星标即可加入收藏
              </Typography>
            )}
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default TemplateSelector;
