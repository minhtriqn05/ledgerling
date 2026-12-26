import type { ReactNode } from 'react';
import styles from './ItemCard.module.css';

// The buttons at the bottom of a card; together they are as wide as the card
export default function CardButtons({ children }: { children: ReactNode }) {
  return <div className={styles.buttons}>{children}</div>;
}
