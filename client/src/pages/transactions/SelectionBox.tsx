import styles from './SelectionBox.module.css';

interface SelectionBoxProps {
  label: string;
  checked: boolean;
  onChange: (range: boolean) => void;
}

// The round box in front of a row while somebody chooses some of them.
// onChange(range): range is true when Shift was held, for everything from the last ticked row to this one.
export default function SelectionBox({ label, checked, onChange }: SelectionBoxProps) {
  return (
    <input
      type="checkbox"
      className={styles.box}
      aria-label={label}
      checked={checked}
      // The browser sends a click for it, also for the space key
      onChange={(event) => onChange(Boolean((event.nativeEvent as globalThis.MouseEvent).shiftKey))}
    />
  );
}
