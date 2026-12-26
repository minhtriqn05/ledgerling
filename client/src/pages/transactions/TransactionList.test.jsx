import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '../../i18n/index.js';
import TransactionList from './TransactionList.jsx';

const category = { _id: 'c1', name: 'Bills', color: '#F19A52' };
const base = { category, type: 'expense', amount: 100000, date: '2026-10-01T05:00:00.000Z', tags: [] };

// 2,000,000 ₫ of a debt: borrow and lend open it, repay and collect pay it back
const debtRow = (debtKind, name) => ({
  ...base,
  _id: debtKind,
  type: 'debt',
  debtKind,
  amount: 2000000,
  note: '',
  category: { _id: 'c2', name, color: '#4A9FE3', icon: 'credit-card' },
  debt: { _id: 'd1', person: 'Anh Nam' },
});

// Money set aside for a savings goal: an expense in a hidden category, which got its name in the language of the sign-up
const savingRow = {
  ...base,
  _id: 's1',
  amount: 2000000,
  note: 'Saved for Macbook',
  category: { _id: 'c3', name: 'Tiết kiệm', color: '#3DB383', icon: 'piggy-bank' },
  goal: { _id: 'g1', name: 'Macbook' },
};

function renderList(transactions, props = {}) {
  const handlers = { onOpen: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onTagClick: vi.fn() };
  render(<TransactionList transactions={transactions} {...handlers} {...props} />);
  return handlers;
}

describe('TransactionList', () => {
  it('shows the Recurring label in the table and in the phone list', () => {
    renderList([{ ...base, _id: 't1', note: 'Rent', recurringRuleId: 'r1' }]);
    // One in the table, one in the phone list (the css hides one of them)
    expect(screen.getAllByText('Recurring')).toHaveLength(2);
  });

  it('shows no label on a normal transaction', () => {
    renderList([{ ...base, _id: 't2', note: 'Lunch' }]);
    expect(screen.queryByText('Recurring')).not.toBeInTheDocument();
  });
});

describe('TransactionList: debts', () => {
  it('marks a debt transaction with the Debt label, in the table and in the phone list', () => {
    renderList([debtRow('repay', 'Repay debt')]);
    expect(screen.getAllByText('Debt')).toHaveLength(2);
  });

  it('shows no Debt label on an expense, an income or a savings line', () => {
    renderList([
      { ...base, _id: 't3', note: 'Lunch' },
      { ...base, _id: 't4', type: 'income', note: 'Pay' },
      savingRow,
    ]);
    expect(screen.queryByText('Debt')).not.toBeInTheDocument();
  });

  it.each([
    { kind: 'borrow', name: 'Borrow', amount: '+2,000,000 ₫' },
    { kind: 'collect', name: 'Collect debt', amount: '+2,000,000 ₫' },
    { kind: 'lend', name: 'Lend', amount: '−2,000,000 ₫' },
    { kind: 'repay', name: 'Repay debt', amount: '−2,000,000 ₫' },
  ])('$name: the sign follows the money of the wallet, $amount', ({ kind, name, amount }) => {
    renderList([debtRow(kind, name)]);
    expect(screen.getAllByText(amount)).toHaveLength(2);
  });

  it('names a debt transaction without a note after its category and the person', () => {
    renderList([debtRow('repay', 'Repay debt')], { onToggle: vi.fn(), onToggleAll: vi.fn() });
    const row = within(screen.getByTestId('transaction-row'));

    expect(row.getByRole('button', { name: 'Open details of Repay debt · Anh Nam' })).toHaveTextContent('Repay debt · Anh Nam');
    // The checkbox and the icon buttons have no text of their own: a screen reader reads the same name
    expect(row.getByRole('checkbox', { name: 'Select Repay debt · Anh Nam' })).toBeInTheDocument();
    expect(row.getByRole('button', { name: 'Edit Repay debt · Anh Nam' })).toBeInTheDocument();
    expect(row.getByRole('button', { name: 'Delete Repay debt · Anh Nam' })).toBeInTheDocument();
    expect(within(screen.getByRole('list')).getByText('Repay debt · Anh Nam')).toBeInTheDocument();
  });

  it('shows the note of a debt transaction when it has one', () => {
    renderList([{ ...debtRow('borrow', 'Borrow'), note: 'Motorbike repair' }]);
    expect(screen.getAllByText('Motorbike repair')).toHaveLength(2);
    expect(screen.queryByText('Borrow · Anh Nam')).not.toBeInTheDocument();
  });

  it('a debt transaction can be edited and deleted', async () => {
    const payment = debtRow('repay', 'Repay debt');
    const { onEdit, onDelete } = renderList([payment]);

    await userEvent.click(screen.getByRole('button', { name: /^Edit/ }));
    expect(onEdit).toHaveBeenCalledWith(payment);
    await userEvent.click(screen.getByRole('button', { name: /^Delete/ }));
    expect(onDelete).toHaveBeenCalledWith(payment);
  });
});

describe('TransactionList: savings', () => {
  it('shows Savings as the category of a savings line, not the name of its hidden category', () => {
    renderList([savingRow]);

    expect(within(screen.getByTestId('transaction-row')).getByText('Savings')).toBeInTheDocument();
    expect(within(screen.getByRole('list')).getByText('Savings · 1 Oct')).toBeInTheDocument();
    expect(screen.queryByText(/Tiết kiệm/)).not.toBeInTheDocument();
  });

  it('shows money that was set aside with a minus sign', () => {
    renderList([savingRow]);
    expect(screen.getAllByText('−2,000,000 ₫')).toHaveLength(2);
  });

  it('shows money that was taken back from savings with a plus sign', () => {
    // The API sends a negative expense for it
    renderList([{ ...savingRow, amount: -500000, note: 'Taken out of Macbook' }]);
    expect(screen.getAllByText('+500,000 ₫')).toHaveLength(2);
  });

  it('a savings line can be deleted but not edited', async () => {
    const { onDelete } = renderList([savingRow]);
    expect(screen.queryByRole('button', { name: /^Edit/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Delete Saved for Macbook' }));
    expect(onDelete).toHaveBeenCalledWith(savingRow);
  });

  it('a click on a savings line opens its details, never the form', async () => {
    const { onOpen, onEdit } = renderList([savingRow]);
    await userEvent.click(screen.getByText('01/10/2026'));

    expect(onOpen).toHaveBeenCalledWith(savingRow);
    expect(onEdit).not.toHaveBeenCalled();
  });
});

describe('TransactionList in Vietnamese', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it('uses the words and the money format of the language', async () => {
    await i18n.changeLanguage('vi');
    // The categories keep the names they have, here from a sign-up in English
    renderList([debtRow('repay', 'Repay debt'), { ...savingRow, category: { ...savingRow.category, name: 'Savings' } }]);
    const [payment, saving] = screen.getAllByTestId('transaction-row');

    expect(within(payment).getByText('Vay nợ')).toBeInTheDocument();
    expect(within(payment).getByText('−2.000.000đ')).toBeInTheDocument();
    expect(within(saving).getByText('Tiết kiệm')).toBeInTheDocument();
  });
});
