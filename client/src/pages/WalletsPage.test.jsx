import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WalletsPage from './WalletsPage.tsx';
import { getTransfers, getWallets, updateWallet } from '../api/wallets.ts';
import { markChanged } from '../data/changes.ts';
import { patch } from '../data/patch.ts';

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

const findTotals = () => screen.findByRole('region', { name: 'All wallets together' });
// "Cash24%": the wallets under the bar of the totals, each with its share
const sharesIn = (totals) => within(totals).queryAllByRole('listitem').map((item) => item.textContent);

beforeEach(() => {
  vi.resetAllMocks();
  getTransfers.mockResolvedValue({ items: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } });
});

describe('WalletsPage totals', () => {
  it('adds up every wallet, an archived one too: what is available, the actual balance and what is set aside', async () => {
    getWallets.mockResolvedValue([CASH, BANK, OLD_CARD]);
    render(<WalletsPage />);

    // In reading order: the money that can be used is the main number
    expect(await findTotals()).toHaveTextContent(
      /Available in all wallets ?3,750,000 ₫ ?Actual balance 6,250,000 ₫ ?Set aside 2,500,000 ₫/
    );
  });

  it('has everything available while nothing is set aside', async () => {
    getWallets.mockResolvedValue([makeWallet('Cash', 1500000), makeWallet('Vietcombank', 4500000)]);
    render(<WalletsPage />);
    await findTotals();

    expect(screen.getByTestId('wallets-available')).toHaveTextContent(/^6,000,000 ₫$/);
    expect(screen.getByTestId('wallets-total')).toHaveTextContent(/^6,000,000 ₫$/);
    expect(screen.getByTestId('wallets-saved')).toHaveTextContent(/^0 ₫$/);
  });

  it('says which share of the balance is in each wallet', async () => {
    getWallets.mockResolvedValue([CASH, BANK, OLD_CARD]);
    render(<WalletsPage />);

    expect(sharesIn(await findTotals())).toEqual(['Vietcombank72%', 'Cash24%', 'Old card4%']);
  });

  it('a wallet below 0 lowers the totals, but has no share of the money', async () => {
    getWallets.mockResolvedValue([CASH, makeWallet('MoMo', -200000)]);
    render(<WalletsPage />);
    const totals = await findTotals();

    expect(screen.getByTestId('wallets-available')).toHaveTextContent(/^800,000 ₫$/);
    expect(screen.getByTestId('wallets-total')).toHaveTextContent(/^1,300,000 ₫$/);
    expect(sharesIn(totals)).toEqual(['Cash100%']);
  });

  it('starts a new account at 0, with no shares to show', async () => {
    getWallets.mockResolvedValue([makeWallet('Cash', 0, 0, { type: 'cash', isDefault: true })]);
    render(<WalletsPage />);
    const totals = await findTotals();

    expect(totals).toHaveTextContent(/Available in all wallets ?0 ₫ ?Actual balance 0 ₫ ?Set aside 0 ₫$/);
    expect(sharesIn(totals)).toEqual([]);
  });

  it('changes the numbers in place when money was set aside on another device', async () => {
    getWallets.mockResolvedValueOnce([CASH]);
    render(<WalletsPage />);
    await findTotals();

    let answer;
    getWallets.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    act(() => void markChanged(['goals', 'transactions']));
    // The numbers stay on screen while the new ones are on their way
    expect(screen.getByTestId('wallets-available')).toHaveTextContent(/^1,000,000 ₫$/);

    await act(async () => answer([{ ...CASH, saved: 800000, available: 700000 }]));
    expect(screen.getByTestId('wallets-available')).toHaveTextContent(/^700,000 ₫$/);
    expect(screen.getByTestId('wallets-total')).toHaveTextContent(/^1,500,000 ₫$/);
    expect(screen.getByTestId('wallets-saved')).toHaveTextContent(/^800,000 ₫$/);
  });

  it('has the money of a new wallet once it is saved', async () => {
    getWallets.mockResolvedValueOnce([CASH]);
    getWallets.mockResolvedValue([CASH, BANK]);
    render(<WalletsPage />);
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
    render(<WalletsPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Archive Vietcombank' }));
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
    render(<WalletsPage />);

    expect(screen.getByRole('heading', { name: 'Wallets', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading wallets…');
    for (const number of ['wallets-available', 'wallets-total', 'wallets-saved']) {
      expect(screen.getByTestId(number)).toHaveTextContent(/^$/);
    }
    expect(screen.getByRole('button', { name: 'New wallet' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Transfer money' })).toBeDisabled();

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
    render(<WalletsPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server. Please try again.');
    expect(screen.queryByRole('region', { name: 'All wallets together' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('wallet-card')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await findTotals();
    expect(screen.getByTestId('wallets-available')).toHaveTextContent(/^3,500,000 ₫$/);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('moves no money to a wallet that is still being saved: the API does not know its id yet', async () => {
    getWallets.mockResolvedValue([CASH]);
    render(<WalletsPage />);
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
    render(<WalletsPage />);
    await findTotals();

    expect(screen.getByRole('button', { name: 'New wallet' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Transfer money' })).not.toBeInTheDocument();
  });
});
