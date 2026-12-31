// src/app/not-found.tsx
// 全局 404：未匹配任何路由时由根布局包裹渲染（主题 / 语言上下文可用）。
import type { Metadata } from 'next';
import { ExceptionView } from '@/components/exception/exception-view';

export const metadata: Metadata = {
  title: '404 页面不存在 · Lumira 运营后台',
};

export default function NotFound() {
  return <ExceptionView code={404} />;
}
