import Reveal from '../Motion/Reveal.jsx';
import styles from './CardGrid.module.css';

// A grid of cards, one per item, that appear one after the other. children(item) draws the card of an item.
// minWidth: a row takes as many cards as fit with at least this width, so it is one card per row on a phone.
export default function CardGrid({ items, minWidth, children }) {
  return (
    <ul className={styles.grid} style={{ '--card-width': minWidth }}>
      {items.map((item, index) => (
        <Reveal as="li" key={item._id} index={index}>
          {children(item)}
        </Reveal>
      ))}
    </ul>
  );
}
