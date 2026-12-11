// src/components/theme/theme-switcher.tsx
// 顶部「配色与主题」切换面板：8 套配色 + 4 套 UI 风格，选择即时生效并持久化。
'use client';

import * as React from 'react';
import { Palette } from '@phosphor-icons/react/dist/csr/Palette';
import { Check } from '@phosphor-icons/react/dist/csr/Check';
import { ArrowCounterClockwise } from '@phosphor-icons/react/dist/csr/ArrowCounterClockwise';
import {
  THEME_OPTIONS,
  UI_STYLE_OPTIONS,
  useAppearance,
} from '@/components/theme/theme-provider';
import { cn } from '@/lib/utils';

export function ThemeSwitcher() {
  const { theme, uiStyle, setTheme, setUiStyle, reset } = useAppearance();
  const [open, setOpen] = React.useState(false);
  const wrapRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const currentStyle = UI_STYLE_OPTIONS.find((o) => o.key === uiStyle);
  const currentTheme = THEME_OPTIONS.find((o) => o.key === theme);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          'ui-inset group flex h-9 items-center gap-2 rounded-full px-3 text-xs font-medium text-foreground transition-all',
          'hover:shadow-[var(--nav-active-shadow)] active:scale-[0.97]',
          open && 'ring-2 ring-ring/40',
        )}
      >
        <Palette size={16} weight="duotone" className="text-primary" />
        <span className="hidden sm:inline">
          {currentTheme?.label} · {currentStyle?.label}
        </span>
        <span className="flex items-center gap-1 sm:hidden">
          {currentTheme?.colors.map((c) => (
            <span
              key={c}
              className="h-2.5 w-2.5 rounded-full ring-1 ring-black/5"
              style={{ background: c }}
            />
          ))}
        </span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="配色与主题"
          className="ui-panel absolute right-0 top-11 z-50 w-[336px] origin-top-right p-4"
          style={{ animation: 'rise-in .18s cubic-bezier(.22,.61,.36,1) both' }}
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-foreground">配色与主题</p>
              <p className="mt-0.5 text-[11px] text-subtle">与 App 端完全一致的色板</p>
            </div>
            <button
              type="button"
              onClick={reset}
              className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <ArrowCounterClockwise size={12} />
              重置
            </button>
          </div>

          <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-subtle">配色</p>
          <div className="grid grid-cols-4 gap-1.5">
            {THEME_OPTIONS.map((option) => {
              const active = option.key === theme;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setTheme(option.key)}
                  title={option.hint}
                  className={cn(
                    'group relative flex flex-col items-center gap-1.5 rounded-xl px-1 py-2 transition-all',
                    active
                      ? 'bg-accent/70 ring-1 ring-primary/40'
                      : 'hover:bg-secondary/70',
                  )}
                >
                  <span
                    className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full shadow-sm ring-1 ring-black/5 transition-transform group-hover:scale-105"
                    style={{
                      background: `linear-gradient(140deg, ${option.colors[0]} 0%, ${option.colors[0]} 46%, ${option.colors[2]} 46%, ${option.colors[2]} 74%, ${option.colors[1]} 74%)`,
                    }}
                  >
                    {active ? (
                      <Check size={13} weight="bold" className="text-[var(--text-primary)]" />
                    ) : null}
                  </span>
                  <span
                    className={cn(
                      'text-[11px] leading-none',
                      active ? 'font-semibold text-accent-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {option.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="my-3 h-px bg-border" />

          <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-subtle">界面风格</p>
          <div className="grid grid-cols-2 gap-1.5">
            {UI_STYLE_OPTIONS.map((option) => {
              const active = option.key === uiStyle;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setUiStyle(option.key)}
                  className={cn(
                    'rounded-xl px-2.5 py-2 text-left transition-all',
                    active
                      ? 'bg-accent/70 ring-1 ring-primary/40'
                      : 'hover:bg-secondary/70',
                  )}
                >
                  <span className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        'text-xs',
                        active ? 'font-semibold text-accent-foreground' : 'font-medium text-foreground',
                      )}
                    >
                      {option.label}
                    </span>
                    {active ? <Check size={11} weight="bold" className="text-primary" /> : null}
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-tight text-subtle">
                    {option.hint}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-3 rounded-lg bg-secondary/60 px-2.5 py-1.5 text-[10px] leading-relaxed text-muted-foreground">
            外观仅保存在本机浏览器，换设备需重新选择。
          </p>
        </div>
      ) : null}
    </div>
  );
}
