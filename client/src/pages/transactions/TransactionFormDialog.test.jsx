import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { answered } from '../../test/answers.js';
import { chooseOption } from '../../test/chooseOption.js';
import { pickDate } from '../../test/pickDate.js';
import { asNew, KEPT, signIn, signOut } from '../../test/signedIn.js';
import TransactionFormDialog from './TransactionFormDialog.tsx';
import { createTransaction, updateTransaction } from '../../api/transactions.ts';
import { createTemplate } from '../../api/templates.ts';
import { getDebts } from '../../api/debts.ts';
import { getTags } from '../../api/tags.ts';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../../api/transactions.ts', () => ({ createTransaction: vi.fn(), updateTransaction: vi.fn() }));
vi.mock('../../api/templates.ts', () => ({ createTemplate: vi.fn() }));
vi.mock('../../api/debts.ts', () => ({ getDebts: vi.fn() }));
vi.mock('../../api/tags.ts', () => ({ getTags: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));

// The three groups of categories. A debt category works as one of four kinds; "Bank loan" is one the user made.
const categories = [
  { _id: 'food', name: 'Food', type: 'expense', debtKind: null, color: '#F07D62', icon: 'utensils' },
  { _id: 'bank', name: 'Bank', type: 'expense', debtKind: null, color: '#94C24F', icon: 'landmark' },
  { _id: 'salary', name: 'Salary', type: 'income', debtKind: null, color: '#3DB383', icon: 'banknote' },
  { _id: 'borrow', name: 'Borrow', type: 'debt', debtKind: 'borrow', color: '#4A9FE3', icon: 'banknote' },
  { _id: 'lend', name: 'Lend', type: 'debt', debtKind: 'lend', color: '#F19A52', icon: 'hand-coins' },
  { _id: 'repay', name: 'Repay debt', type: 'debt', debtKind: 'repay', color: '#F07D62', icon: 'credit-card' },
  { _id: 'collect', name: 'Collect debt', type: 'debt', debtKind: 'collect', color: '#3DB383', icon: 'coins' },
  { _id: 'loan', name: 'Bank loan', type: 'debt', debtKind: 'repay', color: '#5D7FD8', icon: 'landmark' },
];

// The API lists every debt, also the settled ones
const debts = [
  { _id: 'nam', kind: 'borrow', person: 'Anh Nam', date: '2026-10-01T05:00:00.000Z', principal: 5000000, paid: 2000000, remaining: 3000000, status: 'open' },
  { _id: 'hoa', kind: 'borrow', person: 'Chị Hoa', date: '2026-10-01T05:00:00.000Z', principal: 800000, paid: 0, remaining: 800000, status: 'open' },
  { _id: 'lan', kind: 'lend', person: 'Lan', date: '2026-10-01T05:00:00.000Z', principal: 1500000, paid: 0, remaining: 1500000, status: 'open' },
  { _id: 'tuan', kind: 'borrow', person: 'Tuấn', date: '2026-10-01T05:00:00.000Z', principal: 1000000, paid: 1000000, remaining: 0, status: 'settled' },
  { _id: 'minh', kind: 'lend', person: 'Minh', date: '2026-10-01T05:00:00.000Z', principal: 200000, paid: 200000, remaining: 0, status: 'settled' },
];

const wallets = [
  { _id: 'vcb', name: 'Vietcombank', isDefault: false, archived: false },
  { _id: 'cash', name: 'Cash', isDefault: true, archived: false },
  { _id: 'old', name: 'Old card', isDefault: false, archived: true },
];

// A usual expense, at 01:30 on 26 October in Vietnam (still the 25th in UTC)
const lunch = {
  _id: 't1',
  type: 'expense',
  amount: 45000,
  note: 'Lunch',
  tags: ['work'],
  date: '2026-10-25T18:30:00.000Z',
  category: { _id: 'food', name: 'Food', color: '#F07D62', icon: 'utensils' },
  wallet: { _id: 'vcb', name: 'Vietcombank' },
};

// The 2,000,000 ₫ that were already paid back to Anh Nam
const payment = {
  _id: 't2',
  type: 'debt',
  debtKind: 'repay',
  amount: 2000000,
  note: '',
  tags: [],
  date: '2026-10-20T05:00:00.000Z',
  category: { _id: 'repay', name: 'Repay debt', color: '#F07D62', icon: 'credit-card' },
  wallet: { _id: 'cash', name: 'Cash' },
  debt: { _id: 'nam', kind: 'borrow', person: 'Anh Nam', dueDate: null },
};

// The transaction that opened a debt: borrowed money came in, lent money went out
const opening = (kind, name) => ({
  ...payment,
  _id: 't3',
  debtKind: kind,
  amount: 5000000,
  category: { _id: kind, name, color: '#4A9FE3', icon: 'banknote' },
  debt: { ...payment.debt, kind },
});

// What the API answers to a save
const saved = { _id: 'new', type: 'expense', category: { _id: 'food', name: 'Food' } };
// The error the API answers when it refuses something
const refusal = (code, message) => ({ response: { data: { code, message } } });

// onShow: the page goes to where the transaction can be seen, and gives back what returns to the filters before
function renderDialog(props = {}) {
  const goBack = vi.fn();
  const handlers = { onShow: vi.fn(() => goBack), onSaved: vi.fn(), onClose: vi.fn(), onDelete: vi.fn() };
  render(
    <MemoryRouter>
      <TransactionFormDialog transaction={null} categories={answered(categories)} wallets={wallets} {...handlers} {...props} />
    </MemoryRouter>
  );
  return { ...handlers, goBack };
}

const button = (name) => screen.getByRole('button', { name });
const amountBox = () => screen.getByLabelText('Amount');
// The categories on screen, in their order
const offeredCategories = () =>
  within(screen.getByRole('group', { name: 'Category' }))
    .getAllByRole('button')
    .map((chip) => chip.textContent);
// The list of debts appears once the API answered
const debtPicker = (label = 'Debt to pay back') => screen.findByRole('combobox', { name: label });

// The person at the keyboard, a new one for every test (see beforeEach)
let user;

async function choosePayment(person) {
  await user.click(button('Repay debt'));
  await debtPicker();
  return chooseOption('Debt to pay back', person, user);
}

async function retypeAmount(digits) {
  await user.clear(amountBox());
  await user.type(amountBox(), digits);
}

const save = () => user.click(button('Save transaction'));
const saveChanges = () => user.click(button('Save changes'));

beforeEach(() => {
  signIn();
  vi.clearAllMocks();
  // No pause after every key and click: the tests of this dialog have many steps, and on a busy computer the pauses add up
  user = userEvent.setup({ delay: null });
  // Today is 28 October in Vietnam (01:30), while it is still the 27th in UTC. Only the clock stands still.
  vi.useFakeTimers({ now: new Date('2026-10-27T18:30:00.000Z'), toFake: ['Date'] });
  getTags.mockResolvedValue([]);
  getDebts.mockResolvedValue(debts);
  createTransaction.mockResolvedValue(saved);
  updateTransaction.mockImplementation(async (id) => ({ ...saved, _id: id }));
  createTemplate.mockResolvedValue({ _id: 'template' });
});

afterEach(async () => {
  vi.useRealTimers();
  await signOut();
});

describe('TransactionFormDialog: more than what is available', () => {
  // 1,000,000 ₫ in Cash, 700,000 ₫ of it set aside; plenty in the bank
  const rich = [
    { _id: 'cash', name: 'Cash', isDefault: true, archived: false, balance: 1000000, saved: 700000, available: 300000 },
    { _id: 'vcb', name: 'Vietcombank', isDefault: false, archived: false, balance: 9000000, saved: 0, available: 9000000 },
  ];
  const warning = () => screen.queryByText(/more than what is available/);

  it('warns under the amount, and the expense can still be saved', async () => {
    const { onSaved } = renderDialog({ wallets: rich });
    await user.type(amountBox(), '300000');
    expect(warning()).not.toBeInTheDocument();

    await retypeAmount('400000');
    expect(warning()).toHaveTextContent(
      'This is 100,000 ₫ more than what is available in Cash (300,000 ₫), so it uses money you set aside. You can still save it.'
    );
    // The box screen readers listen to was there before the text
    expect(warning().closest('[role="status"]')).toBeInTheDocument();

    await retypeAmount('1200000');
    expect(warning()).toHaveTextContent('so its balance drops below zero');

    await user.click(button('Food'));
    await save();
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ amount: 1200000, walletId: 'cash' }), KEPT);
  });

  it('follows the wallet and the type', async () => {
    renderDialog({ wallets: rich });
    await user.type(amountBox(), '400000');
    expect(warning()).toBeInTheDocument();

    await chooseOption('Wallet', 'Vietcombank', user);
    expect(warning()).not.toBeInTheDocument();
    await chooseOption('Wallet', 'Cash', user);
    expect(warning()).toBeInTheDocument();

    // An income puts money in
    await user.click(button('Income'));
    expect(warning()).not.toBeInTheDocument();
  });

  it('counts the old amount of an expense that is edited', async () => {
    // The 400,000 ₫ are already out of the wallet
    const spent = [{ ...rich[0], balance: 600000, available: -100000 }, rich[1]];
    renderDialog({ wallets: spent, transaction: { ...lunch, amount: 400000, wallet: { _id: 'cash', name: 'Cash' } } });
    expect(warning()).not.toBeInTheDocument();

    await retypeAmount('450000');
    expect(warning()).toHaveTextContent('This is 150,000 ₫ more than what is available in Cash (300,000 ₫)');
    await retypeAmount('250000');
    expect(warning()).not.toBeInTheDocument();
  });

  it('warns for a payment that leaves the wallet too', async () => {
    renderDialog({ wallets: rich });
    await choosePayment(/Anh Nam/);
    await user.type(amountBox(), '500000');
    expect(warning()).toBeInTheDocument();
  });
});

describe('TransactionFormDialog: an expense or an income', () => {
  it('saves an expense of today in the default wallet', async () => {
    const { onSaved } = renderDialog();
    expect(screen.getByRole('dialog', { name: 'Add transaction' })).toBeInTheDocument();

    await user.type(amountBox(), '185000');
    await user.click(button('Food'));
    await save();

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(createTransaction).toHaveBeenCalledTimes(1);
    expect(createTransaction).toHaveBeenCalledWith(asNew({
      categoryId: 'food',
      amount: 185000,
      note: '',
      tags: [],
      walletId: 'cash',
      date: '2026-10-28T12:00:00+07:00',
    }), KEPT);
    // The API refuses a debt on a usual transaction, and nobody asked for a template
    expect(createTransaction.mock.calls[0][0]).not.toHaveProperty('debtId');
    expect(createTemplate).not.toHaveBeenCalled();
  });

  it('saves an income with everything the user filled in', async () => {
    renderDialog();
    await user.click(button('Income'));
    await user.type(amountBox(), '18500000');
    await user.click(button('Salary'));
    await chooseOption('Wallet', 'Vietcombank', user);
    await pickDate('Date', '2026-10-05', user);
    await user.type(screen.getByLabelText('Note'), '  October pay ');
    await user.type(screen.getByLabelText('Tags'), 'Job{Enter}');
    await save();

    expect(createTransaction).toHaveBeenCalledWith(asNew({
      categoryId: 'salary',
      amount: 18500000,
      note: 'October pay',
      tags: ['job'],
      walletId: 'vcb',
      date: '2026-10-05T12:00:00+07:00',
    }), KEPT);
  });

  it('starts in the default wallet and does not offer an archived one', async () => {
    renderDialog();
    expect(screen.getByRole('combobox', { name: 'Wallet' })).toHaveTextContent('Cash');
    expect(await chooseOption('Wallet', 'Cash', user)).toEqual(['Vietcombank', 'Cash']);
  });

  it('leaves the wallet to the server while the wallets are not there', async () => {
    renderDialog({ wallets: [] });
    expect(screen.queryByRole('combobox', { name: 'Wallet' })).not.toBeInTheDocument();

    await user.type(amountBox(), '45000');
    await user.click(button('Food'));
    await save();
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'food', amount: 45000 }), KEPT);
    expect(createTransaction.mock.calls[0][0]).not.toHaveProperty('walletId');
  });

  it('asks for an amount and for a category, and sends nothing before it has both', async () => {
    renderDialog();
    await save();
    expect(amountBox()).toHaveAccessibleDescription('Please enter an amount greater than 0.');
    expect(amountBox()).toHaveFocus();
    expect(screen.getByRole('group', { name: 'Category' })).toHaveAccessibleDescription('Please choose a category.');

    await user.type(amountBox(), '0');
    await save();
    expect(amountBox()).toHaveAccessibleDescription('Please enter an amount greater than 0.');

    await user.type(amountBox(), '45000');
    await save();
    expect(screen.getByRole('alert')).toHaveTextContent('Please choose a category.');
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('keeps only the digits of the amount, at most the 12 the API accepts, and groups them', async () => {
    renderDialog();
    await user.type(amountBox(), '12a34.5');
    expect(amountBox()).toHaveValue('12,345');

    await retypeAmount('9999999999991');
    expect(amountBox()).toHaveValue('999,999,999,999');
  });

  it('says so when the type has no category yet', async () => {
    renderDialog({ categories: answered(categories.filter((category) => category.type !== 'income')) });
    await user.click(button('Income'));

    expect(screen.getByText(/^No income categories yet\./)).toHaveTextContent('No income categories yet. Create one first.');
    expect(screen.getByRole('link', { name: 'Create one' })).toHaveAttribute('href', '/categories');
  });

  it('offers the tags used before', async () => {
    getTags.mockResolvedValue([{ tag: 'family', count: 12 }]);
    renderDialog();
    await user.type(amountBox(), '45000');
    await user.click(button('Food'));
    await user.click(await screen.findByRole('button', { name: /^#family/ }));
    await save();

    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ tags: ['family'] }), KEPT);
  });

  it('still saves an expense when the tags and the debts cannot be loaded', async () => {
    getTags.mockRejectedValue(new Error('offline'));
    getDebts.mockRejectedValue(new Error('offline'));
    const { onSaved } = renderDialog();
    await user.type(amountBox(), '45000');
    await user.click(button('Food'));
    await save();

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
  });

  it('Cancel closes it without saving', async () => {
    const { onClose } = renderDialog();
    await user.type(amountBox(), '45000');
    await user.click(button('Cancel'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(createTransaction).not.toHaveBeenCalled();
  });
});

describe('TransactionFormDialog: a debt payment', () => {
  it('offers the categories that pay a debt back in Expense, and the one that collects it in Income', async () => {
    renderDialog();
    // Never Borrow or Lend: they open a debt, and that needs a person
    expect(offeredCategories()).toEqual(['Food', 'Bank', 'Repay debt', 'Bank loan']);

    await user.click(button('Income'));
    expect(offeredCategories()).toEqual(['Salary', 'Collect debt']);
  });

  it('says where money that is borrowed or lent is recorded', () => {
    renderDialog();
    expect(screen.getByText(/^Borrowing or lending money\?/)).toHaveTextContent(
      'Borrowing or lending money? Create the debt in Debts.'
    );
    expect(screen.getByRole('link', { name: 'Create the debt in Debts.' })).toHaveAttribute('href', '/debts');
  });

  it('asks which open debt is paid back, with the person and what is left', async () => {
    renderDialog();
    expect(screen.queryByRole('combobox', { name: 'Debt to pay back' })).not.toBeInTheDocument();

    const options = await choosePayment(/Anh Nam/);
    // Not the debt that is settled (Tuấn), nor the money that other people owe (Lan, Minh)
    expect(options).toEqual(['Choose a debt', 'Anh Nam · 3,000,000 ₫ left', 'Chị Hoa · 800,000 ₫ left']);
    expect(await debtPicker()).toHaveTextContent('Anh Nam · 3,000,000 ₫ left');
  });

  it('asks which open loan is collected when the money comes in', async () => {
    renderDialog();
    await user.click(button('Income'));
    await user.click(button('Collect debt'));
    await debtPicker('Loan to collect');

    expect(await chooseOption('Loan to collect', /Lan/, user)).toEqual(['Choose a debt', 'Lan · 1,500,000 ₫ left']);
    expect(screen.getByText('Interest is a transaction of its own: add it in Income › Interest.')).toBeInTheDocument();
  });

  it('says how much can be paid at most, and where the interest goes', async () => {
    renderDialog();
    await choosePayment(/Chị Hoa/);

    expect(screen.getByText('At most 800,000 ₫: what is left of this debt.')).toBeInTheDocument();
    expect(screen.getByText('Interest is a transaction of its own: add it in Expense › Bank.')).toBeInTheDocument();
  });

  it('sends the payment with the debt it pays back', async () => {
    const { onSaved } = renderDialog();
    await user.type(amountBox(), '1500000');
    await choosePayment(/Anh Nam/);
    await user.type(screen.getByLabelText('Note'), 'Second part');
    await save();

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(createTransaction).toHaveBeenCalledWith({
      categoryId: 'repay',
      debtId: 'nam',
      amount: 1500000,
      note: 'Second part',
      tags: [],
      walletId: 'cash',
      date: '2026-10-28T12:00:00+07:00',
    });
  });

  it('refuses a payment without its debt', async () => {
    renderDialog();
    await user.type(amountBox(), '500000');
    await user.click(button('Repay debt'));
    expect(await debtPicker()).toHaveTextContent('Choose a debt');
    await save();

    expect(screen.getByRole('alert')).toHaveTextContent('Please choose the debt this payment is for.');
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('refuses more than what is left, without asking the API, and accepts all of it', async () => {
    renderDialog();
    await user.type(amountBox(), '3000001');
    await choosePayment(/Anh Nam/);
    await save();
    expect(screen.getByRole('alert')).toHaveTextContent('The amount is more than what is left (3,000,000 ₫).');
    expect(createTransaction).not.toHaveBeenCalled();

    await retypeAmount('3000000');
    await save();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ amount: 3000000, debtId: 'nam' }));
  });

  it.each([
    {
      side: 'Expense',
      category: 'Repay debt',
      kind: 'borrow',
      start: /^You have no debt to pay back\./,
      hint: 'You have no debt to pay back. Borrowed money? Record it in Debts first.',
    },
    {
      side: 'Income',
      category: 'Collect debt',
      kind: 'lend',
      start: /^Nobody owes you money right now\./,
      hint: 'Nobody owes you money right now. Lent money? Record it in Debts first.',
    },
  ])('$category: says so when no debt is open for it', async ({ side, category, kind, start, hint }) => {
    // The list is not empty: it has a settled debt of this kind, and the debts of the other kind
    getDebts.mockResolvedValue(debts.filter((debt) => debt.kind !== kind || debt.status === 'settled'));
    renderDialog();
    await user.click(button(side));
    await user.click(button(category));

    expect(await screen.findByText(start)).toHaveTextContent(hint);
    expect(screen.getByRole('link', { name: 'Record it in Debts' })).toHaveAttribute('href', '/debts');
    expect(screen.queryByRole('combobox', { name: /debt|loan/i })).not.toBeInTheDocument();
  });

  it('refuses a day before the day of the debt, without asking the API, and accepts that day', async () => {
    renderDialog();
    await choosePayment(/^Anh Nam/);
    await user.type(amountBox(), '1000000');
    await pickDate('Date', '2026-09-30', user);
    await save();
    expect(screen.getByRole('alert')).toHaveTextContent('A payment cannot be before the day of the debt (1 Oct 2026).');
    expect(createTransaction).not.toHaveBeenCalled();

    await pickDate('Date', '2026-10-01', user);
    await save();
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ debtId: 'nam', date: '2026-10-01T12:00:00+07:00' }));
  });

  it('says that the debts are on their way', async () => {
    let answer;
    getDebts.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderDialog();
    await user.click(button('Repay debt'));
    expect(screen.getByText('Loading your debts…')).toBeInTheDocument();

    await act(async () => answer(debts));
    expect(screen.queryByText('Loading your debts…')).not.toBeInTheDocument();
    expect(await debtPicker()).toBeInTheDocument();
  });

  it('says when the debts could not be loaded, and "Try again" loads them', async () => {
    getDebts.mockRejectedValueOnce(new Error('offline'));
    renderDialog();
    await user.click(button('Repay debt'));
    expect(await screen.findByText('Your debts could not be loaded.')).toBeInTheDocument();
    // Not that there is nothing to pay back: that is not known
    expect(screen.queryByText(/^You have no debt to pay back\./)).not.toBeInTheDocument();

    await user.click(button('Try again'));
    expect(await debtPicker()).toHaveTextContent('Choose a debt');
    expect(screen.queryByText('Your debts could not be loaded.')).not.toBeInTheDocument();
  });

  it('forgets the category and the debt when the type changes', async () => {
    renderDialog();
    await user.type(amountBox(), '500000');
    await choosePayment(/Anh Nam/);

    await user.click(button('Income'));
    expect(screen.queryByRole('combobox', { name: 'Debt to pay back' })).not.toBeInTheDocument();
    await save();
    expect(screen.getByRole('alert')).toHaveTextContent('Please choose a category.');
    expect(createTransaction).not.toHaveBeenCalled();

    // Back in Expense nothing of the first choice is left
    await user.click(button('Expense'));
    expect(button('Repay debt')).toHaveAttribute('aria-pressed', 'false');
    await user.click(button('Repay debt'));
    expect(await debtPicker()).toHaveTextContent('Choose a debt');
  });

  it('sends no debt when a usual category is chosen after all', async () => {
    renderDialog();
    await user.type(amountBox(), '500000');
    await choosePayment(/Anh Nam/);
    await user.click(button('Food'));
    expect(screen.queryByRole('combobox', { name: 'Debt to pay back' })).not.toBeInTheDocument();
    await save();

    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'food', amount: 500000 }), KEPT);
    expect(createTransaction.mock.calls[0][0]).not.toHaveProperty('debtId');
  });

  it('asks for the debt again after a usual category, but not between two debt categories', async () => {
    renderDialog();
    await choosePayment(/Anh Nam/);
    await user.click(button('Bank loan'));
    expect(await debtPicker()).toHaveTextContent('Anh Nam');

    await user.click(button('Food'));
    await user.click(button('Bank loan'));
    expect(await debtPicker()).toHaveTextContent('Choose a debt');
  });

  it('keeps the category and the debt when the type that is already chosen is clicked', async () => {
    renderDialog();
    await choosePayment(/Anh Nam/);
    await user.click(button('Expense'));

    expect(button('Repay debt')).toHaveAttribute('aria-pressed', 'true');
    expect(await debtPicker()).toHaveTextContent('Anh Nam');
  });
});

describe('TransactionFormDialog: editing an expense or an income', () => {
  it('starts from the transaction and sends its fields, without the date nobody touched', async () => {
    const { onSaved } = renderDialog({ transaction: lunch });
    expect(screen.getByRole('dialog', { name: 'Edit transaction' })).toBeInTheDocument();
    expect(button('Expense')).toHaveAttribute('aria-pressed', 'true');
    expect(amountBox()).toHaveValue('45,000');
    expect(button('Food')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('combobox', { name: 'Wallet' })).toHaveTextContent('Vietcombank');
    expect(screen.getByLabelText('Date')).toHaveValue('2026-10-26'); // the day in Vietnam
    expect(screen.getByLabelText('Note')).toHaveValue('Lunch');
    expect(button('Remove tag work')).toBeInTheDocument();

    await retypeAmount('60000');
    await saveChanges();

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ ...saved, _id: 't1' }));
    expect(updateTransaction).toHaveBeenCalledWith('t1', {
      categoryId: 'food',
      amount: 60000,
      note: 'Lunch',
      tags: ['work'],
      walletId: 'vcb',
    }, KEPT);
    // The API would replace the time of day, so an untouched date is not sent
    expect(updateTransaction.mock.calls[0][1]).not.toHaveProperty('date');
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('sends the date when it changed', async () => {
    renderDialog({ transaction: lunch });
    await pickDate('Date', '2026-10-24', user);
    await saveChanges();

    expect(updateTransaction).toHaveBeenCalledWith('t1', expect.objectContaining({ date: '2026-10-24T12:00:00+07:00' }), KEPT);
  });

  it('can become an income, but never a debt payment', async () => {
    renderDialog({ transaction: lunch });
    expect(offeredCategories()).toEqual(['Food', 'Bank']);

    await user.click(button('Income'));
    expect(offeredCategories()).toEqual(['Salary']);
    await user.click(button('Salary'));
    await saveChanges();
    expect(updateTransaction).toHaveBeenCalledWith('t1', expect.objectContaining({ categoryId: 'salary' }), KEPT);
  });

  it('keeps the archived wallet it is in', async () => {
    renderDialog({ transaction: { ...lunch, wallet: { _id: 'old', name: 'Old card' } } });
    expect(screen.getByRole('combobox', { name: 'Wallet' })).toHaveTextContent('Old card');

    expect(await chooseOption('Wallet', 'Old card', user)).toEqual(['Vietcombank', 'Cash', 'Old card']);
    await saveChanges();
    expect(updateTransaction).toHaveBeenCalledWith('t1', expect.objectContaining({ walletId: 'old' }), KEPT);
  });

  it('has a Delete button that hands the transaction to the page', async () => {
    const { onDelete } = renderDialog({ transaction: lunch });
    await user.click(button('Delete'));

    expect(onDelete).toHaveBeenCalledWith(lunch);
  });
});

describe('TransactionFormDialog: editing a debt transaction', () => {
  it('keeps the type of a payment and only offers the categories of its kind', async () => {
    renderDialog({ transaction: payment });

    expect(screen.getByText('A payment of the debt with Anh Nam.')).toBeInTheDocument();
    // Its money goes out, so it is on the side of the expenses
    expect(button('Expense')).toHaveAttribute('aria-pressed', 'true');
    expect(button('Expense')).toBeDisabled();
    expect(button('Income')).toBeDisabled();
    expect(offeredCategories()).toEqual(['Repay debt', 'Bank loan']);
    // The expense categories are left out on purpose, so nothing says that there are none
    expect(screen.queryByText(/^No expense categories yet/)).not.toBeInTheDocument();
    expect(await debtPicker()).toHaveTextContent('Anh Nam · 3,000,000 ₫ left');
  });

  it('counts its own old amount in what it can be at most', async () => {
    renderDialog({ transaction: payment });
    // 3,000,000 ₫ are left, and the 2,000,000 ₫ of this payment can be used again
    expect(await screen.findByText('At most 5,000,000 ₫: what is left of this debt.')).toBeInTheDocument();

    await retypeAmount('5000001');
    await saveChanges();
    expect(screen.getByRole('alert')).toHaveTextContent('The amount is more than what is left (5,000,000 ₫).');
    expect(updateTransaction).not.toHaveBeenCalled();

    await retypeAmount('5000000');
    await saveChanges();
    expect(updateTransaction).toHaveBeenCalledWith('t2', expect.objectContaining({ amount: 5000000 }));
  });

  it('cannot move before the day of its debt', async () => {
    renderDialog({ transaction: payment });
    await debtPicker();
    await pickDate('Date', '2026-09-30', user);
    await saveChanges();
    expect(screen.getByRole('alert')).toHaveTextContent('A payment cannot be before the day of the debt (1 Oct 2026).');
    expect(updateTransaction).not.toHaveBeenCalled();
  });

  it('does not send the debt when it stays the same', async () => {
    renderDialog({ transaction: payment });
    await debtPicker();
    await user.click(button('Bank loan')); // another category of the same kind keeps the debt
    expect(await debtPicker()).toHaveTextContent('Anh Nam · 3,000,000 ₫ left');
    await saveChanges();

    expect(updateTransaction).toHaveBeenCalledWith('t2', { categoryId: 'loan', amount: 2000000, note: '', tags: [], walletId: 'cash' });
    expect(updateTransaction.mock.calls[0][1]).not.toHaveProperty('debtId');
  });

  it('sends the other debt when it moves there, for at most what is left of that one', async () => {
    renderDialog({ transaction: payment });
    await debtPicker();
    await chooseOption('Debt to pay back', /Chị Hoa/, user);
    // The old amount was paid to Anh Nam, so it does not count here
    expect(screen.getByText('At most 800,000 ₫: what is left of this debt.')).toBeInTheDocument();
    await saveChanges();
    expect(screen.getByRole('alert')).toHaveTextContent('The amount is more than what is left (800,000 ₫).');
    expect(updateTransaction).not.toHaveBeenCalled();

    await retypeAmount('800000');
    await saveChanges();
    expect(updateTransaction).toHaveBeenCalledWith('t2', expect.objectContaining({ amount: 800000, debtId: 'hoa' }));
  });

  it('still offers its own debt when this payment settled it', async () => {
    const lastPayment = { ...payment, amount: 1000000, debt: { ...payment.debt, _id: 'tuan', person: 'Tuấn' } };
    renderDialog({ transaction: lastPayment });
    expect(await debtPicker()).toHaveTextContent('Tuấn · 0 ₫ left');
    expect(screen.getByText('At most 1,000,000 ₫: what is left of this debt.')).toBeInTheDocument();

    expect(await chooseOption('Debt to pay back', /Tuấn/, user)).toEqual([
      'Anh Nam · 3,000,000 ₫ left',
      'Chị Hoa · 800,000 ₫ left',
      'Tuấn · 0 ₫ left',
    ]);
  });

  it.each([
    { kind: 'borrow', name: 'Borrow', side: 'Income' },
    { kind: 'lend', name: 'Lend', side: 'Expense' },
  ])('keeps the opening of a debt ($name) in $side, with no debt to choose', async ({ kind, name, side }) => {
    renderDialog({ transaction: opening(kind, name) });

    expect(screen.getByText('This transaction opened the debt with Anh Nam.')).toBeInTheDocument();
    expect(button(side)).toHaveAttribute('aria-pressed', 'true');
    expect(button(side)).toBeDisabled();
    expect(offeredCategories()).toEqual([name]);
    // Its debt is the one it opened, so the dialog does not even look for others
    expect(screen.queryByText('Loading your debts…')).not.toBeInTheDocument();

    await retypeAmount('6000000');
    await saveChanges();
    expect(updateTransaction).toHaveBeenCalledWith('t3', { categoryId: kind, amount: 6000000, note: '', tags: [], walletId: 'cash' });
    // The API refuses a debt on an opening: it already has its own
    expect(updateTransaction.mock.calls[0][1]).not.toHaveProperty('debtId');
    expect(screen.queryByRole('combobox', { name: /debt|loan/i })).not.toBeInTheDocument();
  });
});

describe('TransactionFormDialog: while saving and when the API refuses', () => {
  it('cannot be sent twice or closed while it saves', async () => {
    let answer;
    createTransaction.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { onShow, goBack, onSaved } = renderDialog();
    await user.type(amountBox(), '45000');
    await user.click(button('Food'));
    await save();

    // The transaction is in the list already, so the dialog is out of sight. Nothing in it can be clicked while it leaves.
    expect(onShow).toHaveBeenCalledWith(expect.objectContaining({ amount: 45000 }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    for (const name of ['Saving…', 'Cancel', 'Close']) {
      expect(screen.getByRole('button', { name, hidden: true })).toBeDisabled();
    }
    expect(onSaved).not.toHaveBeenCalled();

    await act(async () => answer(saved));
    expect(onSaved).toHaveBeenCalledWith(saved);
    expect(goBack).not.toHaveBeenCalled();
  });

  it('stays open with what was typed when a new payment is refused', async () => {
    // Another device paid a part of the debt after this list was loaded
    createTransaction.mockRejectedValue(refusal('PAYMENT_TOO_MUCH', 'Refused'));
    const { goBack, onSaved, onClose } = renderDialog();
    await user.type(amountBox(), '3000000');
    await choosePayment(/Anh Nam/);
    await save();

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('The amount is more than what is left of this debt'));
    // The list is the one from before
    expect(goBack).toHaveBeenCalledTimes(1);
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(amountBox()).toHaveValue('3,000,000');
    expect(await debtPicker()).toHaveTextContent('Anh Nam');
    expect(button('Save transaction')).toBeEnabled();
  });

  it('stays open when an edit is refused', async () => {
    updateTransaction.mockRejectedValue(refusal('DEBT_BELOW_PAID', 'Refused'));
    const { onSaved } = renderDialog({ transaction: opening('borrow', 'Borrow') });
    await retypeAmount('1000000');
    await saveChanges();

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('The amount cannot be less than what was already paid back')
    );
    expect(onSaved).not.toHaveBeenCalled();
    expect(amountBox()).toHaveValue('1,000,000');
    expect(button('Save changes')).toBeEnabled();
  });
});

describe('TransactionFormDialog: save as template', () => {
  const templateBox = () => screen.getByRole('checkbox', { name: 'Save as template' });

  it('also keeps the category, the amount and the note under the name the user types', async () => {
    const { onSaved } = renderDialog();
    await user.type(amountBox(), '35000');
    await user.click(button('Food'));
    await user.type(screen.getByLabelText('Note'), 'Coffee');
    await user.click(templateBox());
    await user.type(screen.getByLabelText('Template name'), ' Morning coffee ');
    await save();

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(createTemplate).toHaveBeenCalledWith({ name: 'Morning coffee', categoryId: 'food', amount: 35000, note: 'Coffee' });
    expect(toast.success).toHaveBeenCalledWith('Template saved');
  });

  it.each([
    { note: 'Coffee', name: 'Coffee', from: 'the note' },
    // The API accepts at most 40 characters in the name of a template
    {
      note: 'Coffee with the team after the October meeting',
      name: 'Coffee with the team after the October m',
      from: 'the first 40 characters of a long note',
    },
    { note: '', name: 'Food', from: 'the category when there is no note' },
  ])('without a name it takes $from', async ({ note, name }) => {
    renderDialog();
    await user.type(amountBox(), '35000');
    await user.click(button('Food'));
    if (note) await user.type(screen.getByLabelText('Note'), note);
    await user.click(templateBox());
    await save();

    await waitFor(() => expect(createTemplate).toHaveBeenCalledWith(expect.objectContaining({ name, note })));
  });

  it('a template that fails does not look like the transaction failed', async () => {
    createTemplate.mockRejectedValue(refusal('CATEGORY_NOT_FOUND', 'Refused'));
    const { onSaved } = renderDialog();
    await user.type(amountBox(), '35000');
    await user.click(button('Food'));
    await user.click(templateBox());
    await save();

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(toast.error).toHaveBeenCalledWith('The transaction was saved, but the template was not: Category not found');
  });

  it('is not offered for a debt payment: a template has no debt', async () => {
    renderDialog();
    expect(templateBox()).toBeInTheDocument();
    await user.click(button('Repay debt'));
    expect(screen.queryByRole('checkbox', { name: 'Save as template' })).not.toBeInTheDocument();
  });

  it('saves no template when a debt category is chosen after the box was ticked', async () => {
    const { onSaved } = renderDialog();
    await user.type(amountBox(), '500000');
    await user.click(button('Food'));
    await user.click(templateBox());
    await choosePayment(/Anh Nam/);
    await save();

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'repay' }));
    expect(createTemplate).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('is not offered in the edit of a debt transaction', () => {
    renderDialog({ transaction: opening('lend', 'Lend') });
    expect(screen.queryByRole('checkbox', { name: 'Save as template' })).not.toBeInTheDocument();
  });
});
