import mongoose from "mongoose";
import Wallet from "../models/Wallet.js";
import Transaction from "../models/Transaction.js";
import Transfer from "../models/Transfer.js";
import Goal from "../models/Goal.js";
import { httpError } from "../utils/httpError.js";
import { MONEY_IN_KINDS, MONEY_OUT_KINDS } from "../utils/debtKinds.js";
import { DEFAULT_LANGUAGE } from "../utils/languages.js";
import { DUPLICATE_KEY } from "../utils/mongoErrors.js";
import { IS_SAVING_LINE, sumIf } from "../utils/transactionSums.js";

// Same case-insensitive comparison as the unique index on the model
const NAME_COLLATION = { locale: "en", strength: 2 };
// A wallet holds VND, so 10 USD is never added as 10 VND (like the stats)
const WALLET_CURRENCY = "VND";
const NO_TOTALS = { income: 0, expense: 0, debtIn: 0, debtOut: 0, transfersIn: 0, transfersOut: 0, saved: 0 };

const DEFAULT_WALLET = { type: "cash", color: "#3DB383", isDefault: true };
// Its name in the language of the app at sign-up (the same words as the wallet type "cash" in the client)
const DEFAULT_WALLET_NAMES = {
  en: "Cash", vi: "Tiền mặt", fr: "Espèces", de: "Bargeld", es: "Efectivo", "zh-CN": "现金", ja: "現金", ko: "현금",
};

// Returns the user's Cash wallet, and creates it the first time: at sign-up, in the language of the app, and on demand
// for an account from before wallets existed. Safe to call many times at once: the unique index refuses the second one,
// and that request then reads the wallet the first one made.
export async function ensureDefaultWallet(userId, language = DEFAULT_LANGUAGE) {
  const wallet = await Wallet.findOne({ userId, isDefault: true });
  if (wallet) return wallet;
  try {
    return await Wallet.create({ ...DEFAULT_WALLET, name: DEFAULT_WALLET_NAMES[language] ?? DEFAULT_WALLET_NAMES[DEFAULT_LANGUAGE], userId });
  } catch (err) {
    if (err.code !== DUPLICATE_KEY) throw err;
    return Wallet.findOne({ userId, isDefault: true });
  }
}

// Filtering by userId as well means another user's wallet looks like it does not exist (404)
export async function findOwnedWallet(userId, id) {
  const wallet = await Wallet.findOne({ _id: id, userId });
  if (!wallet) throw httpError(404, "Wallet not found", "WALLET_NOT_FOUND");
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
//   (a deposit is positive, a withdrawal negative). A contribution made before savings came from wallets has none and
//   counts in the default wallet, like a transaction saved before wallets existed ($ifNull).
// - debtIn / debtOut: money borrowed or collected comes in, money lent or paid back goes out (utils/debtKinds.js).
// Nothing is written.
async function loadTotals(userId, defaultWalletId) {
  // Unlike find(), aggregate() does not cast types: the id from the token is a string and must become an ObjectId
  const owner = new mongoose.Types.ObjectId(userId);
  const sumBy = (field) => [{ $match: { userId: owner } }, { $group: { _id: field, total: { $sum: "$amount" } } }];

  const [transactions, transfersOut, transfersIn, savings] = await Promise.all([
    Transaction.aggregate([
      { $match: { userId: owner, currency: WALLET_CURRENCY } },
      {
        $group: {
          _id: { $ifNull: ["$walletId", defaultWalletId] },
          income: sumIf({ $eq: ["$type", "income"] }),
          expense: sumIf({ $and: [{ $eq: ["$type", "expense"] }, { $not: [IS_SAVING_LINE] }] }),
          debtIn: sumIf({ $in: ["$debtKind", MONEY_IN_KINDS] }),
          debtOut: sumIf({ $in: ["$debtKind", MONEY_OUT_KINDS] }),
        },
      },
    ]),
    Transfer.aggregate(sumBy("$fromWalletId")),
    Transfer.aggregate(sumBy("$toWalletId")),
    Goal.aggregate([
      { $match: { userId: owner } },
      { $unwind: "$contributions" },
      { $group: { _id: { $ifNull: ["$contributions.walletId", defaultWalletId] }, total: { $sum: "$contributions.amount" } } },
    ]),
  ]);

  const totals = new Map();
  const totalsOf = (id) => {
    const key = String(id);
    if (!totals.has(key)) totals.set(key, { ...NO_TOTALS });
    return totals.get(key);
  };
  for (const { _id, ...row } of transactions) Object.assign(totalsOf(_id), row);
  for (const row of transfersOut) totalsOf(row._id).transfersOut = row.total;
  for (const row of transfersIn) totalsOf(row._id).transfersIn = row.total;
  for (const row of savings) totalsOf(row._id).saved = row.total;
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

// Wallets in use first, the default wallet at the top, then oldest first
export async function listWallets(userId) {
  const defaultWallet = await ensureDefaultWallet(userId);
  const [wallets, totals] = await Promise.all([
    Wallet.find({ userId }).sort({ archived: 1, isDefault: -1, createdAt: 1, _id: 1 }),
    loadTotals(userId, defaultWallet._id),
  ]);
  return wallets.map((wallet) => withBalance(wallet, totals));
}

export async function getWallet(userId, id) {
  const wallet = await findOwnedWallet(userId, id);
  const defaultWallet = await ensureDefaultWallet(userId);
  return withBalance(wallet, await loadTotals(userId, defaultWallet._id));
}

// The three numbers of all the wallets together (an archived wallet still holds its money), for the dashboard
export async function walletTotals(userId) {
  const wallets = await listWallets(userId);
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
