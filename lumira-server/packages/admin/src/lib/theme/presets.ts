// src/lib/theme/presets.ts
// 后台外观配置的「纯数据 + 纯函数」层：主题色预设、模式 / 布局 / 界面风格选项，
// 以及把配置写入 <html> 的实现（首屏初始化脚本复用同一份数据，避免闪烁）。

export type ThemeMode = 'light' | 'dark' | 'system';
export type UIStyle = 'flat' | 'neumorphic' | 'glass' | 'female';
export type LayoutMode = 'vertical' | 'horizontal' | 'mix';
export type ResolvedMode = 'light' | 'dark';
export type LocaleKey = 'zh-CN' | 'en-US';

export interface ThemeColorPreset {
  key: string;
  color: string;
  label: Record<LocaleKey, string>;
}

export const THEME_COLORS: ThemeColorPreset[] = [
  { key: 'gold', color: '#C9A96E', label: { 'zh-CN': '暖金', 'en-US': 'Warm Gold' } },
  { key: 'indigo', color: '#646CFF', label: { 'zh-CN': '靛蓝', 'en-US': 'Indigo' } },
  { key: 'azure', color: '#1890FF', label: { 'zh-CN': '晴空蓝', 'en-US': 'Azure' } },
  { key: 'green', color: '#18A058', label: { 'zh-CN': '松石绿', 'en-US': 'Green' } },
  { key: 'teal', color: '#13A8A8', label: { 'zh-CN': '薄荷青', 'en-US': 'Teal' } },
  { key: 'purple', color: '#722ED1', label: { 'zh-CN': '暮光紫', 'en-US': 'Violet' } },
  { key: 'rose', color: '#E2557B', label: { 'zh-CN': '绯樱粉', 'en-US': 'Rose' } },
  { key: 'orange', color: '#E07B39', label: { 'zh-CN': '焦糖橙', 'en-US': 'Amber' } },
  { key: 'slate', color: '#5B6B7F', label: { 'zh-CN': '黛青灰', 'en-US': 'Slate' } },
  { key: 'crimson', color: '#D9434E', label: { 'zh-CN': '朱砂红', 'en-US': 'Crimson' } },
];

export const MODE_OPTIONS: ThemeMode[] = ['light', 'dark', 'system'];
export const LAYOUT_OPTIONS: LayoutMode[] = ['vertical', 'horizontal', 'mix'];
export const UI_STYLE_KEYS: UIStyle[] = ['flat', 'neumorphic', 'glass', 'female'];

export const APPEARANCE_STORAGE_KEY = 'lumira-admin-appearance';

export interface AppearanceState {
  mode: ThemeMode;
  themeColor: string;
  uiStyle: UIStyle;
  layout: LayoutMode;
}

export const DEFAULT_APPEARANCE: AppearanceState = {
  mode: 'light',
  themeColor: 'gold',
  uiStyle: 'flat',
  layout: 'vertical',
};

/* ------------------------------------------------------------------ */
/* 颜色换算                                                             */
/* ------------------------------------------------------------------ */

function parseHex(hex: string): [number, number, number] {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) {
    h = h
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const num = parseInt(h, 16);
  if (Number.isNaN(num) || h.length !== 6) return [0, 0, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/** #RRGGBB → "H S% L%"（供 hsl(var(--primary)) 这类 Tailwind 色值使用） */
export function hexToHslTriplet(hex: string): string {
  const [r, g, b] = parseHex(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h /= 6;
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 按背景亮度挑主色上的前景色（白字 / 深色字），保证对比度 */
export function primaryForegroundTriplet(hex: string): string {
  const lum = relativeLuminance(hex);
  const contrastWithWhite = 1.05 / (lum + 0.05);
  return contrastWithWhite >= 3 ? '0 0% 100%' : '222 25% 12%';
}

export function getThemeColor(key: string): ThemeColorPreset {
  return THEME_COLORS.find((c) => c.key === key) ?? THEME_COLORS[0];
}

/* ------------------------------------------------------------------ */
/* 状态读写与应用                                                        */
/* ------------------------------------------------------------------ */

export function isThemeMode(v: unknown): v is ThemeMode {
  return typeof v === 'string' && (MODE_OPTIONS as string[]).includes(v);
}
export function isUIStyle(v: unknown): v is UIStyle {
  return typeof v === 'string' && (UI_STYLE_KEYS as string[]).includes(v);
}
export function isLayoutMode(v: unknown): v is LayoutMode {
  return typeof v === 'string' && (LAYOUT_OPTIONS as string[]).includes(v);
}

/** 容错解析本地存储（旧版本字段、未知取值一律回退默认值） */
export function normalizeAppearance(raw: unknown): AppearanceState {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<AppearanceState> & {
    theme?: string;
  };
  return {
    mode: isThemeMode(obj.mode) ? obj.mode : DEFAULT_APPEARANCE.mode,
    themeColor: THEME_COLORS.some((c) => c.key === obj.themeColor)
      ? (obj.themeColor as string)
      : DEFAULT_APPEARANCE.themeColor,
    uiStyle: isUIStyle(obj.uiStyle) ? obj.uiStyle : DEFAULT_APPEARANCE.uiStyle,
    layout: isLayoutMode(obj.layout) ? obj.layout : DEFAULT_APPEARANCE.layout,
  };
}

export function readStoredAppearance(): AppearanceState {
  if (typeof window === 'undefined') return DEFAULT_APPEARANCE;
  try {
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    return normalizeAppearance(JSON.parse(raw));
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function resolveMode(mode: ThemeMode): ResolvedMode {
  if (mode !== 'system') return mode;
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** 把外观配置写入 <html>：data-* 驱动样式，主题色注入 CSS 变量 */
export function applyAppearance(state: AppearanceState, resolved?: ResolvedMode): ResolvedMode {
  const preset = getThemeColor(state.themeColor);
  const mode = resolved ?? resolveMode(state.mode);
  const root = document.documentElement;
  root.dataset.mode = mode;
  root.dataset.uiStyle = state.uiStyle;
  root.dataset.layout = state.layout;
  const primary = hexToHslTriplet(preset.color);
  root.style.setProperty('--brand', preset.color);
  root.style.setProperty('--primary', primary);
  root.style.setProperty('--primary-foreground', primaryForegroundTriplet(preset.color));
  root.style.setProperty('--ring', primary);
  root.style.setProperty('--chart-1', primary);
  return mode;
}

/** 首帧前置脚本：水合前完成外观设置，避免主题/布局闪变 */
export function appearanceInitScript(): string {
  const map: Record<string, { c: string; p: string; f: string }> = {};
  for (const preset of THEME_COLORS) {
    map[preset.key] = {
      c: preset.color,
      p: hexToHslTriplet(preset.color),
      f: primaryForegroundTriplet(preset.color),
    };
  }
  return `(function(){try{
var M=${JSON.stringify(map)},D=${JSON.stringify(DEFAULT_APPEARANCE)};
var v=D;try{var raw=localStorage.getItem('${APPEARANCE_STORAGE_KEY}');if(raw){var o=JSON.parse(raw)||{};
if(o.mode==='light'||o.mode==='dark'||o.mode==='system')v.mode=o.mode;
if(M[o.themeColor])v.themeColor=o.themeColor;
if(o.uiStyle==='flat'||o.uiStyle==='neumorphic'||o.uiStyle==='glass'||o.uiStyle==='female')v.uiStyle=o.uiStyle;
if(o.layout==='vertical'||o.layout==='horizontal'||o.layout==='mix')v.layout=o.layout;}}catch(e){}
var m=v.mode;if(m==='system'){m=(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light';}
var t=M[v.themeColor]||M[D.themeColor],r=document.documentElement;
r.dataset.mode=m;r.dataset.uiStyle=v.uiStyle;r.dataset.layout=v.layout;
r.style.setProperty('--brand',t.c);r.style.setProperty('--primary',t.p);
r.style.setProperty('--primary-foreground',t.f);r.style.setProperty('--ring',t.p);r.style.setProperty('--chart-1',t.p);
}catch(e){}})();`;
}
