import type { z } from "zod";
import { together } from "../../core/db/change.ts";
import { findPage } from "../../core/db/paging.ts";
import { fail } from "../../core/errors.ts";
import { addTransfer, removeTransfer } from "../ledger/store.ts";
import Transfer from "./Transfer.ts";
import type { newTransfer, whichTransfers } from "./walletSchema.ts";
import { WALLET_FIELDS, findOwnedWallet, findUsableWallet } from "./walletService.ts";

const BOTH_WALLETS = [
  { path: "fromWalletId", select: WALLET_FIELDS },
  { path: "toWalletId", select: WALLET_FIELDS },
];

// Newest first; _id comes last so two transfers with the same date never jump between pages.
export async function listTransfers(userId: string, { walletId, ...paging }: z.output<typeof whichTransfers>) {
  if (walletId) await findOwnedWallet(userId, walletId);
  const filter = { userId, ...(walletId && { $or: [{ fromWalletId: walletId }, { toWalletId: walletId }] }) };
  return findPage(Transfer.find(filter).sort({ date: -1, createdAt: -1, _id: -1 }).populate(BOTH_WALLETS), paging);
}

export async function createTransfer(userId: string, data: z.output<typeof newTransfer>) {
  await together(
    () => findUsableWallet(userId, data.fromWalletId),
    () => findUsableWallet(userId, data.toWalletId)
  );
  return (await addTransfer({ ...data, userId })).populate(BOTH_WALLETS);
}

// Deleting a transfer puts the money back, because a balance is always worked out from what exists
export async function deleteTransfer(userId: string, id: string) {
  const transfer = await Transfer.findOne({ _id: id, userId });
  if (!transfer) throw fail("TRANSFER_NOT_FOUND", "Transfer not found");
  await removeTransfer(transfer);
  return { _id: transfer._id };
}
