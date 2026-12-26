import { useEffect, useState } from 'react';
import type { Summary } from '../../api/types.ts';
import { dashboardOf, summaryOf } from '../../data/queries.ts';
import { isStarted } from '../../data/started.ts';
import { preload, useAnswer } from '../../data/useAnswer.ts';
import { currentMonth } from '../../utils/vnDate.ts';

// The API says which account has no transaction at all: totals of 0 do not (a debt that was borrowed and paid back adds up
// to 0). An older API does not send the flag yet.
const anyTransaction = ({ hasTransactions, byMonth }: Summary) => hasTransactions ?? byMonth.some((m) => m.income !== 0 || m.expense !== 0);

// The month of the Dashboard and its numbers: the hero, the monthly chart and the categories. Everything else on the page is
// asked for in the same moment, also what is drawn a little later, so it all comes in one request.
// started: the account has transactions. Before the numbers are there, this is what the answer to signing in said.
export function useSummary() {
  const [month, setMonth] = useState(currentMonth);
  const [startedBefore] = useState(isStarted);
  const { data: summary, loading, error, changing } = useAnswer(summaryOf(month), { keepPrevious: true });
  useEffect(() => preload(dashboardOf(month)), [month]);

  const started = summary ? anyTransaction(summary) : startedBefore;
  return { month, setMonth, summary, started, loading, error, changing, retry: () => preload(dashboardOf(month)) };
}
