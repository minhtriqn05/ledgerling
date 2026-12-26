import type { ReactNode } from 'react';
import styles from './Page.module.css';

// The frame of a signed-in page: the header, the content and the dialogs below each other, with the same room between them
// on every page. tight: a little less room, for the pages with many cards.
export default function Page({ tight = false, children }: { tight?: boolean; children: ReactNode }) {
  return <div className={tight ? `${styles.page} ${styles.tight}` : styles.page}>{children}</div>;
}
