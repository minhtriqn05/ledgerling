import Wallet from "../models/Wallet.js";
import Transaction from "../models/Transaction.js";
import Transfer from "../models/Transfer.js";
import { httpError } from "../utils/httpError.js";
import { walletOf } from "../utils/savingLines.js";
import { ensureDefaultWallet } from "./defaultWallet.js";
import { openBooksOfToday } from "./recurringService.js";

// Same case-insensitive comparison as the unique index on the model
const NAME_COLLATION = { locale: "en", strength: 2 };
// What a transaction, a transfer, a debt or a savings goal shows of its wallet, instead of just its id
export const WALLET_FIELDS = "name type color archived";
const NO_TOTALS = { income: 0, expense: 0, debtIn: 0, debtOut: 0, transfersIn: 0, transfersOut: 0, saved: 0 };

const walletNotFound = () => httpError(404, "Wallet not found", "WALLET_NOT_FOUND");

// Filtering by userId as well means another user's wallet looks like it does not exist (404)
export async function findOwnedWallet(userId, id) {
  const wallet = await Wallet.findOne({ _id: id, userId });
  if (!wallet) throw walletNotFound();
  return wallet;
}

// A wallet that can take new money: it must be the user's and not archived
export async function findUsableWallet(userId, id) {
  const wallet = await findOwnedWallet(userId, id);
  if (wallet.archived) throw httpError(409, "Wallet is archived", "WALLET_ARCHIVED");
  return wallet;
}

// The totals of every wallet of the user, as a Map from wallet id to
// { income, expense, debtIn, debtOut, transfersIn, transfersOut, saved }.
// - expense leaves out the savings lines: money set aside for a goal is still in the wallet.
// - saved is the money of the wallet set aside for savings goals: the contributions of the goals from this wallet
//   (a deposit is positive, a withdrawal negative).
// - debtIn / debtOut: money borrowed or collected comes in, money lent or paid back goes out (utils/debtKinds.js).
// What has no wallet, because it is older than the wallets, counts in the default one.
async function loadTotals(books) {
  const [{ _id: defaultWalletId }, rows, transfers, goals] = await Promise.all([
    books.defaultWallet(),
    books.walletRows(),
    books.transferRows(),
    books.goals(),
  ]);
  const totals = new Map();
  // Added, not set: the transactions without a wallet and those of the default wallet are two rows of the same wallet
  function add(walletId, amounts) {
    const key = String(walletId ?? defaultWalletId);
    const sums = totals.get(key) ?? { ...NO_TOTALS };
    for (const [name, amount] of Object.entries(amounts)) sums[name] += amount;
    totals.set(key, sums);
  }
  for (const { _id, savingLines, expense, ...row } of rows) add(_id, { ...row, expense: expense - savingLines });
  for (const { _id, total } of transfers) add(_id.walletId, { [_id.side]: total });
  for (const entry of goals.flatMap((goal) => goal.contributions)) add(walletOf(entry, defaultWalletId), { saved: entry.amount });
  return totals;
}

// The wallet as the API returns it: the document plus its totals and three numbers:
// - balance: the money really in the wallet. Setting money aside for a goal does not change it.
// - saved: the part of it that is set aside for savings goals
// - available: balance - saved, what can still be spent or set aside
function withBalance(wallet, totals) {
  const { income, expense, debtIn, debtOut, transfersIn, transfersOut, saved } = totals.get(String(wallet._id)) ?? NO_TOTALS;
  const balance = wallet.initialBalance + income - expense + debtIn - debtOut + transfersIn - transfersOut;
  return {
    ...wallet.toJSON(),
    income,
    expense,
    debtIn,
    debtOut,
    transfersIn,
    transfersOut,
    balance,
    saved,
    available: balance - saved,
  };
}

// Wallets in use first, the default wallet at the top, then oldest first (books.js)
export async function listWallets(userId, openedBooks) {
  const books = openedBooks ?? (await openBooksOfToday(userId));
  const [wallets, totals] = await Promise.all([books.wallets(), loadTotals(books)]);
  return wallets.map((wallet) => withBalance(wallet, totals));
}

export async function getWallet(userId, id) {
  const wallet = (await listWallets(userId)).find(({ _id }) => _id.equals(id));
  if (!wallet) throw walletNotFound();
  return wallet;
}

// The three numbers of all the wallets together (an archived wallet still holds its money), for the dashboard
export async function walletTotals(userId, books) {
  const wallets = await listWallets(userId, books);
  const sum = (field) => wallets.reduce((total, wallet) => total + wallet[field], 0);
  return { balance: sum("balance"), saved: sum("saved"), available: sum("available") };
}

export async function createWallet(userId, data) {
  // The default wallet comes first, so the first wallet a user makes can never be left without one
  await ensureDefaultWallet(userId);

  // Friendly message first; the unique index is the safety net if two requests race
  const existing = await Wallet.findOne({ userId, name: data.name }).collation(NAME_COLLATION);
  if (existing) throw httpError(409, "Wallet already exists", "WALLET_EXISTS");

  const wallet = await Wallet.create({ ...data, userId });
  return getWallet(userId, wallet._id);
}

export async function updateWallet(userId, id, changes) {
  const wallet = await findOwnedWallet(userId, id);

  if (changes.archived && wallet.isDefault) {
    throw httpError(409, "The default wallet cannot be archived", "WALLET_DEFAULT_LOCKED");
  }
  if (changes.name !== undefined) {
    // Another wallet (not this one) with the same name
    const duplicate = await Wallet.findOne({ userId, name: changes.name, _id: { $ne: wallet._id } }).collation(NAME_COLLATION);
    if (duplicate) throw httpError(409, "Wallet already exists", "WALLET_EXISTS");
  }

  wallet.set(changes);
  await wallet.save();
  return getWallet(userId, wallet._id);
}

// A wallet with a history cannot be deleted, because the balances of the others would be wrong: it can be archived.
export async function deleteWallet(userId, id) {
  const wallet = await findOwnedWallet(userId, id);
  if (wallet.isDefault) throw httpError(409, "The default wallet cannot be deleted", "WALLET_DEFAULT_LOCKED");

  const [hasTransaction, hasTransfer] = await Promise.all([
    Transaction.exists({ userId, walletId: wallet._id }),
    Transfer.exists({ userId, $or: [{ fromWalletId: wallet._id }, { toWalletId: wallet._id }] }),
  ]);
  if (hasTransaction || hasTransfer) throw httpError(409, "Wallet still has transactions or transfers", "WALLET_IN_USE");

  await wallet.deleteOne();
  return { _id: wallet._id };
}
