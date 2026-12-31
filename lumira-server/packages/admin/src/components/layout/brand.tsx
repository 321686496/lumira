// src/components/layout/brand.tsx
// 品牌标识：Logo 方块 + 名称 / 副标题，侧栏、顶栏与登录页共用。
'use client';

import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

export function BrandMark({
  size = 'md',
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const dims =
    size === 'lg'
      ? 'h-11 w-11 rounded-xl text-base'
      : size === 'sm'
        ? 'h-8 w-8 rounded-lg text-xs'
        : 'h-9 w-9 rounded-[10px] text-sm';
  return (
    <span
      className={cn('flex shrink-0 items-center justify-center font-bold leading-none', dims, className)}
      style={{
        background: 'linear-gradient(140deg, var(--brand) 0%, var(--brand-deep) 100%)',
        color: 'hsl(var(--primary-foreground))',
        boxShadow: '0 6px 16px color-mix(in srgb, var(--brand) 32%, transparent)',
      }}
      aria-hidden
    >
      L
    </span>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  const t = useT();
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <BrandMark />
      {!compact ? (
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold leading-tight text-foreground">
            {t('brand.name')}
          </span>
          <span className="block truncate text-[10px] leading-tight text-subtle">
            {t('brand.subtitle')}
          </span>
        </span>
      ) : null}
    </span>
  );
}
