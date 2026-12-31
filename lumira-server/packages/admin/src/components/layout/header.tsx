// src/components/layout/header.tsx
// 顶栏：随导航布局切换左侧内容（面包屑 / 顶部菜单 / 分组切换），
// 右侧固定为全局能力：菜单搜索、语言切换、全屏、主题配置抽屉、用户菜单。
'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { List } from '@phosphor-icons/react/dist/csr/List';
import { SidebarSimple } from '@phosphor-icons/react/dist/csr/SidebarSimple';
import { Palette } from '@phosphor-icons/react/dist/csr/Palette';
import { ArrowsOut } from '@phosphor-icons/react/dist/csr/ArrowsOut';
import { ArrowsIn } from '@phosphor-icons/react/dist/csr/ArrowsIn';
import { CaretDown } from '@phosphor-icons/react/dist/csr/CaretDown';
import { SignOut } from '@phosphor-icons/react/dist/csr/SignOut';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Breadcrumb } from './breadcrumb';
import { Brand } from './brand';
import { HorizontalMenu } from './horizontal-menu';
import { LanguageSwitch } from './language-switch';
import { NavSearch } from './nav-search';
import { useT } from '@/lib/i18n/provider';
import { logoutAction } from '@/actions/logout';
import type { LayoutMode } from '@/lib/theme/presets';
import { cn } from '@/lib/utils';

const ICON_BTN =
  'flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground';

export function Header({
  layout,
  onToggleCollapsed,
  onOpenMobileNav,
  onOpenAppearance,
}: {
  layout: LayoutMode;
  onToggleCollapsed: () => void;
  onOpenMobileNav: () => void;
  onOpenAppearance: () => void;
}) {
  const pathname = usePathname();
  const t = useT();
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  React.useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = () => {
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen();
      } else {
        void document.documentElement.requestFullscreen();
      }
    } catch {
      /* 浏览器不支持或被策略阻止时忽略 */
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-[var(--header-height,56px)] shrink-0 items-center gap-2 border-b border-border bg-card/90 px-3 backdrop-blur md:px-4">
      {/* 左侧：随布局变化 */}
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label={t('header.openNav')}
          className={cn(ICON_BTN, 'shrink-0 md:hidden')}
        >
          <List size={18} />
        </button>

        {layout === 'vertical' ? (
          <>
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label={t('header.collapse')}
              title={t('header.collapse')}
              className={cn(ICON_BTN, 'hidden shrink-0 md:flex')}
            >
              <SidebarSimple size={18} />
            </button>
            <span className="hidden h-5 w-px shrink-0 bg-border md:block" />
            <Breadcrumb />
          </>
        ) : null}

        {layout === 'mix' ? (
          <>
            <span className="hidden shrink-0 items-center md:flex">
              <Brand compact />
            </span>
            <span className="hidden h-5 w-px shrink-0 bg-border md:block" />
            <div className="hidden min-w-0 md:block">
              <HorizontalMenu variant="group" activePath={pathname} />
            </div>
            <div className="min-w-0 md:hidden">
              <Breadcrumb />
            </div>
          </>
        ) : null}

        {layout === 'horizontal' ? (
          <>
            <span className="hidden shrink-0 items-center md:flex">
              <Brand />
            </span>
            <span className="hidden h-5 w-px shrink-0 bg-border md:block" />
            <div className="hidden min-w-0 md:block">
              <HorizontalMenu variant="full" activePath={pathname} />
            </div>
            <div className="min-w-0 md:hidden">
              <Breadcrumb />
            </div>
          </>
        ) : null}
      </div>

      {/* 右侧：全局操作区 */}
      <div className="flex shrink-0 items-center gap-0.5 md:gap-1">
        <NavSearch />
        <LanguageSwitch />
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? t('header.exitFullscreen') : t('header.fullscreen')}
          title={isFullscreen ? t('header.exitFullscreen') : t('header.fullscreen')}
          className={cn(ICON_BTN, 'hidden sm:flex')}
        >
          {isFullscreen ? <ArrowsIn size={17} /> : <ArrowsOut size={17} />}
        </button>
        <button
          type="button"
          onClick={onOpenAppearance}
          aria-label={t('header.themeSettings')}
          title={t('header.themeSettings')}
          className={ICON_BTN}
        >
          <Palette size={17} />
        </button>
        <span className="mx-0.5 hidden h-5 w-px bg-border sm:block" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-9 items-center gap-2 rounded-lg px-1.5 text-[13px] text-foreground outline-none transition-colors hover:bg-secondary"
            >
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
                style={{
                  background: 'linear-gradient(140deg, var(--brand) 0%, var(--brand-deep) 100%)',
                  color: 'hsl(var(--primary-foreground))',
                }}
              >
                L
              </span>
              <span className="hidden max-w-[96px] truncate lg:inline">{t('header.account')}</span>
              <CaretDown size={11} className="hidden opacity-60 lg:inline" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <div className="px-2 py-1.5">
              <p className="text-sm font-medium leading-tight text-foreground">
                {t('header.account')}
              </p>
              <p className="mt-0.5 text-[11px] text-subtle">{t('header.role')}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="cursor-pointer text-destructive focus:text-destructive"
              onSelect={() => {
                void logoutAction();
              }}
            >
              <SignOut size={15} />
              {t('header.logout')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
