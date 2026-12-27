import type { ComponentProps, ReactNode } from 'react';
import styles from './Legend.module.css';

interface LegendProps extends ComponentProps<'ul'> {
  items: { key: string; name: ReactNode; color?: string; value?: ReactNode }[];
  columns?: boolean;
  compact?: boolean;
}

// What the colors of a chart mean. items: [{ key, name, color, value }]. color: any CSS background. value (optional): an amount
// or a share behind the name. columns: small squares, for a chart made of columns, instead of dots.
// compact: up to four names on one line, or two where the box around it is narrow; a long one ends with "…".
// Any other prop (aria-hidden...) goes to the list.
export default function Legend({ items, columns = false, compact = false, ...rest }: LegendProps) {
  return (
    <ul className={`${styles.legend} ${columns ? styles.columns : ''} ${compact ? styles.compact : ''}`} {...rest}>
      {items.map(({ key, name, color, value }) => (
        <li key={key}>
          <i style={{ background: color }} aria-hidden="true" />
          <span>{name}</span>
          {value}
        </li>
      ))}
    </ul>
  );
}
