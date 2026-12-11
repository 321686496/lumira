// src/components/pagination.tsx
import { Button } from '@/components/ui/button';
import { CaretLeft } from '@phosphor-icons/react/dist/ssr/CaretLeft';
import { CaretRight } from '@phosphor-icons/react/dist/ssr/CaretRight';

export function Pagination({
  page,
  pageSize,
  total,
  basePath,
  searchParams,
}: {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
  searchParams: Record<string, string | undefined>;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hasPrev = page > 1;
  const hasNext = page < totalPages;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  function buildUrl(pageNum: number): string {
    const params = new URLSearchParams();
    Object.entries(searchParams).forEach(([k, v]) => {
      if (v !== undefined && k !== 'page') params.set(k, v);
    });
    params.set('page', String(pageNum));
    params.set('pageSize', String(pageSize));
    return `${basePath}?${params.toString()}`;
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <span className="text-xs text-subtle">
        共 <span className="font-medium text-foreground">{total}</span> 条
        {total > 0 ? ` · 当前 ${from}-${to}` : ''} · 第 {page}/{totalPages} 页
      </span>
      <div className="flex items-center gap-2">
        <Button asChild variant="outline" size="sm" disabled={!hasPrev}>
          <a href={buildUrl(Math.max(1, page - 1))}>
            <CaretLeft size={14} className="mr-1" /> 上一页
          </a>
        </Button>
        <span className="ui-inset rounded-md px-3 py-1.5 text-xs font-medium text-foreground">
          {page} / {totalPages}
        </span>
        <Button asChild variant="outline" size="sm" disabled={!hasNext}>
          <a href={buildUrl(Math.min(totalPages, page + 1))}>
            下一页 <CaretRight size={14} className="ml-1" />
          </a>
        </Button>
      </div>
    </div>
  );
}
