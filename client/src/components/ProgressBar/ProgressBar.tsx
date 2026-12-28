import type { ComponentProps } from 'react';
import styles from './ProgressBar.module.css';

interface ProgressBarProps extends ComponentProps<'div'> {
  percent: number;
  percentText?: string;
  tone?: 'income' | 'warning' | 'expense' | 'debt';
  slim?: boolean;
}

// A bar that fills up when it comes on screen. percent: 0 to 100. children: a mark on it. percentText: what screen readers say for it.
// They need a name too: aria-label, or aria-labelledby with the id of a title. slim: a little thinner, for a list.
export default function ProgressBar({ percent, percentText, tone = 'income', slim = false, className = '', children, ...name }: ProgressBarProps) {
  return (
    <div
      className={`${styles.track} ${slim ? styles.slim : ''} ${className}`}
      role="progressbar"
      data-tone={tone}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={percentText}
      {...name}
    >
      <span className={styles.bar} style={{ width: `${percent}%` }} />
      {children}
    </div>
  );
}
