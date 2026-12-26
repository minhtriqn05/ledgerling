import type { ReactNode } from 'react';
import Icon from '../Icon.tsx';
import styles from './Alert.module.css';

// Error message box. role="alert" makes screen readers read it out as soon as it appears.
export default function Alert({ children }: { children: ReactNode }) {
  return (
    <div className={styles.alert} role="alert">
      <Icon name="alert" size={18} />
      <span>{children}</span>
    </div>
  );
}
