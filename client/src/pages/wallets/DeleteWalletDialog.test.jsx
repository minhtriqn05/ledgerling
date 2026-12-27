import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DeleteWalletDialog from './DeleteWalletDialog.tsx';
import { deleteWallet, updateWallet } from '../../api/wallets.ts';
import { queryClient } from '../../data/queryClient.ts';

vi.mock('../../api/wallets.ts', () => ({ deleteWallet: vi.fn(), updateWallet: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));

// A wallet as the API returns it, that no money ever moved through
const UNUSED = {
  _id: 'w1',
  name: 'Old bank',
  type: 'bank',
  color: '#4A9FE3',
  initialBalance: 300000,
  income: 0,
  expense: 0,
  debtIn: 0,
  debtOut: 0,
  transfersIn: 0,
  transfersOut: 0,
  balance: 300000,
  saved: 0,
  available: 300000,
  archived: false,
  isDefault: false,
};

// The wallets that the page keeps (allWallets in data/queries.ts)
const kept = () => queryClient.getQueryData(['wallets']);

function renderDialog(wallet) {
  queryClient.setQueryData(['wallets'], [wallet]);
  const handlers = { onDeleted: vi.fn(), onArchived: vi.fn(), onClose: vi.fn() };
  render(<DeleteWalletDialog wallet={wallet} {...handlers} />);
  return handlers;
}

const click = (name) => userEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  vi.resetAllMocks();
});

describe('DeleteWalletDialog', () => {
  it('deletes a wallet that was never used, after a question', async () => {
    let answer;
    deleteWallet.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { onDeleted, onArchived } = renderDialog(UNUSED);

    expect(screen.getByRole('dialog', { name: 'Delete this wallet?' })).toBeInTheDocument();
    expect(screen.getByText('Old bank')).toBeInTheDocument();
    expect(screen.getByText("This can't be undone.")).toBeInTheDocument();
    expect(deleteWallet).not.toHaveBeenCalled();

    await click('Delete');
    expect(deleteWallet).toHaveBeenCalledWith('w1');
    // Its card goes at once; the page says so when the API has agreed
    expect(kept()).toEqual([]);
    expect(onDeleted).not.toHaveBeenCalled();
    await act(async () => answer({ _id: 'w1' }));
    expect(onDeleted).toHaveBeenCalledTimes(1);
    expect(onArchived).not.toHaveBeenCalled();
  });

  it('brings the card back when the API refuses', async () => {
    deleteWallet.mockRejectedValue({ response: { status: 409, data: { message: 'Refused', code: 'WALLET_IN_USE' } } });
    const { onDeleted } = renderDialog(UNUSED);

    await click('Delete');
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(kept()).toEqual([UNUSED]);
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it.each(['income', 'expense', 'transfersIn', 'transfersOut', 'debtIn', 'debtOut', 'saved'])(
    'offers to archive a wallet that money moved through: the API would refuse to delete it (%s)',
    async (flow) => {
      const wallet = { ...UNUSED, [flow]: 50000 };
      updateWallet.mockResolvedValue({ ...wallet, archived: true });
      const { onDeleted, onArchived } = renderDialog(wallet);

      expect(screen.getByRole('dialog', { name: "This wallet can't be deleted" })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();

      await click('Archive wallet');
      expect(updateWallet).toHaveBeenCalledWith('w1', { archived: true });
      expect(kept()[0].archived).toBe(true);
      expect(onArchived).toHaveBeenCalledTimes(1);
      expect(onDeleted).not.toHaveBeenCalled();
      expect(deleteWallet).not.toHaveBeenCalled();
    }
  );

  it('only says why an archived wallet with a history stays', async () => {
    const { onClose } = renderDialog({ ...UNUSED, expense: 50000, archived: true });

    expect(screen.getByRole('dialog', { name: "This wallet can't be deleted" })).toBeInTheDocument();
    expect(screen.getByText('It has transactions or transfers, so it stays in the archive.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete|Archive/ })).not.toBeInTheDocument();
    // The x in the corner and the button below say the same
    const [, close] = screen.getAllByRole('button', { name: 'Close' });
    await userEvent.click(close);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
