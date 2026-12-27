import { z } from "zod";
import { say } from "../../core/errors.ts";
import { amount, changes, color, id, moment, name, note, oneOf, paging, wholeAmount } from "../../core/fields.ts";
import { document } from "../../core/http/answers.ts";
import { withId } from "../../core/http/params.ts";
import { WALLET_TYPES } from "./Wallet.ts";

const type = oneOf(WALLET_TYPES, say("WALLET_TYPE_INVALID", `Type must be one of ${WALLET_TYPES.join(", ")}`)).meta({ example: "bank" });
const walletName = name(30).meta({ example: "Vietcombank" });
const initialBalance = wholeAmount(0, say("WALLET_BALANCE_INVALID", "Initial balance must be a whole number of VND, 0 or more")).meta({
  description: "The money already in the wallet, whole VND",
  example: 5000000,
});

export const newWallet = z.object({ name: walletName, type, color, initialBalance: initialBalance.optional() });
export const walletChanges = changes({
  name: walletName.optional(),
  type: type.optional(),
  color: color.optional(),
  initialBalance: initialBalance.optional(),
  archived: z.boolean(say("VALIDATION_ERROR", "Archived must be true or false")).optional(),
});
export const walletId = withId("WALLET_NOT_FOUND", "Wallet not found");

const sum = (description: string, example: number) => z.number().meta({ description, example });
export const Wallet = document({
  name: z.string().meta({ example: "Vietcombank" }),
  type: z.enum(WALLET_TYPES),
  color: z.string().meta({ example: "#4A9FE3" }),
  initialBalance: z.number().meta({ example: 5000000 }),
  archived: z.boolean().meta({ example: false }),
  isDefault: z.boolean().meta({ description: "The Cash wallet every user has. It cannot be deleted or archived.", example: false }),
  income: sum("All income in this wallet (VND)", 18000000),
  expense: sum("All expenses in this wallet (VND), without the savings lines", 7500000),
  debtIn: sum("Money borrowed (Đi vay) and debts collected (Thu nợ) in this wallet", 5000000),
  debtOut: sum("Money lent (Cho vay) and debts paid back (Trả nợ) from this wallet", 2000000),
  transfersIn: z.number().meta({ example: 0 }),
  transfersOut: z.number().meta({ example: 3000000 }),
  balance: sum(
    "The money really in the wallet: initialBalance + income - expense + debtIn - debtOut + transfersIn - transfersOut. Setting money aside does not change it.",
    15500000
  ),
  saved: sum("The money of this wallet set aside for savings goals", 2000000),
  available: sum("balance - saved: what can still be spent or set aside", 13500000),
}).meta({ id: "Wallet" });

// What a transaction, a transfer, a debt or a savings goal shows of its wallet, instead of just its id
export const WalletSummary = z
  .strictObject({
    _id: z.string().meta({ example: "6720f1b2c3d4e5f601234601" }),
    name: z.string().meta({ example: "Cash" }),
    type: z.enum(WALLET_TYPES),
    color: z.string().meta({ example: "#3DB383" }),
    archived: z.boolean().meta({ example: false }),
  })
  .meta({ id: "WalletSummary" });

// ----- Transfers -----

const otherWallet = (what: string) => id(what).meta({ example: "6720f1b2c3d4e5f601234601" });
export const newTransfer = z
  .object({
    fromWalletId: otherWallet("From wallet"),
    toWalletId: otherWallet("To wallet"),
    amount: amount.meta({ example: 300000 }),
    // Left out, the model's defaults apply: no note, now
    note: note.meta({ example: "ATM withdrawal" }).optional(),
    date: moment.optional(),
  })
  .refine(({ fromWalletId, toWalletId }) => fromWalletId.toLowerCase() !== toWalletId.toLowerCase(), say("TRANSFER_SAME_WALLET", "Choose two different wallets"));

export const whichTransfers = z.object({
  ...paging(20, 100),
  walletId: id("Wallet").meta({ description: "Only the transfers from or to this wallet", example: "6720f1b2c3d4e5f601234601" }).optional(),
});
export const transferId = withId("TRANSFER_NOT_FOUND", "Transfer not found");

export const Transfer = document({
  from: WalletSummary,
  to: WalletSummary,
  amount: z.number().meta({ example: 300000 }),
  note: z.string().meta({ example: "ATM withdrawal" }),
  date: z.iso.datetime().meta({ example: "2026-10-27T05:30:00.000Z" }),
}).meta({ id: "Transfer" });
