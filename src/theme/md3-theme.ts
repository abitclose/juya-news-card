import { createTheme, ThemeOptions } from '@mui/material/styles';

/**
 * WeChat Green Workbench 主题配置
 * 保持向后兼容的导出命名 (md3Theme / md3Colors / md3TypeScale)
 * 面向桌面端工作台的清爽、克制视觉系统
 */

// 中性灰阶色调表 (兼容原有键位)
const tones = {
  0: '#000000',
  10: '#191919',
  20: '#303133',
  30: '#4E5969',
  40: '#606266',
  50: '#86909C',
  60: '#909399',
  70: '#B0B4BC',
  80: '#C0C4CC',
  87: '#DCDFE6',
  90: '#E5E7EB',
  92: '#EAECEF',
  94: '#F2F3F5',
  95: '#F5F6F7',
  96: '#F7F8FA',
  98: '#FAFAFB',
  100: '#FFFFFF',
};

// Primary 微信绿主色板
const primaryPalette = {
  main: '#07C160',
  light: '#2AD17B',
  dark: '#06AD56',
  contrastText: '#FFFFFF',
  container: '#E7F8EE',
  onContainer: '#04783A',
};

// Secondary 中性石板灰调色板
const secondaryPalette = {
  main: '#606266',
  light: '#909399',
  dark: '#303133',
  contrastText: '#FFFFFF',
  container: '#F2F3F5',
  onContainer: '#191919',
};

// Surface 工作台表面颜色系统 (保持全部既有属性名兼容)
const surfacePalette = {
  // 基础表面色
  surface: '#F5F6F7',
  onSurface: '#191919',
  onSurfaceVariant: '#606266',

  // 表面变体
  surfaceDim: '#EAECEF',
  surfaceBright: '#FFFFFF',

  // 容器层次
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#FFFFFF',
  surfaceContainer: '#F7F8FA',
  surfaceContainerHigh: '#F2F3F5',
  surfaceContainerHighest: '#EAECEF',

  // 轮廓与分割线
  outline: '#DCDFE6',
  outlineVariant: '#E5E7EB',
};

const md3LightThemeOptions: ThemeOptions = {
  palette: {
    mode: 'light',
    primary: primaryPalette,
    secondary: secondaryPalette,
    error: {
      main: '#FA5151',
      light: '#FEF0F0',
      dark: '#D93636',
      contrastText: '#FFFFFF',
    },
    success: {
      main: '#07C160',
      light: '#E7F8EE',
      dark: '#06AD56',
      contrastText: '#FFFFFF',
    },
    warning: {
      main: '#FA9D3B',
      light: '#FFF7E8',
      dark: '#D47B1E',
      contrastText: '#191919',
    },
    background: {
      default: surfacePalette.surface,
      paper: surfacePalette.surfaceContainerLowest,
    },
    text: {
      primary: surfacePalette.onSurface,
      secondary: surfacePalette.onSurfaceVariant,
      disabled: tones[60],
    },
    divider: surfacePalette.outlineVariant,
    action: {
      active: surfacePalette.onSurfaceVariant,
      hover: 'rgba(7, 193, 96, 0.08)',
      selected: 'rgba(7, 193, 96, 0.12)',
      disabled: 'rgba(0, 0, 0, 0.26)',
      disabledBackground: 'rgba(0, 0, 0, 0.08)',
    },
  },
  typography: {
    fontFamily:
      '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Inter", "Noto Sans SC", system-ui, -apple-system, sans-serif',

    h1: {
      fontSize: 36,
      fontWeight: 600,
      lineHeight: 1.2,
      letterSpacing: '-0.25px',
    },
    h2: {
      fontSize: 30,
      fontWeight: 600,
      lineHeight: 1.25,
      letterSpacing: 0,
    },
    h3: {
      fontSize: 24,
      fontWeight: 600,
      lineHeight: 1.3,
      letterSpacing: 0,
    },
    h4: {
      fontSize: 20,
      fontWeight: 600,
      lineHeight: 1.35,
      letterSpacing: 0,
    },
    h5: {
      fontSize: 18,
      fontWeight: 600,
      lineHeight: 1.4,
      letterSpacing: 0,
    },
    h6: {
      fontSize: 16,
      fontWeight: 600,
      lineHeight: 1.4,
      letterSpacing: 0,
    },
    subtitle1: {
      fontSize: 15,
      fontWeight: 600,
      lineHeight: 1.45,
      letterSpacing: 0,
    },
    subtitle2: {
      fontSize: 14,
      fontWeight: 500,
      lineHeight: 1.45,
      letterSpacing: '0.1px',
    },
    body1: {
      fontSize: 14,
      fontWeight: 400,
      lineHeight: 1.5,
      letterSpacing: 0,
    },
    body2: {
      fontSize: 13,
      fontWeight: 400,
      lineHeight: 1.45,
      letterSpacing: 0,
    },
    button: {
      fontSize: 14,
      fontWeight: 500,
      lineHeight: 1.4,
      letterSpacing: '0.1px',
      textTransform: 'none',
    },
    caption: {
      fontSize: 12,
      fontWeight: 400,
      lineHeight: 1.35,
      letterSpacing: '0.2px',
    },
    overline: {
      fontSize: 11,
      fontWeight: 500,
      lineHeight: 1.4,
      letterSpacing: '0.4px',
      textTransform: 'uppercase',
    },
  },
  shape: {
    borderRadius: 8,
  },
  shadows: [
    'none',
    '0 1px 2px rgba(0, 0, 0, 0.04)',
    '0 2px 6px rgba(0, 0, 0, 0.06)',
    '0 4px 12px rgba(0, 0, 0, 0.08)',
    '0 8px 20px rgba(0, 0, 0, 0.1)',
    '0 12px 28px rgba(0, 0, 0, 0.12)',
    ...Array(19).fill('none'),
  ] as unknown as ThemeOptions['shadows'],
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        html: {
          scrollBehavior: 'smooth',
        },
        body: {
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
          textRendering: 'optimizeLegibility',
        },
        // 主题预览全局兜底：统一布局宽度类与中间字号类
        '.card-width-2col': {
          width: 'calc((100% - var(--container-gap, 24px)) / 2 - 1px)',
        },
        '.card-width-3col': {
          width: 'calc((100% - var(--container-gap, 24px) * 2) / 3 - 1px)',
        },
        '.card-width-4col': {
          width: 'calc((100% - var(--container-gap, 24px) * 3) / 4 - 1px)',
        },
        '.text-5-5xl': {
          fontSize: '3.375rem',
          lineHeight: 1.1,
        },
        '.text-4-5xl': {
          fontSize: '2.625rem',
          lineHeight: 1.2,
        },
        '.text-3-5xl': {
          fontSize: '2.0625rem',
          lineHeight: 1.3,
        },
        '.text-2-5xl': {
          fontSize: '1.8125rem',
          lineHeight: 1.4,
        },
        ':focus-visible': {
          outline: `2px solid ${primaryPalette.main}`,
          outlineOffset: '2px',
        },
      },
    },
    // === Button 组件 ===
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          padding: '6px 16px',
          minHeight: 34,
          fontWeight: 500,
          fontSize: 14,
          letterSpacing: '0.1px',
          textTransform: 'none',
          boxShadow: 'none',
          transition: 'background-color 0.18s, border-color 0.18s, color 0.18s',
        },
        sizeSmall: {
          minHeight: 28,
          padding: '4px 12px',
          fontSize: 13,
        },
        contained: {
          backgroundColor: primaryPalette.main,
          color: '#FFFFFF',
          boxShadow: 'none',
          '&:hover': {
            backgroundColor: primaryPalette.dark,
            boxShadow: 'none',
          },
          '&:active': {
            backgroundColor: '#059A4C',
          },
        },
        containedPrimary: {
          backgroundColor: primaryPalette.main,
          color: '#FFFFFF',
          '&:hover': {
            backgroundColor: primaryPalette.dark,
          },
          '&:active': {
            backgroundColor: '#059A4C',
          },
        },
        outlined: {
          borderRadius: 6,
          borderWidth: 1,
          backgroundColor: '#FFFFFF',
          borderColor: '#DCDFE6',
          color: '#191919',
          '&:hover': {
            borderWidth: 1,
            borderColor: '#07C160',
            backgroundColor: '#E7F8EE',
            color: '#04783A',
          },
        },
        text: {
          borderRadius: 6,
          padding: '6px 12px',
          color: primaryPalette.main,
          '&:hover': {
            backgroundColor: 'rgba(7, 193, 96, 0.08)',
          },
        },
      },
      defaultProps: {
        disableElevation: true,
      },
    },
    // === FAB 组件 ===
    MuiFab: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
          textTransform: 'none',
        },
        primary: {
          backgroundColor: primaryPalette.main,
          color: '#FFFFFF',
          '&:hover': {
            backgroundColor: primaryPalette.dark,
            boxShadow: '0 4px 12px rgba(7, 193, 96, 0.24)',
          },
        },
      },
    },
    // === OutlinedInput 组件 ===
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          backgroundColor: '#FFFFFF',
          transition: 'border-color 0.18s, box-shadow 0.18s, background-color 0.18s',
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: '#DCDFE6',
            borderWidth: 1,
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: '#C0C4CC',
          },
          '&.Mui-focused': {
            boxShadow: '0 0 0 2px rgba(7, 193, 96, 0.12)',
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: '#07C160',
              borderWidth: 1,
            },
          },
          '&.Mui-error': {
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: '#FA5151',
            },
            '&.Mui-focused': {
              boxShadow: '0 0 0 2px rgba(250, 81, 81, 0.12)',
            },
          },
          '&.Mui-readOnly, &:has(input[readonly]), &:has(textarea[readonly])': {
            backgroundColor: '#F7F8FA',
            color: '#606266',
            '& .MuiInputBase-input': {
              color: '#606266',
            },
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: '#DCDFE6',
            },
          },
          '&.Mui-disabled': {
            backgroundColor: '#F7F8FA',
            color: '#909399',
          },
        },
        input: {
          fontSize: 14,
          '&::placeholder': {
            color: '#909399',
            opacity: 1,
          },
        },
      },
    },
    // === TextField 组件 ===
    MuiTextField: {
      defaultProps: {
        variant: 'outlined',
      },
    },
    // === InputLabel 组件 ===
    MuiInputLabel: {
      styleOverrides: {
        root: {
          color: '#606266',
          fontSize: 14,
          '&.Mui-focused': {
            color: '#07C160',
          },
          '&.Mui-error': {
            color: '#FA5151',
          },
        },
      },
    },
    // === Select 组件 ===
    MuiSelect: {
      styleOverrides: {
        select: {
          borderRadius: 6,
          '&:focus': {
            borderRadius: 6,
            backgroundColor: 'transparent',
          },
        },
      },
    },
    // === Switch 组件 ===
    MuiSwitch: {
      styleOverrides: {
        root: {
          width: 40,
          height: 22,
          padding: 0,
        },
        switchBase: {
          padding: 2,
          '&.Mui-checked': {
            transform: 'translateX(18px)',
            color: '#FFFFFF',
            '& + .MuiSwitch-track': {
              backgroundColor: '#07C160',
              opacity: 1,
              border: 0,
            },
          },
          '&.Mui-disabled + .MuiSwitch-track': {
            opacity: 0.5,
          },
        },
        thumb: {
          width: 18,
          height: 18,
          backgroundColor: '#FFFFFF',
          boxShadow: '0 1px 2px rgba(0, 0, 0, 0.2)',
        },
        track: {
          borderRadius: 11,
          backgroundColor: '#DCDFE6',
          opacity: 1,
          transition: 'background-color 0.2s',
        },
      },
    },
    // === Chip 组件 ===
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          height: 28,
          fontSize: 13,
          fontWeight: 500,
          letterSpacing: '0.1px',
        },
        filled: {
          backgroundColor: surfacePalette.surfaceContainerHigh,
          color: surfacePalette.onSurface,
          '&:hover': {
            backgroundColor: surfacePalette.surfaceContainerHighest,
          },
        },
        outlined: {
          borderColor: surfacePalette.outline,
          color: surfacePalette.onSurface,
          backgroundColor: '#FFFFFF',
          '&:hover': {
            backgroundColor: surfacePalette.surfaceContainer,
            borderColor: '#C0C4CC',
          },
        },
        clickable: {
          '&:hover': {
            backgroundColor: surfacePalette.surfaceContainerHighest,
          },
        },
        colorPrimary: {
          backgroundColor: primaryPalette.container,
          color: primaryPalette.onContainer,
          '&:hover': {
            backgroundColor: '#D1F2DF',
          },
        },
        sizeSmall: {
          height: 24,
          fontSize: 12,
          borderRadius: 6,
        },
        label: {
          padding: '0 8px',
        },
      },
    },
    // === Paper 组件 ===
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          backgroundColor: surfacePalette.surfaceContainerLow,
        },
        elevation1: {
          backgroundColor: '#FFFFFF',
          boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
        },
        elevation2: {
          backgroundColor: '#FFFFFF',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
        },
        elevation3: {
          backgroundColor: '#FFFFFF',
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.08)',
        },
      },
    },
    // === ListItemButton 组件 ===
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          margin: '2px 8px',
          padding: '8px 12px',
          minHeight: 40,
          '&.Mui-selected': {
            backgroundColor: '#E7F8EE',
            color: '#04783A',
            '&:hover': {
              backgroundColor: '#D1F2DF',
            },
            '& .MuiListItemIcon-root': {
              color: primaryPalette.main,
            },
          },
          '&:hover': {
            backgroundColor: '#F5F6F7',
          },
        },
      },
    },
    // === Dialog 组件 ===
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 12,
          backgroundColor: '#FFFFFF',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.12), 0 2px 6px rgba(0, 0, 0, 0.04)',
        },
      },
    },
    // === Drawer 组件 ===
    MuiDrawer: {
      styleOverrides: {
        paper: {
          borderRight: 'none',
          backgroundColor: '#FFFFFF',
        },
      },
    },
    // === Divider 组件 ===
    MuiDivider: {
      styleOverrides: {
        root: {
          borderColor: surfacePalette.outlineVariant,
          margin: '8px 0',
        },
      },
    },
    // === IconButton 组件 ===
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          padding: 6,
          transition: 'background-color 0.18s',
          '&:hover': {
            backgroundColor: surfacePalette.surfaceContainerHigh,
          },
        },
        sizeSmall: {
          padding: 4,
          borderRadius: 6,
        },
      },
    },
    // === Tooltip 组件 ===
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: '#191919',
          color: '#FFFFFF',
          borderRadius: 6,
          fontSize: 12,
          padding: '6px 10px',
          fontWeight: 500,
        },
        arrow: {
          color: '#191919',
        },
      },
    },
    // === AppBar 组件 ===
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: '#FFFFFF',
          color: surfacePalette.onSurface,
          boxShadow: 'none',
          borderBottom: `1px solid ${surfacePalette.outlineVariant}`,
        },
      },
    },
    // === Card 组件 ===
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          backgroundColor: '#FFFFFF',
          boxShadow: 'none',
          border: `1px solid ${surfacePalette.outlineVariant}`,
        },
      },
    },
    // === Tabs 组件 ===
    MuiTabs: {
      styleOverrides: {
        root: {
          minHeight: 40,
        },
        indicator: {
          height: 2,
          backgroundColor: '#07C160',
          borderRadius: '2px 2px 0 0',
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 500,
          fontSize: 14,
          minHeight: 40,
          color: '#606266',
          '&.Mui-selected': {
            color: '#07C160',
          },
        },
      },
    },
    // === Alert 组件 ===
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 8,
        },
        standardSuccess: {
          backgroundColor: '#E7F8EE',
          color: '#04783A',
        },
        standardError: {
          backgroundColor: '#FEF0F0',
          color: '#D93636',
        },
        standardWarning: {
          backgroundColor: '#FFF7E8',
          color: '#D47B1E',
        },
        standardInfo: {
          backgroundColor: primaryPalette.container,
          color: primaryPalette.onContainer,
        },
      },
    },
    // === CircularProgress 组件 ===
    MuiCircularProgress: {
      styleOverrides: {
        root: {
          color: primaryPalette.main,
        },
      },
    },
  },
};

export const md3Theme = createTheme(md3LightThemeOptions);

// === 扩展主题类型声明 ===
declare module '@mui/material/styles' {
  interface Palette {
    surface: {
      surface: string;
      onSurface: string;
      onSurfaceVariant: string;
      surfaceDim: string;
      surfaceBright: string;
      surfaceContainerLowest: string;
      surfaceContainerLow: string;
      surfaceContainer: string;
      surfaceContainerHigh: string;
      surfaceContainerHighest: string;
      outline: string;
      outlineVariant: string;
    };
    primaryContainer: {
      main: string;
      onContainer: string;
    };
  }
  interface PaletteOptions {
    surface?: Palette['surface'];
    primaryContainer?: Palette['primaryContainer'];
  }
}

// 添加扩展颜色到主题
(md3Theme.palette as Palette).surface = surfacePalette;
(md3Theme.palette as Palette).primaryContainer = {
  main: primaryPalette.container,
  onContainer: primaryPalette.onContainer,
};

interface Palette {
  surface: typeof surfacePalette;
  primaryContainer: {
    main: string;
    onContainer: string;
  };
}

// 导出颜色常量供组件直接使用
export const md3Colors = {
  primary: primaryPalette,
  secondary: secondaryPalette,
  surface: surfacePalette,
  tones,
};

// 导出 Typography Scale 常量
export const md3TypeScale = {
  displayLarge: { fontSize: 36, fontWeight: 600, lineHeight: 1.2 },
  displayMedium: { fontSize: 30, fontWeight: 600, lineHeight: 1.25 },
  displaySmall: { fontSize: 24, fontWeight: 600, lineHeight: 1.3 },
  headlineLarge: { fontSize: 20, fontWeight: 600, lineHeight: 1.35 },
  headlineMedium: { fontSize: 18, fontWeight: 600, lineHeight: 1.4 },
  headlineSmall: { fontSize: 16, fontWeight: 600, lineHeight: 1.4 },
  titleLarge: { fontSize: 15, fontWeight: 600, lineHeight: 1.45 },
  titleMedium: { fontSize: 14, fontWeight: 500, lineHeight: 1.45 },
  titleSmall: { fontSize: 13, fontWeight: 500, lineHeight: 1.4 },
  bodyLarge: { fontSize: 14, fontWeight: 400, lineHeight: 1.5 },
  bodyMedium: { fontSize: 13, fontWeight: 400, lineHeight: 1.45 },
  bodySmall: { fontSize: 12, fontWeight: 400, lineHeight: 1.35 },
  labelLarge: { fontSize: 14, fontWeight: 500, lineHeight: 1.4 },
  labelMedium: { fontSize: 12, fontWeight: 500, lineHeight: 1.35 },
  labelSmall: { fontSize: 11, fontWeight: 500, lineHeight: 1.4 },
};
