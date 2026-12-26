import type { ReactNode } from 'react';
import styles from './ItemCard.module.css';

// The first row of a card: its head (the title, or a label) and in the corner its icon buttons (children)
export default function CardTop({ head, children }: { head: ReactNode; children?: ReactNode }) {
  return (
    <div className={styles.top}>
      {head}
      <span className={styles.actions}>{children}</span>
    </div>
  );
}
