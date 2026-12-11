// src/app/dashboard/redeem-batches/page.tsx
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { api } from '@/lib/api';
import { UnauthenticatedError } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Plus } from '@phosphor-icons/react/dist/ssr/Plus';
import { BatchesTable } from '@/components/batches-table';
import { ListError, ListToolbar } from '@/components/list-toolbar';

export default async function RedeemBatchesPage() {
  let batches;
  try {
    batches = await api.getBatches();
  } catch (e) {
    if (e instanceof UnauthenticatedError) redirect('/login');
    return <ListError message={(e as Error).message} />;
  }

  return (
    <div className="space-y-4">
      <ListToolbar
        actions={
          <Button asChild>
            <Link href="/dashboard/redeem-batches/new">
              <Plus size={16} className="mr-1" /> 创建批次
            </Link>
          </Button>
        }
      >
        <div>
          <p className="text-sm font-medium text-foreground">兑换码批次</p>
          <p className="mt-0.5 text-[11px] text-subtle">按批次生成、导出兑换码，并跟踪核销情况</p>
        </div>
      </ListToolbar>
      <BatchesTable batches={batches} />
    </div>
  );
}
