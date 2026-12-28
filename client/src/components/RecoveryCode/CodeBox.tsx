import type { ReactNode } from 'react';
import styles from './RecoveryCode.module.css';

// A code or a link that somebody takes along. long: smaller, and cut off at the end where it does not fit.
export default function CodeBox({ long = false, children }: { long?: boolean; children: ReactNode }) {
  return (
    <p className={styles.code} data-long={long || undefined} translate="no">
      {children}
    </p>
  );
}
