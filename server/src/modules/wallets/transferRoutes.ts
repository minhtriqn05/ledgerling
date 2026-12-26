import { z } from "zod";
import { deleted, paged } from "../../core/http/answers.ts";
import { get, post, remove, reply, type RouteGroup } from "../../core/http/route.ts";
import * as transfers from "./transferService.ts";
import { Transfer, newTransfer, transferId, whichTransfers } from "./walletSchema.ts";

export const transferRoutes: RouteGroup = {
  path: "/transfers",
  tag: "Transfers",
  description: "Money moved between two wallets: neither income nor expense",
  access: "user",
  changes: ["wallets"],
  routes: [
    get(
      "/",
      {
        summary: "List my transfers, newest first (one page)",
        query: whichTransfers,
        answer: z.array(Transfer),
        meta: paged,
        errors: ["VALIDATION_ERROR", "WALLET_NOT_FOUND"],
      },
      async ({ userId, query }) => {
        const { items, meta } = await transfers.listTransfers(userId, query);
        return reply(items, meta);
      }
    ),
    post(
      "/",
      {
        summary: "Move money between two of my wallets",
        description:
          "Changes the balance of both wallets and nothing else. A transfer is not income or expense, so stats, budgets, reports and insights do not see it. A wallet may go below 0.",
        body: newTransfer,
        status: 201,
        answer: Transfer,
        errors: ["VALIDATION_ERROR", "TRANSFER_SAME_WALLET", "AMOUNT_INVALID", "DATE_INVALID", "NOTE_TOO_LONG", "WALLET_NOT_FOUND", "WALLET_ARCHIVED"],
      },
      ({ userId, body }) => transfers.createTransfer(userId, body)
    ),
    remove(
      "/:id",
      { summary: "Delete a transfer (the money goes back)", params: transferId, answer: deleted, errors: ["TRANSFER_NOT_FOUND"] },
      ({ userId, params }) => transfers.deleteTransfer(userId, params.id)
    ),
  ],
};
