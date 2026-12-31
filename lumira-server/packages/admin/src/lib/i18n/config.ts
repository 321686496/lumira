// src/lib/i18n/config.ts
// 多语言基础配置：支持的语言、默认语言与持久化 Cookie 名。

export const LOCALES = ['zh-CN', 'en-US'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'zh-CN';

/** 语言偏好 Cookie：服务端组件与客户端共用读取 */
export const LOCALE_COOKIE = 'lumira_locale';

export const LOCALE_LABELS: Record<Locale, string> = {
  'zh-CN': '简体中文',
  'en-US': 'English',
};

export function isLocale(v: unknown): v is Locale {
  return typeof v === 'string' && (LOCALES as readonly string[]).includes(v);
}
