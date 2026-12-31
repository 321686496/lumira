// src/components/distribution-list.tsx
// 通用占比条：展示若干个带标签+占比的横向条。

const BAR_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
];

export function DistributionList({
  items,
  emptyText = '暂无数据',
}: {
  items: Array<[string, number]>;
  emptyText?: string;
}) {
  const total = items.reduce((s, [, count]) => s + count, 0);
  if (!total || items.length === 0) {
    return <p className="py-6 text-left text-sm text-muted-foreground">{emptyText}</p>;
  }
  return (
    <div className="space-y-3">
      {items.map(([label, count], index) => {
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        return (
          <div key={label}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate text-left text-muted-foreground">{label}</span>
              <span className="shrink-0 tabular-nums text-foreground">
                {count}
                <span className="ml-1.5 text-xs text-subtle">{pct}%</span>
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(pct, 2)}%`,
                  background: BAR_COLORS[index % BAR_COLORS.length],
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
