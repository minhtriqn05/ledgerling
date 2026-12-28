// Helpers for the wallets. A wallet comes from GET /api/wallets, with its balance already worked out by the server.

// Which icon of components/Icon.tsx stands for each type of wallet
import type { Wallet } from '../api/types.ts';
import type { IconName } from '../components/Icon.tsx';

type Money = Pick<Wallet, 'balance'> & Partial<Pick<Wallet, 'available' | 'saved'>>;
type Choice = Pick<Wallet, '_id' | 'archived'> & { isDefault?: boolean };

export const WALLET_TYPES: { value: Wallet['type']; icon: IconName }[] = [
  { value: 'cash', icon: 'banknote' },
  { value: 'bank', icon: 'bank' },
  { value: 'ewallet', icon: 'smartphone' },
];

export function walletIcon(type: string) {
  return WALLET_TYPES.find((option) => option.value === type)?.icon ?? 'wallet';
}

// What can be spent from a wallet: the server works it out (balance − saved). The number is missing for a new wallet that is
// still being saved, and for some minutes after a deploy, when the API can be older than the app. Then the whole balance
// can be spent.
export function availableIn(wallet: Money) {
  return wallet.available ?? wallet.balance;
}

// The three numbers of all the wallets together: balance (Số dư thực tế), saved (Đã để dành) and available (Có thể sử
// dụng = balance − saved). An archived wallet still holds its money, so it counts.
export function walletTotals(wallets: Money[]) {
  const sum = (pick: (wallet: Money) => number) => wallets.reduce((total, wallet) => total + pick(wallet), 0);
  return {
    balance: sum((wallet) => wallet.balance),
    saved: sum((wallet) => wallet.saved ?? 0),
    available: sum(availableIn),
  };
}

// Everything that ever came into a wallet and went out of it: income and expenses, transfers, and the money of debts
export const walletFlow = ({ income, expense, transfersIn, transfersOut, debtIn = 0, debtOut = 0 }: Partial<Wallet> & Pick<Wallet, 'income' | 'expense' | 'transfersIn' | 'transfersOut'>) => ({
  cameIn: income + transfersIn + debtIn,
  wentOut: expense + transfersOut + debtOut,
});

// What happens when `amount` leaves a wallet that has less than that available: { over, available, belowZero }, or null
// while the money is there. over is the part that is not available; belowZero says that even the money set aside is not
// enough. takenBefore, for an edit, is what the transaction already took out of this wallet (below 0 when it put money
// in): the numbers of the wallet include it. An edit that takes no more than before makes nothing worse, so it is null.
export function overAvailable(wallet: Money | null | undefined, amount: number, takenBefore = 0) {
  if (!wallet || amount <= Math.max(takenBefore, 0)) return null;
  const available = availableIn(wallet) + takenBefore;
  const over = amount - available;
  // Not `over <= 0`: a wallet without its numbers gives NaN, which must not warn
  if (!(over > 0)) return null;
  return { over, available, belowZero: wallet.balance + takenBefore < amount };
}

// Nobody has said yet what is in it, so of course an expense takes it below zero
export const isUnset = ({ initialBalance, income, debtIn, transfersIn }: Wallet) =>
  initialBalance === 0 && income === 0 && debtIn === 0 && transfersIn === 0;

// The wallets that can take new money
export function activeWallets<Known extends Choice>(wallets: Known[]) {
  return wallets.filter((wallet) => !wallet.archived);
}

// The wallet a new transaction starts in. Falls back to the first one that takes money; undefined without any.
export function defaultWalletId(wallets: Choice[]) {
  const usable = activeWallets(wallets);
  return (usable.find((wallet) => wallet.isDefault) ?? usable[0])?._id;
}

// The wallets a transaction can be in: the active ones, plus its own wallet when that one is archived,
// so editing an old transaction never changes its wallet by accident.
export function selectableWallets<Known extends Choice>(wallets: Known[], currentWalletId?: string) {
  return wallets.filter((wallet) => !wallet.archived || wallet._id === currentWalletId);
}
