import type { ReactNode } from 'react';
import styles from './ItemCard.module.css';

// The name of what the card stands for. mark: a small sign in front of it, for example the icon of a category.
export default function CardTitle({ id, mark, children }: { id?: string; mark?: ReactNode; children: ReactNode }) {
  return (
    <h2 id={id} className={styles.title}>
      {mark}
      <span>{children}</span>
    </h2>
  );
}
