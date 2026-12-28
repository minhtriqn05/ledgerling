import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DebtsPage from './DebtsPage.tsx';
import { getDebts } from '../api/debts.ts';
import { markChanged } from '../data/changes.ts';
import { renderInApp } from '../test/inApp.jsx';

vi.mock('../api/debts.ts', () => ({ getDebts: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => toast }));
// The answer to a write says what changed (api/client.ts), before the dialog hears of it
const DEBT_CHANGED = ['debts', 'transactions'];
function afterWrite(done) {
  markChanged(DEBT_CHANGED);
  done();
}

// The dialogs have their own tests: here each one says what it was opened with, and its first button is done at once
vi.mock('./debts/DebtFormDialog.tsx', () => ({
  default: ({ debt, onSaved, onClose }) => (
    <div role="dialog" aria-label={`Edit ${debt.person}`}>
      <button onClick={() => afterWrite(() => onSaved({}))}>Save the form</button>
      <button onClick={onClose}>Close the form</button>
    </div>
  ),
}));
vi.mock('./debts/DebtHistoryDialog.tsx', () => ({
  default: ({ debt, onEdit, onDelete, onClose }) => (
    <div role="dialog" aria-label={`History of ${debt.person}`}>
      <button onClick={() => afterWrite(() => {})}>Delete a payment</button>
      <button onClick={onEdit}>Go to the form</button>
      <button onClick={onDelete}>Delete it all</button>
      <button onClick={onClose}>Close the history</button>
    </div>
  ),
}));
vi.mock('./debts/DeleteDebtDialog.tsx', () => ({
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


// Renders the page and waits for its cards
async function openPage(debts) {
  getDebts.mockResolvedValueOnce(debts);
  const app = renderInApp(<DebtsPage />, '/debts');
  await waitFor(() => expect(screen.queryByText('Loading debts…')).not.toBeInTheDocument());
  return app;
}

const column = (name) => within(screen.getByRole('region', { name }));
// The people of the cards of a column, in order
const people = (name) => column(name).queryAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
const settled = () => screen.queryAllByTestId('settled-debt').map((row) => row.querySelector('b').textContent);
const click = async (name) => userEvent.click(await screen.findByRole('button', { name }));
const dialog = (name) => screen.findByRole('dialog', { name });

beforeEach(() => vi.resetAllMocks());

describe('DebtsPage', () => {
  it('says that the debts are loading, and waits for them before a new one can be made', () => {
    getDebts.mockReturnValue(new Promise(() => {}));
    renderInApp(<DebtsPage />, '/debts');

    expect(screen.getByRole('heading', { name: 'Debts', level: 1 })).toBeInTheDocument();
    expect(screen.getAllByText('Loading debts…')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Borrow' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lend' })).toBeDisabled();
    // Neither "0 ₫" nor "You owe nobody" while nobody knows
    expect(screen.queryByTestId('debts-payable')).not.toBeInTheDocument();
    expect(screen.queryByTestId('debts-receivable')).not.toBeInTheDocument();
    expect(screen.queryByText('You owe nobody')).not.toBeInTheDocument();
  });

  it('says on both sides that there is nothing, and offers to write the first one down', async () => {
    const { lent } = await openPage([]);

    expect(column('You owe').getByText('You owe nobody')).toBeInTheDocument();
    expect(column('Owed to you').getByText('Nobody owes you')).toBeInTheDocument();
    expect(screen.getByTestId('debts-payable')).toHaveTextContent(/^0 ₫$/);
    expect(screen.getByTestId('debts-receivable')).toHaveTextContent(/^0 ₫$/);
    expect(settled()).toEqual([]);

    await click('Borrow');
    expect(lent.openEntry).toHaveBeenLastCalledWith({ kind: 'borrow' });
    await click('Lend');
    expect(lent.openEntry).toHaveBeenLastCalledWith({ kind: 'lend' });
  });

  it('has the open debts of each side in its column, and the settled ones below, also after a reload', async () => {
    await openPage([NAM, TUAN, HOA, LAN]);

    expect(people('You owe')).toEqual(['Anh Nam', 'Anh Tuấn']);
    expect(people('Owed to you')).toEqual(['Chị Hoa']);
    expect(settled()).toEqual(['Cô Lan']);
  });

  it('adds up what is left of the borrowed debts and of the lent ones, each on its own', async () => {
    await openPage([NAM, TUAN, HOA, LAN]);

    expect(screen.getByTestId('debts-payable')).toHaveTextContent(/^3,500,000 ₫$/);
    expect(screen.getByTestId('debts-receivable')).toHaveTextContent(/^1,200,000 ₫$/);
  });

  it('writes a payment down in the sheet where all money is: back to one person, in from another', async () => {
    const { lent } = await openPage([NAM, HOA]);

    await click('Pay back: Anh Nam');
    expect(lent.openEntry).toHaveBeenLastCalledWith({ kind: 'repay', debt: NAM });
    await click('Collect: Chị Hoa');
    expect(lent.openEntry).toHaveBeenLastCalledWith({ kind: 'collect', debt: HOA });
  });

  it('moves a debt to the settled ones once nothing is left', async () => {
    await openPage([NAM, TUAN]);
    getDebts.mockResolvedValue([NAM, { ...TUAN, paid: 500000, remaining: 0, status: 'settled' }]);

    act(() => void markChanged(DEBT_CHANGED));

    await waitFor(() => expect(settled()).toEqual(['Anh Tuấn']));
    expect(people('You owe')).toEqual(['Anh Nam']);
    await waitFor(() => expect(screen.getByTestId('debts-payable')).toHaveTextContent(/^3,000,000 ₫$/));
  });

  describe('dialogs', () => {
    it('leads from everything about a debt to its form', async () => {
      await openPage([NAM, HOA]);
      getDebts.mockResolvedValue([{ ...NAM, person: 'Anh Nam (Huế)' }, HOA]);

      await click('Anh Nam');
      expect(await dialog('History of Anh Nam')).toBeInTheDocument();
      await click('Go to the form');
      expect(await dialog('Edit Anh Nam')).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'History of Anh Nam' })).not.toBeInTheDocument());
      await click('Save the form');

      expect(toast.success).toHaveBeenCalledWith('Debt updated');
      expect(await screen.findByRole('heading', { name: 'Anh Nam (Huế)' })).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('opens the form at once from the menu of a right click', async () => {
      await openPage([NAM]);
      fireEvent.contextMenu(screen.getByTestId('debt-card'));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
      expect(await dialog('Edit Anh Nam')).toBeInTheDocument();
    });

    it('takes a deleted debt off the page, also a settled one', async () => {
      await openPage([NAM, LAN]);
      getDebts.mockResolvedValue([NAM]);

      await userEvent.click(screen.getByTestId('settled-debt'));
      await click('Delete it all');
      // Nothing happens before the question of the dialog is answered
      expect(settled()).toEqual(['Cô Lan']);
      await click('Confirm the delete');

      expect(toast.success).toHaveBeenCalledWith('Debt deleted');
      await waitFor(() => expect(settled()).toEqual([]));
      expect(people('You owe')).toEqual(['Anh Nam']);
    });

    it('keeps the history open while a payment is deleted there, and changes the numbers behind it', async () => {
      await openPage([NAM]);
      getDebts.mockResolvedValue([{ ...NAM, paid: 0, remaining: 5000000 }]);

      await click('Anh Nam');
      await click('Delete a payment');

      await waitFor(() => expect(screen.getByTestId('debts-payable')).toHaveTextContent(/^5,000,000 ₫$/));
      expect(screen.getByRole('dialog', { name: 'History of Anh Nam' })).toBeInTheDocument();
      await click('Close the history');
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('closes a form that was given up without a message or a new request', async () => {
      await openPage([NAM]);
      await click('Anh Nam');
      await click('Go to the form');
      await click('Close the form');

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(toast.success).not.toHaveBeenCalled();
      expect(getDebts).toHaveBeenCalledTimes(1);
    });
  });

  it('says why the debts could not be loaded, and tries again', async () => {
    getDebts.mockRejectedValueOnce(new Error('no network')).mockResolvedValue([NAM]);
    renderInApp(<DebtsPage />, '/debts');

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server. Please try again.');
    expect(screen.queryByRole('button', { name: 'Borrow' })).not.toBeInTheDocument();
    expect(screen.queryByText('You owe nobody')).not.toBeInTheDocument();

    await click('Try again');

    expect(await screen.findByRole('heading', { name: 'Anh Nam' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Borrow' })).toBeEnabled();
  });

  describe('live refresh', () => {
    it('shows a change made on another device in place, without closing the open dialog', async () => {
      await openPage([NAM]);
      let answerRefresh;
      getDebts.mockReturnValueOnce(new Promise((resolve) => (answerRefresh = resolve)));
      await click('Anh Nam');
      expect(await dialog('History of Anh Nam')).toBeInTheDocument();

      // A payment on the phone
      act(() => void markChanged(DEBT_CHANGED));
      expect(getDebts).toHaveBeenCalledTimes(2);
      // The cards stay on screen until the answer is here
      expect(screen.queryByText('Loading debts…')).not.toBeInTheDocument();
      expect(people('You owe')).toEqual(['Anh Nam']);

      await act(async () => answerRefresh([{ ...NAM, paid: 2500000, remaining: 2500000 }, TUAN]));
      expect(people('You owe')).toEqual(['Anh Nam', 'Anh Tuấn']);
      expect(screen.getByTestId('debts-payable')).toHaveTextContent(/^3,000,000 ₫$/);
      expect(screen.getByRole('dialog', { name: 'History of Anh Nam' })).toBeInTheDocument();
    });

    it('keeps the debts on screen when the refresh fails', async () => {
      await openPage([NAM]);
      getDebts.mockRejectedValue(new Error('no network'));

      await act(async () => void markChanged(DEBT_CHANGED));

      expect(getDebts).toHaveBeenCalledTimes(2);
      expect(people('You owe')).toEqual(['Anh Nam']);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });
});
