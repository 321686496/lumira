// src/components/theme/theme-provider.tsx
// 后台外观（配色 + UI 风格）全局状态：与 App 的 8 套 ThemeKey / 4 套 UIStyle 对齐。
// 通过 <html data-theme data-ui-style> 驱动纯 CSS 变量，切换零重渲染成本。
'use client';

import * as React from 'react';

export type ThemeKey =
  | 'warm-white'
  | 'ink'
  | 'retro'
  | 'fresh'
  | 'cozy'
  | 'macaron'
  | 'morandi'
  | 'rosegold';

export type UIStyle = 'neumorphic' | 'flat' | 'glass' | 'female';

export const STORAGE_KEY = 'lumira-admin-appearance';
export const DEFAULT_THEME: ThemeKey = 'warm-white';
export const DEFAULT_UI_STYLE: UIStyle = 'neumorphic';

export const THEME_OPTIONS: {
  key: ThemeKey;
  label: string;
  hint: string;
  colors: [string, string, string];
}[] = [
  { key: 'warm-white', label: '暖白', hint: '默认·温润米白', colors: ['#FAF7F2', '#C9A96E', '#F5EDDB'] },
  { key: 'ink', label: '墨色', hint: '深色模式', colors: ['#1C1A17', '#D4B57A', '#2E2820'] },
  { key: 'retro', label: '复古', hint: '焦糖棕调', colors: ['#F5E6D3', '#B8855A', '#F0E0C8'] },
  { key: 'fresh', label: '清新', hint: '草木绿意', colors: ['#F0F4ED', '#7BA068', '#E5EDDE'] },
  { key: 'cozy', label: '温馨', hint: '柔雾粉调', colors: ['#F8EBEB', '#D89090', '#F5DDDD'] },
  { key: 'macaron', label: '马卡龙', hint: '薄荷奶绿', colors: ['#F5EEE0', '#7BC4AB', '#DDEDE5'] },
  { key: 'morandi', label: '莫兰迪', hint: '灰蓝低饱和', colors: ['#E8E4E0', '#8B9DAF', '#D5DDE5'] },
  { key: 'rosegold', label: '玫瑰金', hint: '柔粉暖金', colors: ['#F5EDE8', '#BC8888', '#EFD8D5'] },
];

export const UI_STYLE_OPTIONS: { key: UIStyle; label: string; hint: string }[] = [
  { key: 'neumorphic', label: '新拟态', hint: '同色浮雕，默认风格' },
  { key: 'flat', label: '扁平', hint: '干净利落，信息密度高' },
  { key: 'glass', label: '玻璃', hint: '毛玻璃浮层，通透轻盈' },
  { key: 'female', label: '女性美学', hint: '渐变与柔光，精致细腻' },
];

type AppearanceContextValue = {
  theme: ThemeKey;
  uiStyle: UIStyle;
  setTheme: (key: ThemeKey) => void;
  setUiStyle: (key: UIStyle) => void;
  reset: () => void;
};

const AppearanceContext = React.createContext<AppearanceContextValue | null>(null);

export function applyAppearance(theme: ThemeKey, uiStyle: UIStyle) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.uiStyle = uiStyle;
}

/** 读取本地偏好（SSR 阶段返回默认值，浏览器端首帧即为已保存的外观，避免回写成默认值） */
function readStoredAppearance(): { theme: ThemeKey; uiStyle: UIStyle } {
  if (typeof window === 'undefined') {
    return { theme: DEFAULT_THEME, uiStyle: DEFAULT_UI_STYLE };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { theme: DEFAULT_THEME, uiStyle: DEFAULT_UI_STYLE };
    const parsed = JSON.parse(raw) as { theme?: ThemeKey; uiStyle?: UIStyle };
    return {
      theme:
        parsed.theme && THEME_OPTIONS.some((o) => o.key === parsed.theme)
          ? parsed.theme
          : DEFAULT_THEME,
      uiStyle:
        parsed.uiStyle && UI_STYLE_OPTIONS.some((o) => o.key === parsed.uiStyle)
          ? parsed.uiStyle
          : DEFAULT_UI_STYLE,
    };
  } catch {
    return { theme: DEFAULT_THEME, uiStyle: DEFAULT_UI_STYLE };
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = React.useState<ThemeKey>(() => readStoredAppearance().theme);
  const [uiStyle, setUiStyle] = React.useState<UIStyle>(() => readStoredAppearance().uiStyle);

  // 外观变化：写回 <html> 与本地存储（内联脚本已保证首帧正确，这里只负责后续同步）
  React.useEffect(() => {
    applyAppearance(theme, uiStyle);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme, uiStyle }));
    } catch {
      /* 隐私模式下写入失败可忽略 */
    }
  }, [theme, uiStyle]);

  const value = React.useMemo<AppearanceContextValue>(
    () => ({
      theme,
      uiStyle,
      setTheme,
      setUiStyle,
      reset: () => {
        setTheme(DEFAULT_THEME);
        setUiStyle(DEFAULT_UI_STYLE);
      },
    }),
    [theme, uiStyle],
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance(): AppearanceContextValue {
  const ctx = React.useContext(AppearanceContext);
  if (!ctx) throw new Error('useAppearance 必须在 ThemeProvider 内使用');
  return ctx;
}

/**
 * 首帧前置脚本：在 React 水合前把本地偏好写到 <html>，避免主题闪变。
 */
export function ThemeInitScript() {
  const script = `(function(){try{var raw=localStorage.getItem('${STORAGE_KEY}');if(!raw)return;var v=JSON.parse(raw);var r=document.documentElement;if(v&&v.theme){r.dataset.theme=v.theme;}if(v&&v.uiStyle){r.dataset.uiStyle=v.uiStyle;}}catch(e){}})();`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
