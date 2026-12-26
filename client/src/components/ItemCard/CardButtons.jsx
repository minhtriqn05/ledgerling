import styles from './ItemCard.module.css';

// The buttons at the bottom of a card; together they are as wide as the card
export default function CardButtons({ children }) {
  return <div className={styles.buttons}>{children}</div>;
}
