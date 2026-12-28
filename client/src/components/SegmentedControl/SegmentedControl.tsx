import type { ReactNode } from 'react';
import styles from './SegmentedControl.module.css';

interface SegmentedControlProps<Value extends string> {
  options: { value: Value; label: ReactNode }[];
  value: Value;
  onChange: (value: Value, button: HTMLButtonElement) => void;
  label?: string;
  block?: boolean;
  disabled?: boolean;
}

// A row of buttons where exactly one option is selected (like tabs or radio buttons).
// options: [{ value, label }]. onChange also gets the button that was pressed.
// `label` names the group for screen readers; `block` makes it full width with equal parts.
export default function SegmentedControl<Value extends string>({
  options, value, onChange, label, block = false, disabled = false,
}: SegmentedControlProps<Value>) {
  return (
    <div className={`${styles.group} ${block ? styles.block : ''}`} style={{ '--count': options.length }} role="group" aria-label={label}>
      {options.map((option) => {
        const selected = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            className={`${styles.option} ${selected ? styles.selected : ''}`}
            aria-pressed={selected}
            disabled={disabled}
            onClick={(event) => onChange(option.value, event.currentTarget)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
