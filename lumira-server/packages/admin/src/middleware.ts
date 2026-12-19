// src/middleware.ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// 自托管部署（生产服务器 /admin 路径）时 next.config.js 配置了 basePath。
// middleware 里两种跳转行为不同（已实测）：
//   - request.nextUrl.clone() + NextResponse.redirect：Next 会自动补 basePath，
//     pathname 保持写应用内路径（不带 /admin），手动再拼会变成 /admin/admin/...；
//   - new URL(path, request.url) 生成的普通 URL：不会自动补 basePath，
//     必须手动拼接，否则会跳到域名根路径 404。
// Vercel 部署不设置该变量，basePath 为空串，行为不变。
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

export function middleware(request: NextRequest) {
  const token = request.cookies.get('admin_token')?.value;
  const isLoginPage = request.nextUrl.pathname.startsWith('/login');
  const isRoot = request.nextUrl.pathname === '/';

  // 根路径直接在此跳转：app/page.tsx 的 redirect() 会在构建期静态预渲染成
  // 不带 basePath 的 NEXT_REDIRECT（/dashboard），自托管 /admin 下会返回无 Location
  // 头的 307 错误页导致访问卡住。nextUrl.clone() + NextResponse.redirect 会自动补 basePath。
  if (isRoot) {
    const url = request.nextUrl.clone();
    url.pathname = token ? '/dashboard' : '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }

  if (!token && !isLoginPage) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('from', request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  if (token && isLoginPage) {
    return NextResponse.redirect(new URL(`${basePath}/dashboard`, request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.svg).*)'],
};
