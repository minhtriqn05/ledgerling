import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '../../i18n/index.js';
import TransactionList, { TABLE_WIDTH } from './TransactionList.jsx';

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

// Only the layout that has room is drawn. jsdom lays nothing out, so the tests say how wide the list is.
const PHONE = 390;
const LAYOUTS = [
  ['the table', 1200],
  ['the phone list', PHONE],
];
const setWidth = (width) => vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(width);
afterEach(() => vi.restoreAllMocks());

function renderList(transactions, props = {}) {
  const handlers = { onOpen: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onTagClick: vi.fn() };
  const { unmount } = render(<TransactionList transactions={transactions} {...handlers} {...props} />);
  return { ...handlers, unmount };
}

describe('TransactionList', () => {
  it('is a table where that has room, and a list of cards where it has not', () => {
    setWidth(TABLE_WIDTH + 1);
    const { unmount } = renderList([{ ...base, _id: 't1', note: 'Rent' }]);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    unmount();

    setWidth(TABLE_WIDTH);
    renderList([{ ...base, _id: 't1', note: 'Rent' }]);
    expect(screen.getByRole('list')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getAllByText('Rent')).toHaveLength(1);
  });

  it.each(LAYOUTS)('shows the Recurring label in %s', (_name, width) => {
    setWidth(width);
    renderList([{ ...base, _id: 't1', note: 'Rent', recurringRuleId: 'r1' }]);
    expect(screen.getByText('Recurring')).toBeInTheDocument();
  });

  it('shows no label on a normal transaction', () => {
    renderList([{ ...base, _id: 't2', note: 'Lunch' }]);
    expect(screen.queryByText('Recurring')).not.toBeInTheDocument();
  });
});

describe('TransactionList: debts', () => {
  it.each(LAYOUTS)('marks a debt transaction with the Debt label in %s', (_name, width) => {
    setWidth(width);
    renderList([debtRow('repay', 'Repay debt')]);
    expect(screen.getByText('Debt')).toBeInTheDocument();
  });

  it.each(LAYOUTS)('shows no Debt label on an expense, an income or a savings line in %s', (_name, width) => {
    setWidth(width);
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
    for (const [, width] of LAYOUTS) {
      setWidth(width);
      const { unmount } = renderList([debtRow(kind, name)]);
      expect(screen.getByText(amount)).toBeInTheDocument();
      unmount();
    }
  });

  it('names a debt transaction without a note after its category and the person', () => {
    renderList([debtRow('repay', 'Repay debt')], { onToggle: vi.fn(), onToggleAll: vi.fn() });
    const row = within(screen.getByTestId('transaction-row'));

    expect(row.getByRole('button', { name: 'Open details of Repay debt · Anh Nam' })).toHaveTextContent('Repay debt · Anh Nam');
    // The checkbox and the icon buttons have no text of their own: a screen reader reads the same name
    expect(row.getByRole('checkbox', { name: 'Select Repay debt · Anh Nam' })).toBeInTheDocument();
    expect(row.getByRole('button', { name: 'Edit Repay debt · Anh Nam' })).toBeInTheDocument();
    expect(row.getByRole('button', { name: 'Delete Repay debt · Anh Nam' })).toBeInTheDocument();
  });

  it('names it in the same way in the phone list', () => {
    setWidth(PHONE);
    renderList([debtRow('repay', 'Repay debt')], { onToggle: vi.fn(), onToggleAll: vi.fn() });

    expect(within(screen.getByRole('list')).getByText('Repay debt · Anh Nam')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Select Repay debt · Anh Nam' })).toBeInTheDocument();
  });

  it.each(LAYOUTS)('shows the note of a debt transaction when it has one, in %s', (_name, width) => {
    setWidth(width);
    renderList([{ ...debtRow('borrow', 'Borrow'), note: 'Motorbike repair' }]);
    expect(screen.getByText('Motorbike repair')).toBeInTheDocument();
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
    const { unmount } = renderList([savingRow]);
    expect(within(screen.getByTestId('transaction-row')).getByText('Savings')).toBeInTheDocument();
    expect(screen.queryByText(/Tiết kiệm/)).not.toBeInTheDocument();
    unmount();

    setWidth(PHONE);
    renderList([savingRow]);
    expect(within(screen.getByRole('list')).getByText('Savings · 1 Oct')).toBeInTheDocument();
    expect(screen.queryByText(/Tiết kiệm/)).not.toBeInTheDocument();
  });

  it.each(LAYOUTS)('shows money that was set aside with a minus sign in %s', (_name, width) => {
    setWidth(width);
    renderList([savingRow]);
    expect(screen.getByText('−2,000,000 ₫')).toBeInTheDocument();
  });

  it.each(LAYOUTS)('shows money that was taken back from savings with a plus sign in %s', (_name, width) => {
    setWidth(width);
    // The API sends a negative expense for it
    renderList([{ ...savingRow, amount: -500000, note: 'Taken out of Macbook' }]);
    expect(screen.getByText('+500,000 ₫')).toBeInTheDocument();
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
