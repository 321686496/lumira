// src/components/layout/breadcrumb.tsx
// 顶栏面包屑：首页 / 分组 / 当前页面，标题统一由 navigation + i18n 解析。
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { House } from '@phosphor-icons/react/dist/csr/House';
import { CaretRight } from '@phosphor-icons/react/dist/csr/CaretRight';
import { HOME_HREF, getGroup, resolveRoute } from '@/lib/navigation';
import { useT } from '@/lib/i18n/provider';

export function Breadcrumb() {
  const pathname = usePathname();
  const t = useT();
  const meta = resolveRoute(pathname);
  const group = getGroup(meta.groupKey);
  const isHome = pathname === HOME_HREF;

  return (
    <nav aria-label="breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
      <Link
        href={HOME_HREF}
        className="flex shrink-0 items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground"
      >
        <House size={15} />
        <span className="hidden sm:inline">{t('breadcrumb.home')}</span>
      </Link>
      {group && !isHome ? (
        <>
          <CaretRight size={12} className="shrink-0 text-subtle" />
          <span className="hidden shrink-0 text-muted-foreground md:inline">
            {t(group.titleKey)}
          </span>
        </>
      ) : null}
      <CaretRight size={12} className="shrink-0 text-subtle" />
      <span className="truncate font-medium text-foreground">{t(meta.titleKey)}</span>
    </nav>
  );
}
