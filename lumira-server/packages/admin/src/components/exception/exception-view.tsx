// src/components/exception/exception-view.tsx
// 异常页视图（403 / 404 / 500 共用）：插画 + 标题 + 描述 + 操作按钮，支持紧凑模式（嵌在后台骨架内）。
'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ExceptionArt } from './illustrations';
import { useT } from '@/lib/i18n/provider';
import { HOME_HREF } from '@/lib/navigation';
import { cn } from '@/lib/utils';

export function ExceptionView({
  code,
  compact = false,
  onRetry,
  digest,
}: {
  code: 403 | 404 | 500;
  compact?: boolean;
  onRetry?: () => void;
  digest?: string;
}) {
  const t = useT();
  const router = useRouter();

  const goBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push(HOME_HREF);
    }
  };

  return (
    <div
      className={cn(
        'flex w-full flex-col items-center justify-center px-6 text-center',
        compact ? 'min-h-[60vh] py-10' : 'min-h-screen py-16',
      )}
    >
      <ExceptionArt code={code} className="w-full max-w-[380px]" />

      <h1 className="mt-8 text-xl font-semibold tracking-tight text-foreground md:text-2xl">
        {t(`exception.${code}.title`)}
      </h1>
      <p className="mt-2.5 max-w-md text-sm leading-relaxed text-muted-foreground">
        {t(`exception.${code}.desc`)}
      </p>
      {digest ? (
        <p className="mt-3 rounded-full bg-secondary px-3 py-1 text-[11px] text-subtle">
          {t('exception.digest')}: {digest}
        </p>
      ) : null}

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        {onRetry ? (
          <Button onClick={onRetry}>{t('common.retry')}</Button>
        ) : null}
        <Button variant="outline" onClick={goBack}>
          {t('common.backPrev')}
        </Button>
        <Button asChild variant={onRetry ? 'outline' : 'default'}>
          <Link href={HOME_HREF}>{t('common.backHome')}</Link>
        </Button>
      </div>
    </div>
  );
}
