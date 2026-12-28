import type { TFunction } from 'i18next';
import { formatVnd } from './format.ts';

// Helpers for the budgets. A budget comes from the API with its status already worked out: ok (below 80%), warning (from 80%
// to 100%) or over (above 100%).

// The color of each status (data-hue, styles/global.css): green, yellow, red
export const BUDGET_TONES = { ok: 'income', warning: 'warning', over: 'expense' } as const;

// "200.000đ left", or "Over by 50.000đ". t: from useTranslation().
export function budgetLeftText(t: TFunction, remaining: number) {
  return remaining < 0 ? t('budgets.overBy', { amount: formatVnd(-remaining) }) : t('budgets.left', { amount: formatVnd(remaining) });
}
