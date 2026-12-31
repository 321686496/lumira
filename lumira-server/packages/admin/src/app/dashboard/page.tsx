// src/app/dashboard/page.tsx
// 仪表盘：欢迎横幅 + 核心指标 + 趋势/活跃度 + 用户画像 + 运营健康度 + 快捷入口。
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { UnauthenticatedError } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n/server';
import { StatsCard } from '@/components/stats-card';
import { ChartCard } from '@/components/chart-card';
import { TrendPanel } from '@/components/trend-panel';
import { DistributionList } from '@/components/distribution-list';
import { PlatformDonut } from '@/components/platform-donut';
import { Card } from '@/components/ui/card';

import { DeviceMobile } from '@phosphor-icons/react/dist/ssr/DeviceMobile';
import { Users } from '@phosphor-icons/react/dist/ssr/Users';
import { ArrowUp } from '@phosphor-icons/react/dist/ssr/ArrowUp';
import { ArrowUpRight } from '@phosphor-icons/react/dist/ssr/ArrowUpRight';
import { Ticket } from '@phosphor-icons/react/dist/ssr/Ticket';
import { Gift } from '@phosphor-icons/react/dist/ssr/Gift';
import { Database } from '@phosphor-icons/react/dist/ssr/Database';
import { CalendarCheck } from '@phosphor-icons/react/dist/ssr/CalendarCheck';
import { Coins } from '@phosphor-icons/react/dist/ssr/Coins';
import { PiggyBank } from '@phosphor-icons/react/dist/ssr/PiggyBank';
import { HandCoins } from '@phosphor-icons/react/dist/ssr/HandCoins';
import { Package } from '@phosphor-icons/react/dist/ssr/Package';
import { Star } from '@phosphor-icons/react/dist/ssr/Star';
import { FileText } from '@phosphor-icons/react/dist/ssr/FileText';
import { ShieldCheck } from '@phosphor-icons/react/dist/ssr/ShieldCheck';
import { Stack } from '@phosphor-icons/react/dist/ssr/Stack';
import { Plus } from '@phosphor-icons/react/dist/ssr/Plus';
import { MagicWand } from '@phosphor-icons/react/dist/ssr/MagicWand';
import { ChatCircleText } from '@phosphor-icons/react/dist/ssr/ChatCircleText';
import { Megaphone } from '@phosphor-icons/react/dist/ssr/Megaphone';

export default async function DashboardPage() {
  const t = getT(getLocale());

  let stats;
  let trend;
  try {
    const [s, tr] = await Promise.all([api.getStats(), api.getStatsTrend(30)]);
    stats = s;
    trend = tr;
  } catch (e) {
    if (e instanceof UnauthenticatedError) {
      redirect('/login');
    }
    return (
      <div className="ui-card p-6 text-sm text-destructive">
        {t('dash.loadError', { msg: (e as Error).message })}
      </div>
    );
  }

  const toEntries = (obj: Record<string, number>) =>
    Object.entries(obj).sort((a, b) => b[1] - a[1]);

  const todayPills = [
    { label: t('dash.todayNewDevices'), value: stats.todayNewDevices },
    { label: t('dash.todayNewInvites'), value: stats.todayNewInvites },
    { label: t('dash.todayRedeemed'), value: stats.todayRedeemed },
  ];

  const activityRows = [
    { label: t('dash.dau'), value: stats.dau, hint: t('dash.dauHint') },
    { label: t('dash.mau'), value: stats.mau },
    { label: t('dash.newThisMonth'), value: stats.newDevicesThisMonth, hint: t('dash.newThisMonthHint') },
  ];

  const redeemRows = [
    { label: t('dash.codesGenerated'), value: stats.totalCodesGenerated },
    { label: t('dash.codesUsed'), value: stats.totalCodesUsed },
    { label: t('dash.codesRemaining'), value: stats.totalCodesRemaining },
  ];

  const quickActions = [
    { href: '/dashboard/templates/new', label: t('dash.qaNewTemplate'), icon: Plus },
    { href: '/dashboard/templates/ai-create', label: t('dash.qaAiCreate'), icon: MagicWand },
    { href: '/dashboard/feedbacks', label: t('dash.qaFeedbacks'), icon: ChatCircleText },
    { href: '/dashboard/notifications', label: t('dash.qaNotifications'), icon: Megaphone },
    { href: '/dashboard/redeem-batches', label: t('dash.qaRedeem'), icon: Ticket },
    { href: '/dashboard/devices', label: t('dash.qaDevices'), icon: DeviceMobile },
  ];

  return (
    <div className="space-y-6">
      {/* 欢迎横幅 */}
      <section
        className="relative overflow-hidden rounded-[calc(var(--radius)+0.25rem)] p-6 text-white md:p-7"
        style={{
          background: 'linear-gradient(120deg, var(--brand) 0%, var(--brand-deep) 100%)',
          boxShadow: '0 14px 34px color-mix(in srgb, var(--brand) 26%, transparent)',
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full opacity-25"
          style={{ background: 'radial-gradient(circle, #fff 0%, transparent 70%)' }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 right-24 h-56 w-56 rounded-full opacity-15"
          style={{ background: 'radial-gradient(circle, #fff 0%, transparent 70%)' }}
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-white/70">
              {t('brand.name')}
            </p>
            <h1 className="mt-1.5 text-xl font-semibold tracking-tight md:text-2xl">
              {t('dash.greeting')}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-white/80">{t('dash.welcomeDesc')}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {todayPills.map((pill) => (
              <div
                key={pill.label}
                className="min-w-[112px] rounded-xl px-4 py-3 backdrop-blur-sm"
                style={{ background: 'hsl(0 0% 100% / 0.14)' }}
              >
                <p className="text-[11px] leading-none text-white/75">{pill.label}</p>
                <p className="mt-1.5 text-lg font-semibold leading-none tabular-nums">
                  {pill.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 核心数据总览 */}
      <section>
        <SectionHeading title={t('dash.overview')} desc={t('dash.overviewDesc')} />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <StatsCard
            label={t('dash.totalDevices')}
            value={stats.totalDevices}
            icon={DeviceMobile}
            hint={t('dash.hintTodayNew', { n: stats.todayNewDevices })}
          />
          <StatsCard
            label={t('dash.totalInvites')}
            value={stats.totalInvites}
            icon={Users}
            hint={t('dash.hintTodayTotal', { n: stats.todayNewInvites })}
          />
          <StatsCard
            label={t('dash.totalRedemptions')}
            value={stats.totalRedemptions}
            icon={ArrowUp}
            hint={t('dash.hintTodayTotal', { n: stats.todayRedeemed })}
          />
          <StatsCard label={t('dash.totalRewardUnlocks')} value={stats.totalRewardUnlocks} icon={Gift} />
        </div>
      </section>

      {/* 趋势 + 活跃度 */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <TrendPanel
            data={trend.days}
            labels={{
              title: t('dash.trendTitle'),
              desc: t('dash.trendDesc'),
              range7: t('dash.trend7d'),
              range30: t('dash.trend30d'),
              empty: t('dash.trendEmpty'),
              newDevices: t('dash.legendNewDevices'),
              dau: t('dash.legendDau'),
              invites: t('dash.legendInvites'),
            }}
          />
        </div>
        <ChartCard title={t('dash.activity')} description={t('dash.activityDesc')}>
          <div className="space-y-4">
            {activityRows.map((row) => (
              <div
                key={row.label}
                className="rounded-xl border border-border/70 bg-secondary/50 px-4 py-3"
              >
                <p className="text-xs text-muted-foreground">{row.label}</p>
                <p className="mt-1 text-2xl font-semibold leading-none tabular-nums text-foreground">
                  {row.value}
                </p>
                {row.hint ? <p className="mt-1.5 text-[11px] text-subtle">{row.hint}</p> : null}
              </div>
            ))}
          </div>
        </ChartCard>
      </section>

      {/* 用户画像 */}
      <section>
        <SectionHeading title={t('dash.profile')} desc={t('dash.profileDesc')} />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <ChartCard title={t('dash.platformDist')} description={t('dash.platformDistDesc')}>
            <PlatformDonut
              items={stats.platformBreakdown.map((p) => [p.platform, p.count] as [string, number])}
              totalLabel={t('dash.total')}
              emptyText={t('common.noData')}
            />
          </ChartCard>
          <ChartCard title={t('dash.genderDist')} description={t('dash.genderDistDesc')}>
            <DistributionList items={toEntries(stats.profileBreakdown.gender)} emptyText={t('common.noData')} />
          </ChartCard>
          <ChartCard title={t('dash.skillDist')} description={t('dash.skillDistDesc')}>
            <DistributionList
              items={toEntries(stats.profileBreakdown.skillLevel)}
              emptyText={t('common.noData')}
            />
          </ChartCard>
        </div>
      </section>

      {/* 拍摄频率 + 兑换码 */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title={t('dash.freqDist')} description={t('dash.freqDistDesc')}>
          <DistributionList
            items={toEntries(stats.profileBreakdown.shootFrequency)}
            emptyText={t('common.noData')}
          />
        </ChartCard>
        <ChartCard title={t('dash.redeem')} description={t('dash.redeemDesc')}>
          <div className="grid grid-cols-3 gap-3">
            {redeemRows.map((row) => (
              <div
                key={row.label}
                className="rounded-xl border border-border/70 bg-secondary/50 px-3.5 py-4"
              >
                <p className="truncate text-xs text-muted-foreground">{row.label}</p>
                <p className="mt-1.5 text-xl font-semibold leading-none tabular-nums text-foreground">
                  {row.value}
                </p>
              </div>
            ))}
          </div>
        </ChartCard>
      </section>

      {/* 积分健康 */}
      <section>
        <SectionHeading title={t('dash.points')} desc={t('dash.pointsDesc')} />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
          <StatsCard label={t('dash.pointsEarned')} value={stats.totalPointsEarned} icon={Coins} />
          <StatsCard label={t('dash.pointsSpent')} value={stats.totalPointsSpent} icon={HandCoins} />
          <StatsCard
            label={t('dash.pointsBalance')}
            value={stats.totalPointsBalance}
            icon={PiggyBank}
            hint={t('dash.pointsBalanceHint')}
          />
          <StatsCard label={t('dash.todaySignIns')} value={stats.todaySignIns} icon={CalendarCheck} />
          <StatsCard label={t('dash.todayPointEvents')} value={stats.todayPointEvents} icon={Coins} />
        </div>
      </section>

      {/* 内容健康度 */}
      <section>
        <SectionHeading title={t('dash.content')} desc={t('dash.contentDesc')} />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
          <StatsCard label={t('dash.totalTemplates')} value={stats.totalTemplates} icon={Package} />
          <StatsCard label={t('dash.activeTemplates')} value={stats.activeTemplates} icon={Star} />
          <StatsCard label={t('dash.paidTemplates')} value={stats.paidTemplates} icon={Ticket} />
          <StatsCard label={t('dash.pendingFeedbacks')} value={stats.pendingFeedbacks} icon={FileText} />
          <StatsCard
            label={t('dash.inviteSuccessRate')}
            value={`${stats.inviteSuccessRate}%`}
            icon={ShieldCheck}
          />
          <StatsCard label={t('dash.totalBatches')} value={stats.totalBatches} icon={Stack} />
        </div>
      </section>

      {/* 快捷入口 */}
      <section>
        <SectionHeading title={t('dash.quickActions')} />
        <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {quickActions.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group flex items-center gap-3 rounded-xl border border-transparent bg-secondary/50 px-4 py-3 transition-colors hover:border-border hover:bg-card"
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{
                  background: 'color-mix(in srgb, var(--brand) 14%, transparent)',
                  color: 'var(--brand-deep)',
                }}
              >
                <Icon size={18} />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                {label}
              </span>
              <ArrowUpRight
                size={16}
                className="shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
                aria-hidden
              />
            </Link>
          ))}
        </Card>
      </section>
    </div>
  );
}

function SectionHeading({ title, desc }: { title: string; desc?: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline gap-2">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      {desc ? <span className="text-[11px] text-subtle">{desc}</span> : null}
    </div>
  );
}
