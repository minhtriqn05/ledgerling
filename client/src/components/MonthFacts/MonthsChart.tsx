import { useState } from 'react';
import { monthBars } from '../../utils/spendingBars.ts';
import ChartWithSide from '../Chart/ChartWithSide.tsx';
import SpendingBars from '../Chart/SpendingBars.tsx';
import MonthFacts, { type Month } from './MonthFacts.tsx';

interface MonthsChartProps {
  label: string;
  months: Month[];
  first: string; // the month that is read before one is pressed
  ofOneYear?: boolean;
}

// The spending of some months next to each other, and beside it what is known about the one that is read
export default function MonthsChart({ label, months, first, ofOneYear }: MonthsChartProps) {
  const [chosen, setChosen] = useState(first);
  return (
    <ChartWithSide side={<MonthFacts months={months} month={chosen} />}>
      <SpendingBars kind="month" label={label} bars={monthBars(months, ofOneYear)} selected={chosen} onSelect={setChosen} />
    </ChartWithSide>
  );
}
