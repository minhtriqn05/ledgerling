import type { ReactNode } from 'react';
import { stableKey, type Item as Saved } from '../../data/patch.ts';
import { useJustAdded } from '../../hooks/useJustAdded.ts';
import LongList from '../LongList/LongList.tsx';
import styles from './CardGrid.module.css';

function Item<Thing extends Saved>({ item, children }: { item: Thing; children: (item: Thing) => ReactNode }) {
  return <li data-fresh={useJustAdded(item) || undefined}>{children(item)}</li>;
}

// A grid of cards, one per item. children(item) draws the card of an item.
// minWidth: a row takes as many cards as fit with at least this width, so it is one card per row on a phone.
interface CardGridProps<Thing> {
  items: Thing[];
  minWidth?: string;
  children: (item: Thing) => ReactNode;
}

export default function CardGrid<Thing extends Saved>({ items, minWidth, children }: CardGridProps<Thing>) {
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
