'use client';

// dashboard 段级错误边界：客户端导航/渲染崩溃（如 RSC 拉取失败、
// 部署切换瞬间的 chunk 失配）时保留后台布局，展示 500 异常页并提供重试。
import { useEffect } from 'react';
import { ExceptionView } from '@/components/exception/exception-view';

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
    <div className="ui-card mx-auto my-6 w-full max-w-3xl p-4">
      <ExceptionView code={500} compact onRetry={reset} digest={error.digest} />
    </div>
  );
}
