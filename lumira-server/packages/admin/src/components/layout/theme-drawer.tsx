// src/components/layout/theme-drawer.tsx
// 右侧主题配置抽屉（SoybeanAdmin 风格）：主题模式 / 主题色 / 导航布局 / 界面风格。
'use client';

import * as React from 'react';
import { X } from '@phosphor-icons/react/dist/csr/X';
import { Sun } from '@phosphor-icons/react/dist/csr/Sun';
import { Moon } from '@phosphor-icons/react/dist/csr/Moon';
import { Monitor } from '@phosphor-icons/react/dist/csr/Monitor';
import { Check } from '@phosphor-icons/react/dist/csr/Check';
import { ArrowCounterClockwise } from '@phosphor-icons/react/dist/csr/ArrowCounterClockwise';
import type { Icon } from '@phosphor-icons/react';
import { useAppearance } from '@/components/theme/theme-provider';
import { useLocale } from '@/lib/i18n/provider';
import {
  LAYOUT_OPTIONS,
  MODE_OPTIONS,
  THEME_COLORS,
  UI_STYLE_KEYS,
  primaryForegroundTriplet,
  type LayoutMode,
  type ThemeMode,
  type UIStyle,
} from '@/lib/theme/presets';
import { cn } from '@/lib/utils';

const MODE_ICONS: Record<ThemeMode, Icon> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
};

function LayoutPreview({ layout }: { layout: LayoutMode }) {
  return (
    <div className="flex h-[52px] w-full gap-1 overflow-hidden rounded-md border border-border bg-secondary/60 p-1.5">
      {layout === 'vertical' ? (
        <>
          <div className="h-full w-3 shrink-0 rounded-[3px] bg-primary/80" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="h-2 w-full rounded-[3px] bg-card" />
            <div className="flex-1 rounded-[3px] bg-card" />
          </div>
        </>
      ) : null}
      {layout === 'horizontal' ? (
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="h-2 w-full rounded-[3px] bg-primary/80" />
          <div className="flex-1 rounded-[3px] bg-card" />
        </div>
      ) : null}
      {layout === 'mix' ? (
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex h-2 gap-1">
            <div className="h-full w-5 rounded-[3px] bg-primary/80" />
            <div className="h-full flex-1 rounded-[3px] bg-primary/35" />
          </div>
          <div className="flex min-h-0 flex-1 gap-1">
            <div className="h-full w-3 rounded-[3px] bg-card" />
            <div className="flex-1 rounded-[3px] bg-card" />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ThemeDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, locale } = useLocale();
  const { mode, themeColor, uiStyle, layout, setMode, setThemeColor, setUiStyle, setLayout, reset } =
    useAppearance();

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label={t('settings.title')}>
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
        style={{ animation: 'fade-in .18s ease both' }}
        onClick={onClose}
      />
      <aside
        className="absolute inset-y-0 right-0 flex w-[340px] max-w-[92vw] flex-col border-l border-border bg-card shadow-2xl"
        style={{ animation: 'drawer-in .24s cubic-bezier(.22,.61,.36,1) both' }}
      >
        {/* 头部 */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">{t('settings.title')}</h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-subtle">{t('settings.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X size={16} />
          </button>
        </div>

        {/* 内容 */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* 主题模式 */}
          <section>
            <p className="mb-2.5 text-xs font-semibold text-foreground">{t('settings.mode')}</p>
            <div className="grid grid-cols-3 gap-2">
              {MODE_OPTIONS.map((item) => {
                const IconCmp = MODE_ICONS[item];
                const active = mode === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setMode(item)}
                    className={cn(
                      'flex h-[70px] flex-col items-center justify-center gap-1.5 rounded-lg border text-[11px] transition-all',
                      active
                        ? 'border-primary bg-[var(--brand-subtle)] font-medium text-[var(--brand-text)]'
                        : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground',
                    )}
                  >
                    <IconCmp size={18} weight={active ? 'fill' : 'regular'} />
                    {t(`settings.mode.${item}`)}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 主题色 */}
          <section>
            <p className="mb-2.5 text-xs font-semibold text-foreground">{t('settings.color')}</p>
            <div className="grid grid-cols-5 gap-x-2 gap-y-3">
              {THEME_COLORS.map((preset) => {
                const active = themeColor === preset.key;
                const fg = primaryForegroundTriplet(preset.color);
                return (
                  <button
                    key={preset.key}
                    type="button"
                    title={preset.label[locale]}
                    onClick={() => setThemeColor(preset.key)}
                    className="group flex flex-col items-center gap-1.5"
                  >
                    <span
                      className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-md transition-transform group-hover:scale-110',
                        active
                          ? 'ring-2 ring-[var(--brand)] ring-offset-2 ring-offset-[hsl(var(--card))]'
                          : 'ring-1 ring-black/5',
                      )}
                      style={{ background: preset.color }}
                    >
                      {active ? (
                        <Check
                          size={14}
                          weight="bold"
                          style={{ color: fg.startsWith('0 0% 100%') ? '#ffffff' : '#171a20' }}
                        />
                      ) : null}
                    </span>
                    <span
                      className={cn(
                        'text-[11px] leading-none',
                        active ? 'font-medium text-foreground' : 'text-subtle',
                      )}
                    >
                      {preset.label[locale]}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 导航布局 */}
          <section>
            <p className="mb-2.5 text-xs font-semibold text-foreground">{t('settings.layout')}</p>
            <div className="grid grid-cols-3 gap-2">
              {LAYOUT_OPTIONS.map((item) => {
                const active = layout === item;
                return (
                  <button
                    key={item}
                    type="button"
                    title={t(`settings.layout.${item}.desc`)}
                    onClick={() => setLayout(item)}
                    className={cn(
                      'rounded-lg border p-1.5 text-left transition-all',
                      active
                        ? 'border-primary bg-[var(--brand-subtle)]'
                        : 'border-border hover:border-primary/40',
                    )}
                  >
                    <LayoutPreview layout={item} />
                    <span
                      className={cn(
                        'mt-1.5 block truncate px-0.5 text-[11px]',
                        active
                          ? 'font-medium text-[var(--brand-text)]'
                          : 'text-muted-foreground',
                      )}
                    >
                      {t(`settings.layout.${item}`)}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-subtle">{t(`settings.layout.${layout}.desc`)}</p>
          </section>

          {/* 界面风格 */}
          <section>
            <p className="mb-2.5 text-xs font-semibold text-foreground">{t('settings.uiStyle')}</p>
            <div className="grid grid-cols-2 gap-2">
              {UI_STYLE_KEYS.map((item: UIStyle) => {
                const active = uiStyle === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setUiStyle(item)}
                    className={cn(
                      'rounded-lg border px-2.5 py-2 text-left transition-all',
                      active
                        ? 'border-primary bg-[var(--brand-subtle)]'
                        : 'border-border hover:border-primary/40',
                    )}
                  >
                    <span
                      className={cn(
                        'block text-xs',
                        active
                          ? 'font-medium text-[var(--brand-text)]'
                          : 'font-medium text-foreground',
                      )}
                    >
                      {t(`settings.uiStyle.${item}`)}
                    </span>
                    <span className="mt-0.5 block text-[10px] leading-tight text-subtle">
                      {t(`settings.uiStyle.${item}.desc`)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* 底部 */}
        <div className="space-y-2.5 border-t border-border px-5 py-4">
          <p className="text-[11px] leading-relaxed text-subtle">{t('settings.note')}</p>
          <button
            type="button"
            onClick={reset}
            className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-border text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ArrowCounterClockwise size={14} />
            {t('settings.reset')}
          </button>
        </div>
      </aside>
    </div>
  );
}
