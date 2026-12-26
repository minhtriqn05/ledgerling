import { stableKey } from '../../data/patch.js';
import { useJustAdded } from '../../hooks/useJustAdded.js';
import LongList from '../LongList/LongList.jsx';
import styles from './CardGrid.module.css';

function Item({ item, children }) {
  return <li data-fresh={useJustAdded(item) || undefined}>{children(item)}</li>;
}

// A grid of cards, one per item. children(item) draws the card of an item.
// minWidth: a row takes as many cards as fit with at least this width, so it is one card per row on a phone.
export default function CardGrid({ items, minWidth, children }) {
  return (
    <LongList items={items}>
      {(shown) => (
        <ul className={styles.grid} style={{ '--card-width': minWidth }}>
          {shown.map((item) => (
            <Item key={stableKey(item)} item={item}>
              {children}
            </Item>
          ))}
        </ul>
      )}
    </LongList>
  );
}
