import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HistoryDialog from './HistoryDialog.jsx';
import { deleteContribution, getGoal } from '../../api/goals.js';

vi.mock('../../api/goals.js', () => ({ getGoal: vi.fn(), deleteContribution: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../../context/ToastContext.jsx', () => ({ useToast: () => toast }));

const cash = { _id: 'w1', name: 'Cash', type: 'cash', color: '#3DB383', archived: false };
const bank = { _id: 'w2', name: 'Vietcombank', type: 'bank', color: '#4A9FE3', archived: false };

// The history as the API sends it, newest first: a withdrawal has a negative amount
const withdrawal = { _id: 'e2', amount: -100000, note: '', date: '2026-10-30T05:00:00.000Z', wallet: bank };
const deposit = { _id: 'e1', amount: 500000, note: 'October bonus', date: '2026-10-28T05:00:00.000Z', wallet: cash };

// The card of the page has no history: the dialog asks for the whole goal
const card = { _id: 'g1', name: 'New laptop', targetAmount: 2000000, savedAmount: 400000 };
const withHistory = (savedAmount, contributions) => ({ ...card, savedAmount, contributions });

function renderDialog() {
  const handlers = { onChanged: vi.fn(), onClose: vi.fn() };
  render(<HistoryDialog goal={card} {...handlers} />);
  return handlers;
}

// The amounts in these names have a non-breaking space before ₫, which \s matches
const DELETE_DEPOSIT = /^Delete deposit of 500,000\s₫$/;
const DELETE_WITHDRAWAL = /^Delete withdrawal of 100,000\s₫$/;
const findDelete = (name) => screen.findByRole('button', { name });

beforeAll(() => {
  // jsdom has no <dialog> behaviour yet; the Modal only needs showModal to exist
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.open = true;
  };
});

beforeEach(() => {
  vi.resetAllMocks();
});

describe('HistoryDialog', () => {
  it('lists the deposits and the withdrawals, each with its day, its account, its note and its amount', async () => {
    getGoal.mockResolvedValue(withHistory(400000, [withdrawal, deposit]));
    renderDialog();

    const dialog = screen.getByRole('dialog', { name: 'History · New laptop' });
    const [first, second, ...others] = await within(dialog).findAllByRole('listitem');
    expect(others).toHaveLength(0);
    expect(within(first).getByText('Withdrawal')).toBeInTheDocument();
    expect(within(first).getByText('30 Oct 2026 · Vietcombank')).toBeInTheDocument();
    expect(within(first).getByText('−100,000 ₫')).toBeInTheDocument();
    expect(within(second).getByText('Deposit')).toBeInTheDocument();
    expect(within(second).getByText('28 Oct 2026 · Cash · October bonus')).toBeInTheDocument();
    expect(within(second).getByText('+500,000 ₫')).toBeInTheDocument();
    expect(getGoal).toHaveBeenCalledWith('g1');
  });

  it('says how much of the target is saved', async () => {
    getGoal.mockResolvedValue(withHistory(400000, [withdrawal, deposit]));
    renderDialog();

    expect(await screen.findByText('400,000 ₫ saved of 2,000,000 ₫')).toBeInTheDocument();
  });

  it('leaves out the account when the API names none', async () => {
    getGoal.mockResolvedValue(withHistory(500000, [{ ...deposit, wallet: null, note: '' }]));
    renderDialog();

    expect(await screen.findByText('28 Oct 2026')).toBeInTheDocument();
  });

  it('says that the history is loading, and can already be closed', async () => {
    getGoal.mockReturnValue(new Promise(() => {}));
    const { onClose } = renderDialog();

    expect(screen.getByRole('status')).toHaveTextContent('Loading history…');
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('says so when nothing was set aside yet', async () => {
    getGoal.mockResolvedValue(withHistory(0, []));
    renderDialog();

    expect(await screen.findByText('No money added yet. Use Add money to start saving.')).toBeInTheDocument();
    expect(screen.getByText('0 ₫ saved of 2,000,000 ₫')).toBeInTheDocument();
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('says why the history could not be loaded instead of an empty one, and "Try again" loads it', async () => {
    getGoal.mockRejectedValueOnce(new Error('Network Error'));
    getGoal.mockResolvedValue(withHistory(500000, [deposit]));
    renderDialog();

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server. Please try again.');
    expect(screen.queryByText(/No money added yet/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Deposit')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('HistoryDialog: deleting an entry', () => {
  it('takes a deposit back: the list and the saved amount follow, and the page gets the new goal', async () => {
    getGoal.mockResolvedValue(withHistory(700000, [{ ...deposit, _id: 'e3', amount: 200000 }, deposit]));
    const updated = withHistory(200000, [{ ...deposit, _id: 'e3', amount: 200000 }]);
    deleteContribution.mockResolvedValue(updated);
    const { onChanged } = renderDialog();

    await userEvent.click(await findDelete(DELETE_DEPOSIT));
    expect(deleteContribution).toHaveBeenCalledWith('g1', 'e1');
    expect(await screen.findByText('200,000 ₫ saved of 2,000,000 ₫')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('+200,000 ₫')).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith('Entry deleted');
    expect(onChanged).toHaveBeenCalledWith(updated);
  });

  it('takes a withdrawal back: its money is set aside again', async () => {
    getGoal.mockResolvedValue(withHistory(400000, [withdrawal, deposit]));
    deleteContribution.mockResolvedValue(withHistory(500000, [deposit]));
    renderDialog();

    await userEvent.click(await findDelete(DELETE_WITHDRAWAL));
    expect(deleteContribution).toHaveBeenCalledWith('g1', 'e2');
    expect(await screen.findByText('500,000 ₫ saved of 2,000,000 ₫')).toBeInTheDocument();
    expect(screen.queryByText('Withdrawal')).not.toBeInTheDocument();
  });

  it('shows the empty history after the last entry is gone', async () => {
    getGoal.mockResolvedValue(withHistory(500000, [deposit]));
    deleteContribution.mockResolvedValue(withHistory(0, []));
    renderDialog();

    await userEvent.click(await findDelete(DELETE_DEPOSIT));
    expect(await screen.findByText('No money added yet. Use Add money to start saving.')).toBeInTheDocument();
  });

  it.each([
    ['the money of a deposit was withdrawn since', DELETE_DEPOSIT, 'DEPOSIT_IN_USE', 'Deleting this deposit would make the saved amount negative'],
    [
      'the account no longer has the money of a withdrawal available',
      DELETE_WITHDRAWAL,
      'SAVING_TOO_MUCH',
      'You cannot set aside more than the money available in this wallet',
    ],
  ])('keeps the entry and says why when %s', async (_why, button, code, text) => {
    getGoal.mockResolvedValue(withHistory(400000, [withdrawal, deposit]));
    deleteContribution.mockRejectedValue({ response: { data: { message: 'Refused', code } } });
    const { onChanged } = renderDialog();

    await userEvent.click(await findDelete(button));
    expect(toast.error).toHaveBeenCalledWith(text);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('400,000 ₫ saved of 2,000,000 ₫')).toBeInTheDocument();
    expect(onChanged).not.toHaveBeenCalled();
    // Another try is possible
    expect(await findDelete(button)).toBeEnabled();
  });

  it('locks every button of the dialog until the delete has an answer', async () => {
    let answer;
    getGoal.mockResolvedValue(withHistory(400000, [withdrawal, deposit]));
    deleteContribution.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderDialog();

    await userEvent.click(await findDelete(DELETE_WITHDRAWAL));
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();

    await act(async () => answer(withHistory(500000, [deposit])));
    for (const button of screen.getAllByRole('button')) expect(button).toBeEnabled();
  });
});
