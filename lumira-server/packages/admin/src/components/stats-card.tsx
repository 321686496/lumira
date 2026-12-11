// src/components/stats-card.tsx
import type { ComponentType } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function StatsCard({
  label,
  value,
  icon: Icon,
  hint,
  className,
}: {
  label: string;
  value: number | string;
  icon?: ComponentType<{ size?: number | string; className?: string }>;
  hint?: string;
  className?: string;
}) {
  return (
    <Card hoverable className={cn('group p-4 md:p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-left text-[11px] font-medium uppercase tracking-[0.08em] text-subtle">
            {label}
          </p>
          <p className="mt-1.5 text-left text-[26px] font-semibold leading-none tabular-nums text-foreground">
            {value}
          </p>
          {hint ? (
            <p className="mt-2 truncate text-left text-[11px] text-muted-foreground">{hint}</p>
          ) : null}
        </div>
        {Icon ? (
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
            style={{
              background: 'color-mix(in srgb, var(--brand) 14%, transparent)',
              color: 'var(--brand-deep)',
              boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--brand) 22%, transparent)',
            }}
          >
            <Icon size={18} />
          </span>
        ) : null}
      </div>
    </Card>
  );
}
