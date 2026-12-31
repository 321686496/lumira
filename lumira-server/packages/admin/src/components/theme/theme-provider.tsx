// src/components/theme/theme-provider.tsx
// 后台外观全局状态：主题模式（亮/暗/跟随系统）× 主题色 × 界面风格 × 导航布局。
// 通过 <html data-mode data-ui-style data-layout> + 内联 CSS 变量驱动，切换零重渲染成本。
'use client';

import * as React from 'react';
import {
  APPEARANCE_STORAGE_KEY,
  DEFAULT_APPEARANCE,
  THEME_COLORS,
  applyAppearance,
  appearanceInitScript,
  readStoredAppearance,
  type AppearanceState,
  type LayoutMode,
  type ResolvedMode,
  type ThemeMode,
  type UIStyle,
} from '@/lib/theme/presets';

export { THEME_COLORS };

interface AppearanceContextValue extends AppearanceState {
  resolvedMode: ResolvedMode;
  setMode: (mode: ThemeMode) => void;
  setThemeColor: (color: string) => void;
  setUiStyle: (style: UIStyle) => void;
  setLayout: (layout: LayoutMode) => void;
  reset: () => void;
}

const AppearanceContext = React.createContext<AppearanceContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // 首帧先使用默认值保证与 SSR 输出一致，挂载后再读取本机偏好（颜色由前置脚本提前注入，不会闪）
  const [state, setState] = React.useState<AppearanceState>(DEFAULT_APPEARANCE);
  const [resolvedMode, setResolvedMode] = React.useState<ResolvedMode>('light');

  React.useEffect(() => {
    const stored = readStoredAppearance();
    setState(stored);
    setResolvedMode(applyAppearance(stored));
  }, []);

  // 配置变化：写回 <html> 与本地存储
  React.useEffect(() => {
    setResolvedMode(applyAppearance(state));
    try {
      window.localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* 隐私模式下写入失败可忽略 */
    }
  }, [state]);

  // 跟随系统：监听系统配色变化
  React.useEffect(() => {
    if (state.mode !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setResolvedMode(applyAppearance(state));
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [state]);

  const value = React.useMemo<AppearanceContextValue>(
    () => ({
      ...state,
      resolvedMode,
      setMode: (mode) => setState((prev) => ({ ...prev, mode })),
      setThemeColor: (themeColor) => setState((prev) => ({ ...prev, themeColor })),
      setUiStyle: (uiStyle) => setState((prev) => ({ ...prev, uiStyle })),
      setLayout: (layout) => setState((prev) => ({ ...prev, layout })),
      reset: () => setState(DEFAULT_APPEARANCE),
    }),
    [state, resolvedMode],
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance(): AppearanceContextValue {
  const ctx = React.useContext(AppearanceContext);
  if (!ctx) throw new Error('useAppearance 必须在 ThemeProvider 内使用');
  return ctx;
}

/**
 * 首帧前置脚本：在 React 水合前把外观配置写到 <html>，避免主题/布局闪变。
 */
export function ThemeInitScript() {
  return <script dangerouslySetInnerHTML={{ __html: appearanceInitScript() }} />;
}
