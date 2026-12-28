import type { ReactNode } from 'react';
import styles from './ChartWithSide.module.css';

// A chart, and next to it what the chosen part of it is made of. On a phone that stands below.
export default function ChartWithSide({ side, children }: { side: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.both}>
      <div>{children}</div>
      <div>{side}</div>
    </div>
  );
}
