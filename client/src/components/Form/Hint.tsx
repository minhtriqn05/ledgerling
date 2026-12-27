import type { ReactNode } from 'react';
import styles from './Form.module.css';

// A quiet sentence inside a form: what a choice means, or what to do when there is nothing to choose
export default function Hint({ children }: { children: ReactNode }) {
  return <p className={styles.hint}>{children}</p>;
}
