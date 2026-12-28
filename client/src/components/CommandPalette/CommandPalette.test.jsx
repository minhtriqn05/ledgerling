import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import CommandPalette from './CommandPalette.tsx';
import i18n from '../../i18n/index.ts';
import { getCategories } from '../../api/categories.ts';
import { getDebts } from '../../api/debts.ts';
import { createTransaction, getTransactions } from '../../api/transactions.ts';
import { updatePreferences } from '../../api/users.ts';
import { getWallets } from '../../api/wallets.ts';
import { ThemeProvider } from '../../context/ThemeContext.tsx';
import { queryClient } from '../../data/queryClient.ts';
import { KEPT, signIn, signOut } from '../../test/signedIn.js';

const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));

vi.mock('../../api/categories.ts', () => ({ getCategories: vi.fn() }));
vi.mock('../../api/debts.ts', () => ({ getDebts: vi.fn() }));
vi.mock('../../api/wallets.ts', () => ({ getWallets: vi.fn() }));
vi.mock('../../api/transactions.ts', () => ({ getTransactions: vi.fn(), createTransaction: vi.fn() }));
vi.mock('../../api/users.ts', () => ({ updatePreferences: vi.fn(async () => ({})) }));
vi.mock('../../api/client.ts', () => ({ getErrorMessage: () => 'failed' }));
vi.mock('../../context/AuthContext.tsx', () => ({ useAuth: () => ({ user: { role: 'user' }, updateUser: vi.fn() }) }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));

const onClose = vi.fn();
const onEntry = vi.fn();
const onDetails = vi.fn();

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{`${pathname}${search}`}</p>;
}

function renderPalette() {
  render(
    <MemoryRouter>
      <ThemeProvider>
        <CommandPalette onClose={onClose} onEntry={onEntry} onDetails={onDetails} />
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const input = () => screen.getByTestId('command-input');
const options = () => screen.getAllByRole('option').map((option) => option.textContent);
const selected = () => screen.getByRole('option', { selected: true });
const lunch = { _id: 'l1', note: 'Lunch', type: 'expense', amount: 45000, date: '2026-12-10T05:00:00.000Z', category: { name: 'Food' }, wallet: { name: 'Pocket' } };

afterEach(signOut);
beforeEach(() => {
  localStorage.clear();
  signIn();
  onClose.mockReset();
  onEntry.mockReset();
  onDetails.mockReset();
  updatePreferences.mockClear();
  getTransactions.mockReset();
  getTransactions.mockResolvedValue({ items: [], meta: {} });
  createTransaction.mockReset();
  queryClient.clear();
  getCategories.mockResolvedValue([
    { _id: 'food', name: 'Food', type: 'expense', color: '#F07D62', icon: '🍜' },
    { _id: 'lend', name: 'Lend', type: 'debt', color: '#4A9FE3', icon: null },
  ]);
  getWallets.mockResolvedValue([{ _id: 'cash', name: 'Pocket', balance: 500000, available: 500000, isDefault: true }]);
  getDebts.mockResolvedValue([
    { _id: 'd1', person: 'Chị Hoa', kind: 'lend', remaining: 2000000, status: 'open' },
    { _id: 'd2', person: 'Anh Nam', kind: 'borrow', remaining: 0, status: 'settled' },
  ]);
});
afterEach(() => i18n.changeLanguage('en'));

describe('CommandPalette', () => {
  it('offers what is written down most and the latest transactions, with the first row highlighted', async () => {
    getTransactions.mockResolvedValue({ items: [lunch], meta: {} });
    renderPalette();

    expect(options()).toEqual(['Write an expense', 'Write an income', 'Set money aside']);
    expect(selected()).toHaveTextContent('Write an expense');
    expect(input()).toHaveAttribute('aria-activedescendant', selected().id);

    const row = await screen.findByRole('option', { name: /^Lunch/ });
    expect(row).toHaveTextContent('LunchFood · Pocket−45,000 ₫');
    await userEvent.click(row);
    expect(onDetails).toHaveBeenCalledWith(lunch);
  });

  it('finds every page and every command by its name', async () => {
    renderPalette();
    for (const name of ['Dashboard', 'Budgets', 'Toggle theme', 'Change language', 'Pay back a debt', 'Lend money']) {
      await userEvent.clear(input());
      await userEvent.type(input(), name);
      expect(screen.getByRole('option', { name })).toBeInTheDocument();
    }
    await userEvent.clear(input());
    await userEvent.type(input(), 'devices');
    await userEvent.click(screen.getByRole('option', { name: /Password and devices/ }));
    expect(screen.getByTestId('where')).toHaveTextContent('/settings/security');
  });

  it('narrows the list while typing, and Enter jumps to the page', async () => {
    const user = userEvent.setup();
    renderPalette();

    await user.type(input(), 'budg');
    expect(options()).toEqual(['Budgets']);

    await user.keyboard('{Enter}');
    expect(screen.getByTestId('where')).toHaveTextContent('/budgets');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('leaves Enter to an input method that is still choosing a word', () => {
    renderPalette();
    fireEvent.keyDown(input(), { key: 'Enter', isComposing: true });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows a group and a row once when the matches of two groups alternate, and the arrows follow the screen', async () => {
    const user = userEvent.setup();
    renderPalette();
    await user.type(input(), 't');
    const groups = screen.getAllByRole('group').map((group) => group.getAttribute('aria-labelledby'));
    expect(groups.length).toBeGreaterThan(1);
    expect(new Set(groups).size).toBe(groups.length);
    expect(options()).toContain('Toggle theme');
    const seen = [selected().textContent];
    for (let i = 1; i < options().length; i += 1) {
      await user.keyboard('{ArrowDown}');
      seen.push(selected().textContent);
    }
    expect(seen).toEqual(options());

    // One more letter: no row of the longer list stays behind
    await user.type(input(), 'o');
    expect(options()).toEqual([...new Set(options())]);
    expect(options()).not.toContain('Budgets');
  });

  it('moves with the arrows and goes around at the ends', async () => {
    const user = userEvent.setup();
    renderPalette();
    input().focus();

    await user.keyboard('{ArrowDown}');
    expect(selected()).toHaveTextContent('Write an income');
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(selected()).toHaveTextContent('Set money aside');
  });

  it('opens the entry sheet for a kind, and turns the theme around', async () => {
    localStorage.setItem('ledgerling.theme', 'light');
    const user = userEvent.setup();
    renderPalette();

    await user.click(screen.getByRole('option', { name: 'Set money aside' }));
    expect(onEntry).toHaveBeenCalledExactlyOnceWith({ kind: 'deposit' });

    await user.type(input(), 'theme');
    await user.click(screen.getByRole('option', { name: 'Toggle theme' }));
    expect(updatePreferences).toHaveBeenCalledWith({ theme: 'dark' });
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('Change language turns the list into the languages, Escape goes back', async () => {
    const user = userEvent.setup();
    renderPalette();

    await user.type(input(), 'language');
    await user.click(screen.getByRole('option', { name: 'Change language' }));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getAllByRole('option')).toHaveLength(8);
    expect(screen.queryByRole('option', { name: 'Write an expense' })).not.toBeInTheDocument();

    input().focus();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('option', { name: 'Write an expense' })).toBeInTheDocument();
  });

  it('changes the language from that list', async () => {
    const user = userEvent.setup();
    renderPalette();
    await user.type(input(), 'language');
    await user.click(screen.getByRole('option', { name: 'Change language' }));

    await user.click(screen.getByRole('option', { name: 'Deutsch' }));
    expect(i18n.resolvedLanguage).toBe('de');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('finds transactions by their note, and opens the details of one', async () => {
    const user = userEvent.setup();
    getTransactions.mockResolvedValue({
      items: [{ _id: 't1', note: 'Coffee beans', type: 'expense', amount: 90000, date: '2026-10-14T05:00:00.000Z', category: { name: 'Food' } }],
      meta: {},
    });
    renderPalette();

    await user.type(input(), 'coffee');

    const row = await screen.findByRole('option', { name: /Coffee beans/ });
    expect(getTransactions).toHaveBeenCalledWith({ q: 'coffee', from: '2000-01-01', limit: 8 });
    expect(row).toHaveTextContent('14 Oct 2026');

    await user.click(row);
    expect(onDetails).toHaveBeenCalledWith(expect.objectContaining({ _id: 't1' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('names a debt transaction without a note by its category and person, and signs the amount by the way its money goes', async () => {
    const user = userEvent.setup();
    const debtTransaction = (debtKind, category, person) => ({
      _id: debtKind,
      note: '',
      type: 'debt',
      debtKind,
      amount: 2000000,
      date: '2026-12-10T05:00:00.000Z',
      category: { name: category },
      debt: { _id: `debt-${debtKind}`, person },
    });
    getTransactions.mockResolvedValue({
      items: [
        debtTransaction('borrow', 'Borrow', 'Anh Nam'),
        debtTransaction('repay', 'Repay debt', 'Anh Nam'),
        debtTransaction('lend', 'Lend', 'Chị Hoa'),
        debtTransaction('collect', 'Collect debt', 'Chị Hoa'),
      ],
      meta: {},
    });
    renderPalette();

    await user.type(input(), 'motorbike');

    // Money that comes into the wallet has a plus, money that leaves it a minus
    expect(await screen.findByRole('option', { name: /^Borrow · Anh Nam/ })).toHaveTextContent('10 Dec 2026+2,000,000 ₫');
    expect(screen.getByRole('option', { name: /^Repay debt · Anh Nam/ })).toHaveTextContent('10 Dec 2026−2,000,000 ₫');
    expect(screen.getByRole('option', { name: /^Lend · Chị Hoa/ })).toHaveTextContent('10 Dec 2026−2,000,000 ₫');
    expect(screen.getByRole('option', { name: /^Collect debt · Chị Hoa/ })).toHaveTextContent('10 Dec 2026+2,000,000 ₫');
  });

  it('names a savings line without a note by the Savings label, in the language of the app', async () => {
    const user = userEvent.setup();
    // The hidden savings category of an account that was made in Vietnamese
    const saving = {
      _id: 's1',
      note: '',
      type: 'expense',
      amount: 500000,
      date: '2026-12-10T05:00:00.000Z',
      category: { name: 'Tiết kiệm' },
      goal: { _id: 'g1', name: 'Macbook' },
    };
    // The second one took money back from the goal
    getTransactions.mockResolvedValue({ items: [saving, { ...saving, _id: 's2', amount: -200000 }], meta: {} });
    renderPalette();

    await user.type(input(), 'macbook');
    const rows = await screen.findAllByRole('option', { name: /^Savings/ });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('10 Dec 2026−500,000 ₫');
    expect(rows[1]).toHaveTextContent('10 Dec 2026+200,000 ₫');

    await act(() => i18n.changeLanguage('de'));
    expect(screen.getAllByRole('option', { name: /^Sparen/ })).toHaveLength(2);
  });

  it('finds categories, wallets and people, and opens what belongs to them', async () => {
    const user = userEvent.setup();
    renderPalette();

    await user.type(input(), 'pocket');
    const wallet = await screen.findByRole('option', { name: /^Pocket/ });
    expect(wallet).toHaveTextContent('500,000 ₫');
    await user.click(wallet);
    expect(screen.getByTestId('where')).toHaveTextContent('/transactions?wallet=cash');

    await user.clear(input());
    await user.type(input(), 'food');
    await user.click(await screen.findByRole('option', { name: 'Food' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/transactions?category=food');

    await user.clear(input());
    await user.type(input(), 'hoa');
    await user.click(await screen.findByRole('option', { name: /^Chị Hoa/ }));
    expect(screen.getByTestId('where').textContent).toBe('/debts');

    // Also a debt that is paid back: it stands on the same page
    await user.clear(input());
    await user.type(input(), 'nam');
    await user.click(await screen.findByRole('option', { name: /^Anh Nam/ }));
    expect(screen.getByTestId('where').textContent).toBe('/debts');
  });

  it('asks only for the latest transactions until somebody types', () => {
    renderPalette();
    expect(getCategories).not.toHaveBeenCalled();
    expect(getDebts).not.toHaveBeenCalled();
    expect(getTransactions).toHaveBeenCalledOnce();
  });

  it('adds "coffee 35k" with one press', async () => {
    const user = userEvent.setup();
    // The answer is the whole transaction: it takes the place of the one that waited in the lists
    createTransaction.mockImplementation(async (body) => ({ ...body, _id: 'new', type: 'expense', date: '2026-10-28T05:00:00.000Z', category: { _id: 'food', name: 'Food' } }));
    renderPalette();

    await user.type(input(), 'coffee 35k');
    const row = await screen.findByRole('option', { name: /Add “coffee”/ });
    await waitFor(() => expect(row).toHaveTextContent('35,000 ₫ · Food'));
    expect(row).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Enter}');

    expect(createTransaction).toHaveBeenCalledTimes(1);
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'food', walletId: 'cash', amount: 35000, note: 'coffee' }), KEPT);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Transaction added'));
    expect(onEntry).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('asks for the category in the entry sheet when the words name none', async () => {
    const user = userEvent.setup();
    renderPalette();

    await user.type(input(), 'zebra 35k');
    const row = await screen.findByRole('option', { name: /Add “zebra”/ });
    expect(row).toHaveTextContent('35,000 ₫ · then the category');
    await user.click(row);
    expect(createTransaction).not.toHaveBeenCalled();
    expect(onEntry).toHaveBeenCalledWith({ line: 'zebra 35k' });
  });

  it('works out a sum, and puts it into the entry sheet', async () => {
    const user = userEvent.setup();
    renderPalette();

    await user.type(input(), '350000/3');
    await user.click(screen.getByRole('option', { name: /350000\/3 = 116,667\s₫/ }));
    expect(onEntry).toHaveBeenCalledWith({ line: '116667' });
  });

  it('does not search for one letter, and waits for the typing to stop', async () => {
    const user = userEvent.setup();
    renderPalette();
    const searches = () => getTransactions.mock.calls.map(([params]) => params.q).filter(Boolean);

    await user.type(input(), 'c');
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(searches()).toEqual([]);

    await user.type(input(), 'of');
    await waitFor(() => expect(searches()).toEqual(['cof']));
  });

  it('says so when nothing is found, and when the search failed', async () => {
    const user = userEvent.setup();
    renderPalette();

    await user.type(input(), 'zzzz');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Nothing found'));

    getTransactions.mockRejectedValue(new Error('offline'));
    await user.type(input(), 'y');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('could not be searched'));
  });
});
