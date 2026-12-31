import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { ThemeInitScript, ThemeProvider } from '@/components/theme/theme-provider';
import { LocaleProvider } from '@/lib/i18n/provider';
import { getLocale } from '@/lib/i18n/server';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: 'Lumira 运营后台',
  description: '如画 App 运营管理面板',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // 语言偏好来自 Cookie，服务端首帧即可输出对应文案（切换语言时客户端刷新）
  const locale = getLocale();

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      data-mode="light"
      data-ui-style="flat"
      data-layout="vertical"
    >
      <body className={`${inter.variable} font-sans antialiased`}>
        <ThemeInitScript />
        <ThemeProvider>
          <LocaleProvider locale={locale}>
            {children}
            <Toaster />
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
