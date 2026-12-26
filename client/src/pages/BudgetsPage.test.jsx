import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import BudgetsPage from './BudgetsPage.tsx';
import { getCategories } from '../api/categories.ts';
import { deleteBudget, getBudgets } from '../api/budgets.ts';
import { markChanged } from '../data/changes.ts';
import { patch } from '../data/patch.ts';

vi.mock('../api/categories.ts', () => ({ getCategories: vi.fn() }));
vi.mock('../api/budgets.ts', () => ({ getBudgets: vi.fn(), copyBudgets: vi.fn(), deleteBudget: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => toast }));
// The cards and the form have their own tests: here a card shows the category with its two buttons, and the form says what it
// is about
vi.mock('./budgets/BudgetCard.tsx', () => ({
  default: ({ budget, onEdit, onDelete }) => (
    <div>
      <h3>{budget.category.name}</h3>
      <button onClick={() => onEdit(budget)}>Edit {budget.category.name}</button>
      <button onClick={() => onDelete(budget)}>Delete {budget.category.name}</button>
    </div>
  ),
}));
vi.mock('./budgets/BudgetFormDialog.tsx', () => ({
  default: ({ budget, month }) => <p>{`Form: ${budget?.category.name ?? 'a new budget'} in ${month}`}</p>,
}));

const budgetOf = (month, id, name) => ({
  _id: id,
  category: { _id: `c-${id}`, name, type: 'expense', color: '#FF7043' },
  month,
  amount: 1000000,
  spent: 200000,
  remaining: 800000,
  percent: 20,
  status: 'ok',
});
const FOOD = budgetOf('2026-11', 'b1', 'Food');
const TRAVEL = budgetOf('2026-11', 'b2', 'Travel');

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/budgets?month=2026-11']}>
      <BudgetsPage />
    </MemoryRouter>
  );
}

const card = (name) => screen.queryByRole('heading', { name });
const click = (name) => userEvent.click(screen.getByRole('button', { name }));
// "Are you sure?" of the button on a card
const question = () => screen.queryByRole('dialog', { name: 'Delete this budget?' });
async function askToDelete(name) {
  await click(`Delete ${name}`);
  return within(await screen.findByRole('dialog', { name: 'Delete this budget?' }));
}
async function deleteCard(name) {
  await askToDelete(name);
  await click('Delete');
}

// An answer of the API that the test gives by itself
function slowBudgets() {
  let answer;
  getBudgets.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
  return (budgets) => act(async () => answer(budgets));
}

// The code of the dialogs comes when one of them opens
beforeAll(() => import('./budgets/BudgetDialogs.tsx'), 60000);

beforeEach(() => {
  vi.resetAllMocks();
  getCategories.mockResolvedValue([]);
  deleteBudget.mockResolvedValue({});
});

describe('BudgetsPage', () => {
  it('asks before it deletes a budget, and says which one: Cancel keeps it', async () => {
    getBudgets.mockResolvedValue([FOOD, TRAVEL]);
    renderPage();
    await screen.findByRole('heading', { name: 'Food' });

    const asked = await askToDelete('Food');
    expect(asked.getByText('Food')).toBeInTheDocument();
    expect(asked.getByText('Budget for November 2026 · 1,000,000 ₫')).toBeInTheDocument();
    // A person on the keyboard lands on the safe choice
    expect(asked.getByRole('button', { name: 'Cancel' })).toHaveFocus();

    await click('Cancel');
    await waitFor(() => expect(question()).not.toBeInTheDocument());
    expect(deleteBudget).not.toHaveBeenCalled();
    expect(card('Food')).toBeInTheDocument();
  });

  it('deletes a budget at once, and brings it back when the API says no', async () => {
    getBudgets.mockResolvedValue([FOOD, TRAVEL]);
    let refuse;
    deleteBudget.mockReturnValue(new Promise((_resolve, reject) => (refuse = reject)));
    renderPage();
    await screen.findByRole('heading', { name: 'Food' });

    await deleteCard('Food');
    expect(deleteBudget).toHaveBeenCalledWith('b1');
    expect(card('Food')).not.toBeInTheDocument();
    // The question is out of sight, so it cannot be answered twice
    expect(question()).not.toBeInTheDocument();

    await act(async () => refuse({ response: { status: 404, data: { message: 'Budget not found', code: 'BUDGET_NOT_FOUND' } } }));
    expect(card('Food')).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith('Budget not found');
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('a budget deleted while a live refresh was on its way does not come back', async () => {
    getBudgets.mockResolvedValueOnce([FOOD, TRAVEL]);
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Food' })).toBeInTheDocument();

    // An expense on another device: the list is asked for again, and that answer is slow and still has Food
    const answerRefresh = slowBudgets();
    getBudgets.mockResolvedValue([TRAVEL]);
    act(() => void markChanged(['transactions']));
    expect(getBudgets).toHaveBeenCalledTimes(2);

    await deleteCard('Food');
    expect(card('Food')).not.toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith('Budget deleted');

    await answerRefresh([FOOD, TRAVEL]);
    expect(card('Food')).not.toBeInTheDocument();
    expect(card('Travel')).toBeInTheDocument();
  });

  it('shows the budgets also when the categories could not be loaded', async () => {
    getCategories.mockRejectedValue(new Error('Network Error'));
    getBudgets.mockResolvedValue([FOOD]);
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Food' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('adds up the budgets that are saved: nobody knows yet what was spent in the category of a new one', async () => {
    getBudgets.mockResolvedValue([FOOD, TRAVEL]);
    renderPage();
    await screen.findByRole('heading', { name: 'Food' });
    const totals = screen.getByRole('region', { name: 'Totals for November 2026' });
    expect(totals).toHaveTextContent(/Total budget ?2,000,000 ₫ ?Spent ?400,000 ₫ ?Left to spend ?1,600,000 ₫/);

    const { _id, category, month, amount } = budgetOf('2026-11', 'new-1', 'Books');
    await act(async () => void patch(['budgets', '2026-11'], (list) => [...list, { _id, category, month, amount, saving: true }]));
    expect(card('Books')).toBeInTheDocument();
    expect(totals).toHaveTextContent(/2,000,000 ₫.*400,000 ₫.*1,600,000 ₫/);
  });
});

describe('BudgetsPage: while another month is on its way', () => {
  // The cards of November are still on screen
  async function goToDecember() {
    getBudgets.mockResolvedValueOnce([FOOD, TRAVEL]);
    renderPage();
    await screen.findByRole('heading', { name: 'Food' });
    const answerDecember = slowBudgets();
    await click('Next month');
    expect(card('Food')).toBeInTheDocument();
    return answerDecember;
  }

  it('edits and deletes a card in the month it belongs to', async () => {
    const answerDecember = await goToDecember();
    await click('Edit Travel');
    expect(await screen.findByText('Form: Travel in 2026-11')).toBeInTheDocument();
    await deleteCard('Food');
    expect(deleteBudget).toHaveBeenCalledWith('b1');

    // Back in November it is gone from the first moment, before the API says it too
    await answerDecember([]);
    getBudgets.mockReturnValue(new Promise(() => {}));
    await click('Previous month');
    expect(card('Travel')).toBeInTheDocument();
    expect(card('Food')).not.toBeInTheDocument();
  });

  it('says that a month is loading, not that the one before it has no budgets', async () => {
    getBudgets.mockResolvedValueOnce([]);
    renderPage();
    expect(await screen.findByRole('heading', { name: 'No budgets in November 2026' })).toBeInTheDocument();

    const answerDecember = slowBudgets();
    await click('Next month');
    expect(screen.queryByRole('heading', { name: /^No budgets/ })).not.toBeInTheDocument();
    expect(within(screen.getByRole('status')).getByText('Loading budgets…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add budget' })).toBeDisabled();

    await answerDecember([budgetOf('2026-12', 'b3', 'Rent')]);
    expect(card('Rent')).toBeInTheDocument();
    await click('Add budget');
    expect(await screen.findByText('Form: a new budget in 2026-12')).toBeInTheDocument();
  });
});
