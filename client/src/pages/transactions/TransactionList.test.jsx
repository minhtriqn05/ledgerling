import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '../../i18n/index.ts';
import { updateTransaction } from '../../api/transactions.ts';
import { KEPT, signIn, signOut } from '../../test/signedIn.js';
import TransactionList from './TransactionList.tsx';

vi.mock('../../api/transactions.ts', async (original) => ({ ...(await original()), updateTransaction: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));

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

// It is 2026: a day of this year has no year
beforeEach(() => void vi.useFakeTimers({ now: new Date('2026-10-26T05:00:00.000Z'), toFake: ['Date'] }));
afterEach(() => vi.useRealTimers());
beforeEach(signIn);
afterEach(async () => {
  vi.clearAllMocks();
  await signOut();
});

function renderList(transactions, props = {}) {
  const handlers = { onOpen: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onTagClick: vi.fn(), onToggle: vi.fn() };
  const { unmount } = render(<TransactionList transactions={transactions} month="2026-10" {...handlers} {...props} />);
  return { ...handlers, unmount };
}

// The menu of the row on screen, and one of its lines
const openMenu = () => userEvent.click(screen.getByRole('button', { name: /^More actions for/ }));
const choose = (name) => userEvent.click(screen.getByRole('menuitem', { name }));

describe('TransactionList', () => {
  it('puts the rows under the name of their day in Vietnam, with what the API says was spent on it', () => {
    renderList(
      [
        { ...base, _id: 't1', note: 'Tea', date: '2026-10-01T17:30:00.000Z' }, // half past midnight on the 2nd
        { ...base, _id: 't2', note: 'Rent' },
        { ...base, _id: 't3', note: 'Lunch' },
      ],
      { days: [{ day: '2026-10-02', spent: 0 }, { day: '2026-10-01', spent: 250000 }] }
    );
    const second = screen.getByRole('region', { name: /2 Friday/ });
    expect(within(second).getAllByTestId('transaction-row')).toHaveLength(1);
    expect(within(second).getByRole('heading')).toHaveTextContent('Nothing spent');
    const first = screen.getByRole('region', { name: /1 Thursday/ });
    expect(within(first).getAllByTestId('transaction-row')).toHaveLength(2);
    // Another part of that day can be on the next page: this is not the sum of the two rows
    expect(within(first).getByRole('heading')).toHaveTextContent('Spent 250,000 ₫');
  });

  it('a day of another month, in a search, says which one', () => {
    renderList([{ ...base, _id: 't1', note: 'Rent' }], { month: '2026-11' });
    expect(screen.getByRole('heading')).toHaveTextContent('October 2026');
  });

  it('is one list sorted by amount, and then each row says its day', () => {
    renderList([{ ...base, _id: 't1', note: 'Rent' }], { sort: '-amount' });
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByText('Bills · 1 Oct')).toBeInTheDocument();
  });

  it('shows the Recurring label', () => {
    renderList([{ ...base, _id: 't1', note: 'Rent', recurringRuleId: 'r1' }]);
    expect(screen.getByText('Recurring')).toBeInTheDocument();
  });

  it('shows no label on a normal transaction', () => {
    renderList([{ ...base, _id: 't2', note: 'Lunch' }]);
    expect(screen.queryByText('Recurring')).not.toBeInTheDocument();
  });
});

describe('TransactionList: debts', () => {
  it('marks a debt transaction with the Debt label', () => {
    renderList([debtRow('repay', 'Repay debt')]);
    expect(screen.getByText('Debt')).toBeInTheDocument();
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
    expect(screen.getByText(amount)).toBeInTheDocument();
  });

  it('names a debt transaction without a note after its category and the person', () => {
    renderList([debtRow('repay', 'Repay debt')], { selecting: true });
    const row = within(screen.getByTestId('transaction-row'));

    expect(row.getByRole('button', { name: 'Open details of Repay debt · Anh Nam' })).toHaveTextContent('Repay debt · Anh Nam');
    // The checkbox has no text of its own: a screen reader reads the same name
    expect(row.getByRole('checkbox', { name: 'Select Repay debt · Anh Nam' })).toBeInTheDocument();
  });

  it('so does the button of its menu', () => {
    renderList([debtRow('repay', 'Repay debt')]);
    expect(screen.getByRole('button', { name: 'More actions for Repay debt · Anh Nam' })).toBeInTheDocument();
  });

  it('shows the note of a debt transaction when it has one', () => {
    renderList([{ ...debtRow('borrow', 'Borrow'), note: 'Motorbike repair' }]);
    expect(screen.getByText('Motorbike repair')).toBeInTheDocument();
    expect(screen.queryByText('Borrow · Anh Nam')).not.toBeInTheDocument();
  });

  it('a debt transaction can be edited and deleted', async () => {
    const payment = debtRow('repay', 'Repay debt');
    const { onEdit, onDelete } = renderList([payment]);

    await openMenu();
    await choose('Edit');
    expect(onEdit).toHaveBeenCalledWith(payment);
    await openMenu();
    await choose('Delete');
    expect(onDelete).toHaveBeenCalledWith(payment);
  });
});

describe('TransactionList: savings', () => {
  it('shows Savings as the category of a savings line, not the name of its hidden category', () => {
    renderList([savingRow]);
    expect(within(screen.getByTestId('transaction-row')).getByText('Savings')).toBeInTheDocument();
    expect(screen.queryByText(/Tiết kiệm/)).not.toBeInTheDocument();
  });

  it('shows money that was set aside with a minus sign', () => {
    renderList([savingRow]);
    expect(screen.getByText('−2,000,000 ₫')).toBeInTheDocument();
  });

  it('shows money that was taken back from savings with a plus sign', () => {
    // The API sends a negative expense for it
    renderList([{ ...savingRow, amount: -500000, note: 'Taken out of Macbook' }]);
    expect(screen.getByText('+500,000 ₫')).toBeInTheDocument();
  });

  it('a savings line can be deleted but not edited', async () => {
    const { onDelete } = renderList([savingRow]);
    await openMenu();
    expect(screen.queryByRole('menuitem', { name: 'Edit' })).not.toBeInTheDocument();

    await choose('Delete');
    expect(onDelete).toHaveBeenCalledWith(savingRow);
  });

  it('a click on a savings line opens its details, never the form', async () => {
    const { onOpen, onEdit } = renderList([savingRow]);
    await userEvent.click(screen.getByText('Savings'));

    expect(onOpen).toHaveBeenCalledExactlyOnceWith(savingRow);
    expect(onEdit).not.toHaveBeenCalled();
  });
});

const lunch = { ...base, _id: 't1', note: 'Lunch', amount: 45000, version: 3 };
const row = () => screen.getByTestId('transaction-row');

describe('TransactionList: changing a value in the row', () => {
  const groceries = { _id: 'c9', name: 'Groceries', color: '#3DB383', type: 'expense' };
  const salary = { _id: 'c8', name: 'Salary', color: '#3DB383', type: 'income' };

  it('a double click on the note changes it, and Enter saves it', async () => {
    updateTransaction.mockResolvedValue({ ...lunch, note: 'Late lunch' });
    renderList([lunch]);
    await userEvent.dblClick(screen.getByRole('button', { name: 'Open details of Lunch' }));
    const box = screen.getByRole('textbox', { name: 'Note of Lunch' });
    await userEvent.clear(box);
    await userEvent.type(box, 'Late lunch{Enter}');
    expect(updateTransaction).toHaveBeenCalledExactlyOnceWith('t1', { note: 'Late lunch', version: 3 }, KEPT);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('Escape leaves it as it was', async () => {
    renderList([lunch]);
    await userEvent.dblClick(screen.getByRole('button', { name: 'Open details of Lunch' }));
    await userEvent.type(screen.getByRole('textbox'), ' and tea{Escape}');
    expect(screen.getByText('Lunch')).toBeInTheDocument();
    expect(updateTransaction).not.toHaveBeenCalled();
  });

  it('the amount can be a sum, and an empty box changes nothing', async () => {
    updateTransaction.mockResolvedValue(lunch);
    renderList([lunch]);
    await userEvent.dblClick(screen.getByText('−45,000 ₫'));
    await userEvent.clear(screen.getByRole('textbox', { name: 'Amount of Lunch' }));
    await userEvent.type(screen.getByRole('textbox'), '45k+30k{Enter}{Enter}');
    expect(updateTransaction).toHaveBeenCalledExactlyOnceWith('t1', { amount: 75000, version: 3 }, KEPT);

    updateTransaction.mockClear();
    await userEvent.dblClick(screen.getByText('−45,000 ₫'));
    await userEvent.clear(screen.getByRole('textbox'));
    await userEvent.tab();
    expect(updateTransaction).not.toHaveBeenCalled();
  });

  it('the menu offers the categories of the same type', async () => {
    updateTransaction.mockResolvedValue({ ...lunch, category: groceries });
    renderList([lunch], { categories: [groceries, salary] });
    await userEvent.click(screen.getByRole('button', { name: 'More actions for Lunch' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Change the category' }));
    expect(await screen.findByRole('menuitem', { name: 'Groceries' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Salary' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Groceries' }));
    expect(updateTransaction).toHaveBeenCalledExactlyOnceWith('t1', { categoryId: 'c9', version: 3 }, KEPT);
  });

  it('offers nothing of it for a savings line, and only the note for a debt', async () => {
    const { unmount } = renderList([savingRow]);
    fireEvent.contextMenu(row().firstElementChild);
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['See the detailsEnter', 'SelectX', 'DeleteDel']);
    unmount();

    renderList([debtRow('repay', 'Repay debt')]);
    fireEvent.contextMenu(row().firstElementChild);
    expect(screen.getByRole('menuitem', { name: 'Change the note' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Change the amount' })).not.toBeInTheDocument();
  });
});

describe('TransactionList with the keyboard', () => {
  const rows = [lunch, { ...lunch, _id: 't2', note: 'Rent' }, { ...lunch, _id: 't3', note: 'Tea' }];

  it('J and K go through the rows, and E, X and Delete act on the one with the focus', async () => {
    const { onEdit, onDelete, onOpen } = renderList(rows);
    await userEvent.keyboard('jj');
    expect(screen.getByRole('button', { name: 'Open details of Rent' })).toHaveFocus();
    await userEvent.keyboard('e');
    expect(onEdit).toHaveBeenCalledWith(rows[1]);
    await userEvent.keyboard('k{Enter}');
    expect(onOpen.mock.lastCall[0]).toBe(rows[0]);
    await userEvent.keyboard('{Delete}');
    expect(onDelete).toHaveBeenCalledWith(rows[0]);
    // The row is about to go: the focus is on the next one
    expect(screen.getByRole('button', { name: 'Open details of Rent' })).toHaveFocus();
  });

  it('X ticks the row, with Shift everything up to it', async () => {
    const { onToggle } = renderList(rows);
    await userEvent.keyboard('jx');
    expect(onToggle).toHaveBeenLastCalledWith('t1', false);
    await userEvent.keyboard('jj{Shift>}X{/Shift}');
    expect(onToggle).toHaveBeenLastCalledWith('t3', true);
  });

  it('does nothing without a row, nor on one that is being saved', async () => {
    const { onEdit, onDelete } = renderList([{ ...lunch, saving: true }]);
    await userEvent.keyboard('e{Delete}');
    await userEvent.keyboard('je{Delete}');
    expect(onEdit).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('the menu goes back to where it was opened', async () => {
    renderList([lunch]);
    const more = screen.getByRole('button', { name: 'More actions for Lunch' });
    await userEvent.click(more);
    expect(screen.getByRole('menuitem', { name: 'See the details' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(more).toHaveFocus();
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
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
