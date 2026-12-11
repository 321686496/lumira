// src/components/sidebar.tsx
// 侧边导航：分组展示 + 可折叠 + 移动端抽屉，视觉由设计令牌（风格/配色）驱动。
'use client';

import Link from 'next/link';
import { ChartLineUp } from '@phosphor-icons/react/dist/csr/ChartLineUp';
import { Users } from '@phosphor-icons/react/dist/csr/Users';
import { Ticket } from '@phosphor-icons/react/dist/csr/Ticket';
import { Gift } from '@phosphor-icons/react/dist/csr/Gift';
import { ClipboardText } from '@phosphor-icons/react/dist/csr/ClipboardText';
import { SquaresFour } from '@phosphor-icons/react/dist/csr/SquaresFour';
import { GridFour } from '@phosphor-icons/react/dist/csr/GridFour';
import { DeviceMobile } from '@phosphor-icons/react/dist/csr/DeviceMobile';
import { ChatCircleText } from '@phosphor-icons/react/dist/csr/ChatCircleText';
import { Camera } from '@phosphor-icons/react/dist/csr/Camera';
import { Megaphone } from '@phosphor-icons/react/dist/csr/Megaphone';
import { Images } from '@phosphor-icons/react/dist/csr/Images';
import { Brain } from '@phosphor-icons/react/dist/csr/Brain';
import { MagicWand } from '@phosphor-icons/react/dist/csr/MagicWand';
import { ListChecks } from '@phosphor-icons/react/dist/csr/ListChecks';
import { CloudArrowUp } from '@phosphor-icons/react/dist/csr/CloudArrowUp';
import { Database } from '@phosphor-icons/react/dist/csr/Database';
import { CaretLeft } from '@phosphor-icons/react/dist/csr/CaretLeft';
import type { CSSProperties } from 'react';
import type { Icon } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

type NavItem = { href: string; label: string; icon: Icon };
type NavGroup = { label: string | null; items: NavItem[] };

const navGroups: NavGroup[] = [
  {
    label: null,
    items: [{ href: '/dashboard', label: '概览', icon: ChartLineUp }],
  },
  {
    label: '用户运营',
    items: [
      { href: '/dashboard/devices', label: '设备统计', icon: DeviceMobile },
      { href: '/dashboard/invites', label: '邀请管理', icon: Users },
      { href: '/dashboard/rewards', label: '奖励明细', icon: Gift },
      { href: '/dashboard/questionnaire', label: '问卷数据', icon: ClipboardText },
      { href: '/dashboard/feedbacks', label: '反馈管理', icon: ChatCircleText },
    ],
  },
  {
    label: '内容运营',
    items: [
      { href: '/dashboard/templates', label: '模板管理', icon: SquaresFour },
      { href: '/dashboard/templates/ai-create', label: 'AI 创建模板', icon: MagicWand },
      { href: '/dashboard/templates/ai-tasks', label: '生成任务', icon: ListChecks },
      { href: '/dashboard/categories', label: '分类管理', icon: GridFour },
      { href: '/dashboard/scenes', label: '场景管理', icon: Camera },
      { href: '/dashboard/banners', label: 'Banner 运营', icon: Images },
      { href: '/dashboard/notifications', label: '通知公告', icon: Megaphone },
    ],
  },
  {
    label: '运营工具',
    items: [{ href: '/dashboard/redeem-batches', label: '兑换码', icon: Ticket }],
  },
  {
    label: '系统设置',
    items: [
      { href: '/dashboard/ai-config', label: 'AI 设置', icon: Brain },
      { href: '/dashboard/storage-migration', label: '图片迁移', icon: CloudArrowUp },
      { href: '/dashboard/storage-config', label: '存储配置', icon: Database },
    ],
  },
];

export function Sidebar({
  activePath,
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onNavigate,
}: {
  activePath: string;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onNavigate: () => void;
}) {
  // 只高亮「最长前缀命中」的导航项，避免 /dashboard/templates/ai-create
  // 同时点亮「模板管理」与「AI 创建模板」
  const flatItems = navGroups.flatMap((g) => g.items);
  const activeHref = flatItems
    .filter((item) =>
      item.href === '/dashboard'
        ? activePath === '/dashboard'
        : activePath === item.href || activePath.startsWith(item.href + '/'),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <>
      {/* 移动端遮罩 */}
      <div
        onClick={onNavigate}
        className={cn(
          'fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-200 md:hidden',
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        aria-hidden
      />
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex h-full flex-col border-r border-border md:static md:z-auto',
          'transition-[transform,width] duration-300 ease-out',
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
          collapsed ? 'w-[236px] md:w-[76px]' : 'w-[236px]',
        )}
        style={
          {
            background: 'var(--card-fill)',
            backdropFilter: 'var(--card-blur)',
            WebkitBackdropFilter: 'var(--card-blur)',
            boxShadow: 'var(--card-shadow)',
          } as CSSProperties
        }
      >
        {/* 品牌区 */}
        <div
          className={cn(
            'flex items-center gap-2.5 px-4 pb-3 pt-5',
            collapsed && 'justify-center px-0',
          )}
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[calc(var(--radius)-0.25rem)] text-[13px] font-semibold"
            style={{
              background: 'linear-gradient(140deg, var(--brand-light), var(--brand-deep))',
              color: 'var(--text-inverse)',
              boxShadow: '0 6px 16px color-mix(in srgb, var(--brand) 34%, transparent)',
            }}
          >
            L
          </span>
          {!collapsed ? (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight text-foreground">Lumira</p>
              <p className="truncate text-[10px] leading-tight text-subtle">运营管理后台</p>
            </div>
          ) : null}
        </div>

        {/* 导航 */}
        <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 pb-3">
          {navGroups.map((group, gi) => (
            <div key={group.label ?? `group-${gi}`} className="space-y-0.5">
              {group.label && !collapsed ? (
                <p className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-subtle">
                  {group.label}
                </p>
              ) : null}
              {group.label && collapsed ? <div className="mx-2 my-2 h-px bg-border" /> : null}
              {group.items.map((item) => {
                const IconCmp = item.icon;
                const active = item.href === activeHref;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    data-active={active}
                    title={collapsed ? item.label : undefined}
                    className={cn('nav-link', collapsed && 'justify-center px-0')}
                  >
                    <IconCmp
                      size={18}
                      weight={active ? 'fill' : 'regular'}
                      className="nav-icon shrink-0 text-muted-foreground"
                    />
                    {!collapsed ? <span className="truncate">{item.label}</span> : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* 折叠开关 */}
        <div className="border-t border-border px-2.5 py-2.5">
          <button
            type="button"
            onClick={onToggleCollapsed}
            className={cn(
              'nav-link w-full justify-center hover:text-foreground',
              collapsed && 'px-0',
            )}
            title={collapsed ? '展开侧栏' : '收起侧栏'}
          >
            <CaretLeft
              size={16}
              className={cn('transition-transform duration-300', collapsed && 'rotate-180')}
            />
            {!collapsed ? <span>收起</span> : null}
          </button>
        </div>
      </aside>
    </>
  );
}
