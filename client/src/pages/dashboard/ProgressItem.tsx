import type { ComponentProps, ReactNode } from 'react';
import ProgressBar from '../../components/ProgressBar/ProgressBar.tsx';
import styles from './ProgressItem.module.css';

// One budget or savings goal in the list of its card: the name with a mark in front of it and a word on the right (aside),
// a bar in the --tone of the item, and two short texts below the bar (children).
// percent: 0 to 100. percentText: what screen readers say for it. Any other prop goes to the <li>.
interface ProgressItemProps extends ComponentProps<'li'> {
  mark: ReactNode;
  name: string;
  aside: ReactNode;
  percent: number;
  percentText?: string;
}

export default function ProgressItem({ mark, name, aside, percent, percentText, className = '', children, ...rest }: ProgressItemProps) {
  return (
    <li className={`${styles.item} ${className}`} {...rest}>
      <div className={styles.line}>
        <span className={styles.name}>
          {mark}
          <span>{name}</span>
        </span>
        {aside}
      </div>
      <ProgressBar slim percent={percent} percentText={percentText} aria-label={name} />
      <div className={styles.below}>{children}</div>
    </li>
  );
}
