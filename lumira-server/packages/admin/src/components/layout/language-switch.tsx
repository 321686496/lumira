// src/components/layout/language-switch.tsx
// 顶栏语言切换：写入 Cookie + 触发服务端重渲染，即时切换中英文文案。
'use client';

import { Translate } from '@phosphor-icons/react/dist/csr/Translate';
import { CaretDown } from '@phosphor-icons/react/dist/csr/CaretDown';
import { Check } from '@phosphor-icons/react/dist/csr/Check';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LOCALES, LOCALE_LABELS } from '@/lib/i18n/config';
import { useLocale } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

export function LanguageSwitch({ className }: { className?: string }) {
  const { locale, setLocale } = useLocale();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="language"
          className={cn(
            'flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-muted-foreground outline-none transition-colors hover:bg-secondary hover:text-foreground',
            className,
          )}
        >
          <Translate size={17} />
          <span className="hidden lg:inline">{LOCALE_LABELS[locale]}</span>
          <CaretDown size={11} className="hidden opacity-60 lg:inline" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[132px]">
        {LOCALES.map((item) => (
          <DropdownMenuItem
            key={item}
            onSelect={() => setLocale(item)}
            className={cn('cursor-pointer gap-2', item === locale && 'font-medium text-primary')}
          >
            <span className="flex-1">{LOCALE_LABELS[item]}</span>
            {item === locale ? <Check size={14} /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
