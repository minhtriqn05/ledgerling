import type { ReactNode } from 'react';
import styles from './CardRow.module.css';

// Number cards next to each other (Reports, Admin). label: what they are about, for screen readers.
export default function CardRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className={styles.row} aria-label={label}>
      {children}
    </section>
  );
}
