// src/components/trend-panel.tsx
'use client';

import { useMemo, useState } from 'react';
import { ChartCard } from '@/components/chart-card';
import { TrendChart } from '@/components/trend-chart';
import { cn } from '@/lib/utils';
import type { TrendPoint } from '@/types/admin';

export interface TrendPanelLabels {
  title: string;
  desc: string;
  range7: string;
  range30: string;
  empty: string;
  newDevices: string;
  dau: string;
  invites: string;
}

// 服务端一次性拉取近 30 日数据传入；近 7 日 = 30 日序列的末 7 个点，
// 客户端本地切片切换即可，无需二次请求（避免 client 组件依赖服务端 cookies）。
export function TrendPanel({ data, labels }: { data: TrendPoint[]; labels: TrendPanelLabels }) {
  const [range, setRange] = useState<7 | 30>(7);
  const display = useMemo(() => (range === 30 ? data : data.slice(-7)), [range, data]);

  return (
    <ChartCard title={labels.title} description={labels.desc}>
      <div className="mb-4 flex items-center justify-end">
        <div className="inline-flex rounded-full border border-border bg-secondary p-0.5">
          {([7, 30] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-medium transition-colors',
                range === r
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {r === 7 ? labels.range7 : labels.range30}
            </button>
          ))}
        </div>
      </div>
      <TrendChart
        data={display}
        labels={{
          newDevices: labels.newDevices,
          dau: labels.dau,
          invites: labels.invites,
          empty: labels.empty,
        }}
      />
    </ChartCard>
  );
}
