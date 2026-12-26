import { useEffect, useRef } from 'react';
import styles from './SelectionBox.module.css';

// A checkbox of the selection: it ticks one row, or all of them. mixed: a dash, when only some rows are ticked.
// onChange(checked, range): range is true when Shift was held, for everything from the last ticked row to this one.
interface SelectionBoxProps {
  label: string;
  checked: boolean;
  mixed?: boolean;
  onChange: (checked: boolean, range: boolean) => void;
}

export default function SelectionBox({ label, checked, mixed = false, onChange }: SelectionBoxProps) {
  const ref = useRef<HTMLInputElement>(null);
  // `indeterminate` is a property of the element, not an HTML attribute, so it is set here
  useEffect(() => {
    ref.current!.indeterminate = mixed;
  }, [mixed]);

  return (
    <input
      ref={ref}
      type="checkbox"
      className={styles.box}
      aria-label={label}
      checked={checked}
      // The browser sends a click for it, also for the space key
      onChange={(event) => onChange(event.target.checked, Boolean((event.nativeEvent as globalThis.MouseEvent).shiftKey))}
    />
  );
}
