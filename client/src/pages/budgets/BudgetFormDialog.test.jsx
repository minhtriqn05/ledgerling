import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import BudgetFormDialog from './BudgetFormDialog.jsx';
import { createBudget, getBudgets, updateBudget } from '../../api/budgets.js';
import { getCategories } from '../../api/categories.js';
import { markChanged } from '../../data/changes.js';

vi.mock('../../api/budgets.js', () => ({ getBudgets: vi.fn(), createBudget: vi.fn(), updateBudget: vi.fn() }));
vi.mock('../../api/categories.js', () => ({ getCategories: vi.fn() }));
vi.mock('../../context/ToastContext.jsx', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

const FOOD = { _id: 'food', name: 'Food', type: 'expense', color: '#F07D62' };
const TAXI = { _id: 'taxi', name: 'Taxi', type: 'expense', color: '#4A9FE3' };
const SALARY = { _id: 'salary', name: 'Salary', type: 'income', color: '#3DB383' };
const LEND = { _id: 'lend', name: 'Lend', type: 'debt', debtKind: 'lend', color: '#F19A52' };
const budgetFor = (category) => ({ _id: `b-${category._id}`, month: '2026-12', category, amount: 2000000, spent: 0 });

function renderDialog(props = {}) {
  const handlers = { onSaved: vi.fn(), onClose: vi.fn() };
  render(
    <MemoryRouter>
      <BudgetFormDialog budget={null} month="2026-12" {...handlers} {...props} />
    </MemoryRouter>
  );
  return handlers;
}

const chip = (name) => screen.queryByRole('button', { name });
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save budget' }));

beforeEach(() => {
  vi.resetAllMocks();
  getCategories.mockResolvedValue([FOOD, TAXI, SALARY, LEND]);
  getBudgets.mockResolvedValue([]);
});

describe('BudgetFormDialog', () => {
  it('sets the budget of a category for the month', async () => {
    const saved = budgetFor(FOOD);
    createBudget.mockResolvedValue(saved);
    const { onSaved } = renderDialog();

    await userEvent.click(await screen.findByRole('button', { name: 'Food' }));
    await userEvent.type(screen.getByRole('textbox'), '2000000');
    expect(screen.getByRole('textbox')).toHaveValue('2,000,000');
    await save();

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(createBudget).toHaveBeenCalledWith({ categoryId: 'food', month: '2026-12', amount: 2000000 });
  });

  it('changes only the amount of a budget', async () => {
    const budget = budgetFor(FOOD);
    updateBudget.mockResolvedValue({ ...budget, amount: 2500000 });
    renderDialog({ budget });
    expect(chip('Food')).not.toBeInTheDocument();

    await userEvent.clear(screen.getByRole('textbox'));
    await userEvent.type(screen.getByRole('textbox'), '2500000');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(updateBudget).toHaveBeenCalledWith('b-food', { amount: 2500000 }));
  });

  it('asks for a category and an amount, each at its own field', async () => {
    renderDialog();
    await screen.findByRole('button', { name: 'Food' });
    await save();
    expect(screen.getByRole('group', { name: 'Category' })).toHaveAccessibleDescription('Please choose a category.');
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription('Please enter an amount greater than 0.');

    await userEvent.click(chip('Food'));
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter an amount greater than 0.');
    expect(createBudget).not.toHaveBeenCalled();
  });

  it('offers the expense categories without a budget in its month', async () => {
    getBudgets.mockResolvedValue([budgetFor(FOOD)]);
    renderDialog();

    expect(await screen.findByRole('button', { name: 'Taxi' })).toBeInTheDocument();
    expect(getBudgets).toHaveBeenCalledWith('2026-12');
    for (const name of ['Food', 'Salary', 'Lend']) expect(chip(name)).not.toBeInTheDocument();
  });

  it('asks again for a category when the chosen one got its budget on another device', async () => {
    renderDialog();
    await userEvent.click(await screen.findByRole('button', { name: 'Food' }));
    await userEvent.type(screen.getByRole('textbox'), '2000000');

    getBudgets.mockResolvedValue([budgetFor(FOOD)]);
    await act(async () => void markChanged(['budgets']));
    await waitFor(() => expect(chip('Food')).not.toBeInTheDocument());
    await save();
    expect(screen.getByRole('alert')).toHaveTextContent('Please choose a category.');
    expect(screen.getByRole('textbox')).toHaveValue('2,000,000');
    expect(createBudget).not.toHaveBeenCalled();
  });

  it('says that the categories are still loading, not that all of them have a budget', async () => {
    let answer;
    getCategories.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderDialog();
    expect(screen.getByText('Loading categories…')).toBeInTheDocument();
    expect(screen.queryByText(/already has a budget/)).not.toBeInTheDocument();

    await act(async () => answer([FOOD]));
    expect(chip('Food')).toBeInTheDocument();
  });

  it('says that the categories could not be loaded, and asks for them again', async () => {
    getCategories.mockRejectedValueOnce(new Error('Network Error'));
    renderDialog();
    const again = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByRole('button', { name: 'Save budget' })).toBeDisabled();

    await userEvent.click(again);
    expect(await screen.findByRole('button', { name: 'Food' })).toBeInTheDocument();
    expect(getCategories).toHaveBeenCalledTimes(2);
  });

  it('links to Categories when every category has its budget', async () => {
    getBudgets.mockResolvedValue([budgetFor(FOOD), budgetFor(TAXI)]);
    renderDialog();
    expect(await screen.findByText(/^Every expense category already has a budget/)).toHaveTextContent(
      'Every expense category already has a budget in December 2026. Create a new category to add another.'
    );
    expect(screen.getByRole('link', { name: 'Create a new category' })).toHaveAttribute('href', '/categories');
  });
});
