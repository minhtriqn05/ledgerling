import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { chooseOption } from '../../test/chooseOption.js';
import CategoryForm from './CategoryForm.tsx';
import { createCategory, updateCategory } from '../../api/categories.ts';

vi.mock('../../api/categories.ts', () => ({ createCategory: vi.fn(), updateCategory: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));
// jsdom does not read tokens.css, so the colors come from here: Sky is #000001, Coral #000002, Teal #000003 ...
vi.mock('../../utils/cssVar.ts', () => ({ cssVar: (name) => `#00000${name.slice(-1)}` }));

// The page gives the type of the group that is shown (defaultType); category is only there for an edit
function renderForm(props = {}) {
  const handlers = { onShow: vi.fn(), onSaved: vi.fn(), onCancel: vi.fn() };
  render(<CategoryForm category={null} defaultType="expense" autoFocus={false} {...handlers} {...props} />);
  return handlers;
}

const typeButton = (name) => within(screen.getByRole('group', { name: 'Type' })).getByRole('button', { name });
const kindPicker = () => screen.queryByRole('combobox', { name: 'Works as' });
const create = () => userEvent.click(screen.getByRole('button', { name: 'Create category' }));

beforeEach(() => {
  vi.resetAllMocks();
});

describe('CategoryForm: a new category', () => {
  it('is created with the name, the type, the color and the icon that were chosen', async () => {
    const saved = { _id: 'new', name: 'Coffee' };
    createCategory.mockResolvedValue(saved);
    const { onSaved } = renderForm();

    await userEvent.type(screen.getByLabelText('Name'), '  Coffee ');
    await userEvent.click(screen.getByRole('button', { name: 'Teal' }));
    await userEvent.click(screen.getByTestId('icon-coffee'));
    await create();

    expect(createCategory).toHaveBeenCalledWith({ name: 'Coffee', type: 'expense', color: '#000003', icon: 'coffee' });
    expect(onSaved).toHaveBeenCalledWith(saved);
  });

  it('says which list it is in as soon as it is there, before the API has answered', async () => {
    createCategory.mockReturnValue(new Promise(() => {}));
    const { onShow, onSaved } = renderForm();
    await userEvent.type(screen.getByLabelText('Name'), 'Bonus');
    await userEvent.click(typeButton('Income'));
    expect(onShow).not.toHaveBeenCalled();
    await create();

    expect(onShow).toHaveBeenCalledWith('income');
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('starts with the type of the group that is shown, and the type can be changed', async () => {
    renderForm({ defaultType: 'income' });
    expect(typeButton('Income')).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(typeButton('Expense'));
    expect(typeButton('Expense')).toHaveAttribute('aria-pressed', 'true');
    expect(typeButton('Income')).toHaveAttribute('aria-pressed', 'false');
  });

  it('asks for a name and sends nothing', async () => {
    renderForm();
    await userEvent.type(screen.getByLabelText('Name'), '   ');
    await create();

    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a name.');
    expect(createCategory).not.toHaveBeenCalled();
  });

  it('asks how it works for a debt category only', async () => {
    renderForm();
    expect(kindPicker()).not.toBeInTheDocument();

    await userEvent.click(typeButton('Income'));
    expect(kindPicker()).not.toBeInTheDocument();

    await userEvent.click(typeButton('Debt'));
    expect(kindPicker()).toHaveTextContent('Choose a kind');
    expect(
      screen.getByText('A debt category works like one of the four debt kinds, so its money moves the same way.')
    ).toBeInTheDocument();
  });

  it('refuses a debt category without a kind, and sends nothing', async () => {
    renderForm({ defaultType: 'debt' });
    await userEvent.type(screen.getByLabelText('Name'), 'Bank loan');
    await create();

    expect(screen.getByRole('alert')).toHaveTextContent('Please choose how this debt category works.');
    expect(createCategory).not.toHaveBeenCalled();
  });

  it.each([
    ['Borrow', 'borrow', 'Money comes into the wallet and the amount still to pay goes up. Used in Debts.'],
    ['Lend', 'lend', 'Money leaves the wallet and the amount still to collect goes up. Used in Debts.'],
    ['Repay debt', 'repay', 'Money leaves the wallet and the amount still to pay goes down. Used in Expense.'],
    ['Collect debt', 'collect', 'Money comes back into the wallet and the amount still to collect goes down. Used in Income.'],
  ])('says what "%s" does with the money, and sends it as debtKind "%s"', async (option, debtKind, hint) => {
    createCategory.mockResolvedValue({ _id: 'new' });
    renderForm({ defaultType: 'debt' });
    await userEvent.type(screen.getByLabelText('Name'), 'Family');

    const offered = await chooseOption('Works as', option);
    expect(offered).toEqual(['Choose a kind', 'Repay debt', 'Collect debt', 'Borrow', 'Lend']);
    expect(kindPicker()).toHaveTextContent(option);
    expect(screen.getByText(hint)).toBeInTheDocument();

    await create();
    // Without a chosen icon the app guesses one from the name (null)
    expect(createCategory).toHaveBeenCalledWith({ name: 'Family', type: 'debt', debtKind, color: '#000001', icon: null });
  });

  it('forgets the kind when the category is not a debt one after all', async () => {
    createCategory.mockResolvedValue({ _id: 'new' });
    renderForm({ defaultType: 'debt' });
    await userEvent.type(screen.getByLabelText('Name'), 'Family');
    await chooseOption('Works as', 'Lend');
    await userEvent.click(typeButton('Expense'));
    await create();

    // The API refuses an expense category with a debt kind
    expect(createCategory).toHaveBeenCalledTimes(1);
    expect(createCategory.mock.calls[0][0]).toMatchObject({ name: 'Family', type: 'expense' });
    expect(createCategory.mock.calls[0][0]).not.toHaveProperty('debtKind');
  });

  it('shows the error of the server and keeps what was filled in', async () => {
    createCategory.mockRejectedValue({ response: { data: { message: 'Category already exists', code: 'CATEGORY_EXISTS' } } });
    const { onSaved } = renderForm({ defaultType: 'debt' });
    await userEvent.type(screen.getByLabelText('Name'), 'Lend');
    await chooseOption('Works as', 'Lend');
    await create();

    expect(toast.error).toHaveBeenCalledWith('Category already exists');
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Name')).toHaveValue('Lend');
    expect(kindPicker()).toHaveTextContent('Lend');
    expect(screen.getByRole('button', { name: 'Create category' })).toBeEnabled();
  });
});

describe('CategoryForm: an edit', () => {
  const bankLoan = { _id: 'c3', name: 'Bank loan', type: 'debt', debtKind: 'borrow', system: false, color: '#000002', icon: 'landmark' };

  it('starts from the category, and its type and debt kind cannot change', () => {
    renderForm({ category: bankLoan });

    expect(screen.getByRole('heading', { name: 'Edit category' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Bank loan');
    expect(screen.getByRole('button', { name: 'Coral' })).toHaveAttribute('aria-pressed', 'true');
    expect(typeButton('Debt')).toHaveAttribute('aria-pressed', 'true');
    for (const name of ['Expense', 'Income', 'Debt']) expect(typeButton(name)).toBeDisabled();
    expect(kindPicker()).toHaveTextContent('Borrow');
    expect(kindPicker()).toBeDisabled();
    // The form says so instead of only being grey
    expect(
      screen.getByText("The type can't be changed after a category is created, nor the kind of a debt category.")
    ).toBeInTheDocument();
  });

  it('sends the name, the color and the icon only', async () => {
    const saved = { ...bankLoan, name: 'Home loan' };
    updateCategory.mockResolvedValue(saved);
    const { onSaved } = renderForm({ category: bankLoan });

    await userEvent.clear(screen.getByLabelText('Name'));
    await userEvent.type(screen.getByLabelText('Name'), 'Home loan');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(updateCategory).toHaveBeenCalledWith('c3', { name: 'Home loan', color: '#000002', icon: 'landmark' });
    expect(createCategory).not.toHaveBeenCalled();
    expect(onSaved).toHaveBeenCalledWith(saved);
  });

  it('says that a default debt category can be renamed but not deleted', () => {
    renderForm({ category: { ...bankLoan, name: 'Borrow', system: true } });

    expect(screen.getByText('Needed for the debt rules: it can be renamed but not deleted.')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toBeEnabled();
  });

  it('does not say so of a debt category that the user made', () => {
    renderForm({ category: bankLoan });

    expect(screen.queryByText(/not deleted/)).not.toBeInTheDocument();
  });

  it('a usual category has no debt kind to show', () => {
    renderForm({ category: { _id: 'c1', name: 'Food', type: 'expense', debtKind: null, system: false, color: '#000001', icon: 'utensils' } });

    expect(typeButton('Expense')).toHaveAttribute('aria-pressed', 'true');
    expect(kindPicker()).not.toBeInTheDocument();
  });

  it('Cancel leaves the category as it is', async () => {
    const { onCancel } = renderForm({ category: bankLoan });
    await userEvent.type(screen.getByLabelText('Name'), ' 2');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(updateCategory).not.toHaveBeenCalled();
  });
});
