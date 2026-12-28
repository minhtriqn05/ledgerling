import type { TFunction } from 'i18next';
import { addDays } from './datePicker.ts';
import { todayInput } from './vnDate.ts';

// "Today" or "Yesterday", and nothing for any other day ("2026-10-25")
export function nearDay(day: string, t: TFunction) {
  const today = todayInput();
  if (day === today) return t('datePicker.today');
  return day === addDays(today, -1) ? t('common.yesterday') : null;
}
