import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { answered } from '../../test/answers.js';
import { pickDate } from '../../test/pickDate.js';

import RuleFormDialog from './RuleFormDialog.tsx';
import { createRecurringRule, updateRecurringRule } from '../../api/recurring.ts';

vi.mock('../../api/recurring.ts', () => ({ createRecurringRule: vi.fn(), updateRecurringRule: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

const categories = [
  { _id: 'c1', name: 'Bills', type: 'expense', color: '#F19A52' },
  { _id: 'c2', name: 'Salary', type: 'income', color: '#3DB383' },
];

const savedRule = {
  _id: 'r1',
  category: categories[0],
  amount: 3500000,
  note: 'Rent',
  wallet: { _id: 'w2', name: 'Bank' },
  frequency: 'weekly',
  startDate: '2026-08-10T05:00:00.000Z',
  nextRunDate: '2026-11-02T05:00:00.000Z',
  endDate: '2027-08-10T05:00:00.000Z',
  active: true,
  ended: false,
};

function renderDialog(rule = null, props = {}) {
  const handlers = { onSaved: vi.fn(), onDelete: vi.fn(), onClose: vi.fn() };
  render(
    <MemoryRouter>
      <RuleFormDialog rule={rule} categories={answered(categories)} {...handlers} {...props} />
    </MemoryRouter>
  );
  return handlers;
}

// Its label also holds the ₫, which is only for the eye
const amountBox = () => screen.getByRole('textbox', { name: 'Amount' });

beforeEach(() => {
  vi.clearAllMocks();
  // Today is 29 October 2026, so the calendar opens near the days the tests pick: with the real date they would be further away, and the
  // tests slower, every month. Only the clock is frozen: the calendar still needs real timers.
  vi.useFakeTimers({ now: new Date('2026-10-29T05:00:00.000Z'), toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('RuleFormDialog', () => {
  it('sends the rule with its dates as days', async () => {
    createRecurringRule.mockResolvedValue(savedRule);
    const { onSaved } = renderDialog();

    await userEvent.type(amountBox(), '3500000');
    await userEvent.click(screen.getByRole('button', { name: 'Bills' }));
    await pickDate('Start date', '2026-08-31');
    await userEvent.type(screen.getByLabelText('Note'), ' Rent ');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(createRecurringRule).toHaveBeenCalledWith({
      categoryId: 'c1',
      amount: 3500000,
      note: 'Rent',
      frequency: 'monthly',
      startDate: '2026-08-31',
      endDate: null,
    });
    expect(onSaved).toHaveBeenCalledWith(savedRule);
  });

  it('starts in the default wallet, offers those in use and sends the chosen one', async () => {
    createRecurringRule.mockResolvedValue(savedRule);
    const wallets = [
      { _id: 'w1', name: 'Cash', isDefault: true, archived: false },
      { _id: 'w2', name: 'Bank', archived: false },
      { _id: 'w3', name: 'Old', archived: true },
    ];
    renderDialog(null, { wallets });
    expect(screen.getByLabelText('Wallet')).toHaveTextContent('Cash');

    await userEvent.type(amountBox(), '1000');
    await userEvent.click(screen.getByRole('button', { name: 'Bills' }));
    await userEvent.click(screen.getByLabelText('Wallet'));
    expect(screen.queryByRole('option', { name: 'Old' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: 'Bank' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(createRecurringRule).toHaveBeenCalledWith(expect.objectContaining({ walletId: 'w2' }));
  });

  it('only offers the categories of the chosen type', async () => {
    renderDialog();
    expect(screen.queryByRole('button', { name: 'Salary' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Income' }));
    expect(screen.getByRole('button', { name: 'Salary' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bills' })).not.toBeInTheDocument();
  });

  it('keeps the chosen category after a click on the type that is already chosen', async () => {
    renderDialog();
    await userEvent.click(screen.getByRole('button', { name: 'Bills' }));
    await userEvent.click(screen.getByRole('button', { name: 'Expense' }));
    expect(screen.getByRole('button', { name: 'Bills' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('links to Categories when the type has none yet', async () => {
    renderDialog(null, { categories: answered(categories.filter((category) => category.type === 'expense')) });
    await userEvent.click(screen.getByRole('button', { name: 'Income' }));

    expect(screen.getByText(/^No income categories yet\./)).toHaveTextContent('No income categories yet. Create one first.');
    expect(screen.getByRole('link', { name: 'Create one' })).toHaveAttribute('href', '/categories');
  });

  it('refuses a missing amount, a missing category and an end date that is not after the start', async () => {
    renderDialog();
    const save = screen.getByRole('button', { name: 'Save' });

    await userEvent.click(save);
    expect(screen.getByText('Please enter an amount greater than 0.')).toBeInTheDocument();

    await userEvent.type(amountBox(), '1000');
    await userEvent.click(save);
    expect(screen.getByText('Please choose a category.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Bills' }));
    await pickDate('Start date', '2026-10-10');
    await pickDate('End date (optional)', '2026-10-10');
    await userEvent.click(save);
    expect(screen.getByText('The end date must be after the start date.')).toBeInTheDocument();
    expect(createRecurringRule).not.toHaveBeenCalled();
  });

  it('explains what happens on day 29-31, for a monthly rule only', async () => {
    const text = 'In shorter months this rule runs on the last day of the month.';
    renderDialog();

    await pickDate('Start date', '2026-10-28');
    expect(screen.queryByText(text)).not.toBeInTheDocument();

    await pickDate('Start date', '2026-10-31');
    expect(screen.getByText(text)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Weekly' }));
    expect(screen.queryByText(text)).not.toBeInTheDocument();
  });

  it('starts from the rule when editing, and saves with PUT', async () => {
    updateRecurringRule.mockResolvedValue(savedRule);
    const wallets = [{ _id: 'w1', name: 'Cash', isDefault: true, archived: false }, { _id: 'w2', name: 'Bank', archived: false }];
    const { onSaved } = renderDialog(savedRule, { wallets });

    // The wallet of the rule, not the default one
    expect(screen.getByLabelText('Wallet')).toHaveTextContent('Bank');
    expect(amountBox()).toHaveValue('3,500,000');
    expect(screen.getByLabelText('Start date')).toHaveValue('2026-08-10');
    expect(screen.getByLabelText('End date (optional)')).toHaveValue('2027-08-10');
    expect(screen.getByText('Transactions already created stay as they are.')).toBeInTheDocument();

    await pickDate('End date (optional)', '');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(updateRecurringRule).toHaveBeenCalledWith('r1', {
      categoryId: 'c1',
      amount: 3500000,
      note: 'Rent',
      walletId: 'w2',
      frequency: 'weekly',
      startDate: '2026-08-10',
      endDate: null,
    });
    expect(onSaved).toHaveBeenCalledWith(savedRule);
  });

  it('has a way to delete a rule, which a new one does not need', async () => {
    const { onDelete } = renderDialog(savedRule);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledOnce();
    cleanup();
    renderDialog();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });
});
