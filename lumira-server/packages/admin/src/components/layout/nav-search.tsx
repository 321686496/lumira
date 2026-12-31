// src/components/layout/nav-search.tsx
// 菜单搜索：顶栏搜索入口 + ⌘K/Ctrl+K 快捷面板，回车直达对应页面。
'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { MagnifyingGlass } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';
import { FLAT_NAV_ITEMS } from '@/lib/navigation';
import { useT } from '@/lib/i18n/provider';
import { NavIcon } from './nav-icon';
import { cn } from '@/lib/utils';

export function NavSearch() {
  const router = useRouter();
  const t = useT();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [activeIndex, setActiveIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // ⌘K / Ctrl+K 唤起，Esc 关闭
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  React.useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [open]);

  const results = React.useMemo(() => {
    const kw = query.trim().toLowerCase();
    if (!kw) return FLAT_NAV_ITEMS;
    return FLAT_NAV_ITEMS.filter((item) => {
      const label = t(item.titleKey).toLowerCase();
      const group = t(item.groupTitleKey).toLowerCase();
      return label.includes(kw) || group.includes(kw) || item.href.toLowerCase().includes(kw);
    });
  }, [query, t]);

  const go = React.useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router],
  );

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = results[activeIndex] ?? results[0];
      if (target) go(target.href);
    }
  };

  return (
    <>
      {/* 桌面端：仿搜索框入口 */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden h-9 w-[170px] items-center gap-2 rounded-lg border border-border bg-secondary/60 px-3 text-[13px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground md:flex xl:w-[210px]"
      >
        <MagnifyingGlass size={15} className="shrink-0" />
        <span className="flex-1 truncate text-left">{t('header.searchPlaceholder')}</span>
        <kbd className="rounded border border-border bg-card px-1 py-px text-[10px] font-medium text-subtle">
          ⌘K
        </kbd>
      </button>
      {/* 移动端：仅图标 */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('header.search')}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground md:hidden"
      >
        <MagnifyingGlass size={17} />
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[80] flex items-start justify-center bg-black/45 px-4 pt-[12vh] backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('header.searchTitle')}
            className="ui-panel w-full max-w-[520px] overflow-hidden"
            style={{ animation: 'rise-in .18s cubic-bezier(.22,.61,.36,1) both' }}
          >
            <div className="flex items-center gap-2.5 border-b border-border px-4">
              <MagnifyingGlass size={17} className="shrink-0 text-subtle" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={onInputKeyDown}
                placeholder={t('header.searchPlaceholder')}
                className="h-12 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-subtle"
              />
              <kbd className="rounded border border-border bg-secondary px-1.5 py-px text-[10px] text-subtle">
                {t('header.escHint')}
              </kbd>
            </div>
            <div className="max-h-[320px] overflow-y-auto p-2">
              {results.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-subtle">
                  {t('header.searchEmpty')}
                </p>
              ) : (
                results.map((item, idx) => (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => go(item.href)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[13px] text-foreground transition-colors',
                      idx === activeIndex ? 'bg-secondary' : 'hover:bg-secondary/70',
                    )}
                  >
                    <NavIcon name={item.icon} size={16} className="shrink-0 text-muted-foreground" />
                    <span className="flex-1 truncate">{t(item.titleKey)}</span>
                    <span className="shrink-0 text-[11px] text-subtle">{t(item.groupTitleKey)}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
