// src/components/page-skeleton.tsx
// 通用页面骨架：各路由 loading.tsx 复用它。
// 作用：动态渲染页面在服务端取数期间先渲染骨架，让点击导航「立刻有反应」，
// 而不是停在旧页面等待（Next 会预取 loading 边界，因此切换几乎无延迟）。

type SkeletonVariant = 'table' | 'cards' | 'form';

export function PageSkeleton({ variant = 'table' }: { variant?: SkeletonVariant }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="skeleton h-5 w-28" />
          <div className="skeleton h-3 w-48" />
        </div>
        <div className="skeleton h-9 w-28 rounded-full" />
      </div>

      {variant === 'cards' ? (
        <CardsSkeleton />
      ) : variant === 'form' ? (
        <FormSkeleton />
      ) : (
        <TableSkeleton />
      )}
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="ui-card overflow-hidden">
      <div className="flex items-center gap-4 border-b border-border px-5 py-3.5">
        <div className="skeleton h-3.5 w-20" />
        <div className="skeleton h-3.5 w-24" />
        <div className="skeleton ml-auto h-3.5 w-16" />
      </div>
      {[...Array(8)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-3.5">
          <div className="skeleton h-3.5 w-28" />
          <div className="skeleton h-3.5 w-40" />
          <div className="skeleton ml-auto h-3.5 w-16" />
          <div className="skeleton h-6 w-12 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function CardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {[...Array(8)].map((_, i) => (
        <div key={i} className="ui-card space-y-3 p-4">
          <div className="skeleton aspect-[4/3] w-full rounded-[calc(var(--radius)-0.5rem)]" />
          <div className="skeleton h-4 w-2/3" />
          <div className="skeleton h-3 w-1/3" />
        </div>
      ))}
    </div>
  );
}

function FormSkeleton() {
  return (
    <div className="ui-card space-y-5 p-5">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="space-y-2">
          <div className="skeleton h-3 w-20" />
          <div className="skeleton h-10 w-full rounded-[calc(var(--radius)-0.5rem)]" />
        </div>
      ))}
      <div className="flex gap-3">
        <div className="skeleton h-9 w-24 rounded-full" />
        <div className="skeleton h-9 w-24 rounded-full" />
      </div>
    </div>
  );
}
