'use client';

// 全局兜底错误边界：捕获根布局以下的客户端异常（含 React #482 等
// App Router 内部渲染崩溃），避免整站白屏 "Application error"。
// 渲染在根布局之外，必须自带 html/body 标签；此时 ThemeProvider / LocaleProvider
// 均不可用，因此依赖 useLocale() 的默认语言兜底 + 挂载后自行恢复外观配置。
import { useEffect, useState } from 'react';
import '@/app/globals.css';
import { ExceptionView } from '@/components/exception/exception-view';
import { applyAppearance, readStoredAppearance } from '@/lib/theme/presets';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [lang, setLang] = useState('zh-CN');

  useEffect(() => {
    console.error('[global-error]', error);
  }, [error]);

  useEffect(() => {
    // 恢复本机保存的外观配置（暗色 / 主题色 / 风格），并同步 html lang
    try {
      applyAppearance(readStoredAppearance());
      const cookie = document.cookie.match(/(?:^|;\s*)lumira_locale=([^;]+)/);
      if (cookie?.[1]) setLang(decodeURIComponent(cookie[1]));
    } catch {
      /* 忽略恢复失败 */
    }
  }, []);

  return (
    <html lang={lang} data-mode="light" data-ui-style="flat" data-layout="vertical">
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ExceptionView code={500} onRetry={reset} digest={error.digest} />
      </body>
    </html>
  );
}
