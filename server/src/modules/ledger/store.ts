import type mongoose from "mongoose";
import { ownChange } from "../../core/db/change.ts";
import { vietnamDay } from "../../core/time/month.ts";
import Transaction, { type TransactionDoc, type TransactionDocument } from "../transactions/Transaction.ts";
import Transfer, { type TransferDoc, type TransferDocument } from "../wallets/Transfer.ts";

// The only place that writes transactions and transfers. Each function remembers the months it touched, so the sums of the
// ledger always follow (ledger.ts). tests/ledgerOnly.test.js looks for any other file that writes them.

const touch = (date: Date) => ownChange().months.add(vietnamDay(date).slice(0, 7));

type Id = mongoose.Types.ObjectId;
type Dated = { _id: Id; date: Date };
// What is saved. An id can be given as text: Mongoose makes an ObjectId of it.
type Fields<Doc> = { [Key in keyof Doc]?: NonNullable<Doc[Key]> extends Id ? Doc[Key] | string : Doc[Key] } & { _id?: Id };

export async function addTransaction(fields: Fields<TransactionDoc>) {
  const transaction = await Transaction.create(fields);
  touch(transaction.date);
  return transaction;
}

export async function addTransactions(list: Fields<TransactionDoc>[]) {
  const transactions = (await Transaction.insertMany(list)) as TransactionDocument[];
  transactions.forEach(({ date }) => touch(date));
  return transactions;
}

// A document that was read before, with some of its fields changed. Both its months count when it moved to another one.
export async function changeTransaction(transaction: TransactionDocument, changes: Fields<TransactionDoc>) {
  touch(transaction.date);
  transaction.set(changes);
  touch(transaction.date);
  return transaction.save();
}

// The same change for many: what they get is no date, so their months stay
export async function changeTransactions(userId: string, transactions: Dated[], changes: Fields<TransactionDoc>) {
  transactions.forEach(({ date }) => touch(date));
  const ids = transactions.map(({ _id }) => _id);
  const { modifiedCount } = await Transaction.updateMany({ _id: { $in: ids }, userId }, { $set: changes, $inc: { version: 1 } });
  return modifiedCount;
}

export async function removeTransactions(userId: string, transactions: Dated[]) {
  transactions.forEach(({ date }) => touch(date));
  const { deletedCount } = await Transaction.deleteMany({ _id: { $in: transactions.map(({ _id }) => _id) }, userId });
  return deletedCount;
}

export async function addTransfer(fields: Fields<TransferDoc>) {
  const transfer = await Transfer.create(fields);
  touch(transfer.date);
  return transfer;
}

export async function addTransfers(list: Fields<TransferDoc>[]) {
  const transfers = (await Transfer.insertMany(list)) as TransferDocument[];
  transfers.forEach(({ date }) => touch(date));
}

export async function removeTransfer(transfer: TransferDocument) {
  touch(transfer.date);
  await transfer.deleteOne();
}
