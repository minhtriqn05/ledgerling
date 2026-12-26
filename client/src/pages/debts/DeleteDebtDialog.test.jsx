import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DeleteDebtDialog from './DeleteDebtDialog.jsx';
import { deleteDebt } from '../../api/debts.js';
import { queryClient } from '../../data/queryClient.js';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../../api/debts.js', () => ({ deleteDebt: vi.fn() }));
vi.mock('../../context/ToastContext.jsx', () => ({ useToast: () => toast }));

const debt = { _id: 'd1', kind: 'borrow', person: 'Anh Nam', principal: 5000000, paid: 2000000, remaining: 3000000, status: 'open', payments: 2 };

const other = { ...debt, _id: 'd2', person: 'Chị Hoa' };

// The page has its cards already, and they are the answer it keeps (allDebts in data/queries.js)
const people = () => queryClient.getQueryData(['debts']).map(({ person }) => person);

function renderDialog(overrides = {}) {
  const shown = { ...debt, ...overrides };
  queryClient.setQueryData(['debts'], [shown, other]);
  const handlers = { onDeleted: vi.fn(), onClose: vi.fn() };
  render(<DeleteDebtDialog debt={shown} {...handlers} />);
  return handlers;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('DeleteDebtDialog', () => {
  it.each([
    ['borrow', 'Borrowed · 5,000,000 ₫'],
    ['lend', 'Lent · 5,000,000 ₫'],
  ])('names the debt that is about to go (%s)', (kind, text) => {
    renderDialog({ kind });

    expect(screen.getByRole('dialog', { name: 'Delete this debt?' })).toBeInTheDocument();
    expect(screen.getByText('Anh Nam')).toBeInTheDocument();
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('warns how many transactions go with the debt: its payments and the one that opened it', () => {
    renderDialog({ payments: 2 });

    expect(
      screen.getByText(
        "The debt and its 3 transactions will be deleted, and the wallet balances are worked out again without them. This can't be undone."
      )
    ).toBeInTheDocument();
  });

  it('speaks of one transaction for a debt that was never paid', () => {
    renderDialog({ payments: 0 });

    expect(
      screen.getByText(
        "The debt and its 1 transaction will be deleted, and the wallet balances are worked out again without it. This can't be undone."
      )
    ).toBeInTheDocument();
  });

  it('starts on Cancel, the safe choice, which keeps the debt', async () => {
    const { onDeleted, onClose } = renderDialog();

    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(cancel).toHaveFocus();
    await userEvent.click(cancel);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(deleteDebt).not.toHaveBeenCalled();
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it('takes the debt off the page at once, and tells the page once the API said OK', async () => {
    let answer;
    deleteDebt.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { onDeleted } = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(deleteDebt).toHaveBeenCalledWith('d1');
    expect(people()).toEqual(['Chị Hoa']);
    // Nobody waits for the answer, so the dialog is out of sight. Nothing in it can be clicked twice while it leaves.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    for (const name of ['Deleting…', 'Cancel', 'Close']) {
      expect(screen.getByRole('button', { name, hidden: true })).toBeDisabled();
    }
    expect(onDeleted).not.toHaveBeenCalled();

    await act(async () => answer({ _id: 'd1', deletedTransactions: 3 }));
    expect(onDeleted).toHaveBeenCalledTimes(1);
    expect(deleteDebt).toHaveBeenCalledTimes(1);
    expect(people()).toEqual(['Chị Hoa']);
  });

  it('shows the error of the API, puts the debt back and opens again', async () => {
    deleteDebt.mockRejectedValue({ response: { data: { message: 'Debt not found', code: 'DEBT_NOT_FOUND' } } });
    const { onDeleted, onClose } = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Debt not found'));
    expect(people()).toEqual(['Anh Nam', 'Chị Hoa']);
    expect(onDeleted).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Delete this debt?' })).toBeInTheDocument();
    // It can be tried again
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled();
  });
});
