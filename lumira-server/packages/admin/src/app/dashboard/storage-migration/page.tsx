// src/app/dashboard/storage-migration/page.tsx
// 图片存储迁移到 Cloudflare R2：后台交互式发起 / 进度 / 停止，完成后逐实体全校验出报告，
// 迁移记录存数据库，失败明细从服务器本地读取并展示。

import { api } from '@/lib/api';
import { MigrationClient } from './migration-client';
import type { MigrationRecordView, MigrationRunningView } from '@/types/admin';

export const dynamic = 'force-dynamic';

export default async function StorageMigrationPage() {
  // 两个请求互不依赖：并行发起；后端不可用时页面仍渲染，操作时再报错
  const [initialList, initialStatus] = await Promise.all([
    api.listMigrations().catch(() => [] as MigrationRecordView[]),
    api.getMigrationStatus().catch(() => ({ running: false }) as MigrationRunningView),
  ]);

  return <MigrationClient initialList={initialList} initialStatus={initialStatus} />;
}