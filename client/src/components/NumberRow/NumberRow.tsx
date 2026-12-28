import type { ReactNode } from 'react';
import styles from './NumberRow.module.css';

// Up to four numbers side by side, two in a line on a phone. Each child is a block or a link with its name in a <span>, the number in a
// <strong> and what belongs to it in a <small>.
export default function NumberRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.row} role="group" aria-label={label}>
      {children}
    </div>
  );
}
