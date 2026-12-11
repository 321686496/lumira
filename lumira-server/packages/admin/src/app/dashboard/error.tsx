'use client';

// dashboard 段级错误边界：客户端导航/渲染崩溃（如 RSC 拉取失败、
// 部署切换瞬间的 chunk 失配）时保留后台布局，提供重试与回首页。
import { useEffect } from 'react';
import Link from 'next/link';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[dashboard-error]', error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="ui-card w-full max-w-sm space-y-4 p-7 text-center">
        <h2 className="text-base font-semibold text-foreground">页面加载失败</h2>
        <p className="text-xs leading-relaxed text-subtle">
          页面渲染时发生异常，可尝试重试；若刚完成发版，刷新页面即可恢复。
        </p>
        {error.digest ? (
          <p className="text-[11px] text-subtle/80">错误标识：{error.digest}</p>
        ) : null}
        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={reset}
            className="btn-brand inline-flex h-9 items-center px-4 text-sm font-medium"
          >
            重试
          </button>
          <Link
            href="/dashboard"
            className="ui-inset inline-flex h-9 items-center px-4 text-sm font-medium text-foreground"
          >
            返回首页
          </Link>
        </div>
      </div>
    </div>
  );
}
