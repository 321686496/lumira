// src/components/trend-chart.tsx
'use client';

import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import type { TrendPoint } from '@/types/admin';

export interface TrendChartLabels {
  newDevices: string;
  dau: string;
  invites: string;
  empty: string;
}

const DEFAULT_LABELS: TrendChartLabels = {
  newDevices: '日注册',
  dau: '日活',
  invites: '邀请激活',
  empty: '暂无趋势数据',
};

export function TrendChart({
  data,
  labels = DEFAULT_LABELS,
}: {
  data: TrendPoint[];
  labels?: TrendChartLabels;
}) {
  if (!data.length) {
    return (
      <div className="flex h-72 items-center justify-center text-sm text-muted-foreground">
        {labels.empty}
      </div>
    );
  }
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, left: -8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
          <XAxis
            dataKey="date"
            stroke="hsl(var(--muted-foreground))"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="hsl(var(--muted-foreground))"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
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
          <Legend
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 12, paddingTop: 8, color: 'hsl(var(--muted-foreground))' }}
          />
          <Line
            type="monotone"
            dataKey="newDevices"
            stroke="hsl(var(--chart-1))"
            name={labels.newDevices}
            strokeWidth={2}
            dot={{ r: 2.5, strokeWidth: 0, fill: 'hsl(var(--chart-1))' }}
            activeDot={{ r: 4 }}
          />
          <Line
            type="monotone"
            dataKey="dau"
            stroke="hsl(var(--chart-2))"
            name={labels.dau}
            strokeWidth={2}
            dot={{ r: 2.5, strokeWidth: 0, fill: 'hsl(var(--chart-2))' }}
            activeDot={{ r: 4 }}
          />
          <Line
            type="monotone"
            dataKey="invites"
            stroke="hsl(var(--chart-3))"
            name={labels.invites}
            strokeWidth={2}
            dot={{ r: 2.5, strokeWidth: 0, fill: 'hsl(var(--chart-3))' }}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
