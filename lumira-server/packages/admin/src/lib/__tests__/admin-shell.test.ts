import { describe, expect, it } from 'vitest';
import {
  DEFAULT_APPEARANCE,
  THEME_COLORS,
  appearanceInitScript,
  hexToHslTriplet,
  normalizeAppearance,
  primaryForegroundTriplet,
} from '@/lib/theme/presets';
import { translate } from '@/lib/i18n/dictionaries';
import { resolveRoute } from '@/lib/navigation';

describe('theme presets', () => {
  it('converts hex to hsl triplet', () => {
    expect(hexToHslTriplet('#ffffff')).toBe('0 0% 100%');
    expect(hexToHslTriplet('#000000')).toBe('0 0% 0%');
    expect(hexToHslTriplet('#1890FF')).toBe('209 100% 55%');
  });

  it('picks a readable foreground for a primary color', () => {
    expect(primaryForegroundTriplet('#D9434E')).toBe('0 0% 100%');
    expect(primaryForegroundTriplet('#1890FF')).toBe('0 0% 100%');
  });

  it('normalizes unknown stored appearance back to defaults', () => {
    expect(normalizeAppearance(null)).toEqual(DEFAULT_APPEARANCE);
    expect(normalizeAppearance({ mode: 'neon', themeColor: 'nope', uiStyle: 'x', layout: 'y' })).toEqual(
      DEFAULT_APPEARANCE,
    );
    expect(
      normalizeAppearance({ mode: 'dark', themeColor: 'teal', uiStyle: 'glass', layout: 'mix' }),
    ).toEqual({ mode: 'dark', themeColor: 'teal', uiStyle: 'glass', layout: 'mix' });
  });

  it('embeds every preset in the init script', () => {
    const script = appearanceInitScript();
    for (const preset of THEME_COLORS) {
      expect(script).toContain(preset.color);
    }
  });
});

describe('i18n', () => {
  it('translates keys per locale and falls back gracefully', () => {
    expect(translate('zh-CN', 'nav.dashboard')).toBe('仪表盘');
    expect(translate('en-US', 'nav.dashboard')).toBe('Dashboard');
    expect(translate('en-US', 'missing.key')).toBe('missing.key');
    expect(translate('en-US', 'dash.hintTodayNew', { n: 5 })).toBe('+5 today');
  });
});

describe('navigation resolveRoute', () => {
  it('highlights the most specific nav item', () => {
    expect(resolveRoute('/dashboard').itemKey).toBe('dashboard');
    expect(resolveRoute('/dashboard/templates/ai-create').itemKey).toBe('ai-create');
    expect(resolveRoute('/dashboard/templates/ai-tasks').itemKey).toBe('ai-tasks');
  });

  it('resolves dynamic sub-page titles', () => {
    expect(resolveRoute('/dashboard/templates/new').titleKey).toBe('route.newTemplate');
    expect(resolveRoute('/dashboard/templates/abc123').titleKey).toBe('route.templateDetail');
    expect(resolveRoute('/dashboard/templates/ai-tasks/job-1').titleKey).toBe('route.aiTaskDetail');
    expect(resolveRoute('/dashboard/devices/d1/points').titleKey).toBe('route.devicePoints');
  });
});
