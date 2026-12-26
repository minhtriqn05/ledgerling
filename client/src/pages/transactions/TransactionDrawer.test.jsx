import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import TransactionDrawer from './TransactionDrawer.jsx';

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

function renderDrawer(overrides = {}, options) {
  const handlers = { onEdit: vi.fn(), onDelete: vi.fn(), onClose: vi.fn() };
  const shown = { ...transaction, ...overrides };
  render(<TransactionDrawer transaction={shown} {...handlers} />, options);
  return { handlers, shown };
}

// The person of a debt and the savings goal are links, so these need a router
const renderWithLinks = (overrides) => renderDrawer(overrides, { wrapper: MemoryRouter });

// The value next to a name in the list of facts
const fact = (name) => screen.getByText(name, { selector: 'dt' }).nextElementSibling;

beforeEach(() => {
  // jsdom has no <dialog> behaviour yet; the Drawer only needs showModal to exist
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.open = true;
  };
});

describe('TransactionDrawer', () => {
  it('shows the amount, category, type, date, note and tags', () => {
    renderDrawer();
    expect(screen.getByText(/−45,000/)).toBeInTheDocument();
    expect(screen.getByText('Food')).toBeInTheDocument();
    expect(screen.getByText('Expense')).toBeInTheDocument();
    expect(screen.getByText('25 Oct 2026')).toBeInTheDocument();
    expect(screen.getByText('#lunch #work')).toBeInTheDocument();
    expect(screen.getByTestId('category-mark').querySelector('svg')).toBeInTheDocument();
  });

  it('says when a recurring rule created the transaction', () => {
    renderDrawer({ recurringRuleId: 'r1' });
    expect(screen.getByText('Created by a rule')).toBeInTheDocument();
  });

  it('Edit, Delete and the X call the page with the transaction', async () => {
    const { handlers, shown } = renderDrawer();
    await userEvent.click(screen.getByRole('button', { name: 'Edit', hidden: true }));
    expect(handlers.onEdit).toHaveBeenCalledWith(shown);
    await userEvent.click(screen.getByRole('button', { name: 'Delete', hidden: true }));
    expect(handlers.onDelete).toHaveBeenCalledWith(shown);
    await userEvent.click(screen.getByRole('button', { name: 'Close', hidden: true }));
    expect(handlers.onClose).toHaveBeenCalled();
  });
});

describe('TransactionDrawer: a debt transaction', () => {
  it('names the person, with a link to the debts', () => {
    renderWithLinks(debtOf('repay', 'Repay debt'));
    expect(within(fact('Debt')).getByRole('link', { name: 'Anh Nam' })).toHaveAttribute('href', '/debts');
  });

  it.each([
    { kind: 'borrow', type: 'Debt · Borrow', amount: '+2,000,000 ₫' },
    { kind: 'collect', type: 'Debt · Collect debt', amount: '+2,000,000 ₫' },
    { kind: 'lend', type: 'Debt · Lend', amount: '−2,000,000 ₫' },
    { kind: 'repay', type: 'Debt · Repay debt', amount: '−2,000,000 ₫' },
  ])('says how it moved the money: $type, $amount', ({ kind, type, amount }) => {
    // The user can name a debt category freely: the type says which kind it works as
    renderWithLinks(debtOf(kind, 'Family'));
    expect(fact('Type')).toHaveTextContent(type);
    expect(fact('Category')).toHaveTextContent('Family');
    expect(screen.getByText(amount)).toBeInTheDocument();
  });

  it('is titled with its category and the person when it has no note', () => {
    renderWithLinks(debtOf('repay', 'Repay debt'));
    expect(screen.getByText('Repay debt · Anh Nam')).toBeInTheDocument();
    expect(fact('Note')).toHaveTextContent('—');
  });

  it('can be edited and deleted', async () => {
    const { handlers, shown } = renderWithLinks(debtOf('repay', 'Repay debt'));
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(handlers.onEdit).toHaveBeenCalledWith(shown);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(handlers.onDelete).toHaveBeenCalledWith(shown);
  });
});

describe('TransactionDrawer: a savings line', () => {
  it('names the savings goal, with a link to the Savings page', () => {
    renderWithLinks(savingLine);
    expect(within(fact('Savings goal')).getByRole('link', { name: 'Macbook' })).toHaveAttribute('href', '/savings');
  });

  it('is called Savings, not an expense in its hidden category', () => {
    renderWithLinks(savingLine);
    expect(fact('Type')).toHaveTextContent('Savings');
    expect(fact('Category')).toHaveTextContent('Savings');
    expect(screen.queryByText(/Tiết kiệm/)).not.toBeInTheDocument();
  });

  it('shows money set aside with a minus sign', () => {
    renderWithLinks(savingLine);
    expect(screen.getByText('−2,000,000 ₫')).toBeInTheDocument();
  });

  it('shows money taken back with a plus sign', () => {
    // The API sends a negative expense for it
    renderWithLinks({ ...savingLine, amount: -500000, note: 'Taken out of Macbook' });
    expect(screen.getByText('+500,000 ₫')).toBeInTheDocument();
  });

  it('cannot be edited here and says why, but can be deleted', async () => {
    const { handlers, shown } = renderWithLinks(savingLine);
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'A savings line cannot be edited: delete it and add it again. Once this one is deleted, its money is available again in the wallet.'
      )
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(handlers.onDelete).toHaveBeenCalledWith(shown);
  });

  it('opens without the focus on Delete, the only action it has', () => {
    renderWithLinks(savingLine);
    expect(screen.getByRole('button', { name: 'Delete' })).not.toHaveFocus();
    expect(document.querySelector('[data-autofocus]')).toBeNull(); // then the dialog focuses its first button, "Back"
  });

  it('says that deleting a withdrawal puts the money back into the savings goal', () => {
    renderWithLinks({ ...savingLine, amount: -500000, note: 'Taken out of Macbook' });
    expect(
      screen.getByText('A savings line cannot be edited: delete it and add it again. Once this withdrawal is deleted, its money is back in the savings goal.')
    ).toBeInTheDocument();
  });
});

describe('TransactionDrawer: a usual transaction', () => {
  it('has no debt, no savings goal and nothing locked', () => {
    renderWithLinks();
    expect(screen.queryByText('Debt', { selector: 'dt' })).not.toBeInTheDocument();
    expect(screen.queryByText('Savings goal', { selector: 'dt' })).not.toBeInTheDocument();
    expect(screen.queryByText(/^A savings line cannot be edited/)).not.toBeInTheDocument();
  });
});
