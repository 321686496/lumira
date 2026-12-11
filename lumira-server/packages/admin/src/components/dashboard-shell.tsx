// src/components/dashboard-shell.tsx
// 后台骨架：侧栏 + 顶栏 + 内容区（路由切换过渡、移动端抽屉、折叠状态持久化）。
'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { Topbar } from '@/components/topbar';

const titleMap: Record<string, string> = {
  '/dashboard': '概览',
  '/dashboard/devices': '设备统计',
  '/dashboard/invites': '邀请管理',
  '/dashboard/redeem-batches': '兑换码批次',
  '/dashboard/rewards': '奖励明细',
  '/dashboard/questionnaire': '问卷数据',
  '/dashboard/questionnaire/stats': '问卷统计',
  '/dashboard/feedbacks': '反馈管理',
  '/dashboard/notifications': '通知公告',
  '/dashboard/banners': 'Banner 运营',
  '/dashboard/templates': '模板管理',
  '/dashboard/templates/new': '新建模板',
  '/dashboard/templates/ai-create': 'AI 创建模板',
  '/dashboard/templates/ai-tasks': '生成任务',
  '/dashboard/categories': '分类管理',
  '/dashboard/scenes': '场景管理',
  '/dashboard/ai-config': 'AI 设置',
  '/dashboard/storage-migration': '图片迁移',
  '/dashboard/storage-config': '存储配置',
};

const SIDEBAR_KEY = 'lumira-admin-sidebar-collapsed';

function resolveTitle(pathname: string): string {
  if (titleMap[pathname]) return titleMap[pathname];
  if (pathname === '/dashboard/redeem-batches/new') return '创建批次';
  if (pathname.match(/\/dashboard\/redeem-batches\/\d+/)) return '批次详情';
  if (pathname.match(/\/dashboard\/questionnaire\/[^/]+$/)) return '设备问卷历史';
  if (pathname.match(/\/dashboard\/templates\/[^/]+$/)) return '模板详情';
  if (pathname.match(/\/dashboard\/devices\/[^/]+\/points/)) return '积分管理';
  return 'Lumira 运营后台';
}

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const title = resolveTitle(pathname);

  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(SIDEBAR_KEY) === '1');
    } catch {
      /* 忽略本地存储异常 */
    }
  }, []);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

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

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        activePath={pathname}
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        mobileOpen={mobileOpen}
        onNavigate={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar title={title} onOpenMobileNav={() => setMobileOpen(true)} />
        <main className="flex-1 overflow-y-auto px-4 py-5 md:px-6 md:py-6">
          <div key={pathname} className="page-enter mx-auto w-full max-w-[1400px]">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
