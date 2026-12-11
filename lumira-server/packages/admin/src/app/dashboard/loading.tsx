// 通用路由骨架：任意后台页面跳转时立即出现，消除「点击后白屏等待」的观感
export default function DashboardLoading() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="skeleton h-9 w-24 rounded-full" />
        <div className="skeleton h-4 w-40" />
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="ui-card space-y-3 p-5">
            <div className="skeleton h-3.5 w-20" />
            <div className="skeleton h-7 w-16" />
            <div className="skeleton h-3 w-24" />
          </div>
        ))}
      </div>

      <div className="ui-card space-y-4 p-5">
        <div className="flex items-center justify-between">
          <div className="skeleton h-4 w-32" />
          <div className="skeleton h-8 w-48 rounded-full" />
        </div>
        {[...Array(6)].map((_, i) => (
          <div key={i} className="flex items-center gap-4">
            <div className="skeleton h-3.5 flex-1" />
            <div className="skeleton h-3.5 w-24" />
            <div className="skeleton h-3.5 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}
