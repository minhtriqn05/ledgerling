import type { Category, Debt, Goal, Transaction, Wallet } from '../../api/types.ts';
import { DEBT_KIND_OF_PAYMENT, INTEREST_CATEGORY_NAMES } from '../../utils/debts.ts';
import { activeWallets, availableIn, defaultWalletId, selectableWallets } from '../../utils/wallets.ts';
import { isMoneyIn, isOfKind, isPayment, isUsual, type EntryKind } from './entryKinds.ts';

// What can be chosen for one kind of entry, and what is chosen until somebody chooses something else

// The debts that a payment can be for. The one of an edited payment is there even when it is settled by now.
export function payableDebts(kind: EntryKind, debts: Debt[], own?: string) {
  if (!isPayment(kind)) return [];
  return debts.filter((debt) => debt.kind === DEBT_KIND_OF_PAYMENT[kind] && (debt.status === 'open' || debt._id === own));
}

export interface WalletChoice {
  _id: string;
  name: string;
  isDefault?: boolean;
  archived?: boolean;
  limit?: number; // the most that can leave it, where the app does not allow more
}

// Money is set aside in a wallet that takes new money, up to what can be used there. It goes back to a wallet that holds money of
// the goal, up to what it holds.
export function walletChoices(kind: EntryKind, wallets: Wallet[], goal?: Goal, own?: string): WalletChoice[] {
  if (kind === 'withdraw') return (goal?.wallets ?? []).map(({ wallet, saved }) => ({ ...wallet, limit: saved }));
  if (kind === 'deposit') return activeWallets(wallets).map((wallet) => ({ ...wallet, limit: Math.max(availableIn(wallet), 0) }));
  return selectableWallets(wallets, own);
}

export function startWallet(kind: EntryKind, choices: WalletChoice[], debt?: Debt) {
  if (kind === 'withdraw') return choices[0]?._id;
  const ofDebt = isPayment(kind) ? choices.find(({ _id }) => _id === debt?.wallet?._id) : undefined;
  return ofDebt?._id ?? defaultWalletId(choices as (WalletChoice & { archived: boolean })[]);
}

// The categories of this kind. Every account has one of the system for each kind of a debt, and it comes first there.
export function categoriesOf(kind: EntryKind, categories: Category[]) {
  const ofKind = categories.filter((category) => isOfKind(category, kind));
  return isUsual(kind) ? ofKind : ofKind.sort((a, b) => Number(b.system) - Number(a.system));
}

// Interest is an entry of its own, an expense or an income: in the category with the usual name, if it is there
export function interestCategories(kind: EntryKind, categories: Category[]) {
  const type = isMoneyIn(kind) ? 'income' : 'expense';
  const isUsualOne = ({ name }: Category) => INTEREST_CATEGORY_NAMES[type].includes(name);
  return categories.filter((category) => category.type === type).sort((a, b) => Number(isUsualOne(b)) - Number(isUsualOne(a)));
}

// What the edited transaction already took out of a wallet, below 0 when it put money in
export function takenOutOf(walletId: string | undefined, transaction: Transaction | null | undefined, effect: number) {
  return transaction?.wallet?._id === walletId ? -effect : 0;
}
