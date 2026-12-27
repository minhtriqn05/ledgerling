import type { ReactNode } from 'react';
import styles from './PageTitle.module.css';

// The page heading, shared by every page.
export default function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className={styles.title}>{children}</h1>;
}
