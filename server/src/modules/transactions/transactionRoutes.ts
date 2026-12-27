import { z } from "zod";
import { deleted } from "../../core/http/answers.ts";
import { sendFile } from "../../core/http/file.ts";
import { get, patch, post, remove, reply, type RouteGroup } from "../../core/http/route.ts";
import * as bulk from "./transactionBulkService.ts";
import * as lists from "./transactionListService.ts";
import {
  ImportResult,
  Transaction,
  UsedTag,
  deletedCount,
  importedRows,
  listMeta,
  movedTransactions,
  newTransaction,
  someTransactions,
  transactionChanges,
  transactionId,
  updatedCount,
  whichToExport,
  whichTransactions,
} from "./transactionSchema.ts";
import * as transactions from "./transactionService.ts";
import { listTags } from "./tagService.ts";

const WRONG_FILTER = ["MONTH_INVALID", "DATE_INVALID", "TYPE_INVALID", "TAG_INVALID", "WALLET_NOT_FOUND", "CATEGORY_NOT_FOUND"] as const;
const WRONG_FIELDS = ["AMOUNT_INVALID", "CURRENCY_INVALID", "NOTE_TOO_LONG", "DATE_INVALID", "TAG_INVALID", "TOO_MANY_TAGS"] as const;
const NOT_THERE = ["CATEGORY_NOT_FOUND", "WALLET_NOT_FOUND", "DEBT_NOT_FOUND"] as const;
const WRONG_PAYMENT = ["CATEGORY_NOT_ALLOWED", "DEBT_KIND_MISMATCH", "PAYMENT_TOO_MUCH", "PAYMENT_BEFORE_DEBT"] as const;

export const transactionRoutes: RouteGroup = {
  path: "/transactions",
  tag: "Transactions",
  description: "Income, expenses, debt payments and savings lines",
  access: "user",
  changes: ["transactions"],
  routes: [
    get(
      "/",
      {
        summary: "List my transactions (search, sort, a range of days, one page at a time)",
        description: "First creates the transactions of my recurring rules that are due up to today (see the Recurring tag).",
        query: whichTransactions,
        answer: z.array(Transaction),
        meta: listMeta,
        errors: WRONG_FILTER,
      },
      async ({ userId, query }) => {
        const { items, meta } = await lists.listTransactions(userId, query);
        return reply(items, meta);
      }
    ),
    post(
      "/",
      {
        summary: "Create a transaction (type is copied from the category), or a payment of a debt",
        description:
          "With an income or expense category this is the usual transaction. With a debt category of kind repay (Trả nợ) or collect (Thu nợ) it is a payment of a debt: send the debtId it pays back. The amount cannot be more than what is left of the debt (interest is a transaction of its own). A new debt is opened with POST /debts, and money is set aside with POST /goals/{id}/contributions (400 CATEGORY_NOT_ALLOWED here).",
        body: newTransaction,
        status: 201,
        answer: Transaction,
        errors: [...WRONG_FIELDS, ...WRONG_PAYMENT, "DEBT_REQUIRED", ...NOT_THERE, "WALLET_ARCHIVED"],
      },
      ({ userId, body }) => transactions.createTransaction(userId, body)
    ),
    get(
      "/export",
      {
        summary: "Download my transactions as a CSV file (the filters of the list, no pages)",
        description:
          'Columns: Date (Vietnam time, YYYY-MM-DD HH:mm), Type, Category, Amount, Currency, Note, Tags (separated by ";"). At most 100000 rows, the first ones of the chosen sort. The file starts with a UTF-8 BOM, so Excel shows accents, and a text that a spreadsheet would run as a formula gets a \' in front.',
        query: whichToExport,
        file: "text/csv",
        errors: WRONG_FILTER,
      },
      async ({ userId, query, res }) => {
        const { filename, content } = await lists.exportTransactions(userId, query);
        await sendFile(res, { filename, type: "text/csv", content });
      }
    ),
    post(
      "/import",
      {
        summary: "Import transactions from the rows of a CSV file (good rows are saved, bad rows are listed)",
        description:
          "The app reads the file in the browser and sends its rows, 1 to 500 at a time. Each row is checked like a new transaction; its category is found by name and type (upper and lower case alike) and never created. The answer is 200 even when rows were refused.",
        body: importedRows,
        answer: ImportResult,
        errors: ["IMPORT_TOO_MANY_ROWS", "PAYLOAD_TOO_LARGE"],
      },
      ({ userId, body }) => bulk.importTransactions(userId, body.rows)
    ),
    post(
      "/bulk-delete",
      {
        summary: "Delete many of my transactions at once (1 to 200 ids)",
        description:
          "All or nothing: when one of the ids is not a transaction of mine, nothing is deleted. A savings line is taken back one at a time (409 SAVINGS_IN_SELECTION); the opening of a debt goes with its debt, when all its payments are in the list too (409 DEBT_HAS_PAYMENTS).",
        body: someTransactions,
        answer: deletedCount,
        errors: ["TRANSACTION_NOT_FOUND", "SAVINGS_IN_SELECTION", "DEBT_HAS_PAYMENTS"],
      },
      ({ userId, body }) => bulk.bulkDelete(userId, body.ids)
    ),
    patch(
      "/bulk-category",
      {
        summary: "Move many of my transactions to another category (1 to 200 ids)",
        description:
          "The type of every moved transaction is copied from the new category. All or nothing, like bulk-delete. One that already has the category is not counted. Only income and expense transactions move, and only to an income or expense category.",
        body: movedTransactions,
        answer: updatedCount,
        errors: ["CATEGORY_NOT_ALLOWED", "CATEGORY_NOT_FOUND", "TRANSACTION_NOT_FOUND", "LOCKED_IN_SELECTION"],
      },
      ({ userId, body }) => bulk.bulkChangeCategory(userId, body.ids, body.categoryId)
    ),
    get(
      "/:id",
      { summary: "Get one of my transactions", params: transactionId, answer: Transaction, errors: ["TRANSACTION_NOT_FOUND"] },
      ({ userId, params }) => transactions.getTransaction(userId, params.id)
    ),
    patch(
      "/:id",
      {
        summary: "Update a transaction (a new category brings its type)",
        description:
          "A debt transaction keeps its debt kind, its amount fits the debt and no payment is before the day of its debt. A savings line is deleted and added again (409 TRANSACTION_LOCKED).",
        params: transactionId,
        body: transactionChanges,
        answer: Transaction,
        errors: [
          ...WRONG_FIELDS,
          ...WRONG_PAYMENT,
          "DEBT_BELOW_PAID",
          "DUE_BEFORE_DATE",
          ...NOT_THERE,
          "TRANSACTION_NOT_FOUND",
          "WALLET_ARCHIVED",
          "TRANSACTION_LOCKED",
          "VERSION_CONFLICT",
          "DUPLICATE_VALUE",
        ],
      },
      ({ userId, params, body }) => transactions.updateTransaction(userId, params.id, body)
    ),
    remove(
      "/:id",
      {
        summary: "Delete a transaction",
        description:
          "Deleting a savings line takes its contribution back from the goal (with the rules of DELETE /goals/{id}/contributions/{contributionId}). The opening of a debt is deleted together with its debt, only when the debt has no payments.",
        params: transactionId,
        answer: deleted,
        errors: ["TRANSACTION_NOT_FOUND", "DEPOSIT_IN_USE", "SAVING_TOO_MUCH", "DEBT_HAS_PAYMENTS"],
      },
      ({ userId, params, user }) => transactions.deleteTransaction(userId, params.id, user.language)
    ),
  ],
};

export const tagRoutes: RouteGroup = {
  path: "/tags",
  tag: "Transactions",
  description: "The tags of the transactions",
  access: "user",
  routes: [
    get(
      "/",
      {
        summary: "List the tags I have used, with how many transactions carry each",
        description: "For the suggestions of the transaction form. The most used first, then A to Z.",
        answer: z.array(UsedTag),
      },
      ({ userId }) => listTags(userId)
    ),
  ],
};
