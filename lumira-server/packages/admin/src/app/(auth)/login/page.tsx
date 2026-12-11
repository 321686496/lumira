// src/app/(auth)/login/page.tsx
import { Suspense } from 'react';
import LoginForm from './login-form';
import { ThemeSwitcher } from '@/components/theme/theme-switcher';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { from?: string };
}) {
  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div className="absolute right-4 top-4">
        <ThemeSwitcher />
      </div>

      <div className="w-full max-w-[420px]">
        <div className="mb-7 flex flex-col items-center text-center">
          <span
            className="mb-4 flex h-14 w-14 items-center justify-center rounded-[calc(var(--radius)-0.125rem)] text-lg font-semibold"
            style={{
              background: 'linear-gradient(140deg, var(--brand-light), var(--brand-deep))',
              color: 'var(--text-inverse)',
              boxShadow: '0 10px 26px color-mix(in srgb, var(--brand) 34%, transparent)',
            }}
          >
            L
          </span>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Lumira 运营后台
          </h1>
          <p className="mt-1.5 text-xs text-muted-foreground">请输入管理员 Token 登录</p>
        </div>

        <div className="ui-card p-6 md:p-7">
          <Suspense fallback={<div className="py-6 text-center text-sm text-subtle">加载中…</div>}>
            <LoginForm redirectTo={searchParams.from} />
          </Suspense>
        </div>

        <p className="mt-6 text-center text-[11px] text-subtle">
          如画 Lumira · 内容与用户运营
        </p>
      </div>
    </main>
  );
}
