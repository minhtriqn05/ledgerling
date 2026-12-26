import Transfer from "../models/Transfer.js";
import { httpError } from "../utils/httpError.js";
import { findPage } from "../utils/paging.js";
import { WALLET_FIELDS, findOwnedWallet, findUsableWallet } from "./walletService.js";

const BOTH_WALLETS = [
  { path: "fromWalletId", select: WALLET_FIELDS },
  { path: "toWalletId", select: WALLET_FIELDS },
];

// query = req.listQuery, already checked and with defaults (see validateListTransfers).
// Newest first; _id comes last so two transfers with the same date never jump between pages.
export async function listTransfers(userId, { walletId, ...paging }) {
  const filter = { userId };
  if (walletId) {
    await findOwnedWallet(userId, walletId);
    filter.$or = [{ fromWalletId: walletId }, { toWalletId: walletId }];
  }
  return findPage(Transfer.find(filter).sort({ date: -1, createdAt: -1, _id: -1 }).populate(BOTH_WALLETS), paging);
}

export async function createTransfer(userId, data) {
  await Promise.all([findUsableWallet(userId, data.fromWalletId), findUsableWallet(userId, data.toWalletId)]);
  const transfer = await Transfer.create({ ...data, userId });
  return transfer.populate(BOTH_WALLETS);
}

// Deleting a transfer puts the money back, because a balance is always worked out from what exists
export async function deleteTransfer(userId, id) {
  const transfer = await Transfer.findOne({ _id: id, userId });
  if (!transfer) throw httpError(404, "Transfer not found", "TRANSFER_NOT_FOUND");
  await transfer.deleteOne();
  return { _id: transfer._id };
}
