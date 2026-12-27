import styles from './ChartPlace.module.css';

// The place of a chart while its numbers load: the lines of its grid. className: the class that gives the chart its height.
export default function ChartPlace({ className }: { className?: string }) {
  return <div className={`${styles.place} ${className}`} aria-hidden="true" />;
}
