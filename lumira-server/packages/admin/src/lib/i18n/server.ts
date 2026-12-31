// src/lib/i18n/server.ts
// 服务端读取当前语言（Cookie），并提供 getT 供 Server Component 使用。
// 仅可在 Server Component / Route Handler 中调用（内部使用 next/headers cookies）。
import { cookies } from 'next/headers';
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from './config';
import { translate } from './dictionaries';

export function getLocale(): Locale {
  const value = cookies().get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export function getT(locale: Locale = getLocale()) {
  return (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars);
}
