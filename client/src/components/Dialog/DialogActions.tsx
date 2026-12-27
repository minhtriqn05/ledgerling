import type { ReactNode } from 'react';
import styles from './DialogActions.module.css';

// The row of buttons at the end of a dialog.
export default function DialogActions({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`${styles.actions} ${className}`}>{children}</div>;
}
