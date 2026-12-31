// src/components/platform-donut.tsx
// 平台分布环形图（客户端组件，Recharts 按需渲染）。
'use client';

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

const COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
];

export function PlatformDonut({
  items,
  totalLabel,
  emptyText,
}: {
  items: Array<[string, number]>;
  totalLabel: string;
  emptyText: string;
}) {
  const total = items.reduce((s, [, count]) => s + count, 0);
  if (!total || items.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">{emptyText}</p>;
  }
  const data = items.map(([name, value]) => ({ name, value }));

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-[172px] w-[172px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={56}
              outerRadius={82}
              paddingAngle={2}
              stroke="none"
            >
              {data.map((entry, i) => (
                <Cell key={entry.name} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: 'hsl(var(--card))',
                border: '1px solid hsl(var(--border))',
                borderRadius: '10px',
                color: 'hsl(var(--foreground))',
                fontSize: 12,
                boxShadow: '0 8px 24px hsl(var(--foreground) / 0.08)',
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold tabular-nums leading-none text-foreground">
            {total}
          </span>
          <span className="mt-1 text-[10px] text-subtle">{totalLabel}</span>
        </div>
      </div>

      <ul className="w-full min-w-0 flex-1 space-y-2.5">
        {data.map((entry, i) => {
          const pct = Math.round((entry.value / total) * 100);
          return (
            <li key={entry.name} className="flex items-center gap-2 text-sm">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ background: COLORS[i % COLORS.length] }}
              />
              <span className="min-w-0 flex-1 truncate text-left text-muted-foreground">
                {entry.name}
              </span>
              <span className="shrink-0 tabular-nums text-foreground">{entry.value}</span>
              <span className="w-9 shrink-0 text-right text-xs tabular-nums text-subtle">
                {pct}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
