import type { Query } from '@tanstack/react-query';
import { isLive, queryClient } from './queryClient.ts';

// Which kept answers show something of a resource. On the left the names the API uses for what a write changed (the event
// data:changed and the header X-Changed, docs/api-plan.md), on the right the first part of the keys in queries.ts.
const NUMBERS = ['summary', 'daily', 'insights', 'budgets', 'reports'];
const HISTORIES = ['goalHistory', 'debtHistory'];
const OF_A_TRANSACTION = ['transactions', 'tags', 'wallets', 'goals', 'debts', ...HISTORIES, ...NUMBERS];
const SHOWN_IN: Record<string, string[]> = {
  transactions: OF_A_TRANSACTION,
  categories: ['categories', 'transactions', 'recurring', 'templates', 'debts', 'debtHistory', ...NUMBERS],
  wallets: ['wallets', 'transfers', 'transactions', 'goals', 'debts', ...HISTORIES, 'summary'],
  goals: ['goals', 'goalHistory', 'wallets', 'summary'],
  debts: ['debts', 'debtHistory', 'wallets', 'summary'],
  budgets: ['budgets', 'insights'],
  // A rule that is due today makes its transaction at the next request
  recurring: ['recurring', ...OF_A_TRANSACTION],
  templates: ['templates'],
  notifications: ['notifications', 'unread'],
  admin: ['admin'],
};

// An answer that is still on its way may have been worked out before the change, and it would then count as new: it is asked
// for once more when it is there. What is on screen and has an answer already needs no such care, its question starts again.
function askAgainAfter({ queryKey, promise }: Query) {
  const again = () => queryClient.invalidateQueries({ queryKey, exact: true });
  promise?.then(again, () => {});
}

// What is on screen is asked for again in the background, the rest when its page opens. A name that is not here (the
// profile, something of a newer API) changes nothing that is kept.
export function markChanged(resources: string[]) {
  const roots = new Set(resources.flatMap((name) => SHOWN_IN[name] ?? []));
  // Any write can make a notification (a budget is used up). Without the live connection nobody says so.
  if (!isLive()) SHOWN_IN.notifications?.forEach((root) => roots.add(root));
  const predicate = ({ queryKey }: Query) => roots.has(String(queryKey[0]));
  const onTheWay = queryClient.getQueryCache().findAll({ predicate, fetchStatus: 'fetching' });
  onTheWay.filter((query) => query.state.data === undefined || !query.isActive()).forEach(askAgainAfter);
  return queryClient.invalidateQueries({ predicate });
}

export const markAllChanged = () => queryClient.invalidateQueries();
