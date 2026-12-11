import { redirect } from 'next/navigation';
import { api } from '@/lib/api';
import { UnauthenticatedError } from '@/lib/auth';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { MagnifyingGlass } from '@phosphor-icons/react/dist/ssr/MagnifyingGlass';
import { DevicesTable } from '@/components/devices-table';
import { Pagination } from '@/components/pagination';
import { ListError, ListToolbar, ToolbarField } from '@/components/list-toolbar';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3000';

export default async function DevicesPage({
  searchParams,
}: {
  searchParams: { page?: string; pageSize?: string; search?: string };
}) {
  const page = Number(searchParams.page) || 1;
  const pageSize = Number(searchParams.pageSize) || 20;
  const search = searchParams.search;

  let data;
  try {
    data = await api.getDevices({ page, pageSize, search });
  } catch (e) {
    if (e instanceof UnauthenticatedError) redirect('/login');
    return <ListError message={(e as Error).message} />;
  }

  return (
    <div className="space-y-4">
      <form>
        <ListToolbar
          actions={
            <Button type="submit" size="sm">
              <MagnifyingGlass size={14} className="mr-1" /> 搜索
            </Button>
          }
        >
          <ToolbarField label="搜索设备">
            <Input
              name="search"
              defaultValue={search}
              placeholder="设备ID、用户名、别名、平台、型号"
            />
          </ToolbarField>
        </ListToolbar>
      </form>

      <DevicesTable data={data} backendUrl={BACKEND_URL} />

      <Pagination
        page={page}
        pageSize={pageSize}
        total={data.total}
        basePath="/dashboard/devices"
        searchParams={searchParams}
      />
    </div>
  );
}
