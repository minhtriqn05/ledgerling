import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import DebtsPage from './DebtsPage.jsx';
import { getDebts } from '../api/debts.js';
import { getWallets } from '../api/wallets.js';
import { getCategories } from '../api/categories.js';
import { markChanged } from '../data/changes.js';

vi.mock('../api/debts.js', () => ({ getDebts: vi.fn() }));
vi.mock('../api/wallets.js', () => ({ getWallets: vi.fn() }));
vi.mock('../api/categories.js', () => ({ getCategories: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../context/ToastContext.jsx', () => ({ useToast: () => toast }));
// The answer to a write says what changed (api/client.js), before the dialog hears of it
const DEBT_CHANGED = ['debts', 'transactions'];
function afterWrite(done) {
  markChanged(DEBT_CHANGED);
  done();
}

// The dialogs have their own tests: here each one says what it was opened with, and its first button is done at once
vi.mock('./debts/DebtFormDialog.jsx', () => ({
  default: ({ debt, kind, wallets, categories, onSaved, onClose }) => (
    <div role="dialog" aria-label={debt ? `Edit ${debt.person}` : `New debt: ${kind}`}>
      <p>Accounts: {wallets.map((wallet) => wallet.name).join(', ') || 'none'}</p>
      <p>Categories: {categories.map((category) => category.name).join(', ') || 'none'}</p>
      <button onClick={() => afterWrite(() => onSaved({}))}>Save the form</button>
      <button onClick={onClose}>Close the form</button>
    </div>
  ),
}));
vi.mock('./debts/PaymentDialog.jsx', () => ({
  default: ({ debt, wallets, categories, onSaved }) => (
    <div role="dialog" aria-label={`Payment for ${debt.person}`}>
      <p>Accounts: {wallets.map((wallet) => wallet.name).join(', ')}</p>
      <p>Categories: {categories.map((category) => category.name).join(', ')}</p>
      <button onClick={() => afterWrite(onSaved)}>Save the payment</button>
    </div>
  ),
}));
vi.mock('./debts/DebtHistoryDialog.jsx', () => ({
  default: ({ debt, onClose }) => (
    <div role="dialog" aria-label={`History of ${debt.person}`}>
      <button onClick={() => afterWrite(() => {})}>Delete a payment</button>
      <button onClick={onClose}>Close the history</button>
    </div>
  ),
}));
vi.mock('./debts/DeleteDebtDialog.jsx', () => ({
  default: ({ debt, onDeleted }) => (
    <div role="dialog" aria-label={`Delete ${debt.person}`}>
      <button onClick={() => afterWrite(() => onDeleted(debt))}>Confirm the delete</button>
    </div>
  ),
}));

// Debts as GET /api/debts returns them. No due dates: the days left on the cards must not depend on today.
function makeDebt(id, overrides) {
  return {
    _id: id,
    kind: 'borrow',
    dueDate: null,
    principal: 5000000,
    paid: 0,
    remaining: 5000000,
    status: 'open',
    date: '2026-12-01T05:00:00.000Z',
    wallet: { _id: 'w1', name: 'Cash' },
    note: '',
    payments: 0,
    ...overrides,
  };
}
const NAM = makeDebt('d1', { person: 'Anh Nam', paid: 2000000, remaining: 3000000, payments: 1 });
const TUAN = makeDebt('d2', { person: 'Anh Tuấn', principal: 500000, remaining: 500000 });
const HOA = makeDebt('d3', { kind: 'lend', person: 'Chị Hoa', principal: 1200000, remaining: 1200000 });
const LAN = makeDebt('d4', { kind: 'lend', person: 'Cô Lan', principal: 800000, paid: 800000, remaining: 0, status: 'settled', payments: 2 });

const CASH = { _id: 'w1', name: 'Cash' };
const BORROW = { _id: 'c1', name: 'Borrow', type: 'debt', debtKind: 'borrow', system: true };

// Shows the address, to see what the page keeps in it
function Address() {
  const { pathname, search } = useLocation();
  return <p data-testid="address">{pathname + search}</p>;
}

function renderPage(address = '/debts') {
  render(
    <MemoryRouter initialEntries={[address]}>
      <DebtsPage />
      <Address />
    </MemoryRouter>
  );
}

// Renders the page and waits for its cards
async function openPage(debts, address) {
  getDebts.mockResolvedValueOnce(debts);
  renderPage(address);
  await waitFor(() => expect(screen.queryByText('Loading debts…')).not.toBeInTheDocument());
}

// The people of the cards on screen, in order
const people = () => screen.queryAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
// The buttons of one card
const card = (person) => within(screen.getByRole('heading', { name: person }).closest('li'));
const click = async (name) => userEvent.click(await screen.findByRole('button', { name }));
const dialog = (name) => screen.findByRole('dialog', { name });

beforeEach(() => {
  vi.resetAllMocks();
  getWallets.mockResolvedValue([CASH]);
  getCategories.mockResolvedValue([BORROW]);
});

describe('DebtsPage', () => {
  it('says that the debts are loading, and waits for them before a new one can be made', () => {
    getDebts.mockReturnValue(new Promise(() => {}));
    renderPage();

    expect(screen.getByRole('heading', { name: 'Debts', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading debts…');
    expect(screen.getByRole('button', { name: 'Borrow' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lend' })).toBeDisabled();
    // Neither "0 ₫" nor "No debts yet" while nobody knows
    expect(screen.getByText('Still to pay')).toBeInTheDocument();
    expect(screen.getByTestId('debts-payable')).toHaveTextContent(/^$/);
    expect(screen.getByTestId('debts-receivable')).toHaveTextContent(/^$/);
    expect(screen.getByRole('button', { name: 'Open' })).toBeInTheDocument();
    expect(screen.queryByText('No debts yet')).not.toBeInTheDocument();
  });

  it('explains the page while there are no debts, and offers to record the first one', async () => {
    getDebts.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'No debts yet' })).toBeInTheDocument();
    expect(screen.getByText('Write down the money you lend or borrow and every payment, and see what is left.')).toBeInTheDocument();
    expect(screen.getByTestId('debts-payable')).toHaveTextContent(/^0 ₫$/);
    expect(screen.getByTestId('debts-receivable')).toHaveTextContent(/^0 ₫$/);
    // There is nothing to filter
    expect(screen.queryByRole('group', { name: 'Show' })).not.toBeInTheDocument();

    // The first "Borrow" is at the top of the page, the second one under the text
    const buttons = screen.getAllByRole('button', { name: 'Borrow' });
    expect(buttons).toHaveLength(2);
    await userEvent.click(buttons[1]);
    expect(await dialog('New debt: borrow')).toBeInTheDocument();
  });

  it('adds up what is left of the borrowed debts and of the lent ones, each on its own', async () => {
    await openPage([NAM, TUAN, HOA, LAN]);

    const totals = within(screen.getByRole('region', { name: 'Debts' }));
    expect(totals.getByText('Still to pay')).toBeInTheDocument();
    expect(totals.getByTestId('debts-payable')).toHaveTextContent(/^3,500,000 ₫$/);
    expect(totals.getByText('Still to collect')).toBeInTheDocument();
    expect(totals.getByTestId('debts-receivable')).toHaveTextContent(/^1,200,000 ₫$/);
  });

  it('keeps the totals of every open debt whatever the filter shows', async () => {
    await openPage([NAM, LAN], '/debts?show=settled');

    expect(people()).toEqual(['Cô Lan']);
    expect(screen.getByTestId('debts-payable')).toHaveTextContent(/^3,000,000 ₫$/);
  });

  describe('filter', () => {
    it('starts with the open debts, and shows the settled ones or all of them on demand', async () => {
      await openPage([NAM, TUAN, HOA, LAN]);

      expect(people()).toEqual(['Anh Nam', 'Anh Tuấn', 'Chị Hoa']);
      const filter = within(screen.getByRole('group', { name: 'Show' }));
      expect(filter.getAllByRole('button').map((button) => button.textContent)).toEqual(['Open · 3', 'Settled · 1', 'All · 4']);
      expect(filter.getByRole('button', { name: 'Open · 3' })).toHaveAttribute('aria-pressed', 'true');

      await click('Settled · 1');
      expect(people()).toEqual(['Cô Lan']);
      expect(filter.getByRole('button', { name: 'Settled · 1' })).toHaveAttribute('aria-pressed', 'true');
      expect(filter.getByRole('button', { name: 'Open · 3' })).toHaveAttribute('aria-pressed', 'false');

      await click('All · 4');
      expect(people()).toEqual(['Anh Nam', 'Anh Tuấn', 'Chị Hoa', 'Cô Lan']);
    });

    it('is kept in the address, so a link or a reload shows the same list', async () => {
      await openPage([NAM, LAN]);
      expect(screen.getByTestId('address')).toHaveTextContent(/^\/debts$/);

      await click('Settled · 1');
      expect(screen.getByTestId('address')).toHaveTextContent('/debts?show=settled');

      // The usual list needs nothing in the address
      await click('Open · 1');
      expect(screen.getByTestId('address')).toHaveTextContent(/^\/debts$/);
    });

    it.each([
      ['settled', ['Cô Lan']],
      ['all', ['Anh Nam', 'Cô Lan']],
      // Something the page does not know: the usual list
      ['late', ['Anh Nam']],
    ])('follows a link with ?show=%s', async (value, expected) => {
      await openPage([NAM, LAN], `/debts?show=${value}`);

      expect(people()).toEqual(expected);
    });

    it('says that everything is paid back when no debt is open', async () => {
      await openPage([LAN]);

      expect(screen.getByText('No open debts: everything is paid back.')).toBeInTheDocument();
      expect(people()).toEqual([]);
    });

    it('says that no debt is settled yet', async () => {
      await openPage([NAM]);
      await click('Settled · 0');

      expect(screen.getByText('No settled debts yet.')).toBeInTheDocument();
      expect(people()).toEqual([]);
    });
  });

  describe('dialogs', () => {
    it.each([
      ['Borrow', 'borrow'],
      ['Lend', 'lend'],
    ])('opens the form of a new debt with the button "%s", with the accounts and categories of the user', async (button, kind) => {
      await openPage([NAM]);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      await click(button);

      const form = within(await dialog(`New debt: ${kind}`));
      expect(form.getByText('Accounts: Cash')).toBeInTheDocument();
      expect(form.getByText('Categories: Borrow')).toBeInTheDocument();
    });

    it('shows a new debt after it was saved, and asks for the wallet balances again', async () => {
      await openPage([NAM]);
      getDebts.mockResolvedValue([NAM, HOA]);

      await click('Lend');
      await click('Save the form');

      expect(toast.success).toHaveBeenCalledWith('Debt added');
      expect(await screen.findByRole('heading', { name: 'Chị Hoa' })).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByTestId('debts-receivable')).toHaveTextContent(/^1,200,000 ₫$/);
      expect(getWallets).toHaveBeenCalledTimes(2);
    });

    it('edits the debt of a card', async () => {
      await openPage([NAM, HOA]);
      getDebts.mockResolvedValue([{ ...NAM, person: 'Anh Nam (Huế)' }, HOA]);

      await click('Edit Anh Nam');
      expect(await dialog('Edit Anh Nam')).toBeInTheDocument();
      await click('Save the form');

      expect(toast.success).toHaveBeenCalledWith('Debt updated');
      expect(await screen.findByRole('heading', { name: 'Anh Nam (Huế)' })).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('pays back a borrowed debt: once nothing is left it leaves the open ones', async () => {
      await openPage([NAM, TUAN]);
      getDebts.mockResolvedValue([NAM, { ...TUAN, paid: 500000, remaining: 0, status: 'settled' }]);

      await userEvent.click(card('Anh Tuấn').getByRole('button', { name: 'Pay back' }));
      const payment = within(await dialog('Payment for Anh Tuấn'));
      expect(payment.getByText('Accounts: Cash')).toBeInTheDocument();
      expect(payment.getByText('Categories: Borrow')).toBeInTheDocument();
      await click('Save the payment');

      expect(toast.success).toHaveBeenCalledWith('Payment saved');
      await waitFor(() => expect(people()).toEqual(['Anh Nam']));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Settled · 1' })).toBeInTheDocument();
      expect(screen.getByTestId('debts-payable')).toHaveTextContent(/^3,000,000 ₫$/);
      expect(getWallets).toHaveBeenCalledTimes(2);
    });

    it('collects a lent debt, with its own message', async () => {
      await openPage([NAM, HOA]);
      getDebts.mockResolvedValue([NAM, { ...HOA, paid: 200000, remaining: 1000000 }]);

      await userEvent.click(card('Chị Hoa').getByRole('button', { name: 'Collect' }));
      expect(await dialog('Payment for Chị Hoa')).toBeInTheDocument();
      await click('Save the payment');

      expect(toast.success).toHaveBeenCalledWith('Money collected');
      await waitFor(() => expect(screen.getByTestId('debts-receivable')).toHaveTextContent(/^1,000,000 ₫$/));
    });

    it('keeps the history open while a payment is deleted there, and changes the numbers behind it', async () => {
      await openPage([NAM]);
      getDebts.mockResolvedValue([{ ...NAM, paid: 0, remaining: 5000000 }]);

      await click('History of Anh Nam');
      await click('Delete a payment');

      await waitFor(() => expect(screen.getByTestId('debts-payable')).toHaveTextContent(/^5,000,000 ₫$/));
      expect(getWallets).toHaveBeenCalledTimes(2);
      expect(screen.getByRole('dialog', { name: 'History of Anh Nam' })).toBeInTheDocument();

      await click('Close the history');
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('takes a deleted debt off the page', async () => {
      await openPage([NAM, HOA]);
      getDebts.mockResolvedValue([HOA]);

      await click('Delete Anh Nam');
      // Nothing happens before the question of the dialog is answered
      expect(people()).toEqual(['Anh Nam', 'Chị Hoa']);
      await click('Confirm the delete');

      expect(toast.success).toHaveBeenCalledWith('Debt deleted');
      await waitFor(() => expect(people()).toEqual(['Chị Hoa']));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(getWallets).toHaveBeenCalledTimes(2);
    });

    it('closes a dialog that was cancelled without a message or a new request', async () => {
      await openPage([NAM]);

      await click('Borrow');
      await click('Close the form');

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(toast.success).not.toHaveBeenCalled();
      expect(getDebts).toHaveBeenCalledTimes(1);
    });
  });

  it('says why the debts could not be loaded, and tries again', async () => {
    getDebts.mockRejectedValueOnce(new Error('no network')).mockResolvedValue([NAM]);
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server. Please try again.');
    expect(screen.getByRole('button', { name: 'Borrow' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lend' })).toBeDisabled();
    expect(screen.queryByText('Still to pay')).not.toBeInTheDocument();
    expect(screen.queryByText('No debts yet')).not.toBeInTheDocument();

    await click('Try again');

    expect(await screen.findByRole('heading', { name: 'Anh Nam' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Borrow' })).toBeEnabled();
  });

  it('still shows the debts when the accounts and the categories could not be loaded', async () => {
    getWallets.mockRejectedValue(new Error('no network'));
    getCategories.mockRejectedValue(new Error('no network'));
    await openPage([NAM]);

    expect(people()).toEqual(['Anh Nam']);
    // The API then uses the default account and the default category
    await click('Borrow');
    expect(await screen.findByText('Accounts: none')).toBeInTheDocument();
    expect(screen.getByText('Categories: none')).toBeInTheDocument();
  });

  describe('live refresh', () => {
    it('shows a change made on another device in place, without closing the open dialog', async () => {
      await openPage([NAM]);
      let answerRefresh;
      getDebts.mockReturnValueOnce(new Promise((resolve) => (answerRefresh = resolve)));
      await click('Borrow');

      // A payment on the phone: the debts and the wallet balances are asked for again
      act(() => void markChanged(DEBT_CHANGED));
      expect(getDebts).toHaveBeenCalledTimes(2);
      expect(getWallets).toHaveBeenCalledTimes(2);
      // The cards stay on screen until the answer is here
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(people()).toEqual(['Anh Nam']);

      await act(async () => answerRefresh([{ ...NAM, paid: 2500000, remaining: 2500000 }, TUAN]));
      expect(people()).toEqual(['Anh Nam', 'Anh Tuấn']);
      expect(screen.getByTestId('debts-payable')).toHaveTextContent(/^3,000,000 ₫$/);
      expect(screen.getByRole('dialog', { name: 'New debt: borrow' })).toBeInTheDocument();
    });

    it('keeps the debts on screen when the refresh fails', async () => {
      await openPage([NAM]);
      getDebts.mockRejectedValue(new Error('no network'));

      await act(async () => void markChanged(DEBT_CHANGED));

      expect(getDebts).toHaveBeenCalledTimes(2);
      expect(people()).toEqual(['Anh Nam']);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('gives an open form the category that was made on another device', async () => {
      await openPage([NAM]);
      await click('Borrow');
      expect(await screen.findByText('Categories: Borrow')).toBeInTheDocument();
      getCategories.mockResolvedValue([{ ...BORROW, _id: 'c2', name: 'Bank loan', system: false }, BORROW]);

      act(() => void markChanged(['categories']));

      expect(await screen.findByText('Categories: Bank loan, Borrow')).toBeInTheDocument();
    });
  });
});
