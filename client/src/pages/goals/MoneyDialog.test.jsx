import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { pickDate } from '../../test/pickDate.js';
import { chooseOption } from '../../test/chooseOption.js';
import MoneyDialog from './MoneyDialog.jsx';
import { addContribution } from '../../api/goals.js';

vi.mock('../../api/goals.js', () => ({ addContribution: vi.fn() }));
vi.mock('../../context/ToastContext.jsx', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

// formatVnd puts a non-breaking space (U+00A0) before ₫
const NBSP = ' ';

// The wallets of the user: the default one has 1,000,000 ₫ available of its 1,500,000 ₫, because the goal below set
// 500,000 ₫ of it aside. The goal holds 100,000 ₫ in the bank too.
const cash = { _id: 'w1', name: 'Cash', balance: 1500000, saved: 500000, available: 1000000, isDefault: true, archived: false };
const bank = { _id: 'w2', name: 'Bank account', balance: 300000, saved: 100000, available: 200000, isDefault: false, archived: false };
const closed = { _id: 'w3', name: 'Old card', balance: 50000, saved: 0, available: 50000, isDefault: false, archived: true };

const goal = {
  _id: 'g1',
  name: 'New laptop',
  targetAmount: 3000000,
  savedAmount: 600000,
  wallets: [
    { wallet: { _id: 'w1', name: 'Cash' }, saved: 500000 },
    { wallet: { _id: 'w2', name: 'Bank account' }, saved: 100000 },
  ],
};
const savedGoal = { ...goal, savedAmount: 900000 };

function renderDialog(mode, props = {}) {
  const handlers = { onSaved: vi.fn(), onClose: vi.fn() };
  render(<MoneyDialog goal={goal} wallets={[cash, bank, closed]} mode={mode} {...handlers} {...props} />);
  return handlers;
}

beforeAll(() => {
  // jsdom has no <dialog> behaviour yet; the Modal only needs showModal to exist
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.open = true;
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  // Today is 29 October 2026, so the calendar opens near the days the tests pick: with the real date they would be further away, and the
  // tests slower, every month. Only the clock is frozen: the calendar still needs real timers.
  vi.useFakeTimers({ now: new Date('2026-10-29T05:00:00.000Z'), toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('MoneyDialog', () => {
  it('sets money aside with a positive amount, the account, the note and the date', async () => {
    addContribution.mockResolvedValue(savedGoal);
    const { onSaved } = renderDialog('add');

    expect(screen.getByText('Add money', { selector: 'h2' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Amount'), '300000');
    await pickDate('Date', '2026-10-28');
    await userEvent.type(screen.getByLabelText('Note'), ' Bonus ');
    await userEvent.click(screen.getByRole('button', { name: 'Add to savings' }));

    expect(addContribution).toHaveBeenCalledWith('g1', { amount: 300000, walletId: 'w1', note: 'Bonus', date: '2026-10-28' });
    expect(onSaved).toHaveBeenCalledWith(savedGoal);
  });

  it('takes the money from the account the user chooses, and only offers the ones that take new money', async () => {
    addContribution.mockResolvedValue(savedGoal);
    renderDialog('add');

    const options = await chooseOption('From the wallet', /Bank account/);
    // Each account says how much of its money can be used; an archived one is not offered
    expect(options).toEqual([`Cash · 1,000,000${NBSP}₫ available`, `Bank account · 200,000${NBSP}₫ available`]);
    expect(screen.getByText(`Up to 200,000${NBSP}₫ can be set aside.`)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Amount'), '200000');
    await userEvent.click(screen.getByRole('button', { name: 'Add to savings' }));

    expect(addContribution).toHaveBeenCalledWith('g1', expect.objectContaining({ amount: 200000, walletId: 'w2' }));
  });

  it('refuses to set aside more than the account has available, without asking the API', async () => {
    renderDialog('add');

    await userEvent.type(screen.getByLabelText('Amount'), '1000001');
    await userEvent.click(screen.getByRole('button', { name: 'Add to savings' }));

    expect(screen.getByText(`You can set aside at most 1,000,000${NBSP}₫, the money available in this wallet.`)).toBeInTheDocument();
    expect(addContribution).not.toHaveBeenCalled();
  });

  it('asks which savings goal receives the money when it opens without one', async () => {
    addContribution.mockResolvedValue(savedGoal);
    renderDialog('add', { goal: null, goals: [goal, { ...goal, _id: 'g2', name: 'Trip' }] });

    await userEvent.type(screen.getByLabelText('Amount'), '300000');
    await userEvent.click(screen.getByRole('button', { name: 'Add to savings' }));
    expect(screen.getByText('Please choose the savings goal that gets the money.')).toBeInTheDocument();
    expect(addContribution).not.toHaveBeenCalled();

    await chooseOption('Savings goal that gets the money', 'Trip');
    await userEvent.click(screen.getByRole('button', { name: 'Add to savings' }));
    expect(addContribution).toHaveBeenCalledWith('g2', expect.objectContaining({ amount: 300000, walletId: 'w1' }));
  });

  it('withdraws money with a negative amount', async () => {
    addContribution.mockResolvedValue(savedGoal);
    const { onSaved } = renderDialog('withdraw');

    expect(screen.getByText('Withdraw money', { selector: 'h2' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Amount'), '200000');
    await userEvent.click(screen.getByRole('button', { name: 'Withdraw from savings' }));

    expect(addContribution).toHaveBeenCalledWith('g1', expect.objectContaining({ amount: -200000, walletId: 'w1', note: '' }));
    expect(onSaved).toHaveBeenCalledWith(savedGoal);
  });

  it('can withdraw exactly what is saved', async () => {
    addContribution.mockResolvedValue(savedGoal);
    renderDialog('withdraw');

    await userEvent.type(screen.getByLabelText('Amount'), '500000');
    await userEvent.click(screen.getByRole('button', { name: 'Withdraw from savings' }));

    expect(addContribution).toHaveBeenCalledWith('g1', expect.objectContaining({ amount: -500000 }));
  });

  it('gives the money back to an account that holds money of this goal, at most what it holds there', async () => {
    renderDialog('withdraw');

    const options = await chooseOption('Back to the wallet', /Bank account/);
    expect(options).toEqual([`Cash · 500,000${NBSP}₫ set aside`, `Bank account · 100,000${NBSP}₫ set aside`]);
    await userEvent.type(screen.getByLabelText('Amount'), '100001');
    await userEvent.click(screen.getByRole('button', { name: 'Withdraw from savings' }));

    expect(
      screen.getByText(`You can withdraw at most 100,000${NBSP}₫, what this savings goal has set aside in the wallet.`)
    ).toBeInTheDocument();
    expect(addContribution).not.toHaveBeenCalled();
  });

  it('refuses to withdraw more than is saved, without asking the API', async () => {
    renderDialog('withdraw');

    await userEvent.type(screen.getByLabelText('Amount'), '500001');
    await userEvent.click(screen.getByRole('button', { name: 'Withdraw from savings' }));

    expect(
      screen.getByText(`You can withdraw at most 500,000${NBSP}₫, what this savings goal has set aside in the wallet.`)
    ).toBeInTheDocument();
    expect(addContribution).not.toHaveBeenCalled();
  });

  it('has nothing to withdraw for a goal without money', () => {
    renderDialog('withdraw', { goal: { ...goal, savedAmount: 0, wallets: [] } });

    expect(screen.getByRole('button', { name: 'Withdraw from savings' })).toBeDisabled();
  });

  it('refuses an empty amount', async () => {
    renderDialog('add');

    await userEvent.click(screen.getByRole('button', { name: 'Add to savings' }));

    expect(screen.getByText('Please enter an amount greater than 0.')).toBeInTheDocument();
    expect(addContribution).not.toHaveBeenCalled();
  });

  it('keeps only digits in the amount and shows them with dots', async () => {
    renderDialog('add');

    const amount = screen.getByLabelText('Amount');
    await userEvent.type(amount, '1a2.5,0e0');
    expect(amount).toHaveValue('12,500');
  });

  it('stays open and keeps the fields when the API refuses', async () => {
    addContribution.mockRejectedValue({ response: { data: { message: 'You cannot withdraw more than the saved amount' } } });
    const { onSaved, onClose } = renderDialog('withdraw');

    await userEvent.type(screen.getByLabelText('Amount'), '100000');
    await userEvent.click(screen.getByRole('button', { name: 'Withdraw from savings' }));

    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Amount')).toHaveValue('100,000');
    expect(screen.getByRole('button', { name: 'Withdraw from savings' })).toBeEnabled();
  });
});
