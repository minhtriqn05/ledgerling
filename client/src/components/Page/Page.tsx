import type { ReactNode } from 'react';
import styles from './Page.module.css';

// The frame of a page: its head (PageHeader) stands on the scene, and everything else on a sheet of paper that has risen over it.
// Without a head, while the page is still on its way, the same room is kept for it.
export default function Page({ head, children }: { head?: ReactNode; children?: ReactNode }) {
  return (
    <div className={styles.page}>
      {head ?? <div className={styles.noHead} />}
      <div className={styles.paper}>
        <div className={styles.inside}>{children}</div>
      </div>
    </div>
  );
}
