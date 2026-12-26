import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitForElementToBeRemoved } from '@testing-library/react';
import TransactionsPage from './TransactionsPage.tsx';
import { getCategories } from '../api/categories.ts';
import { getTransactions } from '../api/transactions.ts';
import { getWallets } from '../api/wallets.ts';

vi.mock('../api/transactions.ts', () => ({ getTransactions: vi.fn() }));
vi.mock('../api/categories.ts', () => ({ getCategories: vi.fn() }));
vi.mock('../api/wallets.ts', () => ({ getWallets: vi.fn() }));
// The same object every time, like the real one: a new one would be a reason to draw the rows
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => toast }));
vi.mock('./transactions/TransactionDialogs.tsx', () => ({ default: () => null }));

// Every row calls this hook each time React draws it, so the stand-in can count
const drawn = vi.hoisted(() => ({ rows: 0 }));
vi.mock('../hooks/useJustAdded.ts', () => ({
  useJustAdded: () => {
    drawn.rows += 1;
    return false;
  },
}));

const FOOD = { _id: 'c1', name: 'Food', type: 'expense', color: '#F07D62', icon: 'utensils' };
const CASH = { _id: 'w1', name: 'Cash', type: 'cash', color: '#3FB27F', archived: false, isDefault: true };
const ROWS = Array.from({ length: 20 }, (_, index) => ({
  _id: `t${index}`,
  type: 'expense',
  amount: 1000 * (index + 1),
  date: '2026-10-01T05:00:00.000Z',
  note: `Lunch ${index}`,
  tags: [],
  category: FOOD,
  wallet: CASH,
}));

async function openPage() {
  render(
    <MemoryRouter>
      <TransactionsPage />
    </MemoryRouter>
  );
  await screen.findByRole('button', { name: 'Open details of Lunch 19' });
  expect(drawn.rows).toBeGreaterThanOrEqual(ROWS.length);
  drawn.rows = 0;
}

beforeEach(() => {
  drawn.rows = 0;
  getCategories.mockReset();
  getTransactions.mockResolvedValue({ items: ROWS, meta: { page: 1, limit: 20, total: 60, totalPages: 3 } });
  getCategories.mockResolvedValue([FOOD]);
  getWallets.mockResolvedValue([CASH]);
});

// What makes a long list feel slow is drawing rows that did not change. The number of drawn rows can be counted; how long
// it takes depends on the computer (npm run perf).
describe('TransactionsPage draws only what changed', () => {
  it('a key in the search box draws no row', async () => {
    await openPage();
    const box = screen.getByRole('searchbox', { name: /Search/ });
    for (const value of ['c', 'co', 'cof']) fireEvent.change(box, { target: { value } });

    expect(box).toHaveValue('cof');
    expect(drawn.rows).toBe(0);
  });

  it('ticking a row draws that row only', async () => {
    await openPage();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Lunch 7' }));

    expect(screen.getByText('1 selected')).toBeInTheDocument();
    expect(drawn.rows).toBe(1);
  });

  // Without a layout the page is wide: the details stand beside the list
  it('opening a transaction draws the row that was open and the one that is now', async () => {
    await openPage();
    fireEvent.click(screen.getByRole('button', { name: 'Open details of Lunch 7' }));

    expect(drawn.rows).toBe(2);
  });
});

describe('TransactionsPage filters', () => {
  it('says that the categories could not be read, and asks for them again', async () => {
    getCategories.mockRejectedValueOnce({});
    await openPage();
    expect(await screen.findByText('Categories could not be loaded.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitForElementToBeRemoved(() => screen.queryByText('Categories could not be loaded.'));
    expect(getCategories).toHaveBeenCalledTimes(2);
  });
});
