import type { ReactNode } from 'react';
import FittingNumber from '../../components/Amount/FittingNumber.tsx';
import Icon, { type IconName } from '../../components/Icon.tsx';
import styles from './StatCard.module.css';

// A number card (Reports, Admin). tone: 'income' | 'expense' (the colors of data-hue, styles/global.css), or a look of its own:
// 'balance' (the vivid one, dark in both themes) | 'neutral'.
// value: undefined while it is on its way: its place is kept. children (optional) go under the value, e.g. a ChangeBadge.
interface StatCardProps {
  tone: 'income' | 'expense' | 'balance' | 'neutral';
  icon: IconName;
  label: string;
  value?: string;
  children?: ReactNode;
}

export default function StatCard({ tone, icon, label, value, children }: StatCardProps) {
  return (
    <article className={`${styles.card} ${styles[tone] ?? ''}`} data-hue={tone} data-tone={tone === 'balance' ? 'noir' : undefined}>
      <span className={styles.head}>
        <span className={styles.tile}>
          <Icon name={icon} size={18} />
        </span>
        <span className={styles.label}>{label}</span>
      </span>
      <FittingNumber className={styles.value} value={value} />
      {children && <div className={styles.extra}>{children}</div>}
    </article>
  );
}
