import type { RouteGroup } from "./core/http/route.ts";
import { adminRoutes } from "./modules/admin/adminRoutes.ts";
import { authRoutes } from "./modules/auth/authRoutes.ts";
import { budgetRoutes } from "./modules/budgets/budgetRoutes.ts";
import { categoryRoutes } from "./modules/categories/categoryRoutes.ts";
import { debtRoutes } from "./modules/debts/debtRoutes.ts";
import { notificationRoutes } from "./modules/notifications/notificationRoutes.ts";
import { pushRoutes } from "./modules/push/pushRoutes.ts";
import { recurringRoutes } from "./modules/recurring/recurringRoutes.ts";
import { dashboardRoutes, lookupRoutes } from "./modules/reports/dashboardRoutes.ts";
import { insightRoutes, reportRoutes, statsRoutes } from "./modules/reports/reportRoutes.ts";
import { goalRoutes } from "./modules/savings/goalRoutes.ts";
import { systemRoutes } from "./modules/system/systemRoutes.ts";
import { templateRoutes } from "./modules/transactions/templateRoutes.ts";
import { tagRoutes, transactionRoutes } from "./modules/transactions/transactionRoutes.ts";
import { userRoutes } from "./modules/users/userRoutes.ts";
import { transferRoutes } from "./modules/wallets/transferRoutes.ts";
import { walletRoutes } from "./modules/wallets/walletRoutes.ts";
// They answer no request: they hear what happened (core/events/events.ts), write the notifications and send them out
import "./modules/notifications/notify.ts";
import "./modules/push/pushSender.ts";

// Every route of the API, in the order of the documentation
export const API: readonly RouteGroup[] = [
  systemRoutes,
  authRoutes,
  categoryRoutes,
  transactionRoutes,
  dashboardRoutes,
  lookupRoutes,
  statsRoutes,
  budgetRoutes,
  tagRoutes,
  recurringRoutes,
  goalRoutes,
  reportRoutes,
  insightRoutes,
  templateRoutes,
  walletRoutes,
  transferRoutes,
  debtRoutes,
  notificationRoutes,
  pushRoutes,
  userRoutes,
  adminRoutes,
];

export const API_INFO = {
  openapi: "3.0.3",
  info: {
    title: "Ledgerling API",
    version: "1.0.0",
    description: [
      "REST API for the Ledgerling personal expense tracker. An individual final project by Nguyễn Minh Trí.",
      "",
      "**How to try the routes that need a login (the lock icon):**",
      "1. Call `POST /auth/register` or `POST /auth/login` and copy the `token` from the response.",
      "2. Click **Authorize** (top right), paste the token (without the word `Bearer`) and confirm.",
      "3. Every protected request now sends `Authorization: Bearer <token>`.",
      "",
      'Success: `{ "success": true, "data": ... }`. Error: `{ "success": false, "message": "...", "code": "..." }`.',
      "`message` is English text for people; `code` is a stable identifier such as `EMAIL_TAKEN`, `INVALID_CREDENTIALS`, `CATEGORY_IN_USE` or `VALIDATION_ERROR`, which a client can translate.",
      "",
      "**Saved once, even when sent twice:** a `POST` may carry a header `Idempotency-Key` (8 to 100 letters, digits, `-` or `_`). The same key with the same body gets the first answer again for 24 hours, with `Idempotent-Replayed: true`.",
      "",
      "**Nothing is overwritten by accident:** a document has a `version`. A change that names an older one than the saved one gets 409 `VERSION_CONFLICT` with the newest data.",
      "",
      "**Nothing new:** an answer to a signed-in user has an `ETag`. Sent back as `If-None-Match`, it gets 304 until something of the user changes.",
      "",
      "**Limits:** in 15 minutes each IP address may send 3,000 requests to `/api` (`/health` is free), 20 to `/auth/login` that are refused, 60 to `/auth/register` and 200 to `/auth/demo` (more gets 429 `RATE_LIMITED`). A JSON body is limited to 100 kB (300 kB for `POST /transactions/import`, 200 kB for `PATCH /users/me/avatar`); a bigger one gets 413 `PAYLOAD_TOO_LARGE`. A body key that starts with a dollar sign or contains a dot, or a query key that starts with a dollar sign or contains `[`, gets 400 `INVALID_INPUT`.",
      "",
      "**Real-time:** a signed-in client can also open a Socket.IO connection on this server (`auth: { token, since }`). After every successful write it receives `data:changed { resource, seq }`, and `notification:new { id, type }` for a new notification. An optional header `X-Socket-Id` on a write skips that socket; the answer names the same resources in the header `X-Changed`. See `docs/api-plan.md`.",
    ].join("\n"),
  },
  servers: [{ url: "/api/v1" }],
};
