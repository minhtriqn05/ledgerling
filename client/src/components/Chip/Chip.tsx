import type { ComponentProps, ReactNode } from 'react';
import styles from './Chip.module.css';

interface ChipProps extends ComponentProps<'button'> {
  chosen?: boolean;
}

// One of a few short choices. chosen left out: it does something at once, such as adding 50k, and has no state.
export default function Chip({ chosen, className = '', ...rest }: ChipProps) {
  return <button type="button" className={`${styles.chip} ${className}`} aria-pressed={chosen} {...rest} />;
}

// Chips in one line, which scrolls sideways when they do not fit. label names them for a screen reader.
export function ChipRow({ label, center = false, children }: { label?: string; center?: boolean; children: ReactNode }) {
  return (
    <div className={center ? `${styles.row} ${styles.center}` : styles.row} role={label && 'group'} aria-label={label}>
      {children}
    </div>
  );
}
