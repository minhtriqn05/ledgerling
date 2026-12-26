import { afterEach, describe, expect, it, vi } from 'vitest';
import { markAllChanged, markChanged } from './changes.js';
import { queryClient, setLive } from './queryClient.js';
import * as questions from './queries.js';

const MONTH = '2026-12';
// One question of every kind the pages ask
const ALL = {
  summary: questions.summaryOf(MONTH),
  daily: questions.dailyOf(MONTH),
  insights: questions.insightsOf(MONTH),
  budgets: questions.budgetsOf(MONTH),
  'report of a month': questions.reportOfMonth(MONTH),
  'report of a year': questions.reportOfYear('2026'),
  transactions: questions.transactionsWith({ month: MONTH }),
  'recent transactions': questions.recentOf(MONTH),
  wallets: questions.allWallets,
  transfers: questions.transfersOn(1),
  categories: questions.allCategories,
  templates: questions.allTemplates,
  tags: questions.allTags,
  goals: questions.allGoals,
  'history of a goal': questions.historyOfGoal('g1'),
  debts: questions.allDebts,
  'history of a debt': questions.historyOfDebt('d1'),
  rules: questions.allRules,
  'number on the bell': questions.unreadCount,
  notifications: questions.notificationsOn(1),
  'newest notifications': questions.newestNotifications,
  'admin numbers': questions.adminStats,
  users: questions.adminUsers({ q: '', page: 1 }),
};
const NUMBERS = ['summary', 'daily', 'insights', 'budgets', 'report of a month', 'report of a year'];
const NOTIFICATIONS = ['number on the bell', 'notifications', 'newest notifications'];
const HISTORIES = ['history of a goal', 'history of a debt'];
const OF_A_TRANSACTION = [
  ...NUMBERS, 'transactions', 'recent transactions', 'tags', 'wallets', 'goals', 'debts', ...HISTORIES,
];

// The names of the kept answers that count as out of date after this
function outOfDateAfter(change) {
  Object.values(ALL).forEach(({ key }) => queryClient.setQueryData(key, []));
  change();
  return Object.keys(ALL).filter((name) => queryClient.getQueryState(ALL[name].key).isInvalidated);
}

const sorted = (names) => [...names].sort();

afterEach(() => setLive(false));

describe('markChanged: what is asked for again after a write', () => {
  it.each([
    ['transactions', OF_A_TRANSACTION],
    // What is due today is made at the next request, so everything a transaction shows in
    ['recurring', ['rules', ...OF_A_TRANSACTION]],
    [
      'categories',
      ['categories', 'transactions', 'recent transactions', 'rules', 'templates', 'debts', 'history of a debt', ...NUMBERS],
    ],
    ['wallets', ['wallets', 'transfers', 'transactions', 'recent transactions', 'goals', 'debts', ...HISTORIES, 'summary']],
    ['goals', ['goals', 'history of a goal', 'wallets', 'summary']],
    ['debts', ['debts', 'history of a debt', 'wallets', 'summary']],
    ['budgets', ['budgets', 'insights']],
    ['templates', ['templates']],
    ['notifications', NOTIFICATIONS],
    ['admin', ['admin numbers', 'users']],
  ])('%s', (resource, names) => {
    setLive(true);
    expect(sorted(outOfDateAfter(() => markChanged([resource])))).toEqual(sorted(names));
  });

  it('takes several names at once', () => {
    setLive(true);
    const names = outOfDateAfter(() => markChanged(['templates', 'budgets']));
    expect(sorted(names)).toEqual(['budgets', 'insights', 'templates']);
  });

  it('knows no name that changes nothing here (the profile, or something of a newer API)', () => {
    setLive(true);
    expect(outOfDateAfter(() => markChanged(['users', 'groups']))).toEqual([]);
  });

  // With the connection, the server says that a budget is used up (notification:new)
  it('counts the notifications in as long as there is no live connection', () => {
    expect(sorted(outOfDateAfter(() => markChanged(['templates'])))).toEqual(sorted(['templates', ...NOTIFICATIONS]));
  });
});

// Asks a question that no page shows (any more). Returns the answers the API still has to give, one after the other.
function askInAdvance(question) {
  const answers = [];
  const load = vi.fn(() => new Promise((resolve) => answers.push(resolve)));
  queryClient.prefetchQuery({ queryKey: question.key, queryFn: load });
  return { load, answer: (data) => vi.waitFor(() => answers.shift()(data)) };
}

describe('an answer that was on its way when something changed', () => {
  const isOutOfDate = ({ key }) => queryClient.getQueryState(key).isInvalidated;

  it('counts as out of date when it arrives, also when the page that asked was left', async () => {
    setLive(true);
    queryClient.setQueryData(questions.allGoals.key, ['old'], { updatedAt: 1 });
    const { answer } = askInAdvance(questions.allGoals);
    markChanged(['goals']);
    await answer(['worked out before the change']);
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(isOutOfDate(questions.allGoals)).toBe(true);
  });

  it('stays good when it shows nothing of what changed', async () => {
    setLive(true);
    const { answer } = askInAdvance(questions.allTemplates);
    markChanged(['goals']);
    await answer([]);
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(isOutOfDate(questions.allTemplates)).toBe(false);
  });
});

describe('markAllChanged', () => {
  it('asks for everything again: something may have been missed', () => {
    expect(outOfDateAfter(markAllChanged)).toEqual(Object.keys(ALL));
  });
});
