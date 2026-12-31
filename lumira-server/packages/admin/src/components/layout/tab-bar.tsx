// src/components/layout/tab-bar.tsx
// 多标签页（SoybeanAdmin 标志性能力）：记录访问过的页面，支持关闭当前/其他/全部。
'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { X } from '@phosphor-icons/react/dist/csr/X';
import { DotsThree } from '@phosphor-icons/react/dist/csr/DotsThree';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { HOME_HREF, resolveRoute } from '@/lib/navigation';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

export function TabBar({
  tabs,
  activePath,
  onClose,
  onCloseOthers,
  onCloseAll,
}: {
  tabs: string[];
  activePath: string;
  onClose: (href: string) => void;
  onCloseOthers: (href: string) => void;
  onCloseAll: () => void;
}) {
  const router = useRouter();
  const t = useT();
  const activeRef = React.useRef<HTMLDivElement>(null);

  // 新激活的标签滚动到可视区域
  React.useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activePath]);

  return (
    <div className="flex h-[42px] shrink-0 items-center gap-1 border-b border-border bg-card pl-3 pr-1">
      <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1">
        {tabs.map((href) => {
          const active = href === activePath;
          const closable = href !== HOME_HREF;
          const label = t(resolveRoute(href).titleKey);
          return (
            <div
              key={href}
              ref={active ? activeRef : undefined}
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (!active) router.push(href);
              }}
              className={cn(
                'group flex h-8 shrink-0 cursor-pointer select-none items-center gap-1.5 rounded-md pl-3 pr-2 text-xs transition-colors',
                active
                  ? 'bg-[var(--brand-subtle)] font-medium text-[var(--brand-text)]'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
              )}
            >
              <span className="max-w-[140px] truncate">{label}</span>
              {closable ? (
                <button
                  type="button"
                  aria-label={`close ${label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose(href);
                  }}
                  className={cn(
                    'flex h-4 w-4 items-center justify-center rounded-full transition-colors hover:bg-black/10 hover:text-foreground',
                    active ? 'opacity-70' : 'opacity-0 group-hover:opacity-70',
                  )}
                >
                  <X size={10} weight="bold" />
                </button>
              ) : (
                <span className="w-1" />
              )}
            </div>
          );
        })}
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={t('tabs.more')}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <DotsThree size={18} weight="bold" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[136px]">
          <DropdownMenuItem
            className="cursor-pointer"
            onSelect={() => onClose(activePath)}
          >
            {t('tabs.closeCurrent')}
          </DropdownMenuItem>
          <DropdownMenuItem
            className="cursor-pointer"
            onSelect={() => onCloseOthers(activePath)}
          >
            {t('tabs.closeOthers')}
          </DropdownMenuItem>
          <DropdownMenuItem className="cursor-pointer" onSelect={onCloseAll}>
            {t('tabs.closeAll')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
