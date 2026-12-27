import { z } from "zod";
import { get, patch, post, remove, type RouteGroup } from "../../core/http/route.ts";
import { Debt, debtChanges, debtId, deletedDebt, newDebt, whichDebts } from "./debtSchema.ts";
import * as debts from "./debtService.ts";

const WRONG = ["NAME_REQUIRED", "NAME_TOO_LONG", "AMOUNT_INVALID", "DATE_INVALID", "NOTE_TOO_LONG", "DUE_BEFORE_DATE", "CATEGORY_NOT_ALLOWED"] as const;
const NOT_THERE = ["CATEGORY_NOT_FOUND", "WALLET_NOT_FOUND"] as const;

export const debtRoutes: RouteGroup = {
  path: "/debts",
  tag: "Debts",
  description: "Money I borrowed from someone and money I lent, with what is left of each",
  access: "user",
  // A debt and each of its payments is also a transaction
  changes: ["debts", "transactions"],
  routes: [
    get(
      "/",
      {
        summary: "List my debts (money I borrowed and money I lent) with what is left of each",
        description:
          'Open debts first (the nearest due date first, debts without one after them, then the newest), settled debts last. principal, paid, remaining and status are worked out from the transactions of each debt. "Still to pay" on the dashboard is the remaining of the open borrow debts, "still to collect" the remaining of the open lend debts.',
        query: whichDebts,
        answer: z.array(Debt),
        errors: ["STATUS_INVALID", "DEBT_KIND_INVALID"],
      },
      ({ userId, query }) => debts.listDebts(userId, query)
    ),
    post(
      "/",
      {
        summary: "Borrow money from someone or lend money to someone (a new debt)",
        description:
          "Creates the debt and its first transaction (type debt): money comes into the wallet for borrow (Đi vay) and leaves it for lend (Cho vay). The transaction is in the history of the transactions, but in no income or expense total. It is paid back with POST /transactions, with a Trả nợ (repay) or Thu nợ (collect) category and the debtId.",
        body: newDebt,
        status: 201,
        answer: Debt,
        errors: [...WRONG, "DEBT_KIND_INVALID", ...NOT_THERE, "WALLET_ARCHIVED"],
      },
      ({ userId, body, user }) => debts.createDebt(userId, body, user.language)
    ),
    get(
      "/:id",
      {
        summary: "Get one debt with its history (the opening transaction and every payment, newest first)",
        params: debtId,
        answer: Debt,
        errors: ["DEBT_NOT_FOUND"],
      },
      ({ userId, params }) => debts.getDebt(userId, params.id)
    ),
    patch(
      "/:id",
      {
        summary: "Change a debt (who, how much, which wallet, when, due date, note)",
        description:
          "Send at least one field. person and dueDate (null removes it) are the debt's own; amount, walletId, date, note and categoryId change its opening transaction. The amount cannot be less than what was already paid back. The kind cannot change.",
        params: debtId,
        body: debtChanges,
        answer: Debt,
        errors: [...WRONG, "TYPE_LOCKED", "DEBT_BELOW_PAID", "PAYMENT_BEFORE_DEBT", "DEBT_NOT_FOUND", ...NOT_THERE, "WALLET_ARCHIVED", "VERSION_CONFLICT"],
      },
      ({ userId, params, body }) => debts.updateDebt(userId, params.id, body)
    ),
    remove(
      "/:id",
      {
        summary: "Delete a debt and every transaction of it (a debt entered by mistake)",
        description: "The wallets are worked out again without its transactions, as if the debt never happened.",
        params: debtId,
        answer: deletedDebt,
        errors: ["DEBT_NOT_FOUND"],
      },
      ({ userId, params }) => debts.deleteDebt(userId, params.id)
    ),
  ],
};
