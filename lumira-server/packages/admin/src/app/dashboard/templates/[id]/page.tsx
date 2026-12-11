// src/app/dashboard/templates/[id]/page.tsx
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { UnauthenticatedError } from '@/lib/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from '@phosphor-icons/react/dist/ssr/ArrowLeft';
import TemplateForm from '@/components/template-form';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3000';

export default async function TemplateDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const id = params.id;
  if (!id) notFound();

  let detail;
  let categories;
  try {
    [detail, categories] = await Promise.all([
      api.getTemplate(id),
      api.listCategories(),
    ]);
  } catch (e) {
    if (e instanceof UnauthenticatedError) redirect('/login');
    if ((e as Error).message.includes('404')) notFound();
    return <div className="text-destructive">加载失败：{(e as Error).message}</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="outline" size="sm" className="rounded-full">
          <Link href="/dashboard/templates">
            <ArrowLeft size={14} /> 返回列表
          </Link>
        </Button>
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-foreground">{detail.name}</h2>
          <p className="truncate text-[11px] text-subtle">模板 ID：{detail.id}</p>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-left text-base">模板配置</CardTitle>
          <p className="text-xs text-subtle">
            修改封面、姿势参数与适用分类；保存后 App 端将同步生效。
          </p>
        </CardHeader>
        <CardContent>
          <TemplateForm
            categories={categories.categories}
            initial={detail}
            templateId={detail.id}
            backendUrl={BACKEND_URL}
          />
        </CardContent>
      </Card>
    </div>
  );
}
