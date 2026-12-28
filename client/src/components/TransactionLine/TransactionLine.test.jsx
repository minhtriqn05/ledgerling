import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '../../i18n/index.ts';
import TransactionLines from './TransactionLine.tsx';
import { renderInApp } from '../../test/inApp.jsx';

// Transactions as the API returns them. Each test changes only what it needs.
// 18:30 on the 24th in UTC is 01:30 on the 25th in Vietnam, the day the app shows.
const date = '2026-10-24T18:30:00.000Z';

const lunch = {
  _id: 't1',
  type: 'expense',
  amount: 45000,
  note: 'Lunch',
  date,
  category: { _id: 'c1', name: 'Food', color: '#F07D62', type: 'expense' },
};

const salary = {
  _id: 't2',
  type: 'income',
  amount: 18500000,
  note: 'October salary',
  date,
  category: { _id: 'c2', name: 'Work', color: '#3DB383', type: 'income' },
};

// The first transaction of a debt, or a payment of it
function makeDebtTransaction(debtKind, categoryName, overrides = {}) {
  return {
    _id: `t-${debtKind}`,
    type: 'debt',
    debtKind,
    debt: { _id: 'd1', person: 'Anh Nam', kind: 'borrow', dueDate: null },
    amount: 5000000,
    note: '',
    date,
    category: { _id: `c-${debtKind}`, name: categoryName, color: '#F2B84B', type: 'debt', debtKind },
    ...overrides,
  };
}

// Money set aside for a savings goal. Its hidden category was named by the server, in the language the account had then.
const setAside = {
  _id: 't3',
  type: 'expense',
  amount: 2000000,
  note: 'For the laptop',
  date,
  goal: { _id: 'g1', name: 'Laptop', color: '#4A9FE3' },
  category: { _id: 'c3', name: 'Épargne', color: '#3DB383', type: 'saving' },
};

function renderRows(transactions, props = {}) {
  renderInApp(<TransactionLines transactions={transactions} showDate {...props} />);
  return screen.getAllByRole('listitem').map((row) => within(row));
}

// It is 2026: a day of this year has no year
beforeEach(() => void vi.useFakeTimers({ now: new Date('2026-10-26T05:00:00.000Z'), toFake: ['Date'] }));
afterEach(() => vi.useRealTimers());

describe('TransactionLines', () => {
  it('shows the note, the category with the day, and the amount: minus for an expense, plus for an income', () => {
    const [first, second] = renderRows([lunch, salary]);

    expect(first.getByText('Lunch')).toBeInTheDocument();
    expect(first.getByText('Food · 25 Oct')).toBeInTheDocument();
    expect(first.getByText('−45,000 ₫')).toBeInTheDocument();

    expect(second.getByText('October salary')).toBeInTheDocument();
    expect(second.getByText('Work · 25 Oct')).toBeInTheDocument();
    expect(second.getByText('+18,500,000 ₫')).toBeInTheDocument();
  });

  it('has the category as the title of a transaction without a note', () => {
    const [row] = renderRows([{ ...lunch, note: '' }]);

    expect(row.getByText('Food')).toBeInTheDocument();
    expect(row.getByText('Food · 25 Oct')).toBeInTheDocument();
  });

  it('opens the details of the one that is pressed', async () => {
    const { lent } = renderInApp(<TransactionLines transactions={[lunch, salary]} />);
    await userEvent.click(screen.getByRole('button', { name: /October salary/ }));
    expect(lent.openDetails).toHaveBeenCalledExactlyOnceWith(salary);
  });

  it('says where the money is, its tags, that a rule wrote it, and that it is only on this device so far', () => {
    const [row, usual] = renderRows([{ ...lunch, wallet: { name: 'Cash' }, tags: ['work'], recurringRuleId: 'r1', waiting: true }, salary]);
    expect(row.getByText(/^Food · Cash · 25 Oct/)).toHaveTextContent('Food · Cash · 25 Oct #workRecurringWaiting to sync');
    expect(usual.queryByText('Recurring')).not.toBeInTheDocument();
    expect(usual.queryByText('Waiting to sync')).not.toBeInTheDocument();
  });

  it('leaves out the day in a list that is about one day', () => {
    const [row] = renderRows([lunch], { showDate: false });

    expect(row.getByText('Lunch')).toBeInTheDocument();
    expect(row.getByText('Food')).toBeInTheDocument();
    expect(row.queryByText(/25 Oct/)).not.toBeInTheDocument();
  });

  // The sign follows the money of the wallet
  it.each([
    ['borrow', 'Borrow', '+5,000,000 ₫'],
    ['collect', 'Collect debt', '+5,000,000 ₫'],
    ['lend', 'Lend', '−5,000,000 ₫'],
    ['repay', 'Repay debt', '−5,000,000 ₫'],
  ])('shows a "%s" transaction with the Debt label, the person and the way its money went', (debtKind, name, amount) => {
    const [row] = renderRows([makeDebtTransaction(debtKind, name)]);

    expect(row.getByText(`${name} · Anh Nam`)).toBeInTheDocument();
    expect(row.getByText('Debt · 25 Oct')).toBeInTheDocument();
    expect(row.getByText(amount)).toBeInTheDocument();
  });

  it('keeps the Debt label of a debt transaction that has a note', () => {
    const [row] = renderRows([makeDebtTransaction('borrow', 'Borrow', { note: 'Bike repair' })]);

    expect(row.getByText('Bike repair')).toBeInTheDocument();
    expect(row.getByText('Debt · 25 Oct')).toBeInTheDocument();
  });

  it('gives the Debt label to debt transactions only', () => {
    const rows = renderRows([lunch, salary, setAside]);

    for (const row of rows) expect(row.queryByText(/Debt/)).not.toBeInTheDocument();
  });

  it('calls money set aside "Savings", whatever name its category has, with a minus', () => {
    const [withNote, withoutNote] = renderRows([setAside, { ...setAside, _id: 't4', note: '' }]);

    expect(withNote.getByText('For the laptop')).toBeInTheDocument();
    expect(withNote.getByText('Savings · 25 Oct')).toBeInTheDocument();
    expect(withNote.getByText('−2,000,000 ₫')).toBeInTheDocument();
    expect(withoutNote.getByText('Savings')).toBeInTheDocument();
    expect(screen.queryByText(/Épargne/)).not.toBeInTheDocument();
  });

  it('shows money taken back from savings with a plus', () => {
    // The API sends it as an expense below 0
    const [row] = renderRows([{ ...setAside, amount: -500000, note: 'Back from the laptop' }]);

    expect(row.getByText('Savings · 25 Oct')).toBeInTheDocument();
    expect(row.getByText('+500,000 ₫')).toBeInTheDocument();
  });
});

describe('TransactionLines in Vietnamese', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it('has the labels "Vay nợ" and "Tiết kiệm" and amounts with đ', async () => {
    await i18n.changeLanguage('vi');
    const [debt, saving] = renderRows([makeDebtTransaction('repay', 'Trả nợ'), setAside], { showDate: false });

    expect(debt.getByText('Trả nợ · Anh Nam')).toBeInTheDocument();
    expect(debt.getByText('Vay nợ')).toBeInTheDocument();
    expect(debt.getByText('−5.000.000đ')).toBeInTheDocument();
    expect(saving.getByText('Tiết kiệm')).toBeInTheDocument();
    expect(saving.getByText('−2.000.000đ')).toBeInTheDocument();
  });
});
