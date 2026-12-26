import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { chooseOption } from '../test/chooseOption.js';
import CategoriesPage from './CategoriesPage.jsx';
import { createCategory, deleteCategory, getCategories, updateCategory } from '../api/categories.js';

vi.mock('../api/categories.js', () => ({
  getCategories: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../context/ToastContext.jsx', () => ({ useToast: () => toast }));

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

function renderPage() {
  render(
    <MemoryRouter>
      <CategoriesPage />
    </MemoryRouter>
  );
}

// A group in the switch above the cards, with its count: "Debt · 4"
const findGroup = (group, count) =>
  within(screen.getByRole('group', { name: 'Category type' })).findByRole('button', { name: `${group} · ${count}` });
const openGroup = async (group, count) => userEvent.click(await findGroup(group, count));
// The cards of the group that is shown
const list = () => screen.getByRole('region', { name: 'Your categories' });
const cardNames = () => within(list()).getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
// The type that is chosen in the form next to the cards
const chosenType = () => within(screen.getByRole('group', { name: 'Type' })).getByRole('button', { pressed: true });

beforeEach(() => {
  vi.resetAllMocks();
});

describe('CategoriesPage', () => {
  it('keeps a category saved while the list was still on its way, and asks for the list again', async () => {
    // The first list is slow: it arrives after the new category was saved, without it
    let answerFirstList;
    getCategories.mockReturnValueOnce(new Promise((resolve) => (answerFirstList = resolve)));
    getCategories.mockResolvedValue([FOOD, GYM]);
    createCategory.mockResolvedValue(GYM);

    render(
      <MemoryRouter>
        <CategoriesPage />
      </MemoryRouter>
    );
    await userEvent.type(screen.getByLabelText('Name'), 'Gym');
    await userEvent.click(screen.getByRole('button', { name: 'Create category' }));
    expect(toast.success).toHaveBeenCalledWith('Category added');

    await act(async () => answerFirstList([FOOD]));

    expect(await screen.findByRole('heading', { name: 'Food', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Gym', level: 2 })).toBeInTheDocument();
    expect(getCategories).toHaveBeenCalledTimes(2);
  });
});

describe('CategoriesPage groups', () => {
  it('has three groups, Expense, Income and Debt, each with its own categories', async () => {
    getCategories.mockResolvedValue([BORROW, COLLECT, LEND, REPAY, FOOD, GYM, SALARY]);
    renderPage();

    // The page opens on the expenses
    expect(await findGroup('Expense', 2)).toHaveAttribute('aria-pressed', 'true');
    expect(cardNames()).toEqual(['Food', 'Gym']);

    await openGroup('Income', 1);
    expect(cardNames()).toEqual(['Salary']);

    await openGroup('Debt', 4);
    expect(cardNames()).toEqual(['Borrow', 'Collect debt', 'Lend', 'Repay debt']);
  });

  it.each(['Expense', 'Income', 'Debt'])('"New category" starts one of the group that is shown: %s', async (group) => {
    getCategories.mockResolvedValue([LEND, FOOD, SALARY]);
    renderPage();
    await openGroup(group, 1);

    await userEvent.click(screen.getByRole('button', { name: 'New category' }));
    expect(chosenType()).toHaveTextContent(group);
    // The cursor waits in the form
    expect(screen.getByLabelText('Name')).toHaveFocus();
  });

  it.each([
    ['Expense', 'No expense categories yet'],
    ['Income', 'No income categories yet'],
    ['Debt', 'No debt categories yet'],
  ])('an empty group says so and offers to start its first category: %s', async (group, title) => {
    getCategories.mockResolvedValue([]);
    renderPage();
    await openGroup(group, 0);

    expect(within(list()).getByRole('heading', { name: title })).toBeInTheDocument();
    await userEvent.click(within(list()).getByRole('button', { name: 'New category' }));
    expect(chosenType()).toHaveTextContent(group);
  });
});

describe('CategoriesPage debt categories', () => {
  it('asks how a new debt category works before it is saved', async () => {
    getCategories.mockResolvedValue([LEND]);
    renderPage();
    await openGroup('Debt', 1);
    await userEvent.click(screen.getByRole('button', { name: 'New category' }));
    await userEvent.type(screen.getByLabelText('Name'), 'Bank loan');

    await userEvent.click(screen.getByRole('button', { name: 'Create category' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please choose how this debt category works.');
    expect(createCategory).not.toHaveBeenCalled();
  });

  it.each([
    ['Borrow', 'borrow'],
    ['Lend', 'lend'],
    ['Repay debt', 'repay'],
    ['Collect debt', 'collect'],
  ])('adds a debt category that works as "%s"', async (option, debtKind) => {
    getCategories.mockResolvedValue([LEND]);
    createCategory.mockResolvedValue({ ...BANK_LOAN, debtKind });
    renderPage();
    await openGroup('Debt', 1);
    await userEvent.click(screen.getByRole('button', { name: 'New category' }));
    await userEvent.type(screen.getByLabelText('Name'), 'Bank loan');
    await chooseOption('Works as', option);
    await userEvent.click(screen.getByRole('button', { name: 'Create category' }));

    expect(createCategory).toHaveBeenCalledWith(expect.objectContaining({ name: 'Bank loan', type: 'debt', debtKind }));
    expect(toast.success).toHaveBeenCalledWith('Category added');
    // It is in its group at once, in the order of the names
    expect(await findGroup('Debt', 2)).toHaveAttribute('aria-pressed', 'true');
    expect(cardNames()).toEqual(['Bank loan', 'Lend']);
  });

  it('renames a default one, and sends no type and no kind, because these cannot change', async () => {
    getCategories.mockResolvedValue([BORROW, LEND]);
    updateCategory.mockResolvedValue({ ...LEND, name: 'Loans to friends' });
    renderPage();
    await openGroup('Debt', 2);

    await userEvent.click(screen.getByRole('button', { name: 'Edit Lend' }));
    await userEvent.clear(screen.getByLabelText('Name'));
    await userEvent.type(screen.getByLabelText('Name'), 'Loans to friends');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(updateCategory).toHaveBeenCalledWith(LEND._id, { name: 'Loans to friends', color: LEND.color, icon: LEND.icon });
    expect(toast.success).toHaveBeenCalledWith('Category updated');
    expect(cardNames()).toEqual(['Borrow', 'Loans to friends']);
  });

  it('deletes one that the user made, after a question', async () => {
    getCategories.mockResolvedValue([BANK_LOAN, LEND]);
    deleteCategory.mockResolvedValue({ _id: BANK_LOAN._id });
    renderPage();
    await openGroup('Debt', 2);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Bank loan' }));
    const question = screen.getByRole('group', { name: 'Delete "Bank loan"?' });
    expect(deleteCategory).not.toHaveBeenCalled();
    await userEvent.click(within(question).getByRole('button', { name: 'Delete' }));

    expect(deleteCategory).toHaveBeenCalledWith(BANK_LOAN._id);
    expect(toast.success).toHaveBeenCalledWith('Category deleted');
    expect(await findGroup('Debt', 1)).toBeInTheDocument();
    expect(cardNames()).toEqual(['Lend']);
  });

  it('keeps one that the API refuses to delete, and says why', async () => {
    getCategories.mockResolvedValue([BANK_LOAN, LEND]);
    deleteCategory.mockRejectedValue({ response: { data: { message: 'Category still has transactions', code: 'CATEGORY_IN_USE' } } });
    renderPage();
    await openGroup('Debt', 2);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Bank loan' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(toast.error).toHaveBeenCalledWith('Category still has transactions');
    // The question is gone and the card is as before
    expect(await screen.findByRole('button', { name: 'Delete Bank loan' })).toBeInTheDocument();
    expect(cardNames()).toEqual(['Bank loan', 'Lend']);
  });
});
