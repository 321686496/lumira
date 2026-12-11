/** @type {import('next').NextConfig} */
const deploymentId =
  process.env.VERCEL_DEPLOYMENT_ID ||
  process.env.NEXT_PUBLIC_VERCEL_DEPLOYMENT_ID ||
  process.env.NEXT_DEPLOYMENT_ID ||
  process.env.VERCEL_GIT_COMMIT_SHA;

const nextConfig = {
  deploymentId,
  transpilePackages: ['@lumira/shared'],
  experimental: {
    typedRoutes: false,
    // Vercel Serverless 请求体硬限制约 4.5MB；图片必须在浏览器端压缩。
    serverActions: {
      bodySizeLimit: '4mb',
    },
  },
  async headers() {
    return [
      {
        source: '/dashboard/:path*',
        headers: [
          {
            // 仅避免 HTML 被浏览器强缓存；不再下发 Clear-Site-Data，
            // 否则每次导航都会清空整站 HTTP 缓存，导致 JS/CSS 反复重新下载、页面跳转卡顿数秒。
            key: 'Cache-Control',
            value: 'private, no-cache',
          },
        ],
      },
    ];
  },
  async rewrites() {
    // 静态资源代理：后端可返回 http:// 绝对 URL 或 R2 公网 URL，HTTPS 页面直接加载
    // 会被浏览器 Mixed Content 阻止。这里把 /uploads/* 在服务端代理到对应资产源
    // （优先 R2 公网域名 STORAGE_PUBLIC_URL，其次后端），前端统一用同源相对路径加载。
    const assetBase =
      process.env.STORAGE_PUBLIC_URL ||
      process.env.BACKEND_PUBLIC_URL ||
      process.env.BACKEND_URL ||
      'http://localhost:3000';
    return [
      {
        source: '/uploads/:path*',
        destination: `${assetBase}/uploads/:path*`,
      },
      {
        source: '/api/v1/thumbs/:path*',
        destination: `${assetBase}/api/v1/thumbs/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
