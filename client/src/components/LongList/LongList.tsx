import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../Button/Button.tsx';
import styles from './LongList.module.css';

export const STEP = 50;

// A list that can grow for years: it draws its first 50 items, and 50 more with each press of the button under it, so a page
// never draws hundreds of rows at once.
//   <LongList items={debts}>{(shown) => <ul>{shown.map(…)}</ul>}</LongList>
export default function LongList<Item>({ items, children }: { items: Item[]; children: (shown: Item[]) => ReactNode }) {
  const { t } = useTranslation();
  const boxRef = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(STEP);
  const rest = items.length - limit;

  // The focus goes to the first new row: the button has moved down, or is gone
  useEffect(() => {
    if (limit === STEP) return;
    // The button was pressed, so the list and its first new row are there
    const row = boxRef.current!.querySelector('ul, tbody')!.children[limit - STEP] as HTMLElement;
    row.tabIndex = -1;
    row.focus({ preventScroll: true });
  }, [limit]);

  return (
    <div ref={boxRef} className={styles.box}>
      {children(items.slice(0, limit))}
      {rest > 0 && (
        <Button variant="secondary" size="sm" onClick={() => setLimit(limit + STEP)}>
          {t('common.showMore', { count: Math.min(rest, STEP) })}
        </Button>
      )}
    </div>
  );
}
