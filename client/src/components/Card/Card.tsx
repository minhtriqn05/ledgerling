import type { ComponentProps, ReactNode } from 'react';
import { lockedWhile } from '../../utils/locked.ts';
import styles from './Card.module.css';

// A floating panel with a lit top edge. `lift` makes it rise a little on hover (for cards that stand for one thing).
// data-spot: a soft light follows the mouse over the card (hooks/useSpotlight.ts).
// saving: the thing it stands for is on its way to the API (data/patch.ts): it is locked until the answer.
// Any other prop (style, aria-label...) goes straight to the <div>.
interface CardProps extends ComponentProps<'div'> {
  lift?: boolean;
  saving?: boolean;
}

export default function Card({ className = '', lift = false, saving = false, children, ...rest }: CardProps) {
  return (
    <div
      className={`${styles.card} ${lift ? styles.lift : ''} ${className}`}
      data-spot
      {...lockedWhile(saving)}
      {...rest}
    >
      {children}
    </div>
  );
}

// The title of a card.
// children (optional) are shown on the right, e.g. a legend or a "View all" link.
interface CardHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
}

export function CardHeader({ title, subtitle, children }: CardHeaderProps) {
  return (
    <div className={styles.header}>
      <div className={styles.heading}>
        <h2 className={styles.title}>{title}</h2>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
