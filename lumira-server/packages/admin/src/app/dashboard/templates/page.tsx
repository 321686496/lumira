// src/app/dashboard/templates/page.tsx
import { redirect } from 'next/navigation';
import { api, getUsageStats, getBuiltinTemplates } from '@/lib/api';
import { UnauthenticatedError } from '@/lib/auth';
import { TemplateCardGrid } from '@/components/template-card-grid';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3000';

export default async function TemplatesPage() {
  let templates;
  let categories;
  let usageArr;
  let builtinArr;
  try {
    // 四个请求互不依赖：一次性并行，避免「主数据 → 辅助数据」两段串行往返
    const [tplResp, catResp, usage, builtin] = await Promise.all([
      api.listTemplates({ pageSize: 200 }),
      api.listCategories(),
      getUsageStats('template').catch(() => []),
      getBuiltinTemplates().catch(() => []),
    ]);
    templates = tplResp.data;
    categories = catResp.categories;
    usageArr = usage;
    builtinArr = builtin;
  } catch (e) {
    if (e instanceof UnauthenticatedError) redirect('/login');
    return <div className="text-destructive">加载失败：{(e as Error).message}</div>;
  }

  const usage = Object.fromEntries(usageArr.map((u) => [u.itemId, u]));

  return (
    <div>
      <TemplateCardGrid
        templates={templates}
        categories={categories}
        backendUrl={BACKEND_URL}
        usage={usage}
        builtinTemplates={builtinArr}
      />
    </div>
  );
}