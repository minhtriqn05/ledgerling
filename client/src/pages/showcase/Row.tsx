import type { ReactNode } from 'react';
import styles from './Row.module.css';

// One line of the showcase: what it shows, and the component in its states beside each other
export default function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className={styles.row}>
      <h3 className={styles.name}>{name}</h3>
      <div className={styles.states}>{children}</div>
    </section>
  );
}
