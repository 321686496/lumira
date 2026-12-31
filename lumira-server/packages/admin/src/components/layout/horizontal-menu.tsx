// src/components/layout/horizontal-menu.tsx
// 顶部横向菜单：full = 顶部菜单布局（全部分组，悬浮展开子菜单）；
// group = 混合布局（仅展示导航分组，点击进入分组首个页面）。
'use client';

import * as React from 'react';
import Link from 'next/link';
import { CaretDown } from '@phosphor-icons/react/dist/csr/CaretDown';
import { NAV_GROUPS, resolveRoute } from '@/lib/navigation';
import { useT } from '@/lib/i18n/provider';
import { NavIcon } from './nav-icon';
import { cn } from '@/lib/utils';

const ITEM_BASE =
  'flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] transition-colors';

export function HorizontalMenu({
  variant,
  activePath,
}: {
  variant: 'full' | 'group';
  activePath: string;
}) {
  const t = useT();
  const meta = resolveRoute(activePath);

  return (
    <nav className="flex min-w-0 items-center gap-1" aria-label="main navigation">
      {NAV_GROUPS.map((group) => {
        const active = meta.groupKey === group.key;
        const label = t(group.titleKey);
        const first = group.items[0];

        if (variant === 'group' || group.items.length === 1) {
          return (
            <Link
              key={group.key}
              href={first.href}
              className={cn(
                ITEM_BASE,
                active
                  ? 'bg-[var(--brand-subtle)] font-medium text-[var(--brand-text)]'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
              )}
            >
              <NavIcon name={group.icon} size={16} weight={active ? 'fill' : 'regular'} />
              <span className="whitespace-nowrap">{label}</span>
            </Link>
          );
        }

        // 顶部菜单布局：悬浮/聚焦展开子菜单
        return (
          <div key={group.key} className="group relative">
            <Link
              href={first.href}
              className={cn(
                ITEM_BASE,
                active
                  ? 'bg-[var(--brand-subtle)] font-medium text-[var(--brand-text)]'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
              )}
            >
              <NavIcon name={group.icon} size={16} weight={active ? 'fill' : 'regular'} />
              <span className="whitespace-nowrap">{label}</span>
              <CaretDown
                size={11}
                className="opacity-60 transition-transform group-hover:rotate-180"
              />
            </Link>
            <div className="invisible absolute left-0 top-full z-50 translate-y-1 pt-2 opacity-0 transition-all duration-150 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
              <div className="ui-panel min-w-[188px] p-1.5">
                {group.items.map((item) => {
                  const itemActive = activePath === item.href || activePath.startsWith(item.href + '/');
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        'flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors',
                        itemActive
                          ? 'bg-[var(--brand-subtle)] font-medium text-[var(--brand-text)]'
                          : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                      )}
                    >
                      <NavIcon name={item.icon} size={16} />
                      <span className="whitespace-nowrap">{t(item.titleKey)}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}
