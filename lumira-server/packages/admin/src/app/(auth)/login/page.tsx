// src/app/(auth)/login/page.tsx
// 登录页：左右分栏（左侧品牌介绍 / 右侧登录表单），支持多语言与当前主题色。
import { Suspense } from 'react';
import { CheckCircle } from '@phosphor-icons/react/dist/ssr/CheckCircle';
import { DeviceMobile } from '@phosphor-icons/react/dist/ssr/DeviceMobile';
import { Images } from '@phosphor-icons/react/dist/ssr/Images';
import { Brain } from '@phosphor-icons/react/dist/ssr/Brain';
import LoginForm from './login-form';
import { BrandMark } from '@/components/layout/brand';
import { LanguageSwitch } from '@/components/layout/language-switch';
import { getLocale, getT } from '@/lib/i18n/server';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { from?: string };
}) {
  const locale = getLocale();
  const t = getT(locale);

  const features = [
    { icon: DeviceMobile, text: t('login.f1') },
    { icon: Images, text: t('login.f2') },
    { icon: Brain, text: t('login.f3') },
  ];

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[1.05fr_1fr]">
      {/* 左侧品牌区 */}
      <section
        className="relative hidden flex-col justify-between overflow-hidden p-12 text-primary-foreground lg:flex"
        style={{
          background: 'linear-gradient(155deg, var(--brand) 0%, var(--brand-deep) 100%)',
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-25"
          style={{ background: 'radial-gradient(circle, #fff 0%, transparent 70%)' }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle, #fff 0%, transparent 70%)' }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />

        <div className="relative flex items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl text-base font-bold"
            style={{ background: 'hsl(0 0% 100% / 0.18)', color: 'inherit' }}
            aria-hidden
          >
            L
          </span>
          <span>
            <span className="block text-sm font-semibold leading-tight">{t('brand.name')}</span>
            <span className="block text-[11px] leading-tight opacity-75">
              {t('brand.subtitle')}
            </span>
          </span>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-3xl font-semibold leading-snug tracking-tight">
            {t('login.heroTitle')}
          </h1>
          <p className="mt-3.5 text-sm leading-relaxed opacity-80">{t('login.heroDesc')}</p>
          <ul className="mt-9 space-y-4">
            {features.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm">
                <span
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                  style={{ background: 'hsl(0 0% 100% / 0.16)' }}
                >
                  <Icon size={16} weight="duotone" aria-hidden />
                </span>
                <span className="leading-relaxed opacity-90">{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-[11px] opacity-65">{t('login.footer')}</p>
      </section>

      {/* 右侧登录区 */}
      <section className="relative flex flex-col px-5 py-6 sm:px-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <BrandMark size="sm" />
            <span className="text-sm font-semibold text-foreground">{t('brand.name')}</span>
          </div>
          <div className="ml-auto">
            <LanguageSwitch />
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[400px]">
            <div className="mb-7">
              <span
                className="mb-4 hidden h-12 w-12 items-center justify-center rounded-xl text-lg font-bold lg:flex"
                style={{
                  background: 'linear-gradient(140deg, var(--brand) 0%, var(--brand-deep) 100%)',
                  color: 'hsl(var(--primary-foreground))',
                  boxShadow: '0 10px 24px color-mix(in srgb, var(--brand) 30%, transparent)',
                }}
                aria-hidden
              >
                L
              </span>
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                {t('brand.name')}
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{t('login.subtitle')}</p>
            </div>

            <div className="ui-card p-6 md:p-7">
              <Suspense
                fallback={
                  <div className="py-8 text-center text-sm text-subtle">{t('common.loading')}</div>
                }
              >
                <LoginForm redirectTo={searchParams.from} />
              </Suspense>
            </div>

            <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-subtle">
              <CheckCircle size={13} weight="fill" className="text-primary" aria-hidden />
              <span>{t('login.footer')}</span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
