import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import BudgetFormDialog from './BudgetFormDialog.jsx';
import { createBudget, updateBudget } from '../../api/budgets.js';

vi.mock('../../api/budgets.js', () => ({ createBudget: vi.fn(), updateBudget: vi.fn() }));
vi.mock('../../context/ToastContext.jsx', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

const FOOD = { _id: 'food', name: 'Food', type: 'expense', color: '#F07D62' };

function renderDialog(props = {}) {
  const handlers = { onSaved: vi.fn(), onClose: vi.fn() };
  const { unmount } = render(
    <MemoryRouter>
      <BudgetFormDialog budget={null} month="2026-12" availableCategories={[FOOD]} {...handlers} {...props} />
    </MemoryRouter>
  );
  return { ...handlers, unmount };
}

beforeAll(() => {
  // jsdom has no <dialog> behaviour yet; the Modal only needs showModal to exist
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.open = true;
  };
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('BudgetFormDialog', () => {
  it('sets the budget of a category for the month', async () => {
    const saved = { _id: 'b1' };
    createBudget.mockResolvedValue(saved);
    const { onSaved } = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Food' }));
    await userEvent.type(screen.getByRole('textbox'), '2000000');
    expect(screen.getByRole('textbox')).toHaveValue('2,000,000');
    await userEvent.click(screen.getByRole('button', { name: 'Save budget' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(createBudget).toHaveBeenCalledWith({ categoryId: 'food', month: '2026-12', amount: 2000000 });
  });

  it('changes only the amount of a budget', async () => {
    updateBudget.mockResolvedValue({ _id: 'b1' });
    renderDialog({ budget: { _id: 'b1', category: FOOD, amount: 2000000 } });
    expect(screen.queryByRole('button', { name: 'Food' })).not.toBeInTheDocument();

    await userEvent.clear(screen.getByRole('textbox'));
    await userEvent.type(screen.getByRole('textbox'), '2500000');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(updateBudget).toHaveBeenCalledWith('b1', 2500000));
  });

  it('asks for a category and an amount', async () => {
    renderDialog();
    await userEvent.click(screen.getByRole('button', { name: 'Save budget' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please choose a category.');

    await userEvent.click(screen.getByRole('button', { name: 'Food' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save budget' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter an amount greater than 0.');
    expect(createBudget).not.toHaveBeenCalled();
  });

  it('says that the categories are still loading, or could not be loaded, and asks for them again', async () => {
    const onReloadCategories = vi.fn();
    const { unmount } = renderDialog({ availableCategories: null });
    expect(screen.getByText('Loading categories…')).toBeInTheDocument();
    expect(screen.queryByText(/already has a budget/)).not.toBeInTheDocument();
    unmount();

    renderDialog({ availableCategories: null, categoriesFailed: true, onReloadCategories });
    expect(screen.getByRole('button', { name: 'Save budget' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onReloadCategories).toHaveBeenCalledTimes(1);
  });

  it('links to Categories when every category has its budget', () => {
    renderDialog({ availableCategories: [] });
    expect(screen.getByText(/^Every expense category already has a budget/)).toHaveTextContent(
      'Every expense category already has a budget in December 2026. Create a new category to add another.'
    );
    expect(screen.getByRole('link', { name: 'Create a new category' })).toHaveAttribute('href', '/categories');
  });
});
