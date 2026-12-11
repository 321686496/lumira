// src/app/dashboard/questionnaire/page.tsx
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { api } from '@/lib/api';
import { UnauthenticatedError } from '@/lib/auth';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { MagnifyingGlass } from '@phosphor-icons/react/dist/ssr/MagnifyingGlass';
import { ChartBar } from '@phosphor-icons/react/dist/ssr/ChartBar';
import { QuestionnaireTable } from '@/components/questionnaire-table';
import { Pagination } from '@/components/pagination';
import { ListError, ListToolbar, ToolbarField } from '@/components/list-toolbar';

export default async function QuestionnairePage({
  searchParams,
}: {
  searchParams: { page?: string; pageSize?: string; deviceId?: string };
}) {
  const page = Number(searchParams.page) || 1;
  const pageSize = Number(searchParams.pageSize) || 20;
  const deviceId = searchParams.deviceId;

  let data;
  try {
    data = await api.getQuestionnaire({ page, pageSize, deviceId });
  } catch (e) {
    if (e instanceof UnauthenticatedError) redirect('/login');
    return <ListError message={(e as Error).message} />;
  }

  return (
    <div className="space-y-4">
      <form>
        <ListToolbar
          actions={
            <>
              <Button type="submit" size="sm">
                <MagnifyingGlass size={14} className="mr-1" /> 搜索
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/questionnaire/stats">
                  <ChartBar size={14} className="mr-1" /> 查看统计
                </Link>
              </Button>
            </>
          }
        >
          <ToolbarField label="按设备 ID 筛选">
            <Input
              name="deviceId"
              defaultValue={deviceId}
              placeholder="输入完整 device_id"
            />
          </ToolbarField>
        </ListToolbar>
      </form>

      <QuestionnaireTable data={data} />

      <Pagination
        page={page}
        pageSize={pageSize}
        total={data.total}
        basePath="/dashboard/questionnaire"
        searchParams={searchParams}
      />
    </div>
  );
}
