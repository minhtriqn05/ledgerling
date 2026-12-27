import type { ComponentProps } from 'react';
import styles from './ProgressBar.module.css';

interface ProgressBarProps extends ComponentProps<'div'> {
  percent: number;
  percentText?: string;
  slim?: boolean;
}

// A bar that fills up in the --tone of the card it is in. percent: 0 to 100. percentText: what screen readers say for it.
// They need a name too: aria-label, or aria-labelledby with the id of a title. slim: a little thinner, for a list.
export default function ProgressBar({ percent, percentText, slim = false, ...name }: ProgressBarProps) {
  return (
    <div
      className={`${styles.track} ${slim ? styles.slim : ''}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={percentText}
      {...name}
    >
      <span className={styles.bar} style={{ width: `${percent}%` }} />
    </div>
  );
}
