import type { Metadata } from 'next';
import { ExceptionView } from '@/components/exception/exception-view';

export const metadata: Metadata = {
  title: '404 页面不存在 · Lumira 运营后台',
};

export default function NotFoundDemoPage() {
  return <ExceptionView code={404} />;
}
