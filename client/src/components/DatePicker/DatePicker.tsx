import { useId, useRef, type FocusEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays } from 'lucide-react';
import { formatDate } from '../../utils/format.ts';
import PickerButton from '../Popover/PickerButton.tsx';
import Popover from '../Popover/Popover.tsx';
import Calendar from './Calendar.tsx';
import { useCalendar } from './useCalendar.ts';
import styles from './DatePicker.module.css';

interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (day: string) => void;
  min?: string;
  max?: string;
  clearable?: boolean;
  disabled?: boolean;
  className?: string;
  'aria-describedby'?: string;
}

// A date field drawn by Ledgerling instead of the browser's <input type="date">.
// The button shows the day in the user's language ("25 Oct 2026"); a click opens a month calendar under it.
// value / onChange use "YYYY-MM-DD" ('' = no date), like the input it replaces. min / max limit the days.
// clearable adds a "Clear" button for optional dates.
// Keyboard in the calendar: arrows move by a day or a week, Home / End go to the start / end of the week,
// Page Up / Page Down change the month, Enter picks, Escape closes.
export default function DatePicker({
  id, value, onChange, min, max, clearable = false, disabled = false, className = '', 'aria-describedby': describedBy,
}: DatePickerProps) {
  const { t } = useTranslation();
  const ownId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const calendar = useCalendar({ value, min, max });
  const { panelRef, open, view, openCalendar, close } = calendar;

  function closeAndReturnFocus() {
    close();
    triggerRef.current?.focus();
  }

  function choose(day: string) {
    if (day !== value) onChange(day);
    closeAndReturnFocus();
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    // Inside a dialog, Escape must close the calendar and not the dialog
    event.preventDefault();
    event.stopPropagation();
    closeAndReturnFocus();
  }

  // Tab out of the calendar closes it (a click outside is handled by the Popover)
  function handleBlur(event: FocusEvent) {
    const next = event.relatedTarget;
    if (next && !panelRef.current?.contains(next) && next !== triggerRef.current) close();
  }

  return (
    <div className={`${styles.picker} ${className}`}>
      <PickerButton
        ref={triggerRef}
        id={id ?? ownId}
        className={styles.trigger}
        aria-describedby={describedBy}
        aria-haspopup="dialog"
        open={open}
        value={value}
        disabled={disabled}
        onClick={open ? close : openCalendar}
      >
        <CalendarDays size={18} className={styles.icon} aria-hidden="true" />
        <span className={value ? undefined : styles.placeholder}>{value ? formatDate(value) : t('datePicker.placeholder')}</span>
      </PickerButton>

      {/* onMouseDown: a click on the calendar keeps the keyboard focus where it is */}
      <Popover
        anchorRef={triggerRef}
        open={open}
        onClose={close}
        className={styles.panel}
        role="dialog"
        aria-label={t('datePicker.dialog')}
        onMouseDown={(event) => event.preventDefault()}
      >
        <div ref={panelRef} data-view={view} onKeyDown={handleKeyDown} onBlur={handleBlur}>
          <Calendar calendar={calendar} value={value} min={min} max={max} clearable={clearable} onChoose={choose} />
        </div>
      </Popover>
    </div>
  );
}
