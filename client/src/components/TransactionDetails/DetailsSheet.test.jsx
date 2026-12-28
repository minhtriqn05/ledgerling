import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DetailsSheet from './DetailsSheet.tsx';
import { renderInApp } from '../../test/inApp.jsx';

const remove = vi.hoisted(() => vi.fn());
vi.mock('../../hooks/useDeleteWithUndo.ts', () => ({ useDeleteWithUndo: () => remove }));

const transaction = {
  _id: 't1',
  type: 'expense',
  amount: 45000,
  note: 'Pho',
  date: '2026-10-25T05:00:00.000Z',
  tags: ['lunch', 'work'],
  category: { _id: 'c1', name: 'Food', color: '#F07D62', icon: 'utensils' },
};

// 2,000,000 ₫ of a debt: borrow and lend open it, repay and collect pay it back
const debtOf = (debtKind, categoryName) => ({
  type: 'debt',
  debtKind,
  amount: 2000000,
  note: '',
  category: { _id: 'c2', name: categoryName, color: '#4A9FE3', icon: 'credit-card' },
  debt: { _id: 'd1', person: 'Anh Nam' },
});

// Money set aside for a savings goal: an expense in a hidden category, which got its name in the language of the sign-up
const savingLine = {
  amount: 2000000,
  note: 'Saved for Macbook',
  category: { _id: 'c3', name: 'Tiết kiệm', color: '#3DB383', icon: 'piggy-bank' },
  goal: { _id: 'g1', name: 'Macbook' },
};

function renderSheet(overrides = {}) {
  remove.mockReset();
  const handlers = { onEdit: vi.fn(), onClose: vi.fn() };
  const shown = { ...transaction, ...overrides };
  renderInApp(<DetailsSheet transaction={shown} {...handlers} />);
  return { handlers, shown };
}

// The value next to a name in the list of facts
const fact = (name) => screen.getByText(name, { selector: 'dt' }).nextElementSibling;

describe('DetailsSheet', () => {
  it('shows the amount, category, type, date, note and tags', () => {
    renderSheet();
    expect(screen.getByText(/−45,000/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Pho' })).toBeInTheDocument();
    expect(fact('Category')).toHaveTextContent('Food');
    expect(fact('Type')).toHaveTextContent('Expense');
    expect(fact('Date')).toHaveTextContent(/^Sunday, 25 Oct/);
    expect(screen.getByText('#lunch #work')).toBeInTheDocument();
  });

  it('says when a recurring rule created the transaction', () => {
    renderSheet({ recurringRuleId: 'r1' });
    expect(screen.getByText('Created by a rule')).toBeInTheDocument();
  });

  it('has Edit, Delete, which closes it first, and an X', async () => {
    const { handlers, shown } = renderSheet();
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(handlers.onEdit).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(handlers.onClose).toHaveBeenCalledOnce();
    expect(remove).toHaveBeenCalledWith(shown);
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(handlers.onClose).toHaveBeenCalledTimes(2);
  });
});

describe('DetailsSheet: a debt transaction', () => {
  it('names the person, with a link to the debts', () => {
    renderSheet(debtOf('repay', 'Repay debt'));
    expect(within(fact('Debt')).getByRole('link', { name: 'Anh Nam' })).toHaveAttribute('href', '/debts');
  });

  it.each([
    ['borrow', '+2,000,000 ₫'],
    ['collect', '+2,000,000 ₫'],
    ['lend', '−2,000,000 ₫'],
    ['repay', '−2,000,000 ₫'],
  ])('says how "%s" moved the money, and that it is in no total: %s', (kind, amount) => {
    renderSheet(debtOf(kind, 'Family'));
    expect(fact('Type')).toHaveTextContent('Debt, in no total of income or expense');
    expect(fact('Category')).toHaveTextContent('Family');
    expect(screen.getByText(amount)).toBeInTheDocument();
  });

  it('is titled with its category and the person when it has no note', () => {
    renderSheet(debtOf('repay', 'Repay debt'));
    expect(screen.getByRole('heading', { name: 'Repay debt · Anh Nam' })).toBeInTheDocument();
  });

  it('can be edited and deleted', async () => {
    const { handlers, shown } = renderSheet(debtOf('repay', 'Repay debt'));
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(handlers.onEdit).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(remove).toHaveBeenCalledWith(shown);
  });
});

describe('DetailsSheet: a savings line', () => {
  it('names the savings goal, with a link to the Savings page', () => {
    renderSheet(savingLine);
    expect(within(fact('Savings goal')).getByRole('link', { name: 'Macbook' })).toHaveAttribute('href', '/savings');
  });

  it('is called Savings, not an expense in its hidden category', () => {
    renderSheet(savingLine);
    expect(fact('Type')).toHaveTextContent('Savings, the actual balance stays the same');
    expect(fact('Category')).toHaveTextContent('Savings');
    expect(screen.queryByText(/Tiết kiệm/)).not.toBeInTheDocument();
  });

  it('shows money set aside with a minus sign', () => {
    renderSheet(savingLine);
    expect(screen.getByText('−2,000,000 ₫')).toBeInTheDocument();
  });

  it('shows money taken back with a plus sign', () => {
    // The API sends a negative expense for it
    renderSheet({ ...savingLine, amount: -500000, note: 'Taken out of Macbook' });
    expect(screen.getByText('+500,000 ₫')).toBeInTheDocument();
  });

  it('cannot be edited here and says why, but can be deleted', async () => {
    const { shown } = renderSheet(savingLine);
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'A savings line cannot be edited: delete it and add it again. Once this one is deleted, its money is available again in the wallet.'
      )
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(remove).toHaveBeenCalledWith(shown);
  });

  it('opens without the focus on Delete, the only action it has', () => {
    renderSheet(savingLine);
    expect(screen.getByRole('button', { name: 'Delete' })).not.toHaveFocus();
    expect(document.querySelector('[data-autofocus]')).toBeNull(); // then the dialog focuses its first button, "Close"
  });

  it('says that deleting a withdrawal puts the money back into the savings goal', () => {
    renderSheet({ ...savingLine, amount: -500000, note: 'Taken out of Macbook' });
    expect(
      screen.getByText('A savings line cannot be edited: delete it and add it again. Once this withdrawal is deleted, its money is back in the savings goal.')
    ).toBeInTheDocument();
  });
});

describe('DetailsSheet: a usual transaction', () => {
  it('has no debt, no savings goal and nothing locked', () => {
    renderSheet();
    expect(screen.queryByText('Debt', { selector: 'dt' })).not.toBeInTheDocument();
    expect(screen.queryByText('Savings goal', { selector: 'dt' })).not.toBeInTheDocument();
    expect(screen.queryByText(/^A savings line cannot be edited/)).not.toBeInTheDocument();
  });
});
