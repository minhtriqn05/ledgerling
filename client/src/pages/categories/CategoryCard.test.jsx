import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CategoryCard from './CategoryCard.jsx';

// Categories as the API returns them. Only a debt category has a debt kind, and only the four debt categories that every
// account starts with are system categories.
const food = { _id: 'c1', name: 'Food', type: 'expense', debtKind: null, system: false, color: '#F07D62', icon: 'utensils' };
const lend = { _id: 'c2', name: 'Lend', type: 'debt', debtKind: 'lend', system: true, color: '#F19A52', icon: 'hand-coins' };
const bankLoan = { _id: 'c3', name: 'Bank loan', type: 'debt', debtKind: 'borrow', system: false, color: '#4A9FE3', icon: null };

function renderCard(category, props = {}) {
  const handlers = { onEdit: vi.fn(), onDelete: vi.fn().mockResolvedValue(), ...props };
  render(<CategoryCard category={category} {...handlers} />);
  return handlers;
}

const WHY_LOCKED = 'Needed for the debt rules: it can be renamed but not deleted.';

describe('CategoryCard', () => {
  it('a usual category shows its name and can be edited and deleted', () => {
    renderCard(food);

    expect(screen.getByRole('heading', { name: 'Food' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Food' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Delete Food' })).toBeEnabled();
    // Nothing about debts
    expect(screen.queryByText(/Works as/)).not.toBeInTheDocument();
    expect(screen.queryByText('Default')).not.toBeInTheDocument();
  });

  it('passes the category to the edit handler', async () => {
    const { onEdit } = renderCard(food);

    await userEvent.click(screen.getByRole('button', { name: 'Edit Food' }));
    expect(onEdit).toHaveBeenCalledWith(food);
  });

  it('a default debt category can be renamed but not deleted, and says why', () => {
    renderCard(lend);

    expect(screen.getByRole('button', { name: 'Edit Lend' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument();
    expect(screen.getByText('Default')).toHaveAttribute('title', WHY_LOCKED);
  });

  it('a debt category that the user made can be deleted', () => {
    renderCard(bankLoan);

    expect(screen.getByRole('button', { name: 'Edit Bank loan' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Delete Bank loan' })).toBeEnabled();
    expect(screen.queryByText('Default')).not.toBeInTheDocument();
  });

  it.each([
    ['borrow', 'Works as: Borrow'],
    ['lend', 'Works as: Lend'],
    ['repay', 'Works as: Repay debt'],
    ['collect', 'Works as: Collect debt'],
  ])('says how a debt category works, whatever its name is (%s)', (debtKind, text) => {
    renderCard({ ...bankLoan, name: 'Family', debtKind });

    expect(screen.getByRole('heading', { name: 'Family' })).toBeInTheDocument();
    expect(screen.getByText(text)).toBeInTheDocument();
  });
});

describe('CategoryCard delete', () => {
  it('asks before deleting, and Cancel keeps the category', async () => {
    const { onDelete } = renderCard(bankLoan);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Bank loan' }));
    expect(screen.getByRole('group', { name: 'Delete "Bank loan"?' })).toHaveTextContent("This can't be undone.");
    // A person on the keyboard lands on the safe choice
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('heading', { name: 'Bank loan' })).toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('deletes only after the confirmation', async () => {
    const { onDelete } = renderCard(bankLoan);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Bank loan' }));
    expect(onDelete).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith(bankLoan);
  });

  it('cannot be confirmed twice while the delete is on its way, and goes back to normal when it was refused', async () => {
    // The page keeps the card when the API refuses (it shows the error itself)
    let finish;
    const onDelete = vi.fn(() => new Promise((resolve) => (finish = resolve)));
    renderCard(bankLoan, { onDelete });

    await userEvent.click(screen.getByRole('button', { name: 'Delete Bank loan' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByRole('button', { name: 'Deleting…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();

    finish();
    expect(await screen.findByRole('button', { name: 'Delete Bank loan' })).toBeEnabled();
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
