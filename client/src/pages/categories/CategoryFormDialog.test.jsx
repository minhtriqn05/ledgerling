import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CategoryFormDialog from './CategoryFormDialog.tsx';
import { createCategory, updateCategory } from '../../api/categories.ts';
import { keepDraft, readDraft } from '../../utils/drafts.ts';

vi.mock('../../api/categories.ts', () => ({ createCategory: vi.fn(), updateCategory: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));
// jsdom does not read tokens.css, so the colors come from here: Sky is #000001, Coral #000002, Teal #000003 ...
vi.mock('../../utils/cssVar.ts', () => ({ cssVar: (name) => `#00000${name.slice(-1)}` }));

// The page gives the type of the group whose button was pressed; category is only there for an edit
function renderForm(props = {}) {
  const handlers = { onSaved: vi.fn(), onDelete: vi.fn(), onClose: vi.fn() };
  const { unmount } = render(<CategoryFormDialog category={null} type="expense" {...handlers} {...props} />);
  return { ...handlers, unmount };
}

const name = () => screen.getByLabelText('Name');
const kinds = () => screen.queryByRole('group', { name: 'Works like' });
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }));

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});

describe('CategoryFormDialog: a new category', () => {
  it('is created with the name, the type, the color and the icon that were chosen', async () => {
    const saved = { _id: 'new', name: 'Coffee' };
    createCategory.mockResolvedValue(saved);
    const { onSaved } = renderForm();

    await userEvent.type(name(), '  Coffee ');
    await userEvent.click(screen.getByText('Add details'));
    await userEvent.click(screen.getByRole('button', { name: 'Teal' }));
    await userEvent.click(screen.getByTestId('icon-coffee'));
    await save();

    expect(createCategory).toHaveBeenCalledWith({ name: 'Coffee', type: 'expense', color: '#000003', icon: 'coffee' });
    expect(onSaved).toHaveBeenCalledWith(saved);
  });

  it.each([
    ['expense', 'New expense category'],
    ['income', 'New income category'],
    ['debt', 'New debt category'],
  ])('is one of the group it was started in: %s', async (type, title) => {
    createCategory.mockResolvedValue({ _id: 'new' });
    renderForm({ type });
    expect(screen.getByRole('dialog', { name: title })).toBeInTheDocument();
    await userEvent.type(name(), 'Family');
    await save();
    expect(createCategory).toHaveBeenCalledWith(expect.objectContaining({ name: 'Family', type }));
  });

  it('what was typed for another group before the page was loaded again does not change the group', async () => {
    createCategory.mockResolvedValue({ _id: 'new' });
    keepDraft('category.new.expense', { name: 'Coffee', type: 'expense', debtKind: '', color: '#000001', icon: null });
    expect(readDraft('category.new.expense')).not.toBeNull();
    renderForm({ type: 'income' });
    expect(name()).toHaveValue('');
    await userEvent.type(name(), 'Bonus');
    await save();
    expect(createCategory).toHaveBeenCalledWith(expect.objectContaining({ type: 'income' }));
  });

  it('asks for a name and sends nothing', async () => {
    renderForm();
    await userEvent.type(name(), '   ');
    await save();

    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a name.');
    expect(createCategory).not.toHaveBeenCalled();
  });

  it.each(['expense', 'income'])('asks how it works for a debt category only, not for one of type %s', async (type) => {
    createCategory.mockResolvedValue({ _id: 'new' });
    renderForm({ type });
    expect(kinds()).not.toBeInTheDocument();
    await userEvent.type(name(), 'Family');
    await save();
    // The API refuses a debt kind there
    expect(createCategory.mock.calls[0][0]).not.toHaveProperty('debtKind');
  });

  it.each([
    ['Borrow', 'borrow'],
    ['Lend', 'lend'],
    ['Repay debt', 'repay'],
    ['Collect debt', 'collect'],
  ])('a debt category that works like "%s" is sent as debtKind "%s"', async (option, debtKind) => {
    createCategory.mockResolvedValue({ _id: 'new' });
    renderForm({ type: 'debt' });
    await userEvent.type(name(), 'Family');
    expect(within(kinds()).getAllByRole('button')).toHaveLength(4);
    await userEvent.click(within(kinds()).getByRole('button', { name: option }));
    expect(within(kinds()).getByRole('button', { pressed: true })).toHaveTextContent(option);

    await save();
    // Without a chosen icon the app guesses one from the name (null)
    expect(createCategory).toHaveBeenCalledWith({ name: 'Family', type: 'debt', debtKind, color: '#000001', icon: null });
  });

  it('shows the error of the server and keeps what was filled in', async () => {
    createCategory.mockRejectedValue({ response: { data: { message: 'Category already exists', code: 'CATEGORY_EXISTS' } } });
    const { onSaved } = renderForm({ type: 'debt' });
    await userEvent.type(name(), 'Borrow');
    await userEvent.click(within(kinds()).getByRole('button', { name: 'Borrow' }));
    await save();

    expect(toast.error).toHaveBeenCalledWith('Category already exists');
    expect(onSaved).not.toHaveBeenCalled();
    expect(name()).toHaveValue('Borrow');
    expect(within(kinds()).getByRole('button', { pressed: true })).toHaveTextContent('Borrow');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });
});

describe('CategoryFormDialog: an edit', () => {
  const bankLoan = { _id: 'c3', name: 'Bank loan', type: 'debt', debtKind: 'borrow', system: false, color: '#000002', icon: 'landmark' };
  const HINT = 'The debt rules need this one, so it can only be renamed.';

  it('starts from the category, and does not offer another debt kind: that one cannot change', () => {
    renderForm({ category: bankLoan, type: 'debt' });

    expect(screen.getByRole('dialog', { name: 'Edit category' })).toBeInTheDocument();
    expect(name()).toHaveValue('Bank loan');
    expect(screen.getByRole('button', { name: 'Coral' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('icon-landmark')).toHaveAttribute('aria-pressed', 'true');
    expect(kinds()).not.toBeInTheDocument();
  });

  it('sends the name, the color and the icon only', async () => {
    const saved = { ...bankLoan, name: 'Home loan' };
    updateCategory.mockResolvedValue(saved);
    const { onSaved } = renderForm({ category: bankLoan, type: 'debt' });

    await userEvent.clear(name());
    await userEvent.type(name(), 'Home loan');
    await save();

    expect(updateCategory).toHaveBeenCalledWith('c3', { name: 'Home loan', color: '#000002', icon: 'landmark' });
    expect(createCategory).not.toHaveBeenCalled();
    expect(onSaved).toHaveBeenCalledWith(saved);
  });

  it('a default debt category can be renamed but not deleted, and says so', () => {
    renderForm({ category: { ...bankLoan, name: 'Borrow', system: true }, type: 'debt' });

    expect(screen.getByText(HINT)).toBeInTheDocument();
    expect(name()).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('a debt category that the user made can be deleted', async () => {
    const { onDelete } = renderForm({ category: bankLoan, type: 'debt' });

    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it('closing it leaves the category as it is', async () => {
    const { onClose } = renderForm({ category: bankLoan, type: 'debt' });
    await userEvent.type(name(), ' 2');
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(updateCategory).not.toHaveBeenCalled();
  });
});
