import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { allDebts } from '../../data/queries.ts';
import { queryClient } from '../../data/queryClient.ts';
import i18n from '../../i18n/index.ts';
import MonthNumbers from './MonthNumbers.tsx';
import { waitingSummary } from './waitingSummary.ts';

vi.mock('../../api/debts.ts', () => ({ getDebts: vi.fn(async () => []) }));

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

const debt = (person, kind, remaining = 500000) => ({ _id: person, person, kind, remaining, status: remaining ? 'open' : 'settled' });

const draw = (summary) =>
  render(
    <MemoryRouter>
      <MonthNumbers month="2026-10" summary={summary} />
    </MemoryRouter>
  );
const renderNumbers = (overrides) => draw(makeSummary(overrides));
// The part with this title: its number and what is written under it
const part = (title) => within(screen.getByText(title).closest('a'));

// It is October 2026, the month of the numbers
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-10-20T05:00:00.000Z'), toFake: ['Date'] });
  queryClient.setQueryData(allDebts.key, [debt('Anh Nam', 'borrow'), debt('Chị Hoa', 'borrow'), debt('Tuấn', 'borrow', 0), debt('Lan', 'lend')]);
});
afterEach(() => vi.useRealTimers());

describe('MonthNumbers', () => {
  it('has every label and no amount while the numbers are on their way', () => {
    const { container } = draw(waitingSummary('2026-10'));
    for (const label of ['Total expense', 'Actually spent', 'Total income', 'Still to pay', 'Still to collect']) {
      expect(container).toHaveTextContent(label);
    }
    const said = container.cloneNode(true);
    said.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
    expect(said).not.toHaveTextContent(/[\d₫%]/);
  });

  it('says which month its numbers are about', () => {
    const { container } = renderNumbers();
    expect(container.querySelector('[aria-label="Totals for October 2026"]')).toHaveTextContent('Total income');
  });

  it('says beside the numbers of another month that the debts are those of today', () => {
    vi.setSystemTime(new Date('2026-12-20T05:00:00.000Z'));
    renderNumbers();
    expect(part('Still to pay now').getByTestId('stat-payable')).toHaveTextContent(/^3,000,000 ₫$/);
    expect(part('Still to collect now').getByTestId('stat-receivable')).toHaveTextContent(/^600,000 ₫$/);
    // The income is the one of October
    expect(part('Total income').getByTestId('stat-income')).toHaveTextContent(/^21,500,000 ₫$/);
  });

  it('splits the expense into the money really spent and the money set aside for savings', () => {
    renderNumbers();
    const expense = part('Total expense');
    expect(expense.getByTestId('stat-expense')).toHaveTextContent(/^13,600,000 ₫$/);
    expect(expense.getByTestId('stat-expense-actual')).toHaveTextContent(/^11,600,000 ₫$/);
    expect(expense.getByText(/^Actually spent/)).toHaveTextContent('Actually spent 11,600,000 ₫');
    expect(expense.getByTestId('stat-expense-saving')).toHaveTextContent(/^2,000,000 ₫$/);
  });

  it.each([
    ['earned more', 7900000, 'Earned more than spent', /^7,900,000 ₫$/],
    ['spent more', -3600000, 'Spent more than earned', /^3,600,000 ₫$/],
  ])('says how much more a month %s', (_name, balance, words, amount) => {
    renderNumbers({ balance });
    expect(part('Total income').getByText((text) => text.trim() === words)).toBeInTheDocument();
    expect(screen.getByTestId('stat-net')).toHaveTextContent(amount);
  });

  it('names whose debts are still open, or that there are none', () => {
    const { unmount } = renderNumbers();
    expect(part('Still to pay').getByText('Anh Nam, Chị Hoa')).toBeInTheDocument();
    expect(part('Still to collect').getByText('Lan')).toBeInTheDocument();
    unmount();

    queryClient.setQueryData(allDebts.key, []);
    renderNumbers({ accounts: { payable: 0, receivable: 0 } });
    expect(part('Still to pay').getByText('You owe nobody')).toBeInTheDocument();
    expect(part('Still to collect').getByText('Nobody owes you')).toBeInTheDocument();
  });

  it('leads from each number to the list it adds up', () => {
    renderNumbers();
    const hrefOf = (title) => screen.getByText(title).closest('a').getAttribute('href');
    expect(hrefOf('Total expense')).toBe('/transactions?month=2026-10&kind=expense');
    expect(hrefOf('Total income')).toBe('/transactions?month=2026-10&kind=income');
    expect(hrefOf('Still to pay')).toBe('/debts');
  });

  it('counts all of the expense as really spent when the API is still older than the app', () => {
    renderNumbers({ actualExpense: undefined, savingExpense: undefined });
    expect(screen.getByTestId('stat-expense-actual')).toHaveTextContent(/^13,600,000 ₫$/);
    expect(screen.getByTestId('stat-expense-saving')).toHaveTextContent(/^0 ₫$/);
  });
});

describe('the unit of the amounts', () => {
  afterEach(() => i18n.changeLanguage('en'));
  // The raw text, where a non-breaking space is not turned into a usual one
  const raw = (testId) => screen.getByTestId(testId).textContent;

  it('is đ right after the number in Vietnamese', async () => {
    await i18n.changeLanguage('vi');
    renderNumbers();
    expect(raw('stat-income')).toBe('21.500.000đ');
    expect(raw('stat-expense')).toBe('13.600.000đ');
    expect(raw('stat-expense-saving')).toBe('2.000.000đ');
    expect(part('Còn phải trả').getByTestId('stat-payable')).toHaveTextContent(/^3\.000\.000đ$/);
  });

  it('is ₫ after a non-breaking space in English, so it never wraps to a line of its own', () => {
    renderNumbers();
    expect(raw('stat-income')).toBe(`21,500,000${String.fromCharCode(0xa0)}₫`);
  });
});
