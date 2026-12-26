import type { z } from "zod";
import { together } from "../../core/db/change.ts";
import { NAME_COLLATION } from "../../core/db/collation.ts";
import { checkVersion } from "../../core/db/version.ts";
import { fail } from "../../core/errors.ts";
import { say } from "../../core/events/events.ts";
import { openBooks, type Books } from "../ledger/books.ts";
import type { WalletSum } from "../ledger/lines.ts";
import { openBooksOfToday } from "../recurring/dueRules.ts";
import RecurringRule from "../recurring/RecurringRule.ts";
import { walletOf } from "../savings/savingLines.ts";
import Transaction from "../transactions/Transaction.ts";
import { ensureDefaultWallet } from "./defaultWallet.ts";
import Transfer from "./Transfer.ts";
import Wallet, { type WalletDoc } from "./Wallet.ts";
import type { newWallet, walletChanges } from "./walletSchema.ts";

// What a transaction, a transfer, a debt or a savings goal shows of its wallet, instead of just its id
export const WALLET_FIELDS = "name type color archived";

const walletNotFound = () => fail("WALLET_NOT_FOUND", "Wallet not found");

// Filtering by userId as well means another user's wallet looks like it does not exist (404)
export async function findOwnedWallet(userId: string, id: string): Promise<WalletDoc> {
  const wallet = await Wallet.findOne({ _id: id, userId });
  if (!wallet) throw walletNotFound();
  return wallet;
}

// A wallet that can take new money: it must be the user's and not archived
export async function findUsableWallet(userId: string, id: string): Promise<WalletDoc> {
  const wallet = await findOwnedWallet(userId, id);
  if (wallet.archived) throw fail("WALLET_ARCHIVED", "Wallet is archived");
  return wallet;
}

type Sums = Record<WalletSum | "saved", number>;
const NO_SUMS: Sums = { income: 0, expense: 0, debtIn: 0, debtOut: 0, transfersIn: 0, transfersOut: 0, saved: 0 };

// The sums of every wallet, by its id. saved is the money of the wallet set aside for savings goals: what the goals got from it
// (a deposit is positive, a withdrawal negative). What has no wallet, because it is older than the wallets, counts in the
// default one.
async function loadSums(books: Books): Promise<Map<string, Sums>> {
  const [wallets, rows, goals] = await together(books.wallets, books.walletRows, books.goals);
  const defaultId = wallets.find((wallet) => wallet.isDefault)!._id;
  const sums = new Map<string, Sums>(wallets.map(({ id }) => [id, { ...NO_SUMS }]));
  const sumsOf = (walletId: unknown) => sums.get(String(walletId ?? defaultId));

  for (const { walletId, ...row } of rows) {
    const own = sumsOf(walletId);
    if (own) for (const name of Object.keys(NO_SUMS) as WalletSum[]) own[name] += row[name] ?? 0;
  }
  for (const entry of goals.flatMap((goal) => goal.contributions)) {
    const own = sumsOf(walletOf(entry, defaultId));
    if (own) own.saved += entry.amount;
  }
  return sums;
}

// The wallet as the API returns it: the document, its sums and three numbers:
// - balance: the money really in the wallet. Setting money aside for a goal does not change it.
// - saved: the part of it that is set aside for savings goals
// - available: balance - saved, what can still be spent or set aside
function withBalance(wallet: WalletDoc, { saved, ...moves }: Sums) {
  const { income, expense, debtIn, debtOut, transfersIn, transfersOut } = moves;
  const balance = wallet.initialBalance + income - expense + debtIn - debtOut + transfersIn - transfersOut;
  return { ...wallet.toJSON(), ...moves, balance, saved, available: balance - saved };
}

// Wallets in use first, the default wallet at the top, then oldest first (books.ts)
export async function listWallets(userId: string, openedBooks?: Books) {
  const books = openedBooks ?? (await openBooksOfToday(userId));
  const [wallets, sums] = await together(books.wallets, () => loadSums(books));
  return wallets.map((wallet) => withBalance(wallet, sums.get(wallet.id)!));
}

export async function getWallet(userId: string, id: string, books?: Books) {
  const wallet = (await listWallets(userId, books)).find(({ _id }) => _id.equals(id));
  if (!wallet) throw walletNotFound();
  return wallet;
}

// The three numbers of all the wallets together (an archived wallet still holds its money), for the dashboard
export async function walletTotals(userId: string, books: Books) {
  const wallets = await listWallets(userId, books);
  const sum = (field: "balance" | "saved" | "available") => wallets.reduce((total, wallet) => total + wallet[field], 0);
  return { balance: sum("balance"), saved: sum("saved"), available: sum("available") };
}

async function refuseSameName(userId: string, name: string, except?: WalletDoc) {
  const other = await Wallet.exists({ userId, name, ...(except && { _id: { $ne: except._id } }) }).collation(NAME_COLLATION);
  if (other) throw fail("WALLET_EXISTS", "Wallet already exists");
}

export async function createWallet(userId: string, data: z.output<typeof newWallet>) {
  // The default wallet comes first, so the first wallet a user makes can never be left without one
  await ensureDefaultWallet(userId);
  await refuseSameName(userId, data.name);
  const wallet = await Wallet.create({ ...data, userId });
  return getWallet(userId, wallet.id, openBooks(userId));
}

// The rules that used a wallet go on in the default one: they must not put money in a wallet nobody can choose any more
async function sendRulesToDefault(userId: string, wallet: WalletDoc) {
  const { modifiedCount } = await RecurringRule.updateMany({ userId, walletId: wallet._id }, { $unset: { walletId: "" }, $inc: { version: 1 } });
  if (modifiedCount > 0) say("changed", { resources: ["recurring"] });
}

export async function updateWallet(userId: string, id: string, { version, ...changes }: z.output<typeof walletChanges>) {
  const wallet = await findOwnedWallet(userId, id);
  await checkVersion(wallet, version, () => getWallet(userId, id));
  if (changes.archived && wallet.isDefault) throw fail("WALLET_DEFAULT_LOCKED", "The default wallet cannot be archived");
  if (changes.name !== undefined) await refuseSameName(userId, changes.name, wallet);

  await wallet.set(changes).save();
  if (changes.archived) await sendRulesToDefault(userId, wallet);
  return getWallet(userId, id, openBooks(userId));
}

// A wallet with a history cannot be deleted, because the balances of the others would be wrong: it can be archived.
export async function deleteWallet(userId: string, id: string) {
  const wallet = await findOwnedWallet(userId, id);
  if (wallet.isDefault) throw fail("WALLET_DEFAULT_LOCKED", "The default wallet cannot be deleted");

  const [transaction, transfer] = await together(
    () => Transaction.exists({ userId, walletId: wallet._id }),
    () => Transfer.exists({ userId, $or: [{ fromWalletId: wallet._id }, { toWalletId: wallet._id }] })
  );
  if (transaction || transfer) throw fail("WALLET_IN_USE", "Wallet still has transactions or transfers");

  await sendRulesToDefault(userId, wallet);
  await wallet.deleteOne();
  return { _id: wallet._id };
}
