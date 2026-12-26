import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCompact, formatVnd } from '../../utils/format.ts';
import { formatLongDay } from '../../utils/reports.ts';
import { todayInput } from '../../utils/vnDate.ts';
import { amountSteps } from '../../utils/axisSteps.ts';
import { Axis, GridLines } from '../../components/Chart/Axis.tsx';
import ChartCard from '../../components/Chart/ChartCard.tsx';
import DayColumns from './DayColumns.tsx';
import { dayTotal, moneyOut, type Day } from './dayAmounts.ts';
import styles from './DailyExpenseChart.module.css';

// The card with the amounts of a day. share: the middle of its column, from 0 (the left edge of the chart) to 1.
function DayTip({ day, share }: { day: Day; share: number }) {
  const { t } = useTranslation();

  return (
    <div className={styles.tip} aria-hidden="true">
      <ChartCard
        title={formatLongDay(day.date)}
        share={share}
        rows={[
          { name: t('dashboard.spentPart'), value: formatVnd(day.actual), color: 'var(--chart-spent)' },
          { name: t('transactions.label.saving'), value: formatVnd(day.saving), color: 'var(--chart-saved)' },
          { name: t('common.totalExpense'), value: formatVnd(dayTotal(day)) },
        ]}
      />
    </div>
  );
}

// The spending of every day of a month: one column per day, what was really spent at the bottom and what was set aside for
// savings (striped) on top.
// Its columns are buttons, unlike those of the other charts: a day can be opened.
// Columns that would be too narrow on a phone keep their width and the chart scrolls sideways, starting at today.
// days: [{ date: 'YYYY-MM-DD', actual, saving }] from GET /api/stats/daily. selected: the chosen day or null.
interface DailyExpenseChartProps {
  month: string;
  days: Day[];
  selected: string | null;
  onSelect: (day: string | null) => void;
}

export default function DailyExpenseChart({ month, days, selected, onSelect }: DailyExpenseChartProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const columnsRef = useRef<HTMLDivElement>(null);
  // The day the card with the amounts is about ({ index, share }), under the mouse or reached with the keyboard
  const [tip, setTip] = useState<{ index: number; share: number } | null>(null);
  // The column to start at: the chosen day, else today, and the 1st in another month
  const startDay = selected ?? todayInput();
  const start = Math.max(days.findIndex((day) => day.date === startDay), 0);
  const [openedAt] = useState(start);

  const biggest = Math.max(...days.map(moneyOut));
  const ticks = biggest > 0 ? amountSteps(biggest) : [0];

  // A phone shows that column in the middle, but only at first: choosing another day must not move the chart
  useLayoutEffect(() => {
    // Both are on the page once it is drawn, and the column to start at is one of the days
    const scroller = scrollerRef.current!;
    const column = columnsRef.current!.children[openedAt] as HTMLElement;
    scroller.scrollLeft = column.offsetLeft - (scroller.clientWidth - column.offsetWidth) / 2;
  }, [openedAt]);

  function showTip(index: number) {
    const frame = frameRef.current!.getBoundingClientRect();
    const column = columnsRef.current!.children[index]!.getBoundingClientRect();
    setTip({ index, share: (column.left - frame.left + column.width / 2) / frame.width });
  }

  const hideTip = () => setTip(null);

  return (
    <div ref={frameRef} className={styles.frame} style={{ '--days': days.length }}>
      <div className={styles.axis}>
        <Axis ticks={ticks} format={formatCompact} />
      </div>

      <div ref={scrollerRef} className={styles.scroller} onScroll={() => tip && showTip(tip.index)} onPointerLeave={hideTip}>
        <div className={styles.plot}>
          <div className={styles.grid}>
            <GridLines ticks={ticks} />
          </div>
          <DayColumns
            ref={columnsRef}
            month={month}
            days={days}
            top={ticks.at(-1)!}
            start={start}
            selected={selected}
            onSelect={onSelect}
            onPoint={showTip}
            onLeave={hideTip}
          />
        </div>
      </div>

      {tip && <DayTip day={days[tip.index]!} share={tip.share} />}
    </div>
  );
}
