// src/components/exception/illustrations.tsx
// 异常页插画物料（403 / 404 / 500）：纯 SVG，颜色全部取主题令牌，自动适配亮暗与主题色。
import type { ReactNode } from 'react';

function Frame({ code, children }: { code: number; children: ReactNode }) {
  const gradId = `exc-grad-${code}`;
  return (
    <svg
      viewBox="0 0 480 260"
      className="h-auto w-full"
      role="img"
      aria-hidden="true"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="1" />
          <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.42" />
        </linearGradient>
      </defs>

      {/* 地面投影 */}
      <ellipse cx="240" cy="234" rx="150" ry="13" fill="hsl(var(--foreground) / 0.06)" />

      {/* 背景圆与虚线环 */}
      <circle cx="240" cy="118" r="100" fill="hsl(var(--primary) / 0.08)" />
      <circle
        cx="240"
        cy="118"
        r="124"
        stroke="hsl(var(--primary) / 0.22)"
        strokeWidth="2"
        strokeDasharray="3 8"
        strokeLinecap="round"
      />

      {/* 散点装饰 */}
      <circle cx="96" cy="196" r="6" fill="hsl(var(--primary) / 0.28)" />
      <circle cx="392" cy="52" r="5" fill="hsl(var(--chart-2) / 0.45)" />
      <circle cx="420" cy="204" r="4" fill="hsl(var(--primary) / 0.35)" />
      <path
        d="M120 44l3.2 7.4 7.4 3.2-7.4 3.2L120 65.2l-3.2-7.4-7.4-3.2 7.4-3.2L120 44z"
        fill="hsl(var(--primary) / 0.4)"
      />
      <path
        d="M398 118l2.4 5.6 5.6 2.4-5.6 2.4-2.4 5.6-2.4-5.6-5.6-2.4 5.6-2.4 2.4-5.6z"
        fill="hsl(var(--chart-3) / 0.5)"
      />

      {/* 漂浮卡片 */}
      <g transform="rotate(-6 92 74)">
        <rect x="58" y="50" width="70" height="48" rx="10" fill="hsl(var(--card))" stroke="hsl(var(--border))" />
        <rect x="68" y="62" width="30" height="4" rx="2" fill="hsl(var(--primary) / 0.55)" />
        <rect x="68" y="72" width="46" height="3.5" rx="1.75" fill="hsl(var(--foreground) / 0.14)" />
        <rect x="68" y="80" width="38" height="3.5" rx="1.75" fill="hsl(var(--foreground) / 0.1)" />
      </g>
      <g transform="rotate(6 386 176)">
        <rect x="352" y="152" width="76" height="50" rx="10" fill="hsl(var(--card))" stroke="hsl(var(--border))" />
        <circle cx="370" cy="170" r="6" fill="hsl(var(--primary) / 0.35)" />
        <rect x="382" y="166" width="34" height="3.5" rx="1.75" fill="hsl(var(--foreground) / 0.14)" />
        <rect x="364" y="184" width="52" height="3.5" rx="1.75" fill="hsl(var(--foreground) / 0.1)" />
        <rect x="364" y="192" width="38" height="3.5" rx="1.75" fill="hsl(var(--foreground) / 0.08)" />
      </g>

      {/* 主数字 */}
      <text
        x="240"
        y="158"
        textAnchor="middle"
        fontSize="116"
        fontWeight="800"
        letterSpacing="4"
        fill={`url(#${gradId})`}
        style={{ fontFamily: 'var(--font-sans), system-ui, sans-serif' }}
      >
        {code}
      </text>

      {/* 顶部徽标（放大镜 / 锁 / 警示） */}
      {children}
    </svg>
  );
}

export function ExceptionArt({ code, className }: { code: 403 | 404 | 500; className?: string }) {
  return (
    <div className={className}>
      {code === 403 ? (
        <Frame code={403}>
          <g>
            <rect
              x="324"
              y="76"
              width="46"
              height="38"
              rx="9"
              fill="hsl(var(--card))"
              stroke="hsl(var(--primary))"
              strokeWidth="4"
            />
            <path
              d="M334 76v-9a13 13 0 0 1 26 0v9"
              stroke="hsl(var(--primary))"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <circle cx="347" cy="92" r="4" fill="hsl(var(--primary))" />
            <rect x="345.2" y="92" width="3.6" height="10" rx="1.8" fill="hsl(var(--primary))" />
          </g>
        </Frame>
      ) : null}

      {code === 404 ? (
        <Frame code={404}>
          <g>
            <circle
              cx="344"
              cy="80"
              r="19"
              fill="hsl(var(--card))"
              stroke="hsl(var(--primary))"
              strokeWidth="7"
            />
            <circle cx="344" cy="80" r="10" fill="hsl(var(--primary) / 0.18)" />
            <path
              d="M358 94l18 18"
              stroke="hsl(var(--primary))"
              strokeWidth="8"
              strokeLinecap="round"
            />
          </g>
        </Frame>
      ) : null}

      {code === 500 ? (
        <Frame code={500}>
          <g>
            <path
              d="M348 58l36 62H312l36-62z"
              fill="hsl(var(--card))"
              stroke="hsl(var(--primary))"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <rect x="345.6" y="80" width="4.8" height="19" rx="2.4" fill="hsl(var(--primary))" />
            <circle cx="348" cy="107" r="3" fill="hsl(var(--primary))" />
          </g>
        </Frame>
      ) : null}
    </div>
  );
}
