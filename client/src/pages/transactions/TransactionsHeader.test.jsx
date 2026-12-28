import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getSummary } from '../../api/stats.ts';
import TransactionsHeader from './TransactionsHeader.tsx';
import { readFilters } from './transactionFilters.ts';

vi.mock('../../api/stats.ts', () => ({ getSummary: vi.fn() }));

const change = vi.fn();
const header = (query) => <TransactionsHeader list={{ filters: readFilters(new URLSearchParams(query)), change }} />;
// The space before the sign of the money never breaks a line
const sums = () => ['month-income', 'month-expense'].map((id) => screen.getByTestId(id).textContent.replace(/\s/g, ' '));

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-10-29T05:00:00.000Z'), toFake: ['Date'] });
  getSummary.mockResolvedValue({ totalIncome: 9000000, totalExpense: 2500000 });
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

it.each([
  ['the month', ''],
  ['a search', 'q=coffee'],
  ['a filter and a range of days', 'kind=income&from=2026-10-01&to=2026-10-05'],
])('says what came in and went out in the whole month, also over the list of %s', async (_what, query) => {
  render(header(query));
  expect(screen.getByRole('heading', { level: 1, name: 'Transactions' })).toBeInTheDocument();
  await vi.waitFor(() => expect(sums()).toEqual(['9,000,000 ₫', '2,500,000 ₫']));
  expect(getSummary).toHaveBeenCalledExactlyOnceWith('2026-10');
});

it('never shows the numbers of one month next to the name of another', async () => {
  const { rerender } = render(header('month=2026-10'));
  await vi.waitFor(() => expect(sums()[0]).toBe('9,000,000 ₫'));

  let answer;
  getSummary.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  rerender(header('month=2026-09'));
  expect(sums().join('')).not.toMatch(/9,000,000|2,500,000/);
  await act(async () => answer({ totalIncome: 100000, totalExpense: 0 }));
  expect(sums()).toEqual(['100,000 ₫', '0 ₫']);
});

it('picking a month leaves the range of days', async () => {
  render(header('from=2026-10-01&to=2026-10-05'));
  await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
  expect(change).toHaveBeenCalledExactlyOnceWith({ month: '2026-09', from: '', to: '' });
});
