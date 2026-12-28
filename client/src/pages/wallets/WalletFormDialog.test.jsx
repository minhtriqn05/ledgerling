import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WalletFormDialog from './WalletFormDialog.tsx';
import { createWallet, updateWallet } from '../../api/wallets.ts';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../../api/wallets.ts', () => ({ createWallet: vi.fn(), updateWallet: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));
// jsdom does not read tokens.css, so the colors come from here
vi.mock('../../utils/cssVar.ts', () => ({ cssVar: (name) => `#00000${name.slice(-1)}` }));

function renderDialog(wallet) {
  const handlers = { onSaved: vi.fn(), onClose: vi.fn() };
  render(<WalletFormDialog wallet={wallet} {...handlers} />);
  return handlers;
}

beforeEach(() => {
  vi.clearAllMocks();
  createWallet.mockResolvedValue({ _id: 'new' });
  updateWallet.mockResolvedValue({ _id: 'w1' });
});

describe('WalletFormDialog: what came in and went out', () => {
  const wallet = { _id: 'w1', name: 'Bank', type: 'bank', color: '#000005', initialBalance: 1000000, income: 500000, expense: 100000, transfersIn: 50000, transfersOut: 300000 };
  const fact = (label) => screen.getByText(label, { selector: 'dt' }).nextElementSibling;

  it('counts transfers and the money of debts', () => {
    renderDialog({ ...wallet, debtIn: 2000000, debtOut: 700000 });
    expect(fact('Money in so far')).toHaveTextContent('+2,550,000 ₫');
    expect(fact('Money out so far')).toHaveTextContent('−1,100,000 ₫');
  });

  it('shows no plus or minus sign on nothing', () => {
    renderDialog({ ...wallet, income: 0, expense: 0, transfersIn: 0, transfersOut: 0 });
    expect(fact('Money in so far').textContent).toMatch(/^0/);
    expect(fact('Money out so far').textContent).toMatch(/^0/);
  });

  it('has none for a new wallet', () => {
    renderDialog();
    expect(screen.queryByText('Money in so far')).not.toBeInTheDocument();
  });
});

describe('WalletFormDialog', () => {
  it('creates a wallet with what was filled in', async () => {
    const { onSaved } = renderDialog();
    await userEvent.type(screen.getByLabelText('Name'), '  Vietcombank ');
    await userEvent.type(screen.getByLabelText('Starting balance'), '5000000');
    await userEvent.click(screen.getByRole('button', { name: 'Teal' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save wallet' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ _id: 'new' }));
    expect(createWallet).toHaveBeenCalledWith({ name: 'Vietcombank', type: 'bank', color: '#000003', initialBalance: 5000000 });
  });

  it('takes as many digits for the starting balance as the API does', async () => {
    renderDialog();
    await userEvent.type(screen.getByLabelText('Starting balance'), '1234567890123');
    expect(screen.getByLabelText('Starting balance')).toHaveValue('123,456,789,012');
  });

  it('asks for a name and sends nothing', async () => {
    renderDialog();
    await userEvent.click(screen.getByRole('button', { name: 'Save wallet' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(createWallet).not.toHaveBeenCalled();
  });

  it('starts from the wallet when editing, and updates it', async () => {
    const wallet = { _id: 'w1', name: 'MoMo', type: 'ewallet', color: '#000005', initialBalance: 200000, isDefault: false };
    const { onSaved } = renderDialog(wallet);

    expect(screen.getByRole('heading', { name: 'Edit wallet' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('MoMo');
    expect(screen.getByLabelText('Starting balance')).toHaveValue('200,000');
    expect(screen.getByRole('button', { name: 'E-wallet' })).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(updateWallet).toHaveBeenCalledWith('w1', { name: 'MoMo', type: 'ewallet', color: '#000005', initialBalance: 200000 });
  });

  it('explains the default wallet when it is edited', () => {
    renderDialog({ _id: 'c', name: 'Cash', type: 'cash', color: '#000006', initialBalance: 0, isDefault: true });
    expect(screen.getByText(/cannot be archived or deleted/)).toBeInTheDocument();
  });

  it('shows the error of the server and stays open', async () => {
    createWallet.mockRejectedValue({ response: { data: { message: 'Wallet already exists', code: 'WALLET_EXISTS' } } });
    const { onSaved } = renderDialog();
    await userEvent.type(screen.getByLabelText('Name'), 'Cash');
    await userEvent.click(screen.getByRole('button', { name: 'Save wallet' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('You already have a wallet with this name'));
    expect(onSaved).not.toHaveBeenCalled();
  });
});
