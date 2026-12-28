import { useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCompact, formatVnd } from '../../utils/format.ts';
import { barScale, spentOn, totalOf, type SpendingBar } from '../../utils/spendingBars.ts';
import SrOnly from '../SrOnly/SrOnly.tsx';
import styles from './SpendingBars.module.css';
import SpendingHead, { type SpendingKind } from './SpendingHead.tsx';
import { useGrowsIn } from './useGrowsIn.ts';

interface ColumnProps {
  bar: SpendingBar;
  index: number;
  kind: SpendingKind;
  top: number;
  selected: boolean;
  onSelect: () => void;
}

// One column: what was set aside stands on what was spent. One far above all the others is cut and says its amount, so the usual
// days can still be compared. Of the days of a month only every fifth has its number on a phone.
function Column({ bar, index, kind, top, selected, onSelect }: ColumnProps) {
  const { t } = useTranslation();
  const spent = spentOn(bar);
  const cut = spent > top;
  const share = (amount: number) => amount / (cut ? spent : top);
  const parts = { day: bar.name, total: formatVnd(totalOf(bar)), actual: formatVnd(bar.actual), saving: formatVnd(bar.saving) };

  return (
    <button
      type="button"
      className={styles.column}
      style={{ '--turn': index }}
      tabIndex={selected ? 0 : -1}
      aria-pressed={selected}
      data-key={bar.key}
      data-ahead={bar.ahead || undefined}
      data-cut={cut || undefined}
      data-minor={(kind === 'day' && index > 0 && (index + 1) % 5 !== 0) || undefined}
      onClick={onSelect}
    >
      <SrOnly>{spent === 0 ? t('dashboard.dayNothing', parts) : t('dashboard.dayColumn', parts)}</SrOnly>
      {(cut || kind === 'month') && (
        <span className={styles.over} aria-hidden="true">
          {formatCompact(totalOf(bar))}
        </span>
      )}
      <span className={styles.tube} aria-hidden="true">
        {bar.saving > 0 && <i data-part="saving" style={{ '--share': share(bar.saving).toFixed(4) }} />}
        {bar.actual > 0 && <i style={{ '--share': Math.max(kind === 'day' ? 0.025 : 0, share(bar.actual)).toFixed(4) }} />}
        {spent === 0 && <em />}
      </span>
      <span className={styles.name} aria-hidden="true">
        {bar.short}
      </span>
    </button>
  );
}

const MOVES: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };

interface SpendingBarsProps {
  kind: SpendingKind;
  label: string;
  bars: SpendingBar[];
  selected: string;
  onSelect: (key: string) => void;
}

// Reads one column after the other: with a press, with a finger that slides over them, or with the arrow keys
function useReadingAlong({ bars, selected, onSelect }: Pick<SpendingBarsProps, 'bars' | 'selected' | 'onSelect'>, chosen: number) {
  function select(index: number) {
    const bar = bars[Math.min(Math.max(index, 0), bars.length - 1)]!;
    if (bar.key === selected) return;
    navigator.vibrate?.(4);
    onSelect(bar.key);
  }

  // The finger can leave the chart upwards and still reads the column it is over
  function slide(event: PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.dataset.sliding) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    if (width > 0) select(Math.floor(((event.clientX - left) / width) * bars.length));
  }

  function handleDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.currentTarget.dataset.sliding = 'true';
    event.currentTarget.setPointerCapture?.(event.pointerId);
    slide(event);
  }

  function handleUp(event: PointerEvent<HTMLDivElement>) {
    delete event.currentTarget.dataset.sliding;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const move = MOVES[event.key];
    if (move === undefined) return;
    event.preventDefault();
    const next = Math.min(Math.max(chosen + move, 0), bars.length - 1);
    select(next);
    event.currentTarget.querySelectorAll('button')[next]!.focus();
  }

  const events = { onPointerDown: handleDown, onPointerMove: slide, onPointerUp: handleUp, onPointerCancel: handleUp, onKeyDown: handleKeyDown };
  return { select, events };
}

// What was spent on the days of a month, or in the months of a year. All of it fits on the screen. A press, a finger that slides
// over it, or the arrow keys read one column after the other: the numbers of the one that is read stand above the chart.
// The columns are one Tab stop. selected: the key of the one that is read.
export default function SpendingBars({ kind, label, bars, selected, onSelect }: SpendingBarsProps) {
  const plotRef = useRef<HTMLDivElement>(null);
  const grows = useGrowsIn(`spending-${kind}`);
  const chosen = Math.max(bars.findIndex(({ key }) => key === selected), 0);
  const { top, average } = barScale(bars, kind === 'day');
  const { select, events } = useReadingAlong({ bars, selected, onSelect }, chosen);

  // On the narrowest phones the days keep their width and the chart scrolls sideways: the one that is read stands in the middle
  useLayoutEffect(() => {
    const plot = plotRef.current!;
    const scroller = plot.parentElement!;
    if (plot.offsetWidth <= scroller.clientWidth) return;
    const column = plot.querySelector<HTMLElement>('[aria-pressed="true"]')!;
    scroller.scrollLeft = column.offsetLeft - (scroller.clientWidth - column.offsetWidth) / 2;
  }, [chosen]);

  return (
    <div>
      <SpendingHead bar={bars[chosen]!} kind={kind} average={average} />
      <div className={styles.scroller}>
        <div
          ref={plotRef}
          className={`${styles.plot} ${grows ? styles.grows : ''}`}
          style={{ '--count': bars.length }}
          data-kind={kind}
          data-many={bars.length > 6 || undefined}
          role="toolbar"
          aria-label={label}
          {...events}
        >
          <span className={styles.averageLine} style={{ '--at': Math.min(1, average / top).toFixed(4) }} aria-hidden="true" />
          {bars.map((bar, index) => (
            <Column key={bar.key} bar={bar} index={index} kind={kind} top={top} selected={index === chosen} onSelect={() => select(index)} />
          ))}
        </div>
      </div>
    </div>
  );
}
