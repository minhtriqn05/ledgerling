import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WalletsPage from './WalletsPage.tsx';
import { getTransactions } from '../api/transactions.ts';
import { getTransfers, getWallets, updateWallet } from '../api/wallets.ts';
import { markChanged } from '../data/changes.ts';
import { patch } from '../data/patch.ts';
import { EverythingIsNear } from '../test/everythingIsNear.js';
import { renderInApp } from '../test/inApp.jsx';

vi.mock('../api/transactions.ts', () => ({ getTransactions: vi.fn() }));
vi.mock('../api/wallets.ts', () => ({ getWallets: vi.fn(), getTransfers: vi.fn(), updateWallet: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => toast }));
// These tests are about the page, not about what happens inside its dialogs: the form saves at once, the others stay empty
vi.mock('./wallets/WalletFormDialog.tsx', () => ({ default: ({ onSaved }) => <button onClick={() => afterSave(onSaved)}>Save the form</button> }));
vi.mock('./wallets/TransferDialog.tsx', () => ({ default: ({ wallets }) => <p>From {wallets.map(({ name }) => name).join(' or ')}</p> }));
vi.mock('./wallets/DeleteWalletDialog.tsx', () => ({ default: () => null }));
vi.mock('./wallets/DeleteTransferDialog.tsx', () => ({ default: () => null }));

// The answer to a write says what changed (api/client.ts), before the dialog hears of it
function afterSave(onSaved) {
  markChanged(['wallets']);
  onSaved({});
}

// A wallet as the API returns it: balance is the money really there, saved the part of it that is set aside for savings
// goals, available what is left to use
function makeWallet(name, balance, saved = 0, overrides = {}) {
  return {
    _id: `id-${name}`,
    name,
    type: 'bank',
    color: '#4A9FE3',
    initialBalance: balance,
    income: 0,
    expense: 0,
    debtIn: 0,
    debtOut: 0,
    transfersIn: 0,
    transfersOut: 0,
    balance,
    saved,
    available: balance - saved,
    archived: false,
    isDefault: false,
    ...overrides,
  };
}

const CASH = makeWallet('Cash', 1500000, 500000, { type: 'cash', isDefault: true });
const BANK = makeWallet('Vietcombank', 4500000, 2000000);
const OLD_CARD = makeWallet('Old card', 250000, 0, { archived: true });

const renderPage = () => renderInApp(<WalletsPage />, '/wallets');
const findTotals = () => screen.findByTestId('wallets-balance');
// What leads the page: the label, then the amount as a screen reader gets it
const number = (name) => screen.getByTestId(`wallets-${name}`);

afterEach(() => vi.unstubAllGlobals());

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('IntersectionObserver', EverythingIsNear);
  getTransactions.mockResolvedValue({ items: [], meta: { total: 0 } });
  getTransfers.mockResolvedValue({ items: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } });
});

describe('WalletsPage totals', () => {
  it('adds up every wallet, an archived one too: what is available, the actual balance and what is set aside', async () => {
    getWallets.mockResolvedValue([CASH, BANK, OLD_CARD]);
    renderPage();

    expect(await findTotals()).toHaveTextContent(/^6,250,000 ₫$/);
    expect(number('available')).toHaveTextContent(/^3,750,000 ₫$/);
    expect(number('saved')).toHaveTextContent(/^2,500,000 ₫$/);
  });

  it('has everything available while nothing is set aside', async () => {
    getWallets.mockResolvedValue([makeWallet('Cash', 1500000), makeWallet('Vietcombank', 4500000)]);
    renderPage();
    await findTotals();

    expect(screen.getByTestId('wallets-available')).toHaveTextContent(/^6,000,000 ₫$/);
    expect(screen.getByTestId('wallets-balance')).toHaveTextContent(/^6,000,000 ₫$/);
    expect(screen.getByTestId('wallets-saved')).toHaveTextContent(/^0 ₫$/);
  });

  it('a wallet below 0 lowers the totals', async () => {
    getWallets.mockResolvedValue([CASH, makeWallet('MoMo', -200000)]);
    renderPage();
    await findTotals();

    expect(screen.getByTestId('wallets-available')).toHaveTextContent(/^800,000 ₫$/);
    expect(screen.getByTestId('wallets-balance')).toHaveTextContent(/^1,300,000 ₫$/);
  });

  it('starts a new account at 0', async () => {
    getWallets.mockResolvedValue([makeWallet('Cash', 0, 0, { type: 'cash', isDefault: true })]);
    renderPage();
    expect(await findTotals()).toHaveTextContent(/^0 ₫$/);
    expect(number('available')).toHaveTextContent(/^0 ₫$/);
    expect(number('saved')).toHaveTextContent(/^0 ₫$/);
  });

  it('changes the numbers in place when money was set aside on another device', async () => {
    getWallets.mockResolvedValueOnce([CASH]);
    renderPage();
    await findTotals();

    let answer;
    getWallets.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    act(() => void markChanged(['goals', 'transactions']));
    // The numbers stay on screen while the new ones are on their way
    expect(screen.getByTestId('wallets-available')).toHaveTextContent(/^1,000,000 ₫$/);

    await act(async () => answer([{ ...CASH, saved: 800000, available: 700000 }]));
    expect(screen.getByTestId('wallets-available')).toHaveTextContent(/^700,000 ₫$/);
    expect(screen.getByTestId('wallets-balance')).toHaveTextContent(/^1,500,000 ₫$/);
    expect(screen.getByTestId('wallets-saved')).toHaveTextContent(/^800,000 ₫$/);
  });

  it('has the money of a new wallet once it is saved', async () => {
    getWallets.mockResolvedValueOnce([CASH]);
    getWallets.mockResolvedValue([CASH, BANK]);
    renderPage();
    await findTotals();

    await userEvent.click(screen.getByRole('button', { name: 'New wallet' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Save the form' }));

    expect(toast.success).toHaveBeenCalledWith('Wallet added');
    expect(await screen.findByRole('heading', { name: 'Vietcombank' })).toBeInTheDocument();
    expect(screen.getByTestId('wallets-available')).toHaveTextContent(/^3,500,000 ₫$/);
  });

  it('keeps the money of a wallet that is archived', async () => {
    getWallets.mockResolvedValueOnce([CASH, BANK]);
    getWallets.mockResolvedValue([CASH, { ...BANK, archived: true }]);
    updateWallet.mockResolvedValue({ ...BANK, archived: true });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: /Vietcombank/ }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Archive wallet' }));
    expect(updateWallet).toHaveBeenCalledWith(BANK._id, { archived: true });
    expect(toast.success).toHaveBeenCalledWith('Wallet archived');

    const archived = await screen.findByRole('region', { name: 'Archived' });
    expect(within(archived).getByRole('heading', { name: 'Vietcombank' })).toBeInTheDocument();
    expect(screen.getByTestId('wallets-available')).toHaveTextContent(/^3,500,000 ₫$/);
  });
});

describe('WalletsPage states', () => {
  it('says that the wallets are loading, with no numbers and nothing to add or move yet', async () => {
    let answer;
    getWallets.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderPage();

    expect(screen.getByRole('heading', { name: 'Wallets', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Loading wallets…')).toBeInTheDocument();
    expect(screen.queryByTestId('wallets-balance')).not.toBeInTheDocument();
    expect(number('available')).toHaveTextContent(/^$/);
    expect(number('saved')).toHaveTextContent(/^$/);
    expect(screen.getByRole('button', { name: 'New wallet' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Transfer money' })).not.toBeInTheDocument();

    await act(async () => answer([CASH, BANK]));
    expect(screen.queryByText('Loading wallets…')).not.toBeInTheDocument();
    expect(await findTotals()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New wallet' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Transfer money' })).toBeEnabled();
  });

  it('says why the wallets could not be loaded instead of showing 0, and "Try again" loads them', async () => {
    // No answer at all: the server cannot be reached
    getWallets.mockRejectedValueOnce(new Error('Network Error'));
    getWallets.mockResolvedValue([CASH, BANK]);
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server. Please try again.');
    expect(screen.queryByTestId('wallets-balance')).not.toBeInTheDocument();
    expect(screen.queryByTestId('wallet-card')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await findTotals();
    expect(screen.getByTestId('wallets-available')).toHaveTextContent(/^3,500,000 ₫$/);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('moves no money to a wallet that is still being saved: the API does not know its id yet', async () => {
    getWallets.mockResolvedValue([CASH]);
    renderPage();
    await findTotals();
    await act(async () => void patch(['wallets'], (list) => [...list, { ...BANK, _id: 'new-1', saving: true }]));
    expect(screen.getByRole('heading', { name: 'Vietcombank' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Transfer money' })).not.toBeInTheDocument();

    await act(async () => void patch(['wallets'], () => [CASH, BANK]));
    await userEvent.click(screen.getByRole('button', { name: 'Transfer money' }));
    expect(await screen.findByText('From Cash or Vietcombank')).toBeInTheDocument();
  });

  it('offers to move money only between two wallets in use', async () => {
    // The second one is archived, so it takes no transfers
    getWallets.mockResolvedValue([CASH, OLD_CARD]);
    renderPage();
    await findTotals();

    expect(screen.getByRole('button', { name: 'New wallet' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Transfer money' })).not.toBeInTheDocument();
  });

  it('shows the newest transactions of all wallets, and leaves that part out while there are none', async () => {
    getWallets.mockResolvedValue([CASH, BANK]);
    getTransactions.mockResolvedValue({
      items: [{ _id: 't1', type: 'expense', category: { _id: 'c1', name: 'Food' }, wallet: CASH, amount: 45000, note: 'Lunch', tags: [], date: '2026-10-01T05:00:00.000Z' }],
      meta: { total: 1 },
    });
    const { unmount } = renderPage();
    const latest = within(await screen.findByRole('region', { name: 'Just in and out' }));
    expect(await latest.findByText('Lunch')).toBeInTheDocument();
    unmount();

    getTransactions.mockResolvedValue({ items: [], meta: { total: 0 } });
    act(() => void markChanged(['transactions']));
    renderPage();
    await findTotals();
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Just in and out' })).not.toBeInTheDocument());
  });

  it('lists the transfers, and says what is needed for one', async () => {
    getWallets.mockResolvedValue([CASH, BANK]);
    getTransfers.mockResolvedValue({
      items: [{ _id: 'x1', from: CASH, to: BANK, amount: 200000, note: 'savings', date: '2026-10-01T05:00:00.000Z' }],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    renderPage();
    const transfers = within(screen.getByRole('region', { name: 'Transfers' }));
    expect(await transfers.findByText('200,000 ₫')).toBeInTheDocument();
    expect(transfers.getByText('1 Oct 2026 · savings')).toBeInTheDocument();
    expect(transfers.getByRole('button', { name: 'Delete the transfer from Cash to Vietcombank' })).toBeEnabled();
  });

  it('asks for no transfers while they are far down, nor when there is a single wallet', async () => {
    getWallets.mockResolvedValue([CASH]);
    const { unmount } = renderPage();
    expect(await screen.findByText(/at least two wallets/)).toBeInTheDocument();
    unmount();

    vi.stubGlobal('IntersectionObserver', class extends EverythingIsNear { observe() {} });
    act(() => void markChanged(['wallets']));
    getWallets.mockResolvedValue([CASH, BANK]);
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Vietcombank' })).toBeInTheDocument();
    expect(getTransfers).not.toHaveBeenCalled();
  });
});
