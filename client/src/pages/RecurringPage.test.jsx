import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RecurringPage from './RecurringPage.tsx';
import { getCategories } from '../api/categories.ts';
import { deleteRecurringRule, getRecurringRules } from '../api/recurring.ts';
import { getWallets } from '../api/wallets.ts';
import { markChanged } from '../data/changes.ts';
import { renderInApp } from '../test/inApp.jsx';

const data = vi.hoisted(() => {
  const category = { _id: 'c1', name: 'Bills', type: 'expense' };
  const rule = (id, note) => ({ _id: id, note, category, amount: 500000, frequency: 'monthly', active: true, nextRunDate: '2026-12-01T05:00:00.000Z' });
  return { RENT: rule('r1', 'Rent'), GYM: rule('r2', 'Gym') };
});

vi.mock('../api/categories.ts', () => ({ getCategories: vi.fn() }));
vi.mock('../api/wallets.ts', () => ({ getWallets: vi.fn() }));
vi.mock('../api/recurring.ts', () => ({ getRecurringRules: vi.fn(), toggleRecurringRule: vi.fn(), deleteRecurringRule: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => toast }));
// The rows and the form have their own tests: here a row shows the note
vi.mock('./recurring/RuleRow.tsx', () => ({
  default: ({ rule, onDelete }) => (
    <li>
      <h3>{rule.note}</h3>
      <button onClick={() => onDelete(rule)}>Delete {rule.note}</button>
    </li>
  ),
}));
vi.mock('./recurring/RuleFormDialog.tsx', () => ({ default: ({ rule }) => <h2>{rule ? `Form of ${rule.note}` : 'New form'}</h2> }));

// Reading the code of the dialogs for the first time can take longer than findBy* waits
beforeAll(() => import('./recurring/RuleDialogs.tsx'), 60000);

const renderPage = () => renderInApp(<RecurringPage />, '/recurring');

afterEach(() => vi.useRealTimers());
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-10-26T05:00:00.000Z'), toFake: ['Date'] }); // a day of this year has no year
  vi.resetAllMocks();
  getCategories.mockResolvedValue([]);
  getWallets.mockResolvedValue([]);
});

describe('RecurringPage', () => {
  it('says how many rules are on and which one is next; one that is off or has ended is not counted', async () => {
    const { RENT, GYM } = data;
    getRecurringRules.mockResolvedValue([RENT, { ...GYM, active: false }, { ...GYM, _id: 'r3', ended: true }]);
    renderPage();
    expect(await screen.findByText('1 entry writes itself. Next is Rent, on 1 Dec.')).toBeInTheDocument();
  });

  it('opens the form for a new rule', async () => {
    getRecurringRules.mockResolvedValue([data.RENT]);
    renderPage();
    await screen.findByRole('heading', { name: 'Rent' });
    await userEvent.click(screen.getByRole('button', { name: 'New one' }));
    expect(await screen.findByRole('heading', { name: 'New form' })).toBeInTheDocument();
  });

  it('explains what a rule is when there is none, and says when they cannot be loaded', async () => {
    getRecurringRules.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce([]);
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'No recurring rules yet' })).toBeInTheDocument();
    expect(screen.getByText('0 entries write themselves.')).toBeInTheDocument();
  });

  it('a rule deleted while a live refresh was on its way does not come back', async () => {
    getRecurringRules.mockResolvedValueOnce([data.RENT, data.GYM]);
    deleteRecurringRule.mockResolvedValue({});
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Rent' })).toBeInTheDocument();

    // Another device changed something: the list is asked for again, and that answer is slow and still has Rent
    let answerRefresh;
    getRecurringRules.mockReturnValueOnce(new Promise((resolve) => (answerRefresh = resolve)));
    getRecurringRules.mockResolvedValue([data.GYM]);
    act(() => void markChanged(['recurring']));
    expect(getRecurringRules).toHaveBeenCalledTimes(2);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Rent' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(screen.queryByRole('heading', { name: 'Rent' })).not.toBeInTheDocument();

    await act(async () => answerRefresh([data.RENT, data.GYM]));
    expect(screen.queryByRole('heading', { name: 'Rent' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Gym' })).toBeInTheDocument();
  });
});
