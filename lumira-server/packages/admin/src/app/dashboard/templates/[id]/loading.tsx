// 模板详情骨架：点击列表卡片后立即渲染，避免数秒白屏
export default function TemplateDetailLoading() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="skeleton h-9 w-28 rounded-full" />
        <div className="space-y-1.5">
          <div className="skeleton h-4 w-44" />
          <div className="skeleton h-3 w-28" />
        </div>
      </div>

      <div className="ui-card p-6">
        <div className="mb-5 space-y-2">
          <div className="skeleton h-4 w-24" />
          <div className="skeleton h-3 w-64" />
        </div>
        <div className="grid gap-5 md:grid-cols-[240px_1fr]">
          <div className="skeleton aspect-[3/4] w-full" />
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="space-y-1.5">
                <div className="skeleton h-3 w-24" />
                <div className="skeleton h-10 w-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
