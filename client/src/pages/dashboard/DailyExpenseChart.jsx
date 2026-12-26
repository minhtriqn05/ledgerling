import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCompact } from '../../utils/format.js';
import { formatLongDay } from '../../utils/reports.js';
import { todayInput } from '../../utils/vnDate.js';
import { amountSteps } from '../../utils/axisSteps.js';
import ChartTooltip from '../../components/Chart/ChartTooltip.jsx';
import DayColumns from './DayColumns.jsx';
import { dayTotal, moneyOut } from './dayAmounts.js';
import styles from './DailyExpenseChart.module.css';

// The card with the amounts of a day. x: the middle of its column, from the left edge of the chart.
function DayTip({ day, x }) {
  const { t } = useTranslation();

  return (
    <div className={styles.tip} aria-hidden="true">
      <ChartTooltip
        active
        label={formatLongDay(day.date)}
        coordinate={{ x }}
        payload={[
          { name: t('dashboard.spentPart'), value: day.actual, payload: { fill: 'var(--chart-spent)' } },
          { name: t('transactions.label.saving'), value: day.saving, payload: { fill: 'var(--chart-saved)' } },
          { name: t('common.totalExpense'), value: dayTotal(day) },
        ]}
      />
    </div>
  );
}

// The spending of every day of a month: one column per day, what was really spent at the bottom and what was set aside for
// savings (striped) on top.
// It is made of buttons instead of a Recharts drawing: a day can be reached with the keyboard and it is read with its amounts
// by a screen reader.
// Columns that would be too narrow on a phone keep their width and the chart scrolls sideways, starting at today.
// days: [{ date: 'YYYY-MM-DD', actual, saving }] from GET /api/stats/daily. selected: the chosen day or null.
export default function DailyExpenseChart({ month, days, selected, onSelect }) {
  const frameRef = useRef(null);
  const scrollerRef = useRef(null);
  const columnsRef = useRef(null);
  // The day the card with the amounts is about ({ index, x }), under the mouse or reached with the keyboard
  const [tip, setTip] = useState(null);
  // The column to start at: the chosen day, else today, and the 1st in another month
  const startDay = selected ?? todayInput();
  const start = Math.max(days.findIndex((day) => day.date === startDay), 0);
  const [openedAt] = useState(start);

  const biggest = Math.max(...days.map(moneyOut));
  const ticks = biggest > 0 ? amountSteps(biggest) : [0];

  // A phone shows that column in the middle, but only at first: choosing another day must not move the chart
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const column = columnsRef.current.children[openedAt];
    scroller.scrollLeft = column.offsetLeft - (scroller.clientWidth - column.offsetWidth) / 2;
  }, [openedAt]);

  function showTip(index) {
    const frame = frameRef.current.getBoundingClientRect();
    const column = columnsRef.current.children[index].getBoundingClientRect();
    setTip({ index, x: column.left - frame.left + column.width / 2 });
  }

  const hideTip = () => setTip(null);

  return (
    <div ref={frameRef} className={styles.frame} style={{ '--days': days.length }}>
      <div className={styles.axis} aria-hidden="true">
        {ticks.map((tick) => (
          <span key={tick}>{formatCompact(tick)}</span>
        ))}
      </div>

      <div ref={scrollerRef} className={styles.scroller} onScroll={() => tip && showTip(tip.index)} onPointerLeave={hideTip}>
        <div className={styles.plot}>
          <div className={styles.grid} aria-hidden="true">
            {ticks.map((tick) => (
              <i key={tick} />
            ))}
          </div>
          <DayColumns
            ref={columnsRef}
            month={month}
            days={days}
            top={ticks.at(-1)}
            start={start}
            selected={selected}
            onSelect={onSelect}
            onPoint={showTip}
            onLeave={hideTip}
          />
        </div>
      </div>

      {tip && <DayTip day={days[tip.index]} x={tip.x} />}
    </div>
  );
}
