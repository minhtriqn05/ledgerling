import { isDeepStrictEqual } from "node:util";
import AccountState from "../../core/db/AccountState.ts";
import { change, currentChange, onCommit, together } from "../../core/db/change.ts";
import { monthRange } from "../../core/time/month.ts";
import Transaction from "../transactions/Transaction.ts";
import Transfer from "../wallets/Transfer.ts";
import LedgerMonth from "./LedgerMonth.ts";
import { linesOfTransaction, linesOfTransfer, type Line } from "./lines.ts";
import { sumLines } from "./sums.ts";

// The ledger: the sums of every month of a user, always made from the transactions and the transfers themselves.
// A write makes the sums of the months it touched again, whole, in its own transaction. One formula for "after a write" and
// for "from nothing", so the two can never drift apart.

// Raise it when the formula changes: every account then gets new sums on its next request
const FORMULA = 1;

const LINE_FIELDS = "type debtKind goalId walletId recurringRuleId categoryId amount currency date tags";

type Period = { $gte: Date; $lt: Date };

async function linesOf(userId: string, date?: Period): Promise<Line[]> {
  const filter = { userId, ...(date && { date }) };
  const [transactions, transfers] = await together(
    () => Transaction.find(filter).select(LINE_FIELDS).lean(),
    () => Transfer.find(filter).select("fromWalletId toWalletId amount date").lean()
  );
  return [...transactions.flatMap(linesOfTransaction), ...transfers.flatMap(linesOfTransfer)];
}

// The sums of some days in one currency. Only those of whole months are kept, so these are made each time they are asked
// for. Without the transfers: they are in no total and in no category.
export async function sumsOfDays(userId: string, date: Period, currency: string) {
  const transactions = await Transaction.find({ userId, date, currency }).select(LINE_FIELDS).lean();
  return sumLines(transactions.flatMap(linesOfTransaction));
}

// One document per month and currency of these lines
const documentsOf = (userId: string, lines: Line[]) =>
  [...Map.groupBy(lines, ({ day, currency }) => `${day.slice(0, 7)} ${currency}`)].map(([key, own]) => {
    const [month, currency] = key.split(" ") as [string, string];
    return { userId, month, currency, ...sumLines(own) };
  });

async function writeMonth(userId: string, month: string) {
  const { from, to } = monthRange(month);
  const documents = documentsOf(userId, await linesOf(userId, { $gte: from, $lt: to }));
  await LedgerMonth.deleteMany({ userId, month });
  if (documents.length > 0) await LedgerMonth.insertMany(documents);
}

// Makes the sums of the months that the change going on has touched. It happens before every commit, and before something
// reads a sum in the middle of a change (books.ts), so a sum is never older than the transactions.
export async function settle() {
  const change = currentChange();
  if (!change) return;
  for (const month of [...change.months]) {
    change.months.delete(month);
    await writeMonth(change.userId, month);
  }
}
onCommit({ before: settle });

// Everything from nothing: for an account that has no sums yet, or sums of an older formula
export const rebuildLedger = (userId: string) =>
  change(userId, async () => {
    const documents = documentsOf(userId, await linesOf(userId));
    await LedgerMonth.deleteMany({ userId });
    if (documents.length > 0) await LedgerMonth.insertMany(documents);
    await AccountState.updateOne({ _id: userId }, { ledger: FORMULA });
  });

export const isLedgerReady = async (userId: string) => (await AccountState.findById(userId).lean())?.ledger === FORMULA;

// Compares the kept sums with the transactions themselves, and makes them again when they differ (ledgerJobs.ts)
export async function checkLedger(userId: string) {
  const inOrder = (months: { month: string; currency: string }[]) => months.sort((a, b) => (a.month + a.currency < b.month + b.currency ? -1 : 1));
  const kept = await LedgerMonth.find({ userId }).select("-_id -__v -userId").lean();
  const right = documentsOf(userId, await linesOf(userId)).map(({ userId: _own, ...sums }) => sums);
  if ((await isLedgerReady(userId)) && isDeepStrictEqual(inOrder(kept), inOrder(right))) return true;
  await rebuildLedger(userId);
  return false;
}
