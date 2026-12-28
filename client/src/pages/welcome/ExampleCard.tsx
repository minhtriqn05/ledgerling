import type { ReactNode } from 'react';
import { formatPercent } from '../../utils/format.ts';
import styles from './ExampleCard.module.css';

// A small card that looks like the ones of the app, with made-up numbers (example.ts). It is built from the same parts, so it is
// sharp on every screen, speaks every language and never shows an old version of the app the way a screenshot does.
export default function ExampleCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={styles.card}>
      <p className={styles.title}>{title}</p>
      {children}
    </div>
  );
}

export function Amount({ children }: { children: ReactNode }) {
  return <strong className={styles.amount}>{children}</strong>;
}

// Words on the left, a number on the right. mark: something in front of them.
export function Line({ mark, end, children }: { mark?: ReactNode; end: ReactNode; children: ReactNode }) {
  return (
    <p className={styles.line}>
      {mark}
      <span>{children}</span>
      <span className={styles.end}>{end}</span>
    </p>
  );
}

// What somebody has typed
export function Typed({ children }: { children: ReactNode }) {
  return <p className={styles.typed}>{children}</p>;
}

// How much of something is used, as a bar in its color. percent: from 0 to 100. label: what the bar is about.
export function Used({ percent, label, color }: { percent: number; label: string; color: string }) {
  return (
    <div
      className={styles.track}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={formatPercent(percent)}
    >
      <span style={{ width: `${percent}%`, background: color }} />
    </div>
  );
}
