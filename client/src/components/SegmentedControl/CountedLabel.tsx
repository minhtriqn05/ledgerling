import type { ReactNode } from 'react';
import styles from './SegmentedControl.module.css';

// The name of an option with how many things it holds: "Income · 8". While the count is on its way (undefined) its place is
// kept, with room for the usual number, so the options after it do not move when it comes.
export default function CountedLabel({ count, usual = 1, children }: { count?: number; usual?: number; children: ReactNode }) {
  const waiting = count === undefined;
  return (
    <span>
      {children}{' '}
      <span className={waiting ? styles.waiting : undefined} aria-hidden={waiting}>
        · {count ?? usual}
      </span>
    </span>
  );
}
