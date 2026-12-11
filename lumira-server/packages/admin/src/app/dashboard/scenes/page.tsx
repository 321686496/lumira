// src/app/dashboard/scenes/page.tsx
import { redirect } from 'next/navigation';
import { api, getUsageStats, getBuiltinScenes } from '@/lib/api';
import type { AdminScene, UsageStatsItem, BuiltinScene } from '@/lib/api';
import { UnauthenticatedError } from '@/lib/auth';
import { SceneManager } from '@/components/scene-manager';

export default async function ScenesPage() {
  let scenes: AdminScene[] = [];
  let usageArr: UsageStatsItem[] = [];
  let builtinArr: BuiltinScene[] = [];
  try {
    // 三个请求互不依赖：并行发起，避免 3 次串行往返（每次都是一趟服务端到后端的网络请求）
    [scenes, usageArr, builtinArr] = await Promise.all([
      api.listScenes().then((resp) => resp?.scenes ?? []),
      getUsageStats('scene'),
      getBuiltinScenes(),
    ]);
  } catch (e) {
    if (e instanceof UnauthenticatedError) redirect('/login');
    return <div className="text-destructive">加载失败：{(e as Error).message}</div>;
  }

  const usage = Object.fromEntries(usageArr.map((u) => [u.itemId, u]));

  return (
    <div className="space-y-4">
      <SceneManager scenes={scenes} usage={usage} builtinScenes={builtinArr} />
    </div>
  );
}
