import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import QuickAddDialog from './QuickAddDialog.tsx';
import { getCategories } from '../../api/categories.ts';
import { getTags } from '../../api/tags.ts';
import { deleteTemplate, getTemplates } from '../../api/templates.ts';
import { getWallets } from '../../api/wallets.ts';
import { createTransaction } from '../../api/transactions.ts';
import { queryClient } from '../../data/queryClient.ts';
import { waitingEntries } from '../../outbox/outbox.ts';
import { withWaiting } from '../../outbox/overlay.ts';
import i18n from '../../i18n/index.ts';
import { asNew, KEPT, signIn, signOut } from '../../test/signedIn.js';
import { fromDateInput, todayInput } from '../../utils/vnDate.ts';

const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));

vi.mock('../../api/categories.ts', () => ({ getCategories: vi.fn() }));
vi.mock('../../api/tags.ts', () => ({ getTags: vi.fn() }));
vi.mock('../../api/templates.ts', () => ({ getTemplates: vi.fn(), deleteTemplate: vi.fn() }));
vi.mock('../../api/wallets.ts', () => ({ getWallets: vi.fn() }));
vi.mock('../../api/transactions.ts', () => ({ createTransaction: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));

const categories = [
  { _id: 'food', name: 'Food', type: 'expense', color: '#F07D62', icon: '🍜' },
  { _id: 'transport', name: 'Transport', type: 'expense', color: '#4A9FE3', icon: '🚌' },
  { _id: 'salary', name: 'Salary', type: 'income', color: '#3DB383', icon: null },
];

const template = {
  _id: 't1',
  name: 'Morning coffee',
  amount: 35000,
  note: 'Coffee',
  category: categories[0],
};

function renderDialog() {
  const handlers = { onClose: vi.fn() };
  render(
    <MemoryRouter>
      <QuickAddDialog {...handlers} />
    </MemoryRouter>
  );
  return handlers;
}

// The dialog is ready when the category chips are on screen
async function renderReady() {
  const handlers = renderDialog();
  await screen.findByRole('button', { name: 'Food' });
  return handlers;
}

// The page behind the dialog: the newest transactions, as an answer it keeps (recentOf in data/queries.ts)
const RECENT = ['transactions', { month: todayInput().slice(0, 7), limit: 5 }];
const openPage = () => queryClient.setQueryData(RECENT, { items: [], meta: { total: 0 } });
const onPage = () => withWaiting(RECENT, queryClient.getQueryData(RECENT), queryClient.getQueryState(RECENT).dataUpdatedAt, waitingEntries()).items;
// How the API answers: the transaction as it is saved
const SAVED = { _id: 'new', type: 'expense', category: categories[0], amount: 35000, note: 'coffee', tags: [], date: fromDateInput(todayInput()), version: 1 };

const REFUSED = { response: { status: 404, data: { message: 'Category not found' } } };

const amountBox = () => screen.getByLabelText('Amount');
const quickText = () => screen.getByLabelText('Quick text');
const chip = (name) => screen.getByRole('button', { name });

afterEach(signOut);
beforeEach(() => {
  signIn();
  vi.clearAllMocks();
  getCategories.mockResolvedValue(categories);
  getTemplates.mockResolvedValue([]);
  getTags.mockResolvedValue([]);
  getWallets.mockResolvedValue([]);
  createTransaction.mockResolvedValue(SAVED);
});

describe('QuickAddDialog: the text line', () => {
  it('reads "coffee 35k #work" into the fields', async () => {
    await renderReady();
    await userEvent.type(quickText(), 'coffee 35k #work');

    expect(amountBox()).toHaveValue('35,000');
    expect(chip('Food')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Transport')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByLabelText('Note')).toHaveValue('coffee');
    expect(screen.getByRole('button', { name: 'Remove tag work' })).toBeInTheDocument();
    expect(screen.getByLabelText('Date')).toHaveValue(todayInput());
  });

  it('saves what the preview shows, dated today by default', async () => {
    openPage();
    const { onClose } = await renderReady();
    await userEvent.type(quickText(), 'coffee 35k #work');
    await userEvent.click(screen.getByRole('button', { name: 'Save transaction' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createTransaction).toHaveBeenCalledWith(asNew({
      categoryId: 'food',
      amount: 35000,
      note: 'coffee',
      tags: ['work'],
      date: fromDateInput(todayInput()),
    }), KEPT);
    expect(onPage()).toEqual([SAVED]);
    expect(toast.success).toHaveBeenCalledWith('Transaction added');
  });

  it('puts the transaction on the page behind before the API has answered, and takes it back when that refuses', async () => {
    let refuse;
    createTransaction.mockReturnValue(new Promise((_resolve, reject) => (refuse = reject)));
    openPage();
    const { onClose } = await renderReady();
    await userEvent.type(quickText(), 'coffee 35k');
    await userEvent.click(screen.getByRole('button', { name: 'Save transaction' }));

    expect(onPage()).toEqual([expect.objectContaining({ category: categories[0], amount: 35000, note: 'coffee', saving: true })]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await act(async () => refuse(REFUSED));
    expect(toast.error).toHaveBeenCalledWith('Category not found');
    expect(onPage()).toEqual([]);
    expect(onClose).not.toHaveBeenCalled();
    // Everything that was typed is still there
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(quickText()).toHaveValue('coffee 35k');
    expect(screen.getByRole('button', { name: 'Save transaction' })).toBeEnabled();
  });

  it('has its own fields when it is opened again while the first transaction is still being saved', async () => {
    let answer;
    createTransaction.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    openPage();
    await renderReady();
    await userEvent.type(quickText(), 'coffee 35k');
    await userEvent.click(screen.getByRole('button', { name: 'Save transaction' }));
    // The first one is still there, out of sight
    renderDialog();
    const second = screen.getByRole('dialog');
    await userEvent.type(within(second).getByLabelText('Quick text'), 'taxi 80k');

    expect(within(second).getByLabelText('Amount')).toHaveValue('80,000');
    const fields = screen.getAllByLabelText('Amount');
    expect(fields.map(({ value }) => value)).toEqual(['35,000', '80,000']);
    expect(new Set(fields.map(({ id }) => id)).size).toBe(2);
    await act(async () => answer(SAVED));
  });

  it('Enter in the text line saves too', async () => {
    const { onClose } = await renderReady();
    await userEvent.type(quickText(), 'salary 15tr{Enter}');

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    // "salary" is in the income category of the same name
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'salary', amount: 15000000, note: 'salary' }), KEPT);
  });

  it('reads "yesterday" into the date field', async () => {
    await renderReady();
    await userEvent.type(quickText(), 'taxi 80k yesterday');

    const yesterday = new Date(`${todayInput()}T00:00:00Z`);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    expect(screen.getByLabelText('Date')).toHaveValue(yesterday.toISOString().slice(0, 10));
    expect(chip('Transport')).toHaveAttribute('aria-pressed', 'true');
  });

  it('keeps a field the user changed by hand when the text changes again', async () => {
    await renderReady();
    await userEvent.type(quickText(), 'coffee 35k');
    await userEvent.clear(amountBox());
    await userEvent.type(amountBox(), '50000');
    await userEvent.click(chip('Transport'));

    await userEvent.type(quickText(), ' 99k #work');

    expect(amountBox()).toHaveValue('50,000'); // not 99,000
    expect(chip('Transport')).toHaveAttribute('aria-pressed', 'true'); // not Food
    // fields that were not touched still follow the text
    expect(screen.getByRole('button', { name: 'Remove tag work' })).toBeInTheDocument();
  });

  it('clearing the text line starts again', async () => {
    await renderReady();
    await userEvent.type(quickText(), 'coffee 35k');
    await userEvent.click(chip('Transport'));
    await userEvent.clear(quickText());

    expect(amountBox()).toHaveValue('');
    expect(chip('Transport')).toHaveAttribute('aria-pressed', 'false');
    expect(chip('Food')).toHaveAttribute('aria-pressed', 'false');
  });

  it('says when no amount was found', async () => {
    await renderReady();
    await userEvent.type(quickText(), 'just coffee');
    expect(screen.getByText('No amount found in the text. Type one below.')).toBeInTheDocument();
  });
});

describe('QuickAddDialog: the fields', () => {
  it('saves a transaction typed into the fields only', async () => {
    const { onClose } = await renderReady();
    await userEvent.type(amountBox(), '120000');
    await userEvent.click(chip('Transport'));
    await userEvent.type(screen.getByLabelText('Note'), 'Bus pass');
    await userEvent.click(screen.getByRole('button', { name: 'Save transaction' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createTransaction).toHaveBeenCalledWith(asNew({
      categoryId: 'transport',
      amount: 120000,
      note: 'Bus pass',
      tags: [],
      date: fromDateInput(todayInput()),
    }), KEPT);
  });

  it('asks for an amount before calling the API', async () => {
    await renderReady();
    await userEvent.click(chip('Food'));
    await userEvent.click(screen.getByRole('button', { name: 'Save transaction' }));

    expect(screen.getByText('Please enter an amount greater than 0.')).toBeInTheDocument();
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('asks for a category before calling the API', async () => {
    await renderReady();
    await userEvent.type(amountBox(), '50000');
    await userEvent.click(screen.getByRole('button', { name: 'Save transaction' }));

    expect(screen.getByText('Please choose a category.')).toBeInTheDocument();
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('keeps the dialog open and shows the error when the API fails', async () => {
    createTransaction.mockRejectedValue(REFUSED);
    const { onClose } = await renderReady();
    await userEvent.type(quickText(), 'coffee 35k');
    await userEvent.click(screen.getByRole('button', { name: 'Save transaction' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Category not found'));
    expect(onClose).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Save transaction' })).toBeEnabled();
  });

  it('shows the groups of categories with their icons', async () => {
    await renderReady();
    expect(screen.getByText('Expense')).toBeInTheDocument();
    expect(screen.getByText('Income')).toBeInTheDocument();
    // Every chip has its icon tile
    const chips = screen.getAllByRole('button', { pressed: false }).filter((button) => within(button).queryByTestId('category-mark'));
    expect(chips.length).toBeGreaterThanOrEqual(2);
  });
});

// A debt needs a person, and a payment needs the debt it pays back: this short form asks for neither, so the debt
// categories of the account are left out
describe('QuickAddDialog: the debt categories', () => {
  const debtCategories = [
    { _id: 'collect', name: 'Collect debt', type: 'debt', debtKind: 'collect', system: true, color: '#3DB383', icon: 'coins' },
    { _id: 'lend', name: 'Lend', type: 'debt', debtKind: 'lend', system: true, color: '#F19A52', icon: 'hand-coins' },
  ];

  it('are not among the chips', async () => {
    getCategories.mockResolvedValue([...debtCategories, ...categories]);
    await renderReady();

    expect(screen.queryByRole('button', { name: 'Lend' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Collect debt' })).not.toBeInTheDocument();
    expect(chip('Salary')).toBeInTheDocument();
  });

  it('are not guessed from the text, even when it holds their name: the user has to choose', async () => {
    getCategories.mockResolvedValue([...debtCategories, ...categories]);
    await renderReady();
    await userEvent.type(quickText(), 'lend 500k');

    expect(amountBox()).toHaveValue('500,000');
    expect(screen.getByLabelText('Note')).toHaveValue('lend');
    expect(screen.queryByRole('button', { pressed: true })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Save transaction' }));
    expect(screen.getByText('Please choose a category.')).toBeInTheDocument();
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('do not count when the account has no other category: the dialog asks to create one', async () => {
    getCategories.mockResolvedValue(debtCategories);
    const { onClose } = renderDialog();

    expect(await screen.findByText(/^No categories yet\./)).toHaveTextContent('No categories yet. Create one first.');
    expect(screen.queryByRole('button', { name: 'Lend' })).not.toBeInTheDocument();

    // The dialog is over every page, so it closes when the link opens another one
    const link = screen.getByRole('link', { name: 'Create one' });
    expect(link).toHaveAttribute('href', '/categories');
    await userEvent.click(link);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('QuickAddDialog: in Vietnamese', () => {
  beforeEach(() => i18n.changeLanguage('vi'));
  afterEach(() => i18n.changeLanguage('en'));

  it('guesses the category named in Vietnamese when an older account also has the English one', async () => {
    getCategories.mockResolvedValue([...categories, { _id: 'an-uong', name: 'Ăn uống', type: 'expense', color: '#F07D62', icon: 'utensils' }]);
    await renderReady();
    await userEvent.type(screen.getByLabelText('Nhập nhanh'), 'cà phê 35k');

    expect(chip('Ăn uống')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Food')).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows the amount with dots and the letter đ after it', async () => {
    await renderReady();
    await userEvent.type(screen.getByLabelText('Nhập nhanh'), 'cà phê 35k');

    expect(screen.getByLabelText('Số tiền')).toHaveValue('35.000');
    expect(screen.getByText('đ')).toBeInTheDocument();
    expect(screen.queryByText('₫')).not.toBeInTheDocument();
  });
});

describe('QuickAddDialog: templates', () => {
  beforeEach(() => {
    getTemplates.mockResolvedValue([template]);
  });

  it('a click on a template chip saves it as a transaction dated today', async () => {
    openPage();
    const { onClose } = renderDialog();
    await userEvent.click(await screen.findByRole('button', { name: /^Morning coffee/ }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createTransaction).toHaveBeenCalledWith(asNew({
      categoryId: 'food',
      amount: 35000,
      note: 'Coffee',
      date: fromDateInput(todayInput()),
    }), KEPT);
    expect(onPage()).toEqual([SAVED]);
    expect(toast.success).toHaveBeenCalledWith('Added "Morning coffee"');
  });

  it('shows the amount on the chip', async () => {
    renderDialog();
    expect(await screen.findByRole('button', { name: /Morning coffee.*35,000/ })).toBeInTheDocument();
  });

  it('shows no template row when there are no templates', async () => {
    getTemplates.mockResolvedValue([]);
    await renderReady();
    expect(screen.queryByRole('region', { name: 'Templates' })).not.toBeInTheDocument();
  });

  it('still lets the user add a transaction when the templates cannot be loaded', async () => {
    getTemplates.mockRejectedValue(new Error('offline'));
    await renderReady();
    expect(screen.queryByRole('region', { name: 'Templates' })).not.toBeInTheDocument();
    expect(chip('Food')).toBeInTheDocument();
  });

  // The x stands next to a button that saves with one press, so it asks first
  async function askToDelete() {
    await userEvent.click(await screen.findByRole('button', { name: 'Delete template Morning coffee' }));
    return within(screen.getByRole('dialog', { name: 'Delete this template?' }));
  }

  it('asks before it deletes a template, and Cancel keeps it', async () => {
    renderDialog();
    const asked = await askToDelete();
    expect(asked.getByText('Morning coffee')).toBeInTheDocument();
    await userEvent.click(asked.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Delete this template?' })).not.toBeInTheDocument());
    expect(deleteTemplate).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /^Morning coffee/ })).toBeInTheDocument();
  });

  it('deletes a template with its x button', async () => {
    deleteTemplate.mockResolvedValue({ _id: 't1' });
    renderDialog();
    await userEvent.click((await askToDelete()).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByRole('button', { name: /^Morning coffee/ })).not.toBeInTheDocument());
    expect(deleteTemplate).toHaveBeenCalledWith('t1');
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('cannot delete a template twice while the first request is on its way', async () => {
    deleteTemplate.mockReturnValue(new Promise(() => {}));
    renderDialog();
    await userEvent.dblClick((await askToDelete()).getByRole('button', { name: 'Delete' }));
    expect(deleteTemplate).toHaveBeenCalledTimes(1);
  });

  it('keeps the message of the form after a click on a template that fails', async () => {
    createTransaction.mockRejectedValue(REFUSED);
    renderDialog();
    const template = await screen.findByRole('button', { name: /^Morning coffee/ });
    await userEvent.click(screen.getByRole('button', { name: 'Save transaction' }));
    await userEvent.click(template);
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.getByText('Please enter an amount greater than 0.')).toBeInTheDocument();
  });

  it('keeps the chip when deleting the template fails', async () => {
    deleteTemplate.mockRejectedValue({ response: { data: { message: 'Template not found' } } });
    renderDialog();
    await userEvent.click((await askToDelete()).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Template not found'));
    expect(screen.getByRole('button', { name: /^Morning coffee/ })).toBeInTheDocument();
  });
});

describe('QuickAddDialog: more than what is available', () => {
  const warning = () => screen.queryByText(/more than what is available/);

  beforeEach(() => {
    getWallets.mockResolvedValue([
      { _id: 'cash', name: 'Cash', isDefault: true, archived: false, balance: 100000, saved: 80000, available: 20000 },
    ]);
  });

  it('warns once the text line or a click says that it is an expense', async () => {
    await renderReady();
    await screen.findByLabelText('Wallet');
    await userEvent.type(amountBox(), '35000');
    // Nobody knows yet whether the money comes in or goes out
    expect(warning()).not.toBeInTheDocument();

    await userEvent.click(chip('Food'));
    expect(warning()).toHaveTextContent('This is 15,000 ₫ more than what is available in Cash (20,000 ₫)');
    await userEvent.click(chip('Salary'));
    expect(warning()).not.toBeInTheDocument();
  });

  it('says it after a template was saved with one click', async () => {
    getTemplates.mockResolvedValue([template]);
    await renderReady();
    await screen.findByLabelText('Wallet');
    await userEvent.click(screen.getByRole('button', { name: /^Morning coffee/ }));

    await waitFor(() => expect(toast.warning).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledTimes(1);
    // The no-break space of the amount, as the app writes it
    expect(toast.warning.mock.calls[0][0].replace(/\s/g, ' ')).toBe('What is available in Cash is now below zero: −15,000 ₫.');
  });

  it.each([
    ['the wallet can pay', { amount: 20000 }],
    ['brings money in', { category: categories[2] }],
  ])('says nothing after a template that %s', async (_what, change) => {
    getTemplates.mockResolvedValue([{ ...template, ...change }]);
    const { onClose } = await renderReady();
    await screen.findByLabelText('Wallet');
    await userEvent.click(screen.getByRole('button', { name: /^Morning coffee/ }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toast.warning).not.toHaveBeenCalled();
  });
});

describe('QuickAddDialog: the wallet', () => {
  const wallets = [
    { _id: 'bank', name: 'Vietcombank', isDefault: false, archived: false },
    { _id: 'cash', name: 'Cash', isDefault: true, archived: false },
    { _id: 'old', name: 'Old', isDefault: false, archived: true },
  ];

  it('has no picker while there are no wallets, and the server then uses the default one', async () => {
    const { onClose } = await renderReady();
    expect(screen.queryByLabelText('Wallet')).not.toBeInTheDocument();

    await userEvent.type(quickText(), 'coffee 35k');
    await userEvent.click(screen.getByRole('button', { name: 'Save transaction' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    // What goes to the API is JSON, which leaves out what is undefined
    const sent = JSON.parse(JSON.stringify(createTransaction.mock.calls[0][0]));
    expect(sent).not.toHaveProperty('walletId');
  });

  it('starts on the default wallet, and an archived wallet is not offered', async () => {
    getWallets.mockResolvedValue(wallets);
    const { onClose } = await renderReady();
    const picker = await screen.findByLabelText('Wallet');
    expect(picker).toHaveTextContent('Cash');

    await userEvent.click(picker);
    expect(screen.getByRole('option', { name: 'Vietcombank' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Old' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: 'Cash' }));

    await userEvent.type(quickText(), 'coffee 35k');
    await userEvent.click(screen.getByRole('button', { name: 'Save transaction' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ walletId: 'cash' }), KEPT);
  });

  it('saves in the wallet that was chosen', async () => {
    getWallets.mockResolvedValue(wallets);
    const { onClose } = await renderReady();
    await userEvent.click(await screen.findByLabelText('Wallet'));
    await userEvent.click(screen.getByRole('option', { name: 'Vietcombank' }));

    await userEvent.type(quickText(), 'coffee 35k');
    await userEvent.click(screen.getByRole('button', { name: 'Save transaction' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ walletId: 'bank' }), KEPT);
  });

  it('a template goes to the chosen wallet too', async () => {
    getWallets.mockResolvedValue(wallets);
    getTemplates.mockResolvedValue([template]);
    const { onClose } = await renderReady();
    await userEvent.click(await screen.findByLabelText('Wallet'));
    await userEvent.click(screen.getByRole('option', { name: 'Vietcombank' }));

    await userEvent.click(screen.getByRole('button', { name: /^Morning coffee/ }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'food', walletId: 'bank' }), KEPT);
  });

  it('still works when the wallets cannot be loaded', async () => {
    getWallets.mockRejectedValue(new Error('offline'));
    await renderReady();
    expect(screen.queryByLabelText('Wallet')).not.toBeInTheDocument();
    expect(chip('Food')).toBeInTheDocument();
  });
});
