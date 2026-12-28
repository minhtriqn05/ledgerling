import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DebtHistoryDialog from './DebtHistoryDialog.tsx';
import { getDebt } from '../../api/debts.ts';
import { deleteTransaction } from '../../api/transactions.ts';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../../api/debts.ts', () => ({ getDebt: vi.fn() }));
vi.mock('../../api/transactions.ts', () => ({ deleteTransaction: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));

const cash = { _id: 'w1', name: 'Cash' };
const bank = { _id: 'w2', name: 'Vietcombank' };

// A transaction of a debt as the API returns it. kind: how it moves money (borrow, lend, repay, collect).
function makeEntry(id, kind, categoryName, overrides) {
  const category = { _id: `c-${kind}`, name: categoryName, type: 'debt', debtKind: kind, system: true };
  return { _id: id, type: 'debt', debtKind: kind, category, note: '', ...overrides };
}

const opening = makeEntry('t1', 'borrow', 'Borrow', { amount: 5000000, date: '2026-12-01T05:00:00.000Z', wallet: cash, note: 'Motorbike repair' });
const firstPayment = makeEntry('t2', 'repay', 'Repay debt', { amount: 1500000, date: '2026-12-05T05:00:00.000Z', wallet: cash });
const secondPayment = makeEntry('t3', 'repay', 'Repay debt', { amount: 500000, date: '2026-12-09T05:00:00.000Z', wallet: bank, note: 'After payday' });

// The debt of the card (no history) and the one that GET /debts/:id returns, newest transaction first
const debt = { _id: 'd1', kind: 'borrow', person: 'Anh Nam', principal: 5000000, paid: 2000000, remaining: 3000000, status: 'open', date: '2026-12-01T05:00:00.000Z', dueDate: '2026-12-20T05:00:00.000Z', wallet: cash, note: 'Motorbike repair' };
const fullDebt = { ...debt, history: [secondPayment, firstPayment, opening] };
const afterDelete = { ...debt, paid: 1500000, remaining: 3500000, history: [firstPayment, opening] };

function renderDialog(props = {}) {
  const handlers = { onEdit: vi.fn(), onDelete: vi.fn(), onClose: vi.fn() };
  render(<DebtHistoryDialog debt={debt} {...handlers} {...props} />);
  return handlers;
}

// An amount in the name of a button has a non-breaking space before ₫, so the name is matched without the unit
const deleteButton = (amount) => screen.getByRole('button', { name: new RegExp(`^Delete the payment of ${amount}`) });
const findDeleteButton = (amount) => screen.findByRole('button', { name: new RegExp(`^Delete the payment of ${amount}`) });
// "Are you sure?", over the history
const question = () => screen.queryByRole('dialog', { name: 'Delete this payment?' });
async function deletePayment(amount) {
  await userEvent.click(await findDeleteButton(amount));
  await userEvent.click(within(question()).getByRole('button', { name: 'Delete' }));
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('DebtHistoryDialog', () => {
  it('says that the history is loading, and can be closed meanwhile', async () => {
    getDebt.mockReturnValue(new Promise(() => {}));
    const { onClose } = renderDialog();

    expect(screen.getByRole('dialog', { name: 'History · Anh Nam' })).toBeInTheDocument();
    expect(getDebt).toHaveBeenCalledWith('d1');
    expect(screen.getByRole('status')).toHaveTextContent('Loading history…');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('lists every transaction of a borrowed debt, the newest first, with its day, account and note', async () => {
    getDebt.mockResolvedValue(fullDebt);
    renderDialog();

    expect(await screen.findByText('2,000,000 ₫ paid back of 5,000,000 ₫')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(3);

    expect(within(rows[0]).getByText('Repay debt')).toBeInTheDocument();
    expect(within(rows[0]).getByText('9 Dec 2026 · Vietcombank · After payday')).toBeInTheDocument();
    expect(within(rows[0]).getByText('−500,000 ₫')).toBeInTheDocument();

    expect(within(rows[1]).getByText('5 Dec 2026 · Cash')).toBeInTheDocument();
    expect(within(rows[1]).getByText('−1,500,000 ₫')).toBeInTheDocument();

    // The transaction that opened the debt brought the money in
    expect(within(rows[2]).getByText('Borrowed')).toBeInTheDocument();
    expect(within(rows[2]).getByText('1 Dec 2026 · Cash · Motorbike repair')).toBeInTheDocument();
    expect(within(rows[2]).getByText('+5,000,000 ₫')).toBeInTheDocument();
  });

  it('says what the debt is: its days, its wallet and its note, and leaves out what it does not have', async () => {
    getDebt.mockResolvedValueOnce(fullDebt).mockResolvedValueOnce({ ...fullDebt, _id: 'd3', dueDate: null, wallet: null, note: '' });
    const fact = (label) => screen.queryByText(label, { selector: 'dt' })?.nextElementSibling;
    renderDialog();
    await screen.findAllByRole('listitem');
    expect(fact('Borrowed on')).toHaveTextContent('1 Dec 2026');
    expect(fact('Due')).toHaveTextContent('20 Dec 2026');
    expect(fact('Wallet')).toHaveTextContent('Cash');
    expect(fact('Note')).toHaveTextContent('Motorbike repair');

    cleanup();
    renderDialog({ debt: { ...debt, _id: 'd3' } });
    await screen.findAllByRole('listitem');
    expect(fact('Borrowed on')).toBeInTheDocument();
    for (const name of ['Due', 'Wallet', 'Note']) expect(fact(name)).toBeUndefined();
  });

  it('leads to the form and to the question before the whole debt is deleted', async () => {
    getDebt.mockResolvedValue(fullDebt);
    const { onEdit, onDelete } = renderDialog();
    await screen.findAllByRole('listitem');
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledOnce();
    expect(deleteTransaction).not.toHaveBeenCalled();
  });

  it('shows a lent debt the other way round: the money went out and comes back in', async () => {
    const lent = { ...debt, _id: 'd2', kind: 'lend', person: 'Chị Hoa', principal: 3000000, paid: 1000000, remaining: 2000000 };
    getDebt.mockResolvedValue({
      ...lent,
      history: [
        makeEntry('t5', 'collect', 'Collect debt', { amount: 1000000, date: '2026-12-08T05:00:00.000Z', wallet: bank }),
        makeEntry('t4', 'lend', 'Lend', { amount: 3000000, date: '2026-12-02T05:00:00.000Z', wallet: bank }),
      ],
    });
    renderDialog({ debt: lent });

    expect(await screen.findByText('1,000,000 ₫ collected of 3,000,000 ₫')).toBeInTheDocument();
    const [payment, lending] = screen.getAllByRole('listitem');
    expect(within(payment).getByText('Collect debt')).toBeInTheDocument();
    expect(within(payment).getByText('+1,000,000 ₫')).toBeInTheDocument();
    expect(within(lending).getByText('Lent')).toBeInTheDocument();
    expect(within(lending).getByText('−3,000,000 ₫')).toBeInTheDocument();
  });

  it('can delete a payment, but not the transaction that opened the debt', async () => {
    getDebt.mockResolvedValue(fullDebt);
    renderDialog();

    const rows = await screen.findAllByRole('listitem');
    expect(within(rows[0]).getByRole('button', { name: /^Delete the payment of 500,000/ })).toBeEnabled();
    expect(within(rows[1]).getByRole('button', { name: /^Delete the payment of 1,500,000/ })).toBeEnabled();
    // It goes only together with the whole debt
    expect(within(rows[2]).queryByRole('button')).not.toBeInTheDocument();
  });

  it('asks before it deletes a payment, and says which one', async () => {
    getDebt.mockResolvedValue(fullDebt);
    renderDialog();

    await userEvent.click(await findDeleteButton('500,000'));
    expect(within(question()).getByText('Repay debt −500,000 ₫')).toBeInTheDocument();
    expect(within(question()).getByText('9 Dec 2026 · Vietcombank · After payday')).toBeInTheDocument();

    await userEvent.click(within(question()).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(question()).not.toBeInTheDocument());
    expect(deleteTransaction).not.toHaveBeenCalled();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('deletes a payment made by mistake and shows the new history', async () => {
    getDebt.mockResolvedValueOnce(fullDebt).mockResolvedValue(afterDelete);
    deleteTransaction.mockResolvedValue({ _id: 't3' });
    const { onClose } = renderDialog();

    await deletePayment('500,000');

    expect(deleteTransaction).toHaveBeenCalledTimes(1);
    expect(deleteTransaction).toHaveBeenCalledWith('t3');
    expect(await screen.findByText('1,500,000 ₫ paid back of 5,000,000 ₫')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByText(/After payday/)).not.toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith('Payment deleted');
    // It stays open, to look at what is left
    expect(onClose).not.toHaveBeenCalled();
  });

  it('locks the question while a payment is being deleted', async () => {
    getDebt.mockResolvedValueOnce(fullDebt).mockResolvedValue(afterDelete);
    let answer;
    deleteTransaction.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderDialog();

    await deletePayment('500,000');
    for (const button of within(question()).getAllByRole('button')) expect(button).toBeDisabled();
    expect(toast.success).not.toHaveBeenCalled();

    await act(async () => answer({ _id: 't3' }));
    await waitFor(() => expect(question()).not.toBeInTheDocument());
    expect(deleteButton('1,500,000')).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Close' })).toBeEnabled();
  });

  it('takes the deleted payment out of the list at once, before the new history is there', async () => {
    getDebt.mockResolvedValueOnce(fullDebt).mockReturnValue(new Promise(() => {}));
    deleteTransaction.mockResolvedValue({ _id: 't3' });
    renderDialog();

    await deletePayment('500,000');

    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2));
    expect(screen.queryByText(/After payday/)).not.toBeInTheDocument();
    // The other payment can still be deleted
    expect(deleteButton('1,500,000')).toBeEnabled();
  });

  it('starts from nothing again when the new history cannot be loaded', async () => {
    let answer;
    getDebt
      .mockResolvedValueOnce(fullDebt)
      .mockRejectedValueOnce({ response: { data: { message: 'Something went wrong' } } })
      .mockReturnValue(new Promise((resolve) => (answer = resolve)));
    deleteTransaction.mockResolvedValue({ _id: 't3' });
    renderDialog();

    await deletePayment('500,000');
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByRole('status')).toHaveTextContent('Loading history…');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();

    await act(async () => answer(afterDelete));
    expect(screen.getByText('1,500,000 ₫ paid back of 5,000,000 ₫')).toBeInTheDocument();
  });

  it('keeps the payment in the list when the API refuses to delete it', async () => {
    getDebt.mockResolvedValue(fullDebt);
    deleteTransaction.mockRejectedValue({ response: { data: { message: 'Transaction not found', code: 'TRANSACTION_NOT_FOUND' } } });
    renderDialog();

    await deletePayment('500,000');

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Transaction not found'));
    expect(toast.success).not.toHaveBeenCalled();
    expect(getDebt).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    // It can be tried again
    expect(within(question()).getByRole('button', { name: 'Delete' })).toBeEnabled();
  });

  it('says why the history could not be loaded, and tries again', async () => {
    getDebt.mockRejectedValueOnce({ response: { data: { message: 'Debt not found', code: 'DEBT_NOT_FOUND' } } }).mockResolvedValue(fullDebt);
    renderDialog();

    expect(await screen.findByRole('alert')).toHaveTextContent('Debt not found');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findAllByRole('listitem')).toHaveLength(3);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(getDebt).toHaveBeenCalledTimes(2);
  });
});
