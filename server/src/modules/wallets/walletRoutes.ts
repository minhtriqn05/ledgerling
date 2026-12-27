import { z } from "zod";
import { deleted } from "../../core/http/answers.ts";
import { get, patch, post, remove, type RouteGroup } from "../../core/http/route.ts";
import { Wallet, newWallet, walletChanges, walletId } from "./walletSchema.ts";
import * as wallets from "./walletService.ts";

const WRONG = ["NAME_REQUIRED", "NAME_TOO_LONG", "WALLET_TYPE_INVALID", "COLOR_INVALID", "WALLET_BALANCE_INVALID"] as const;

export const walletRoutes: RouteGroup = {
  path: "/wallets",
  tag: "Wallets",
  description: "Cash, bank accounts and e-wallets, with what is really in them and what is set aside",
  access: "user",
  changes: ["wallets"],
  routes: [
    get(
      "/",
      {
        summary: "List my wallets with their balances",
        description:
          "Wallets in use first, the default wallet at the top. Every account starts with the default Cash wallet. balance = initialBalance + income - expense + transfersIn - transfersOut + debtIn - debtOut, VND transactions only. Money set aside for savings goals stays in the balance: saved says how much, and available = balance - saved. A transaction saved before wallets existed counts in the default wallet.",
        answer: z.array(Wallet),
      },
      ({ userId }) => wallets.listWallets(userId)
    ),
    post(
      "/",
      { summary: "Create a wallet", body: newWallet, status: 201, answer: Wallet, errors: [...WRONG, "WALLET_EXISTS"] },
      ({ userId, body }) => wallets.createWallet(userId, body)
    ),
    get(
      "/:id",
      { summary: "Get one of my wallets with its balance", params: walletId, answer: Wallet, errors: ["WALLET_NOT_FOUND"] },
      ({ userId, params }) => wallets.getWallet(userId, params.id)
    ),
    patch(
      "/:id",
      {
        summary: "Update a wallet, or archive it and bring it back",
        description: "An archived wallet keeps its balance but takes no new transactions or transfers. The default wallet cannot be archived.",
        params: walletId,
        body: walletChanges,
        answer: Wallet,
        errors: [...WRONG, "VALIDATION_ERROR", "WALLET_NOT_FOUND", "WALLET_EXISTS", "WALLET_DEFAULT_LOCKED", "VERSION_CONFLICT"],
      },
      ({ userId, params, body }) => wallets.updateWallet(userId, params.id, body)
    ),
    remove(
      "/:id",
      {
        summary: "Delete a wallet (409 if it is the default wallet or has a history)",
        params: walletId,
        answer: deleted,
        errors: ["WALLET_NOT_FOUND", "WALLET_IN_USE", "WALLET_DEFAULT_LOCKED"],
      },
      ({ userId, params }) => wallets.deleteWallet(userId, params.id)
    ),
  ],
};
