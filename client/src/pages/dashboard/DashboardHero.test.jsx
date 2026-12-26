import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '../../i18n/index.ts';
import Attention from './Attention.tsx';
import DashboardHero from './DashboardHero.tsx';
import MonthFlow from './MonthFlow.tsx';
import { waitingSummary } from './waitingSummary.ts';
import { allDebts } from '../../data/queries.ts';
import { queryClient } from '../../data/queryClient.ts';

// The answer of GET /api/stats/summary: 2,000,000 of the 13,600,000 went into savings. Every number is different, so a
// number in the wrong place is seen. Each test changes only what it needs.
function makeSummary(overrides = {}) {
  return {
    month: '2026-10',
    totalIncome: 21500000,
    totalExpense: 13600000,
    actualExpense: 11600000,
    savingExpense: 2000000,
    balance: 7900000,
    byMonth: [
      { month: '2026-09', income: 19200000, expense: 11900000, saving: 1500000 },
      { month: '2026-10', income: 21500000, expense: 13600000, saving: 2000000 },
    ],
    accounts: { balance: 12200000, saved: 2500000, available: 9700000, payable: 3000000, receivable: 600000 },
    ...overrides,
  };
}

// The numbers the Dashboard leads with stand in three parts: the money now, the month, and what is still to pay and to collect
function Numbers({ month = '2026-10', summary, onOpenDebts }) {
  const { accounts } = summary;
  return (
    <>
      {accounts && <DashboardHero month={month} accounts={accounts} />}
      <MonthFlow month={month} summary={summary} />
      {accounts && <Attention month={month} accounts={accounts} onOpenDebts={onOpenDebts} />}
    </>
  );
}

function renderHero(overrides) {
  const onOpenDebts = vi.fn();
  render(<Numbers summary={makeSummary(overrides)} onOpenDebts={onOpenDebts} />);
  return { onOpenDebts };
}

// The part with this title: its number and what is written under it
const part = (title) => within(screen.getByText(title).closest('article, button, section'));

// It is October 2026, the month of the numbers
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-10-20T05:00:00.000Z'), toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('DashboardHero', () => {
  it('has every label and no amount while the numbers are on their way', () => {
    const { container: hero } = render(<Numbers summary={waitingSummary('2026-10')} onOpenDebts={vi.fn()} />);

    for (const label of ['Available', 'Actual balance', 'Total income', 'Total expense', 'Income minus expense', 'Still to pay']) {
      expect(within(hero).getByText(label)).toBeInTheDocument();
    }
    // The words of the last line keep its place, but nobody sees or hears them yet
    const said = hero.cloneNode(true);
    said.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
    expect(said).not.toHaveTextContent(/[\d₫%]/);
  });

  it('says which month its numbers are about', () => {
    renderHero();

    const month = within(screen.getByRole('region', { name: 'Totals for October 2026' }));
    expect(month.getByText('Total income')).toBeInTheDocument();
  });

  it('says beside the numbers of another month that the money in the wallets and the debts are those of today', () => {
    vi.setSystemTime(new Date('2026-12-20T05:00:00.000Z'));
    renderHero();

    expect(part('Available now').getByTestId('stat-available')).toHaveTextContent(/^9,700,000 ₫$/);
    expect(part('Still to pay now').getByTestId('stat-payable')).toHaveTextContent(/^3,000,000 ₫$/);
    expect(part('Still to collect now').getByTestId('stat-receivable')).toHaveTextContent(/^600,000 ₫$/);
    // The income is the one of October
    expect(part('Total income').getByTestId('stat-income')).toHaveTextContent(/^21,500,000 ₫$/);
  });

  it('leads with the money that can be used, then the actual balance and what is set aside', () => {
    renderHero();

    const money = part('Available');
    expect(money.getByTestId('stat-available')).toHaveTextContent(/^9,700,000 ₫$/);
    expect(money.getByTestId('stat-actual')).toHaveTextContent(/^12,200,000 ₫$/);
    expect(money.getByTestId('stat-actual').parentElement).toHaveTextContent('Actual balance');
    expect(money.getByTestId('stat-saved')).toHaveTextContent(/^2,500,000 ₫$/);
    expect(money.getByTestId('stat-saved').parentElement).toHaveTextContent('Set aside');
  });

  it('shows the income of the month', () => {
    renderHero();

    expect(part('Total income').getByTestId('stat-income')).toHaveTextContent(/^21,500,000 ₫$/);
  });

  it('splits the expense into the money really spent and the money set aside for savings', () => {
    renderHero();

    const expense = part('Total expense');
    expect(expense.getByTestId('stat-expense')).toHaveTextContent(/^13,600,000 ₫$/);
    expect(expense.getByTestId('stat-expense-actual')).toHaveTextContent(/^11,600,000 ₫$/);
    expect(expense.getByTestId('stat-expense-actual').parentElement).toHaveTextContent('Actually spent');
    expect(expense.getByTestId('stat-expense-saving')).toHaveTextContent(/^2,000,000 ₫$/);
    expect(expense.getByTestId('stat-expense-saving').parentElement).toHaveTextContent('Savings');
  });

  it('shows income minus expense, and counts the money set aside as income that was not spent', () => {
    renderHero();

    const net = part('Income minus expense');
    expect(net.getByTestId('stat-balance')).toHaveTextContent(/^7,900,000 ₫$/);
    // 9,900,000 of the 21,500,000. It would be 37% if the money in savings counted as spent.
    expect(net.getByText('Kept 46% of the income, savings included')).toBeInTheDocument();
  });

  it.each([
    ['spent more than it earned', { totalIncome: 10000000, balance: -3600000 }, /^−3,600,000 ₫$/],
    ['had no income', { totalIncome: 0, balance: -13600000 }, /^−13,600,000 ₫$/],
  ])('shows a result below 0, and no share of the income, for a month that %s', (_name, totals, result) => {
    renderHero(totals);

    expect(screen.getByTestId('stat-balance')).toHaveTextContent(result);
    expect(screen.queryByText(/of the income/)).not.toBeInTheDocument();
  });

  it.each([
    ['Still to pay', /^3,000,000 ₫$/, 'stat-payable', 'borrow'],
    ['Still to collect', /^600,000 ₫$/, 'stat-receivable', 'lend'],
  ])('"%s" is a button with the amount that opens the debts behind it', async (title, amount, testId, kind) => {
    const { onOpenDebts } = renderHero();

    const button = screen.getByRole('button', { name: new RegExp(`^${title}`) });
    expect(within(button).getByTestId(testId)).toHaveTextContent(amount);
    expect(within(button).getByText('See each debt')).toBeInTheDocument();
    // A screen reader says that a dialog follows
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    expect(onOpenDebts).not.toHaveBeenCalled();

    await userEvent.click(button);
    expect(onOpenDebts).toHaveBeenCalledTimes(1);
    expect(onOpenDebts).toHaveBeenCalledWith(kind);
  });

  it('leaves out the money now and the debts when the API is still older than the app', () => {
    // No accounts, and an expense that is not split
    renderHero({ accounts: undefined, actualExpense: undefined, savingExpense: undefined });

    for (const title of ['Available', 'Actual balance', 'Set aside', 'Still to pay', 'Still to collect']) {
      expect(screen.queryByText(title)).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    // The month is still there, all of its expense as money really spent
    expect(screen.getByTestId('stat-income')).toHaveTextContent(/^21,500,000 ₫$/);
    expect(screen.getByTestId('stat-expense')).toHaveTextContent(/^13,600,000 ₫$/);
    expect(screen.getByTestId('stat-expense-actual')).toHaveTextContent(/^13,600,000 ₫$/);
    expect(screen.getByTestId('stat-expense-saving')).toHaveTextContent(/^0 ₫$/);
  });
});

describe('the unit of the amounts in the hero', () => {
  afterEach(() => i18n.changeLanguage('en'));

  // The raw text, where a non-breaking space is not turned into a usual one
  const raw = (testId) => screen.getByTestId(testId).textContent;

  it('is đ right after the number in Vietnamese', async () => {
    await i18n.changeLanguage('vi');
    renderHero();

    expect(part('Có thể sử dụng').getByTestId('stat-available')).toBeInTheDocument();
    expect(raw('stat-available')).toBe('9.700.000đ');
    expect(raw('stat-actual')).toBe('12.200.000đ');
    expect(raw('stat-saved')).toBe('2.500.000đ');
    expect(raw('stat-income')).toBe('21.500.000đ');
    expect(raw('stat-expense')).toBe('13.600.000đ');
    expect(raw('stat-expense-actual')).toBe('11.600.000đ');
    expect(raw('stat-expense-saving')).toBe('2.000.000đ');
    expect(raw('stat-balance')).toBe('7.900.000đ');
    expect(part('Còn phải trả').getByTestId('stat-payable')).toHaveTextContent(/^3\.000\.000đ$/);
    expect(part('Còn phải thu').getByTestId('stat-receivable')).toHaveTextContent(/^600\.000đ$/);
  });

  it('is ₫ after a non-breaking space in English, so it never wraps to a line of its own', () => {
    renderHero();

    const NBSP = String.fromCharCode(0xa0);
    expect(raw('stat-available')).toBe(`9,700,000${NBSP}₫`);
    expect(raw('stat-actual')).toBe(`12,200,000${NBSP}₫`);
  });
});

describe('the debts that are due', () => {
  const debt = (changes) => ({ _id: changes.person, kind: 'borrow', status: 'open', remaining: 500000, dueDate: '2026-10-25T05:00:00.000Z', ...changes });

  it('names those that are late or due within two weeks, the first one first', () => {
    queryClient.setQueryData(allDebts.key, [
      debt({ person: 'In five days' }),
      debt({ person: 'Late', kind: 'lend', dueDate: '2026-10-18T05:00:00.000Z' }),
      debt({ person: 'Next month', dueDate: '2026-11-20T05:00:00.000Z' }),
      debt({ person: 'Paid', status: 'settled' }),
      debt({ person: 'Whenever', dueDate: null }),
    ]);
    renderHero();

    const rows = within(screen.getByRole('list')).getAllByRole('button');
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/^Late\+500,000.*2 days overdue$/),
      expect.stringMatching(/^In five days−500,000.*5 days left$/),
    ]);
  });

  it('takes no room when nothing is due', () => {
    queryClient.setQueryData(allDebts.key, []);
    renderHero();
    expect(screen.queryByText('Due soon')).not.toBeInTheDocument();
  });
});
