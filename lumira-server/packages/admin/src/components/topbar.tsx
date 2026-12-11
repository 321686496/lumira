// src/components/topbar.tsx
// 顶栏：移动端菜单、页面标题、配色与主题切换、退出登录。
'use client';

import { List } from '@phosphor-icons/react/dist/csr/List';
import { SignOut } from '@phosphor-icons/react/dist/csr/SignOut';
import { ThemeSwitcher } from '@/components/theme/theme-switcher';
import { logoutAction } from '@/actions/logout';

export function Topbar({
  title,
  onOpenMobileNav,
}: {
  title: string;
  onOpenMobileNav: () => void;
}) {
  return (
    <header
      className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border px-4 md:px-6"
      style={{
        background: 'var(--card-fill)',
        backdropFilter: 'var(--card-blur)',
        WebkitBackdropFilter: 'var(--card-blur)',
      }}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="ui-inset flex h-9 w-9 items-center justify-center rounded-xl text-foreground transition-transform active:scale-95 md:hidden"
          aria-label="打开导航"
        >
          <List size={18} />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold leading-tight text-foreground md:text-lg">
            {title}
          </h1>
          <p className="hidden text-[11px] leading-tight text-subtle sm:block">
            Lumira 运营后台 · 内容与用户运营
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 md:gap-2">
        <ThemeSwitcher />
        <span className="hidden h-6 w-px bg-border sm:block" />
        <form action={logoutAction}>
          <button
            type="submit"
            className="ui-inset flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground transition-all hover:text-foreground active:scale-[0.97]"
          >
            <SignOut size={15} />
            <span className="hidden sm:inline">退出</span>
          </button>
        </form>
      </div>
    </header>
  );
}
