// src/app/dashboard/banners/page.tsx
import { redirect } from 'next/navigation';
import { api } from '@/lib/api';
import { UnauthenticatedError } from '@/lib/auth';
import { BannerManager } from '@/components/banner-manager';
import type { AdminTemplateListItem } from '@/types/admin';

export default async function BannersPage() {
  let banners;
  let templates: AdminTemplateListItem[] = [];
  try {
    // 两个请求互不依赖：并行发起，避免两次串行往返
    const [bannerList, templateList] = await Promise.all([
      api.listBanners(),
      // 运营 Banner 可配「跳转到指定模板详情页」，提供启用模板列表供可视化选择；
      // 模板列表失败只影响选择器，不阻塞 Banner 管理
      api.listTemplates({ pageSize: 200, isActive: true }).catch(() => null),
    ]);
    banners = bannerList;
    templates = templateList?.data ?? [];
  } catch (e) {
    if (e instanceof UnauthenticatedError) redirect('/login');
    return <div className="text-destructive">加载失败：{(e as Error).message}</div>;
  }

  return (
    <div className="space-y-4">
      <BannerManager banners={banners} templates={templates} />
    </div>
  );
}
