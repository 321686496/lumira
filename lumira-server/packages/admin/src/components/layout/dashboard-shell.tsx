// src/components/layout/dashboard-shell.tsx
// 后台骨架：按外观配置切换三种导航布局（左侧 / 顶部 / 混合），
// 统一负责多标签页、移动端抽屉、侧栏折叠持久化与主题配置抽屉。
'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Header } from './header';
import { Sidebar } from './sidebar';
import { TabBar } from './tab-bar';
import { ThemeDrawer } from './theme-drawer';
import { HOME_HREF } from '@/lib/navigation';
import { useAppearance } from '@/components/theme/theme-provider';

const SIDEBAR_KEY = 'lumira-admin-sidebar-collapsed';
const TABS_KEY = 'lumira-admin-tabs';

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { layout } = useAppearance();

  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [appearanceOpen, setAppearanceOpen] = React.useState(false);
  const [tabs, setTabs] = React.useState<string[]>([HOME_HREF]);

  // 侧栏折叠状态持久化
  React.useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(SIDEBAR_KEY) === '1');
    } catch {
      /* 忽略本地存储异常 */
    }
  }, []);

  const toggleCollapsed = React.useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0');
      } catch {
        /* 忽略 */
      }
      return next;
    });
  }, []);

  // 路由切换时关闭移动端抽屉
  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // 首次挂载：恢复已打开的标签页，并确保当前页在标签列表中
  React.useEffect(() => {
    let stored: string[] = [];
    try {
      const raw = window.sessionStorage.getItem(TABS_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      if (Array.isArray(parsed)) {
        stored = parsed.filter(
          (v): v is string => typeof v === 'string' && v.startsWith(HOME_HREF),
        );
      }
    } catch {
      /* 忽略解析失败 */
    }
    setTabs(() => {
      const merged = [HOME_HREF, ...stored.filter((h) => h !== HOME_HREF)];
      if (pathname.startsWith(HOME_HREF) && !merged.includes(pathname)) merged.push(pathname);
      return merged;
    });
    // 只在挂载时执行一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 新的路由自动加入标签
  React.useEffect(() => {
    if (!pathname.startsWith(HOME_HREF)) return;
    setTabs((prev) => (prev.includes(pathname) ? prev : [...prev, pathname]));
  }, [pathname]);

  // 标签列表持久化（会话级）
  React.useEffect(() => {
    try {
      window.sessionStorage.setItem(TABS_KEY, JSON.stringify(tabs));
    } catch {
      /* 忽略 */
    }
  }, [tabs]);

  const closeTab = React.useCallback(
    (href: string) => {
      if (href === HOME_HREF) return;
      const idx = tabs.indexOf(href);
      const next = tabs.filter((h) => h !== href);
      setTabs(next);
      if (href === pathname) {
        const target = next[idx] ?? next[idx - 1] ?? HOME_HREF;
        router.push(target);
      }
    },
    [tabs, pathname, router],
  );

  const closeOthers = React.useCallback(
    (href: string) => {
      const keep = href === HOME_HREF ? [HOME_HREF] : [HOME_HREF, href];
      setTabs(keep);
      if (!keep.includes(pathname)) router.push(href);
    },
    [pathname, router],
  );

  const closeAll = React.useCallback(() => {
    setTabs([HOME_HREF]);
    if (pathname !== HOME_HREF) router.push(HOME_HREF);
  }, [pathname, router]);

  const openMobileNav = React.useCallback(() => setMobileOpen(true), []);
  const closeMobileNav = React.useCallback(() => setMobileOpen(false), []);
  const openAppearance = React.useCallback(() => setAppearanceOpen(true), []);
  const closeAppearance = React.useCallback(() => setAppearanceOpen(false), []);

  const tabBar = (
    <TabBar
      tabs={tabs}
      activePath={pathname}
      onClose={closeTab}
      onCloseOthers={closeOthers}
      onCloseAll={closeAll}
    />
  );

  const content = (
    <main className="flex-1 overflow-y-auto p-4 md:p-5">
      <div key={pathname} className="page-enter mx-auto w-full max-w-[1600px]">
        {children}
      </div>
    </main>
  );

  // 移动端抽屉（非左侧布局时使用）
  const mobileDrawer = (
    <Sidebar
      mode="vertical"
      activePath={pathname}
      mobileOpen={mobileOpen}
      onNavigate={closeMobileNav}
      className="md:hidden"
    />
  );

  const drawer = <ThemeDrawer open={appearanceOpen} onClose={closeAppearance} />;

  if (layout === 'horizontal') {
    return (
      <div className="flex h-screen flex-col overflow-hidden">
        <Header
          layout="horizontal"
          onToggleCollapsed={toggleCollapsed}
          onOpenMobileNav={openMobileNav}
          onOpenAppearance={openAppearance}
        />
        {tabBar}
        {content}
        {mobileDrawer}
        {drawer}
      </div>
    );
  }

  if (layout === 'mix') {
    return (
      <div className="flex h-screen flex-col overflow-hidden">
        <Header
          layout="mix"
          onToggleCollapsed={toggleCollapsed}
          onOpenMobileNav={openMobileNav}
          onOpenAppearance={openAppearance}
        />
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <Sidebar mode="mix" activePath={pathname} />
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            {tabBar}
            {content}
          </div>
        </div>
        {mobileDrawer}
        {drawer}
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        mode="vertical"
        activePath={pathname}
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        mobileOpen={mobileOpen}
        onNavigate={closeMobileNav}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header
          layout="vertical"
          onToggleCollapsed={toggleCollapsed}
          onOpenMobileNav={openMobileNav}
          onOpenAppearance={openAppearance}
        />
        {tabBar}
        {content}
      </div>
      {drawer}
    </div>
  );
}
