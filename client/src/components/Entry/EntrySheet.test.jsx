import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import { getCategories } from '../../api/categories.ts';
import { getDebts } from '../../api/debts.ts';
import { getGoals } from '../../api/goals.ts';
import { createRecurringRule } from '../../api/recurring.ts';
import { getTags } from '../../api/tags.ts';
import { createTemplate, getTemplates } from '../../api/templates.ts';
import { createTransaction } from '../../api/transactions.ts';
import { getWallets } from '../../api/wallets.ts';
import { queryClient } from '../../data/queryClient.ts';
import i18n from '../../i18n/index.ts';
import { waitingEntries } from '../../outbox/outbox.ts';
import { withWaiting } from '../../outbox/overlay.ts';
import { chooseOption } from '../../test/chooseOption.js';
import { CASH, CATEGORIES, DEBT_CATEGORIES, FOOD, WALLETS, amountBox, button, chosenIn, group, namesIn, noteBox, openSheet, refusal, renderSheet, standStill } from '../../test/entry.jsx';
import { asNew, KEPT, signIn, signOut } from '../../test/signedIn.js';

const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('../../api/categories.ts', () => ({ getCategories: vi.fn() }));
vi.mock('../../api/debts.ts', () => ({ getDebts: vi.fn() }));
vi.mock('../../api/goals.ts', () => ({ getGoals: vi.fn() }));
vi.mock('../../api/recurring.ts', () => ({ createRecurringRule: vi.fn() }));
vi.mock('../../api/tags.ts', () => ({ getTags: vi.fn() }));
vi.mock('../../api/templates.ts', () => ({ getTemplates: vi.fn(), createTemplate: vi.fn(), deleteTemplate: vi.fn() }));
vi.mock('../../api/transactions.ts', () => ({ createTransaction: vi.fn() }));
vi.mock('../../api/wallets.ts', () => ({ getWallets: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));

const SAVED = { _id: 'new', type: 'expense', category: FOOD, amount: 35000, note: 'coffee', tags: [], date: '2026-10-28T05:00:00.000Z', version: 1 };
const line = () => screen.getByLabelText('Type a whole sentence');
const save = (user) => user.click(button('Save'));

beforeEach(() => {
  vi.resetAllMocks();
  signIn();
  standStill();
  getCategories.mockResolvedValue(CATEGORIES);
  getWallets.mockResolvedValue(WALLETS);
  getDebts.mockResolvedValue([]);
  getGoals.mockResolvedValue([]);
  getTags.mockResolvedValue([]);
  getTemplates.mockResolvedValue([]);
  createTransaction.mockResolvedValue(SAVED);
});
afterEach(async () => {
  vi.useRealTimers();
  await signOut();
});

describe('EntrySheet: an expense or an income', () => {
  it('saves an expense of today in the default wallet, in the first category until another one is chosen', async () => {
    const { user, onClose } = await openSheet();
    expect(chosenIn('Category')).toEqual(['Food']);
    expect(chosenIn('Wallet')).toEqual(['Cash']);
    expect(chosenIn('Date')).toEqual(['Today']);
    await user.type(amountBox(), '45000');
    await save(user);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createTransaction).toHaveBeenCalledExactlyOnceWith(
      asNew({ categoryId: 'food', amount: 45000, walletId: 'cash', note: '', tags: [], date: '2026-10-28T12:00:00+07:00' }),
      KEPT
    );
    expect(toast.success).toHaveBeenCalledWith('Transaction added');
  });

  it('saves an income with everything that was filled in', async () => {
    const { user } = await openSheet();
    await user.click(button('Income'));
    await user.click(button('Interest'));
    await user.type(amountBox(), '9000000');
    await user.click(button('Vietcombank'));
    await user.type(noteBox(), ' October ');
    await pickOther(user);
    await user.click(screen.getByText('Add details'));
    await user.type(screen.getByLabelText('Tags'), 'work{Enter}');
    await save(user);

    expect(createTransaction).toHaveBeenCalledExactlyOnceWith(
      asNew({ categoryId: 'interest', amount: 9000000, walletId: 'vcb', note: 'October', tags: ['work'], date: '2026-10-05T12:00:00+07:00' }),
      KEPT
    );
  });

  it('offers the categories of the kind and the payment of a debt, and no archived wallet', async () => {
    const { user } = await openSheet();
    expect(namesIn('Category')).toEqual(['Food', 'Transport', 'Bank', 'Pay back']);
    expect(namesIn('Wallet')).toEqual(['Vietcombank', 'Cash']);
    await user.click(button('Income'));
    expect(namesIn('Category')).toEqual(['Salary', 'Interest', 'Collect']);
  });

  it('asks for an amount, says it at the field, and sends nothing', async () => {
    const { user } = await openSheet();
    expect(button('Save')).toHaveAttribute('aria-disabled', 'true');
    await save(user);
    expect(amountBox()).toHaveAccessibleDescription('Please enter an amount greater than 0.');
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('keeps only the digits of the amount and groups them; the chips add to it', async () => {
    const { user } = await openSheet();
    await user.type(amountBox(), '1a2.0,0b0');
    await user.tab();
    expect(amountBox()).toHaveValue('12,000');
    await user.click(button('+50K'));
    expect(amountBox()).toHaveValue('62,000');
  });

  it('says so when the kind has no category yet, and leads to where one is made', async () => {
    getCategories.mockResolvedValue(DEBT_CATEGORIES);
    renderSheet();
    expect(await screen.findByText(/^No expense categories yet/)).toHaveTextContent('No expense categories yet. Create one first.');
    expect(screen.getByRole('link', { name: 'Create one' })).toHaveAttribute('href', '/categories');
  });

  it('says when the categories could not be loaded, and loads them again', async () => {
    getCategories.mockRejectedValueOnce(new Error('Network Error'));
    const { user } = renderSheet();
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Food' })).toBeInTheDocument();
  });

  it('still saves an expense when nothing but the categories can be loaded: the server then takes the default wallet', async () => {
    for (const ask of [getWallets, getTags, getTemplates, getDebts, getGoals]) ask.mockRejectedValue(new Error('Network Error'));
    const { user, onClose } = await openSheet();
    expect(screen.queryByRole('group', { name: 'Wallet' })).not.toBeInTheDocument();
    await user.type(amountBox(), '45000');
    await save(user);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createTransaction.mock.calls[0][0]).not.toHaveProperty('walletId');
  });

  it('says what can still be used after it', async () => {
    const { user } = await openSheet();
    const result = () => screen.getByText('Available after this').parentElement;
    // Everything in the wallets that take part: 1,000,000 + 9,000,000
    await waitFor(() => expect(result()).toHaveTextContent('10,000,000 ₫'));
    await user.type(amountBox(), '400000');
    expect(result()).toHaveTextContent('9,600,000 ₫');
    await user.click(button('Income'));
    expect(result()).toHaveTextContent('10,400,000 ₫');
  });

  it('closes without saving', async () => {
    const { user, onClose } = await openSheet();
    await user.type(amountBox(), '45000');
    await user.click(button('Close'));
    expect(onClose).toHaveBeenCalledOnce();
    expect(createTransaction).not.toHaveBeenCalled();
  });
});

describe('EntrySheet: more than what is available', () => {
  const warning = () => screen.queryByText(/more than what is available/);

  it('warns when an expense takes more than the wallet has, and it can still be saved', async () => {
    getWallets.mockResolvedValue([{ ...CASH, balance: 100000, saved: 80000, available: 20000 }]);
    const { user } = await openSheet();
    await user.type(amountBox(), '35000');
    expect(warning()).toHaveTextContent('This is 15,000 ₫ more than what is available in Cash (20,000 ₫)');
    await user.click(button('Income'));
    expect(warning()).not.toBeInTheDocument();
    await user.click(button('Expense'));
    await save(user);
    expect(createTransaction).toHaveBeenCalledOnce();
  });
});

describe('EntrySheet: a whole sentence', () => {
  it('fills in the fields below it, and Enter saves', async () => {
    const { user, onClose } = await openSheet();
    await user.type(line(), 'taxi 80k yesterday #work');
    expect(amountBox()).toHaveValue('80,000');
    expect(chosenIn('Category')).toEqual(['Transport']);
    expect(chosenIn('Date')).toEqual(['Yesterday']);
    expect(noteBox()).toHaveValue('taxi');
    expect(button('Remove tag work')).toBeInTheDocument();

    await user.type(line(), '{Enter}');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'transport', amount: 80000, note: 'taxi', tags: ['work'] }), KEPT);
  });

  it('can say that it is an income', async () => {
    const { user } = await openSheet();
    await user.type(line(), 'salary 15tr');
    expect(button('Income')).toHaveAttribute('aria-pressed', 'true');
    expect(chosenIn('Category')).toEqual(['Salary']);
    expect(amountBox()).toHaveValue('15,000,000');
  });

  it('keeps what was changed by hand when the sentence goes on', async () => {
    const { user } = await openSheet();
    await user.type(line(), 'coffee 35k');
    await user.clear(amountBox());
    await user.type(amountBox(), '50000');
    await user.click(button('Transport'));
    await user.type(line(), ' 99k #work');

    expect(amountBox()).toHaveValue('50,000'); // not 99,000
    expect(chosenIn('Category')).toEqual(['Transport']); // not Food
    expect(button('Remove tag work')).toBeInTheDocument();
  });

  it('starts again when it is emptied', async () => {
    const { user } = await openSheet();
    await user.type(line(), 'coffee 35k');
    await user.click(button('Transport'));
    await user.clear(line());
    expect(amountBox()).toHaveValue('');
    expect(chosenIn('Category')).toEqual(['Food']);
  });

  it('that says nothing about a category leaves it open: the form asks', async () => {
    const { user } = await openSheet();
    await user.type(line(), 'xyz 500k');
    expect(chosenIn('Category')).toEqual([]);
    await save(user);
    expect(screen.getByRole('group', { name: 'Category' })).toHaveAccessibleDescription('Please choose a category.');
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('about a loan is no expense: it asks, and one press makes it a debt', async () => {
    const { user } = await openSheet();
    await user.type(line(), 'lend 500k');
    await user.click(button('Is this lent or borrowed money?'));
    expect(button('Debt')).toHaveAttribute('aria-pressed', 'true');
    expect(amountBox()).toHaveValue('500,000');
  });

  it('comes along from the search', async () => {
    await openSheet({ line: 'coffee 35k' });
    expect(line()).toHaveValue('coffee 35k');
    expect(amountBox()).toHaveValue('35,000');
  });
});

describe('EntrySheet: the details', () => {
  const openDetails = (user) => user.click(screen.getByText('Add details'));

  it('repeats an entry: the rule starts with the next month, because this one is written down', async () => {
    createRecurringRule.mockResolvedValue({});
    const { user, onClose } = await openSheet();
    await user.type(amountBox(), '3000000');
    await openDetails(user);
    await chooseOption('Repeat', 'Every month', user);
    await save(user);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createRecurringRule).toHaveBeenCalledExactlyOnceWith({
      categoryId: 'food', amount: 3000000, note: '', walletId: 'cash', frequency: 'monthly', startDate: '2026-11-28',
    });
  });

  it('keeps the entry as a template, named after its note', async () => {
    createTemplate.mockResolvedValue({});
    const { user, onClose } = await openSheet();
    await user.type(line(), 'coffee 35k');
    await openDetails(user);
    await user.click(screen.getByLabelText('Save as template'));
    await save(user);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createTemplate).toHaveBeenCalledExactlyOnceWith({ categoryId: 'food', amount: 35000, note: 'coffee', name: 'coffee' });
  });

  it('counts the entry as saved when only its template or its rule fails, and says what is missing', async () => {
    createTemplate.mockRejectedValue(refusal('TEMPLATE_EXISTS', 'Template already exists', 409));
    createRecurringRule.mockRejectedValue(refusal('X', 'Not now'));
    const { user, onClose } = await openSheet();
    await user.type(line(), 'coffee 35k');
    await openDetails(user);
    await chooseOption('Repeat', 'Every week', user);
    await user.click(screen.getByLabelText('Save as template'));
    await user.type(screen.getByLabelText('Template name'), 'Morning');
    await save(user);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith('Transaction added');
    expect(createTemplate).toHaveBeenCalledWith(expect.objectContaining({ name: 'Morning' }));
    expect(toast.error.mock.calls.map(([message]) => message)).toEqual([
      'The entry was saved, but it will not repeat: Not now',
      expect.stringMatching(/^The transaction was saved, but the template was not: /),
    ]);
  });
});

describe('EntrySheet: while it is being saved', () => {
  // The page behind the sheet: the newest transactions, as an answer it keeps (recentOf in data/queries.ts)
  const RECENT = ['transactions', { month: '2026-10', limit: 8 }];
  const onPage = () => withWaiting(RECENT, queryClient.getQueryData(RECENT), queryClient.getQueryState(RECENT).dataUpdatedAt, waitingEntries()).items;

  it('is on the page behind before the API has answered, and comes back with everything typed when that refuses', async () => {
    let refuse;
    createTransaction.mockReturnValue(new Promise((_resolve, reject) => (refuse = reject)));
    queryClient.setQueryData(RECENT, { items: [], meta: { total: 0 } });
    const { user, onClose } = await openSheet();
    await user.type(line(), 'coffee 35k');
    await save(user);

    expect(onPage()).toEqual([expect.objectContaining({ amount: 35000, note: 'coffee', saving: true })]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await act(async () => refuse(refusal('CATEGORY_NOT_FOUND', 'Category not found', 404)));
    expect(toast.error).toHaveBeenCalledWith('Category not found');
    expect(onPage()).toEqual([]);
    expect(onClose).not.toHaveBeenCalled();
    expect(amountBox()).toHaveValue('35,000');
    expect(button('Save')).toBeEnabled();
  });

  it('a second one has its own fields', async () => {
    let answer;
    createTransaction.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { user } = await openSheet();
    await user.type(line(), 'coffee 35k');
    await save(user);
    renderSheet();
    await user.type(within(screen.getByRole('dialog')).getByLabelText('Type a whole sentence'), 'taxi 80k');
    expect(screen.getAllByRole('textbox', { name: 'Amount', hidden: true }).map(({ value }) => value)).toEqual(['35,000', '80,000']);
    await act(async () => answer(SAVED));
  });
});

describe('EntrySheet in Vietnamese', () => {
  beforeEach(() => i18n.changeLanguage('vi'));
  afterEach(() => i18n.changeLanguage('en'));

  it('reads a sentence and writes the money as the language does', async () => {
    getCategories.mockResolvedValue([...CATEGORIES, { ...FOOD, _id: 'an-uong', name: 'Ăn uống' }]);
    const { user } = await openSheet();
    await user.type(screen.getByPlaceholderText(/35k/), 'cà phê 35k hôm qua');
    expect(amountBox('Số tiền')).toHaveValue('35.000');
    // An older account can have both, and the words are Vietnamese
    expect(button('Ăn uống')).toHaveAttribute('aria-pressed', 'true');
    expect(button('Hôm qua')).toHaveAttribute('aria-pressed', 'true');
  });
});

// The chip of another day opens the calendar
async function pickOther(user) {
  await user.click(group('Date').getByRole('button', { name: /^Other/ }));
  const calendar = await screen.findByRole('dialog', { name: 'Choose a date' });
  await user.click(calendar.querySelector('[data-month="2026-10"] [data-day="2026-10-05"]'));
}
