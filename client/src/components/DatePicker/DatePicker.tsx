import { useId, useRef, type ComponentProps, type FocusEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../../utils/format.ts';
import Chip from '../Chip/Chip.tsx';
import Icon from '../Icon.tsx';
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
  chip?: { label: string; chosen: boolean };
  'aria-describedby'?: string;
}

interface TriggerProps extends Omit<ComponentProps<'button'>, 'value'> {
  chip: DatePickerProps['chip'];
  open: boolean;
  value: string;
}

// What opens the calendar: a field with the day in it, or a chip in a row of chips
function Trigger({ chip, open, value, ...rest }: TriggerProps) {
  const { t } = useTranslation();
  if (chip) {
    return (
      <Chip {...rest} chosen={chip.chosen} aria-expanded={open} data-value={value}>
        <Icon name="calendar" size={17} />
        {chip.label}
      </Chip>
    );
  }
  return (
    <PickerButton {...rest} className={styles.trigger} open={open} value={value}>
      <span className={styles.icon}>
        <Icon name="calendar" size={18} />
      </span>
      <span className={value ? undefined : styles.placeholder}>{value ? formatDate(value) : t('datePicker.placeholder')}</span>
    </PickerButton>
  );
}

// A date field drawn by Ledgerling instead of the browser's <input type="date">.
// The button shows the day in the user's language ("25 Oct 2026"); a click opens a month calendar under it.
// value / onChange use "YYYY-MM-DD" ('' = no date), like the input it replaces. min / max limit the days.
// chip: it stands in a row of chips instead, with these words, and looks chosen when the day is one of its own.
// clearable adds a "Clear" button for optional dates.
// Keyboard in the calendar: arrows move by a day or a week, Home / End go to the start / end of the week,
// Page Up / Page Down change the month, Enter picks, Escape closes.
export default function DatePicker({
  id, value, onChange, min, max, clearable = false, disabled = false, className = '', chip, 'aria-describedby': describedBy,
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
      <Trigger
        ref={triggerRef}
        id={id ?? ownId}
        chip={chip}
        open={open}
        value={value}
        disabled={disabled}
        aria-describedby={describedBy}
        aria-haspopup="dialog"
        onClick={open ? close : openCalendar}
      />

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
