import type { ReactNode } from 'react';
import Icon, { type IconName } from '../../components/Icon.tsx';
import styles from './LabelPill.module.css';

// A small quiet pill beside the category of a transaction. It has no color: green and red stand for income and expenses.
export default function LabelPill({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <span className={styles.pill}>
      <Icon name={icon} size={12} />
      {children}
    </span>
  );
}
