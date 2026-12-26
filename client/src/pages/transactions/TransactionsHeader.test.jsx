import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import TransactionsHeader from './TransactionsHeader.tsx';
import { readFilters } from './transactionFilters.ts';

vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

const ID = '652f1c2e8b1a4c0012345678';

// The header over the list of an address, with this many transactions
function renderHeader(query, total) {
  const filters = readFilters(new URLSearchParams(query));
  const list = { filters, shown: filters, changing: false, loading: false, error: '', meta: { total }, change: vi.fn() };
  render(<TransactionsHeader list={list} onImport={vi.fn()} onAdd={vi.fn()} />);
}

// The line under the title
const line = () => screen.getByRole('heading', { name: 'Transactions' }).nextElementSibling;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-10-29T05:00:00.000Z'), toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('TransactionsHeader', () => {
  it.each([
    ['the whole month', '', 42, 'October 2026 · 42 transactions'],
    ['one transaction', '', 1, 'October 2026 · 1 transaction'],
    ['a sort: everything is still there', 'sort=amount', 42, 'October 2026 · 42 transactions'],
    // The month has more than these, so they are not called its transactions
    ['a search', 'q=coffee', 3, 'October 2026 · 3 results'],
    ['a filter', `category=${ID}`, 1, 'October 2026 · 1 result'],
    ['a tag', 'tag=work', 0, 'October 2026 · 0 results'],
    ['a range of days', 'from=2026-10-01&to=2026-10-05', 7, '1 Oct 2026 – 5 Oct 2026 · 7 transactions'],
    ['one day, said once', 'from=2026-10-05&to=2026-10-05', 2, '5 Oct 2026 · 2 transactions'],
    ['a search in a range', 'from=2026-10-05&q=coffee', 2, 'From 5 Oct 2026 · 2 results'],
    ['the days until one', 'to=2026-10-05', 2, 'Until 5 Oct 2026 · 2 transactions'],
  ])('says what is on screen: %s', (_what, query, total, text) => {
    renderHeader(query, total);
    expect(line()).toHaveTextContent(text);
  });
});
