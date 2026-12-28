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
// slides: on a phone they stand beside each other instead, and a finger moves them (a part of a longer page).
interface CardGridProps<Thing> {
  items: Thing[];
  minWidth?: string;
  slides?: boolean;
  children: (item: Thing) => ReactNode;
}

export default function CardGrid<Thing extends Saved>({ items, minWidth, slides = false, children }: CardGridProps<Thing>) {
  return (
    <LongList items={items}>
      {(shown) => (
        <ul className={`${styles.grid} ${slides ? styles.slides : ''}`} style={{ '--card-width': minWidth }}>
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
