import { useTranslation } from 'react-i18next';
import { isOutside } from '../../utils/datePicker.ts';
import { formatMonthTitle, todayInput } from '../../utils/vnDate.ts';
import IconButton from '../IconButton/IconButton.tsx';
import MonthGrid from './MonthGrid.tsx';
import type { CalendarState } from './useCalendar.ts';
import styles from './Calendar.module.css';

interface CalendarProps {
  calendar: CalendarState;
  value: string;
  min?: string;
  max?: string;
  clearable: boolean;
  onChoose: (day: string) => void;
}

// What stands in the panel of a DatePicker: the month between its two arrows, its days, and Clear and Today below them.
// calendar: the state from useCalendar().
export default function Calendar({ calendar, value, min, max, clearable, onChoose }: CalendarProps) {
  const { t } = useTranslation();
  const { view, shiftMonth } = calendar;
  const today = todayInput();

  return (
    <>
      <div className={styles.header}>
        <IconButton
          icon="chevronLeft"
          label={t('picker.previousMonth')}
          disabled={Boolean(min && view <= min.slice(0, 7))}
          onClick={() => shiftMonth(-1)}
        />
        <span className={styles.month} aria-live="polite">
          {formatMonthTitle(view)}
        </span>
        <IconButton
          icon="chevronRight"
          label={t('picker.nextMonth')}
          disabled={Boolean(max && view >= max.slice(0, 7))}
          onClick={() => shiftMonth(1)}
        />
      </div>

      <MonthGrid calendar={calendar} value={value} min={min} max={max} onChoose={onChoose} />

      <div className={styles.footer}>
        {clearable && value && (
          <button type="button" className={styles.link} onClick={() => onChoose('')}>
            {t('datePicker.clear')}
          </button>
        )}
        <button type="button" className={styles.link} disabled={isOutside(today, min, max)} onClick={() => onChoose(today)}>
          {t('datePicker.today')}
        </button>
      </div>
    </>
  );
}
