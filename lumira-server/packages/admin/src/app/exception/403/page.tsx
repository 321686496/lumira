import type { Metadata } from 'next';
import { ExceptionView } from '@/components/exception/exception-view';

export const metadata: Metadata = {
  title: '403 无访问权限 · Lumira 运营后台',
};

export default function ForbiddenPage() {
  return <ExceptionView code={403} />;
}
