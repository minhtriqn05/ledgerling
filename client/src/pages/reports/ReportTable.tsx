import type { ReactNode } from 'react';
import styles from './ReportTable.module.css';

// A table with a name in the first column and amounts in the others.
// On a narrow screen it scrolls sideways inside its card, also with the keyboard: that is why the region takes the focus.
// label: the name of the region. tight: less room between the rows, for a long table. children: <thead> and <tbody>.
export default function ReportTable({ label, tight = false, children }: { label: string; tight?: boolean; children: ReactNode }) {
  return (
    <div className={styles.scroller} role="region" tabIndex={0} aria-label={label}>
      <table className={tight ? `${styles.table} ${styles.tight}` : styles.table}>{children}</table>
    </div>
  );
}
