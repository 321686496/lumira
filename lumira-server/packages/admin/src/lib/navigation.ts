// src/lib/navigation.ts
// 后台导航元数据（唯一事实来源）：侧栏、顶部菜单、混合布局、标签页、面包屑、
// 菜单搜索与页面标题都从这里解析，全部文案走 i18n key。

export interface NavItem {
  key: string;
  href: string;
  /** 图标键，由 components/layout/nav-icon.tsx 映射为具体图标组件 */
  icon: string;
  titleKey: string;
}

export interface NavGroup {
  key: string;
  icon: string;
  titleKey: string;
  items: NavItem[];
}

export const HOME_HREF = '/dashboard';

export const NAV_GROUPS: NavGroup[] = [
  {
    key: 'overview',
    icon: 'dashboard',
    titleKey: 'nav.group.overview',
    items: [{ key: 'dashboard', href: '/dashboard', icon: 'dashboard', titleKey: 'nav.dashboard' }],
  },
  {
    key: 'users',
    icon: 'groupUsers',
    titleKey: 'nav.group.users',
    items: [
      { key: 'devices', href: '/dashboard/devices', icon: 'devices', titleKey: 'nav.devices' },
      { key: 'invites', href: '/dashboard/invites', icon: 'users', titleKey: 'nav.invites' },
      { key: 'rewards', href: '/dashboard/rewards', icon: 'gift', titleKey: 'nav.rewards' },
      {
        key: 'questionnaire',
        href: '/dashboard/questionnaire',
        icon: 'clipboard',
        titleKey: 'nav.questionnaire',
      },
      {
        key: 'feedbacks',
        href: '/dashboard/feedbacks',
        icon: 'chat',
        titleKey: 'nav.feedbacks',
      },
    ],
  },
  {
    key: 'content',
    icon: 'groupContent',
    titleKey: 'nav.group.content',
    items: [
      {
        key: 'templates',
        href: '/dashboard/templates',
        icon: 'templates',
        titleKey: 'nav.templates',
      },
      {
        key: 'ai-create',
        href: '/dashboard/templates/ai-create',
        icon: 'wand',
        titleKey: 'nav.aiCreate',
      },
      {
        key: 'ai-tasks',
        href: '/dashboard/templates/ai-tasks',
        icon: 'list',
        titleKey: 'nav.aiTasks',
      },
      { key: 'categories', href: '/dashboard/categories', icon: 'grid', titleKey: 'nav.categories' },
      { key: 'scenes', href: '/dashboard/scenes', icon: 'camera', titleKey: 'nav.scenes' },
      { key: 'banners', href: '/dashboard/banners', icon: 'images', titleKey: 'nav.banners' },
      {
        key: 'notifications',
        href: '/dashboard/notifications',
        icon: 'megaphone',
        titleKey: 'nav.notifications',
      },
    ],
  },
  {
    key: 'tools',
    icon: 'groupTools',
    titleKey: 'nav.group.tools',
    items: [
      {
        key: 'redeem-batches',
        href: '/dashboard/redeem-batches',
        icon: 'ticket',
        titleKey: 'nav.redeemBatches',
      },
    ],
  },
  {
    key: 'system',
    icon: 'groupSystem',
    titleKey: 'nav.group.system',
    items: [
      { key: 'ai-config', href: '/dashboard/ai-config', icon: 'brain', titleKey: 'nav.aiConfig' },
      {
        key: 'storage-migration',
        href: '/dashboard/storage-migration',
        icon: 'cloud',
        titleKey: 'nav.storageMigration',
      },
      {
        key: 'storage-config',
        href: '/dashboard/storage-config',
        icon: 'database',
        titleKey: 'nav.storageConfig',
      },
    ],
  },
];

export interface FlatNavItem extends NavItem {
  groupKey: string;
  groupTitleKey: string;
  groupIcon: string;
}

export const FLAT_NAV_ITEMS: FlatNavItem[] = NAV_GROUPS.flatMap((group) =>
  group.items.map((item) => ({
    ...item,
    groupKey: group.key,
    groupTitleKey: group.titleKey,
    groupIcon: group.icon,
  })),
);

/** 子页面（详情/新建等）单独标题：命中第一条即返回 */
const EXTRA_ROUTE_TITLES: Array<{ test: RegExp; titleKey: string }> = [
  { test: /^\/dashboard\/templates\/new$/, titleKey: 'route.newTemplate' },
  { test: /^\/dashboard\/templates\/ai-tasks\/[^/]+$/, titleKey: 'route.aiTaskDetail' },
  { test: /^\/dashboard\/templates\/(?!new$|ai-create$|ai-tasks$)[^/]+$/, titleKey: 'route.templateDetail' },
  { test: /^\/dashboard\/redeem-batches\/new$/, titleKey: 'route.batchCreate' },
  { test: /^\/dashboard\/redeem-batches\/[^/]+$/, titleKey: 'route.batchDetail' },
  { test: /^\/dashboard\/questionnaire\/stats$/, titleKey: 'route.questionnaireStats' },
  { test: /^\/dashboard\/questionnaire\/[^/]+$/, titleKey: 'route.deviceQuestionnaire' },
  { test: /^\/dashboard\/devices\/[^/]+\/points$/, titleKey: 'route.devicePoints' },
  { test: /^\/dashboard\/devices\/[^/]+\/profile$/, titleKey: 'route.deviceProfile' },
];

export interface RouteMeta {
  /** 命中的导航分组 key（未命中时为 overview） */
  groupKey: string;
  /** 命中的导航项（动态子页仍归属其列表页） */
  itemKey: string | null;
  titleKey: string;
}

function matchesItem(pathname: string, item: NavItem): boolean {
  if (item.href === HOME_HREF) return pathname === HOME_HREF;
  return pathname === item.href || pathname.startsWith(item.href + '/');
}

export function resolveRoute(pathname: string): RouteMeta {
  // 只高亮「最长前缀命中」的导航项，避免 /dashboard/templates/ai-create
  // 同时点亮「模板管理」与「AI 创建模板」
  const item = FLAT_NAV_ITEMS.filter((it) => matchesItem(pathname, it)).sort(
    (a, b) => b.href.length - a.href.length,
  )[0];

  const extra = EXTRA_ROUTE_TITLES.find((e) => e.test.test(pathname));

  return {
    groupKey: item?.groupKey ?? 'overview',
    itemKey: item?.key ?? null,
    titleKey: extra?.titleKey ?? item?.titleKey ?? 'route.fallback',
  };
}

export function getGroup(key: string): NavGroup | undefined {
  return NAV_GROUPS.find((g) => g.key === key);
}

export function findNavItem(href: string): FlatNavItem | undefined {
  return FLAT_NAV_ITEMS.find((it) => it.href === href);
}
