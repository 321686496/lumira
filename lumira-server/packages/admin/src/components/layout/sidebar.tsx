// src/components/layout/sidebar.tsx
// 侧栏导航（SoybeanAdmin 风格）：
//   mode = 'vertical'：桌面常驻侧栏（可折叠为图标栏，移动端为抽屉），分组手风琴展开；
//   mode = 'mix'：混合布局的二级菜单，仅展示当前导航分组的子页面（无品牌区 / 无折叠）。
'use client';

import * as React from 'react';
import Link from 'next/link';
import { CaretDown } from '@phosphor-icons/react/dist/csr/CaretDown';
import { CaretLeft } from '@phosphor-icons/react/dist/csr/CaretLeft';
import { NAV_GROUPS, getGroup, resolveRoute, type NavGroup } from '@/lib/navigation';
import { useT } from '@/lib/i18n/provider';
import { Brand } from './brand';
import { NavIcon } from './nav-icon';
import { cn } from '@/lib/utils';

interface SidebarProps {
  mode?: 'vertical' | 'mix';
  activePath: string;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  mobileOpen?: boolean;
  onNavigate?: () => void;
  className?: string;
}

export function Sidebar({
  mode = 'vertical',
  activePath,
  collapsed = false,
  onToggleCollapsed,
  mobileOpen = false,
  onNavigate,
  className,
}: SidebarProps) {
  const t = useT();
  const meta = resolveRoute(activePath);

  if (mode === 'mix') {
    const group = getGroup(meta.groupKey) ?? NAV_GROUPS[0];
    return (
      <aside
        className={cn(
          'hidden h-full w-[208px] shrink-0 flex-col border-r border-border bg-card md:flex',
          className,
        )}
      >
        <div className="px-4 pb-2 pt-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-subtle">
            {t(group.titleKey)}
          </p>
        </div>
        <SidebarItems items={group} activePath={activePath} onNavigate={onNavigate} />
      </aside>
    );
  }

  // ---------- vertical：桌面侧栏 + 移动端抽屉 ----------
  return (
    <>
      {/* 移动端遮罩 */}
      <div
        onClick={onNavigate}
        className={cn(
          'fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] transition-opacity duration-200 md:hidden',
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        aria-hidden
      />
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex h-full flex-col border-r border-border bg-card md:static md:z-auto',
          'transition-[transform,width] duration-300 ease-out',
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
          collapsed ? 'w-[232px] md:w-[72px]' : 'w-[232px]',
          className,
        )}
      >
        {/* 品牌区 */}
        <div
          className={cn(
            'flex h-[var(--header-height,56px)] shrink-0 items-center gap-2.5 border-b border-border px-4',
            collapsed && 'justify-center px-0 md:border-b-0',
          )}
        >
          {collapsed ? (
            <span className="hidden md:block">
              <Brand compact />
            </span>
          ) : null}
          {collapsed ? (
            <span className="md:hidden">
              <Brand />
            </span>
          ) : (
            <Brand />
          )}
        </div>

        {collapsed ? (
          <CollapsedNav activePath={activePath} onNavigate={onNavigate} />
        ) : (
          <ExpandedNav activePath={activePath} metaGroupKey={meta.groupKey} onNavigate={onNavigate} />
        )}

        {/* 折叠开关（仅桌面端） */}
        <div className="hidden border-t border-border px-2.5 py-2.5 md:block">
          <button
            type="button"
            onClick={onToggleCollapsed}
            title={collapsed ? t('header.expand') : t('header.collapse')}
            aria-label={collapsed ? t('header.expand') : t('header.collapse')}
            className={cn(
              'sidebar-link w-full justify-center text-muted-foreground hover:text-foreground',
              collapsed && 'px-0',
            )}
          >
            <CaretLeft
              size={16}
              className={cn('transition-transform duration-300', collapsed && 'rotate-180')}
            />
            {!collapsed ? <span>{t('header.collapse')}</span> : null}
          </button>
        </div>
      </aside>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 展开态：分组手风琴                                                    */
/* ------------------------------------------------------------------ */

function ExpandedNav({
  activePath,
  metaGroupKey,
  onNavigate,
}: {
  activePath: string;
  metaGroupKey: string;
  onNavigate?: () => void;
}) {
  const t = useT();
  const meta = resolveRoute(activePath);
  const [openGroups, setOpenGroups] = React.useState<Record<string, boolean>>({});

  // 路由变化时确保当前分组处于展开状态
  React.useEffect(() => {
    setOpenGroups((prev) => (prev[metaGroupKey] ? prev : { ...prev, [metaGroupKey]: true }));
  }, [metaGroupKey]);

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 pb-3">
      {NAV_GROUPS.map((group) => {
        // 单页分组（概览）直接展示菜单项，不渲染分组头
        if (group.key === 'overview') {
          return (
            <div key={group.key} className="space-y-0.5">
              {group.items.map((item) => (
                <SidebarLink
                  key={item.href}
                  href={item.href}
                  icon={item.icon}
                  label={t(item.titleKey)}
                  active={meta.itemKey === item.key}
                  onClick={onNavigate}
                />
              ))}
            </div>
          );
        }

        const open = openGroups[group.key] ?? false;
        const groupActive = metaGroupKey === group.key;

        return (
          <div key={group.key} className="space-y-0.5 pt-1">
            <button
              type="button"
              onClick={() => toggleGroup(group.key)}
              aria-expanded={open}
              className={cn(
                'flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors',
                groupActive ? 'text-foreground' : 'text-subtle hover:text-foreground',
              )}
            >
              <span className="flex-1 truncate text-left">{t(group.titleKey)}</span>
              <CaretDown
                size={12}
                className={cn(
                  'shrink-0 opacity-60 transition-transform duration-200',
                  open && 'rotate-180',
                )}
              />
            </button>
            {open ? (
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <SidebarLink
                    key={item.href}
                    href={item.href}
                    icon={item.icon}
                    label={t(item.titleKey)}
                    active={meta.itemKey === item.key}
                    onClick={onNavigate}
                  />
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* 折叠态：图标栏                                                        */
/* ------------------------------------------------------------------ */

function CollapsedNav({
  activePath,
  onNavigate,
}: {
  activePath: string;
  onNavigate?: () => void;
}) {
  const t = useT();
  const meta = resolveRoute(activePath);
  return (
    <nav className="flex flex-1 flex-col items-center gap-1 overflow-y-auto px-2.5 pb-3">
      {NAV_GROUPS.map((group, gi) => (
        <React.Fragment key={group.key}>
          {gi > 0 ? <div className="my-1.5 h-px w-8 shrink-0 bg-border" /> : null}
          {group.items.map((item) => {
            const active = meta.itemKey === item.key;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                title={t(item.titleKey)}
                aria-label={t(item.titleKey)}
                data-active={active}
                className="sidebar-link w-11 shrink-0 justify-center px-0"
              >
                <NavIcon name={item.icon} size={18} weight={active ? 'fill' : 'regular'} className="nav-icon shrink-0" />
              </Link>
            );
          })}
        </React.Fragment>
      ))}
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* 通用菜单项                                                            */
/* ------------------------------------------------------------------ */

function SidebarLink({
  href,
  icon,
  label,
  active,
  onClick,
}: {
  href: string;
  icon: string;
  label: string;
  active: boolean;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      data-active={active}
      className="sidebar-link"
    >
      <NavIcon name={icon} size={17} weight={active ? 'fill' : 'regular'} className="nav-icon shrink-0" />
      <span className="truncate">{label}</span>
    </Link>
  );
}

function SidebarItems({
  items,
  activePath,
  onNavigate,
}: {
  items: NavGroup;
  activePath: string;
  onNavigate?: () => void;
}) {
  const t = useT();
  const meta = resolveRoute(activePath);
  return (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 pb-3">
      {items.items.map((item) => (
        <SidebarLink
          key={item.href}
          href={item.href}
          icon={item.icon}
          label={t(item.titleKey)}
          active={meta.itemKey === item.key}
          onClick={onNavigate}
        />
      ))}
    </nav>
  );
}
