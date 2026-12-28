import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CategoriesPage from './CategoriesPage.tsx';
import { markChanged } from '../data/changes.ts';
import { createCategory, deleteCategory, getCategories, updateCategory } from '../api/categories.ts';
import { renderInApp } from '../test/inApp.jsx';

vi.mock('../api/categories.ts', () => ({
  getCategories: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => toast }));

const FOOD = { _id: 'c1', name: 'Food', type: 'expense', color: '#FF7043', icon: 'utensils' };
const GYM = { _id: 'c2', name: 'Gym', type: 'expense', color: '#4A9FE3', icon: 'dumbbell' };
const SALARY = { _id: 'c3', name: 'Salary', type: 'income', color: '#3DB383', icon: 'banknote' };
// The four debt categories every account starts with (the debt rules need them), and one the user made
const debtCategory = (id, name, debtKind, system = true) => ({ _id: id, name, type: 'debt', debtKind, system, color: '#F19A52', icon: 'coins' });
const BORROW = debtCategory('d1', 'Borrow', 'borrow');
const COLLECT = debtCategory('d2', 'Collect debt', 'collect');
const LEND = debtCategory('d3', 'Lend', 'lend');
const REPAY = debtCategory('d4', 'Repay debt', 'repay');
const BANK_LOAN = debtCategory('d5', 'Bank loan', 'borrow', false);

const renderPage = () => renderInApp(<CategoriesPage />, '/categories');
// One of the three groups of the page
const group = async (name) => within(await screen.findByRole('region', { name }));
const namesIn = async (name) => (await group(name)).queryAllByTestId('category-tile').map((tile) => tile.querySelector('b').textContent);
const form = (name) => screen.findByRole('dialog', { name });
const press = async (name) => userEvent.click(await screen.findByRole('button', { name }));
async function openCategory(name) {
  const tile = (await screen.findAllByTestId('category-tile')).find((one) => within(one).queryByText(name));
  await userEvent.click(tile);
  return form('Edit category');
}

// "Are you sure?" of the button in the form
const question = () => screen.queryByRole('dialog', { name: 'Delete this category?' });
async function askToDelete(name) {
  await openCategory(name);
  await press('Delete');
  return within(await form('Delete this category?'));
}

// The code of the dialogs comes when one of them opens
beforeAll(() => import('./categories/CategoryDialogs.tsx'), 60000);

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});

describe('CategoriesPage', () => {
  it('has three groups, Expense, Income and Debt, each with its own categories', async () => {
    getCategories.mockResolvedValue([BORROW, COLLECT, LEND, REPAY, FOOD, GYM, SALARY]);
    renderPage();
    expect(await namesIn('Expense')).toEqual(['Food', 'Gym']);
    expect(await namesIn('Income')).toEqual(['Salary']);
    expect(await namesIn('Debt')).toEqual(['Borrow', 'Collect debt', 'Lend', 'Repay debt']);
  });

  it.each([
    ['Expense', 'New expense category'],
    ['Income', 'New income category'],
    ['Debt', 'New debt category'],
  ])('the button of a group starts a category of that group: %s', async (_group, title) => {
    getCategories.mockResolvedValue([LEND, FOOD, SALARY]);
    renderPage();
    await press(`Add: ${title}`);
    expect(await form(title)).toBeInTheDocument();
    // The cursor waits in the form
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveFocus());
  });

  it.each([
    ['Expense', 'No expense categories yet', 'New expense category'],
    ['Income', 'No income categories yet', 'New income category'],
    ['Debt', 'No debt categories yet', 'New debt category'],
  ])('an empty group says so and offers to start its first category: %s', async (name, title, button) => {
    getCategories.mockResolvedValue([]);
    renderPage();
    const part = await group(name);
    expect(part.getByRole('heading', { name: title })).toBeInTheDocument();
    expect(part.getByRole('button', { name: `Add: ${button}` })).toBeInTheDocument();
  });

  it('a category saved while the list is asked for again is there once', async () => {
    getCategories.mockResolvedValueOnce([FOOD]);
    getCategories.mockResolvedValue([FOOD, GYM]);
    createCategory.mockImplementation(async () => {
      markChanged(['categories']);
      return GYM;
    });
    renderPage();
    await press('Add: New expense category');
    await userEvent.type(await screen.findByLabelText('Name'), 'Gym');
    await press('Save');

    expect(toast.success).toHaveBeenCalledWith('Category added');
    await waitFor(() => expect(getCategories).toHaveBeenCalledTimes(2));
    expect(await namesIn('Expense')).toEqual(['Food', 'Gym']);
  });
});

describe('CategoriesPage: while a category is being saved', () => {
  // The answer to the write is one the test gives by itself
  function slowCreate() {
    let answer;
    createCategory.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    return (category) => act(async () => answer(category));
  }

  it('shows it in its group at once, in the order of the names', async () => {
    getCategories.mockResolvedValue([FOOD, SALARY]);
    slowCreate();
    renderPage();
    await press('Add: New income category');
    await userEvent.type(await screen.findByLabelText('Name'), 'Bonus');
    await press('Save');
    expect(await namesIn('Income')).toEqual(['Bonus', 'Salary']);
  });

  it('leaves the next form alone, which was opened and filled in meanwhile', async () => {
    getCategories.mockResolvedValue([FOOD]);
    const answer = slowCreate();
    renderPage();
    await press('Add: New expense category');
    await userEvent.type(await screen.findByLabelText('Name'), 'Gym');
    await press('Save');

    await press('Add: New income category');
    const next = within(await form('New income category'));
    await userEvent.type(next.getByLabelText('Name'), 'Books');
    await answer(GYM);
    expect(toast.success).toHaveBeenCalledWith('Category added');
    expect(next.getByLabelText('Name')).toHaveValue('Books');
  });
});

describe('CategoriesPage: debt categories', () => {
  it('say what they do with the money, or which of the four they work like', async () => {
    getCategories.mockResolvedValue([BANK_LOAN, LEND, { ...REPAY, name: 'Pay the bank' }]);
    renderPage();
    const debts = await group('Debt');
    expect(debts.getByText('Money out, they owe you')).toBeInTheDocument();
    expect(debts.getByText('Like Borrow')).toBeInTheDocument();
    expect(debts.getByText('Like Repay debt')).toBeInTheDocument();
  });

  it('adds one that works like another of the four', async () => {
    getCategories.mockResolvedValue([LEND]);
    createCategory.mockResolvedValue(BANK_LOAN);
    renderPage();
    await press('Add: New debt category');
    await userEvent.type(await screen.findByLabelText('Name'), 'Bank loan');
    await userEvent.click(screen.getByRole('button', { name: 'Borrow' }));
    await press('Save');

    expect(createCategory).toHaveBeenCalledWith(expect.objectContaining({ name: 'Bank loan', type: 'debt', debtKind: 'borrow' }));
    expect(toast.success).toHaveBeenCalledWith('Category added');
    expect(await namesIn('Debt')).toEqual(['Bank loan', 'Lend']);
  });

  it('renames a default one, and sends no type and no kind, because these cannot change', async () => {
    getCategories.mockResolvedValue([BORROW, LEND]);
    updateCategory.mockResolvedValue({ ...LEND, name: 'Loans to friends' });
    renderPage();
    await openCategory('Lend');
    await userEvent.clear(screen.getByLabelText('Name'));
    await userEvent.type(screen.getByLabelText('Name'), 'Loans to friends');
    await press('Save');

    expect(updateCategory).toHaveBeenCalledWith(LEND._id, { name: 'Loans to friends', color: LEND.color, icon: LEND.icon });
    expect(toast.success).toHaveBeenCalledWith('Category updated');
    expect(await namesIn('Debt')).toEqual(['Borrow', 'Loans to friends']);
  });

  it('deletes one that the user made, after a question', async () => {
    getCategories.mockResolvedValue([BANK_LOAN, LEND]);
    deleteCategory.mockResolvedValue({ _id: BANK_LOAN._id });
    renderPage();
    const asked = await askToDelete('Bank loan');
    expect(asked.getByText('Bank loan')).toBeInTheDocument();
    expect(asked.getByText(/This can't be undone\.$/)).toBeInTheDocument();
    // A person on the keyboard lands on the safe choice
    expect(asked.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect(deleteCategory).not.toHaveBeenCalled();
    await userEvent.click(asked.getByRole('button', { name: 'Delete' }));

    expect(deleteCategory).toHaveBeenCalledWith(BANK_LOAN._id);
    expect(toast.success).toHaveBeenCalledWith('Category deleted');
    expect(await namesIn('Debt')).toEqual(['Lend']);
  });

  it('keeps one after Cancel', async () => {
    getCategories.mockResolvedValue([BANK_LOAN, LEND]);
    renderPage();
    const asked = await askToDelete('Bank loan');
    await userEvent.click(asked.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(question()).not.toBeInTheDocument());
    expect(deleteCategory).not.toHaveBeenCalled();
    expect(await namesIn('Debt')).toEqual(['Bank loan', 'Lend']);
  });

  it('takes it away at once, so it cannot be deleted twice', async () => {
    getCategories.mockResolvedValue([BANK_LOAN, LEND]);
    let answer;
    deleteCategory.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderPage();
    await userEvent.click((await askToDelete('Bank loan')).getByRole('button', { name: 'Delete' }));
    expect(await namesIn('Debt')).toEqual(['Lend']);
    expect(question()).not.toBeInTheDocument();

    await act(async () => answer({ _id: BANK_LOAN._id }));
    expect(deleteCategory).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps one that the API refuses to delete, and says why', async () => {
    getCategories.mockResolvedValue([BANK_LOAN, LEND]);
    deleteCategory.mockRejectedValue({ response: { data: { message: 'Category still has transactions', code: 'CATEGORY_IN_USE' } } });
    renderPage();
    await userEvent.click((await askToDelete('Bank loan')).getByRole('button', { name: 'Delete' }));

    expect(toast.error).toHaveBeenCalledWith(
      "This category still has transactions, so it can't be deleted yet. Move them to another category first."
    );
    expect(toast.success).not.toHaveBeenCalled();
    // It is there as before
    expect(await namesIn('Debt')).toEqual(['Bank loan', 'Lend']);
  });
});
