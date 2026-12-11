// src/components/list-toolbar.tsx
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** 列表页统一工具条：承载筛选、搜索、批量操作按钮 */
export function ListToolbar({
  children,
  actions,
  className,
}: {
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'ui-card flex flex-wrap items-end gap-3 p-3.5 md:p-4',
        className
      )}
    >
      {children}
      {actions ? (
        <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

/** 工具条内单个带标签字段 */
export function ToolbarField({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('w-full max-w-xs', className)}>
      <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.08em] text-subtle">
        {label}
      </label>
      {children}
    </div>
  );
}

/** 数据加载失败占位 */
export function ListError({ message }: { message: string }) {
  return (
    <div className="ui-card flex flex-col items-center gap-1.5 px-6 py-12 text-center">
      <p className="text-sm font-medium text-destructive">加载失败</p>
      <p className="max-w-md text-xs text-subtle">{message}</p>
    </div>
  );
}
