import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BudgetsPage from './BudgetsPage.tsx';
import { getCategories } from '../api/categories.ts';
import { deleteBudget, getBudgets } from '../api/budgets.ts';
import { markChanged } from '../data/changes.ts';
import { patch } from '../data/patch.ts';
import { renderInApp } from '../test/inApp.jsx';

vi.mock('../api/categories.ts', () => ({ getCategories: vi.fn() }));
vi.mock('../api/budgets.ts', () => ({ getBudgets: vi.fn(), copyBudgets: vi.fn(), deleteBudget: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => toast }));
// The form has its own tests: here it says what it is about, and has the button that leads to the question
vi.mock('./budgets/BudgetFormDialog.tsx', () => ({
  default: ({ budget, month, category, onDelete }) => (
    <div>
      <p>{`Form: ${budget?.category.name ?? category?.name ?? 'a new budget'} in ${month}`}</p>
      {budget && <button onClick={onDelete}>Remove the limit</button>}
    </div>
  ),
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

const renderPage = () => renderInApp(<BudgetsPage />, '/budgets?month=2026-11');

const row = (name) => screen.queryAllByTestId('budget-row').find((one) => within(one).queryByText(name)) ?? null;
const findRow = async (name) => (await screen.findByText(name)) && row(name);
const press = (name) => userEvent.click(within(row(name)).getByRole('button'));
const click = (name) => userEvent.click(screen.getByRole('button', { name }));
// "Are you sure?" of the button in the form
const question = () => screen.queryByRole('dialog', { name: 'Delete this budget?' });
async function askToDelete(name) {
  await press(name);
  // Another form can be open below this one
  await userEvent.click((await screen.findAllByRole('button', { name: 'Remove the limit' })).at(-1));
  return within(await screen.findByRole('dialog', { name: 'Delete this budget?' }));
}
async function deleteRow(name) {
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
    await findRow('Food');

    const asked = await askToDelete('Food');
    expect(asked.getByText('Food')).toBeInTheDocument();
    expect(asked.getByText('Budget for November 2026 · 1,000,000 ₫')).toBeInTheDocument();
    // A person on the keyboard lands on the safe choice
    expect(asked.getByRole('button', { name: 'Cancel' })).toHaveFocus();

    await click('Cancel');
    await waitFor(() => expect(question()).not.toBeInTheDocument());
    expect(deleteBudget).not.toHaveBeenCalled();
    expect(row('Food')).toBeInTheDocument();
  });

  it('deletes a budget at once, and brings it back when the API says no', async () => {
    getBudgets.mockResolvedValue([FOOD, TRAVEL]);
    let refuse;
    deleteBudget.mockReturnValue(new Promise((_resolve, reject) => (refuse = reject)));
    renderPage();
    await findRow('Food');

    await deleteRow('Food');
    expect(deleteBudget).toHaveBeenCalledWith('b1');
    expect(row('Food')).not.toBeInTheDocument();
    // The question is out of sight, so it cannot be answered twice
    expect(question()).not.toBeInTheDocument();

    await act(async () => refuse({ response: { status: 404, data: { message: 'Budget not found', code: 'BUDGET_NOT_FOUND' } } }));
    expect(row('Food')).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith('Budget not found');
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('a budget deleted while a live refresh was on its way does not come back', async () => {
    getBudgets.mockResolvedValueOnce([FOOD, TRAVEL]);
    renderPage();
    expect(await findRow('Food')).toBeInTheDocument();

    // An expense on another device: the list is asked for again, and that answer is slow and still has Food
    const answerRefresh = slowBudgets();
    getBudgets.mockResolvedValue([TRAVEL]);
    act(() => void markChanged(['transactions']));
    expect(getBudgets).toHaveBeenCalledTimes(2);

    await deleteRow('Food');
    expect(row('Food')).not.toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith('Budget deleted');

    await answerRefresh([FOOD, TRAVEL]);
    expect(row('Food')).not.toBeInTheDocument();
    expect(row('Travel')).toBeInTheDocument();
  });

  it('shows the budgets also when the categories could not be loaded', async () => {
    getCategories.mockRejectedValue(new Error('Network Error'));
    getBudgets.mockResolvedValue([FOOD]);
    renderPage();
    expect(await findRow('Food')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('adds up the budgets that are saved: nobody knows yet what was spent in the category of a new one', async () => {
    getBudgets.mockResolvedValue([FOOD, TRAVEL]);
    renderPage();
    await findRow('Food');
    const left = screen.getByTestId('budgets-left');
    expect(left).toHaveTextContent(/1,600,000/);

    const { _id, category, month, amount } = budgetOf('2026-11', 'new-1', 'Books');
    await act(async () => void patch(['budgets', '2026-11'], (list) => [...list, { _id, category, month, amount, saving: true }]));
    expect(row('Books')).toBeInTheDocument();
    expect(left).toHaveTextContent(/1,600,000/);
    expect(left).not.toHaveTextContent(/2,600,000/);
  });
});

describe('BudgetsPage: while another month is on its way', () => {
  // The rows of November are still on screen
  async function goToDecember() {
    getBudgets.mockResolvedValueOnce([FOOD, TRAVEL]);
    renderPage();
    await findRow('Food');
    const answerDecember = slowBudgets();
    await click('Next month');
    expect(row('Food')).toBeInTheDocument();
    return answerDecember;
  }

  it('edits and deletes a budget in the month it belongs to', async () => {
    const answerDecember = await goToDecember();
    await press('Travel');
    expect(await screen.findByText('Form: Travel in 2026-11')).toBeInTheDocument();
    await deleteRow('Food');
    expect(deleteBudget).toHaveBeenCalledWith('b1');

    // Back in November it is gone from the first moment, before the API says it too
    await answerDecember([]);
    getBudgets.mockReturnValue(new Promise(() => {}));
    await click('Previous month');
    expect(row('Travel')).toBeInTheDocument();
    expect(row('Food')).not.toBeInTheDocument();
  });

  it('says that a month is loading, not that the one before it has no budgets', async () => {
    getBudgets.mockResolvedValueOnce([]);
    renderPage();
    expect(await screen.findByRole('heading', { name: 'No budgets in November 2026' })).toBeInTheDocument();

    const answerDecember = slowBudgets();
    await click('Next month');
    expect(screen.queryByRole('heading', { name: /^No budgets/ })).not.toBeInTheDocument();
    expect(within(screen.getByRole('status')).getByText('Loading budgets…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add: Set a limit' })).toBeDisabled();

    await answerDecember([budgetOf('2026-12', 'b3', 'Rent')]);
    expect(row('Rent')).toBeInTheDocument();
    await click('Add: Set a limit');
    expect(await screen.findByText('Form: a new budget in 2026-12')).toBeInTheDocument();
  });

  it('a category without a limit is one press away from having one', async () => {
    getBudgets.mockResolvedValue([FOOD]);
    getCategories.mockResolvedValue([FOOD.category, { _id: 'c9', name: 'Taxi', type: 'expense' }, { _id: 'c8', name: 'Salary', type: 'income' }]);
    renderPage();
    const free = await screen.findByRole('list', { name: 'Categories' });
    expect(within(free).getAllByRole('button').map((tile) => tile.textContent)).toEqual(['Taxi']);
    await click('Taxi');
    expect(await screen.findByText('Form: Taxi in 2026-11')).toBeInTheDocument();
  });
});
