import type { Metadata } from 'next';
import { ExceptionView } from '@/components/exception/exception-view';

export const metadata: Metadata = {
  title: '500 服务异常 · Lumira 运营后台',
};

export default function ServerErrorPage() {
  return <ExceptionView code={500} />;
}
