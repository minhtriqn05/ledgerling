# Ledgerling – API Plan

Base URL: `http://localhost:4000/api/v1` (local), `https://ledgerling-api.onrender.com/api/v1` (production). Every address also
answers without the version, as `/api/...`, for everything that knew it before; that is how they are written below.
Swagger UI: `/api-docs` (outside `/api`): https://ledgerling-api.onrender.com/api-docs.

`server/src/core/http/apiDocs.test.js` keeps this file honest: the endpoint table and the numbered sections below must list
exactly the routes of the code, and the error code table exactly the codes the code sends, under the same status. The page
`/api-docs` needs no such test: it is written from the same schemas that check every request, and in the tests every answer
is compared with it.

## Real-time events (Socket.IO)

Socket.IO runs on the same server and port as the API (`http://localhost:4000`, path `/socket.io`). Allowed origins: `CLIENT_URL`.

**Connect** with the JWT: `io(url, { auth: { token } })`. The handshake makes the same checks as a protected route
(signature, `tokenVersion`, account status). A refused connection gets `connect_error` with the code as its message:
`TOKEN_MISSING` or `TOKEN_INVALID`. Each socket joins the room of its user, and events are only sent to that room.

| Event (server to client) | Payload | When |
| --- | --- | --- |
| `data:changed` | `{ resource, seq }` | After any write that succeeded. `seq` is the number of this write among all the writes of the user. `resource`: `transactions`, `categories`, `budgets`, `recurring`, `goals`, `templates`, `wallets` (a wallet or a transfer), `debts` or `notifications`. A write to `/goals` also sends `transactions` (its savings line), a write to `/debts` sends `debts` and `transactions`. Also when a recurring rule created transactions during a read (`transactions` and `recurring`), and when a notification was created (`notifications`). |
| `data:position` | `{ seq }` | Once, right after connecting: the number of the last write. |
| `notification:new` | `{ id, type }` | A new notification was created. |

The events hold no user data: a client that hears one asks the normal API again.

**A device that was away** names the last number it knows when it connects: `io(url, { auth: { token, since: 42 } })`. It hears
every kind of data that changed after that write, as normal `data:changed` events. The server remembers them for 14 days; to a
device that was away longer it says `{ "resource": "everything" }`: load all of it again. A socket that names no number hears
again what changed in the last 10 seconds, because the app asks for its first numbers before it connects.

With more than five devices of one account (a class that tries the demo), `data:changed` is collected and sent to all of them
together, after one second per device. So a change of one visitor never makes all the others ask at the same moment.

A write may send the header `X-Socket-Id: <socket id>`: that socket does not get the `data:changed` of this write. The device
that made the change reads the same names in the answer instead: `X-Changed: goals,transactions`.

**The server closes every socket of a user** after log out of all devices, a password change, disabling the account (admin)
or deleting the account. A device with an old token is then refused with `TOKEN_INVALID`, and the client logs out.

**Try it**: open the app in two browsers with one account and add a transaction in one of them. `server/src/core/events/realtime.test.js` shows it from the client side.

## Conventions

- **Auth**: protected routes need the header `Authorization: Bearer <token>`.
  The token comes from `POST /auth/register` or `POST /auth/login`.
- **Success**: `{ "success": true, "data": ... }`
- **Error**: `{ "success": false, "message": "...", "code": "..." }`. `message` is English text for people (Postman,
  logs); `code` is a stable identifier the client translates into the user's language (see [Error codes](#error-codes)).
- **Ownership**: the user always comes from the token, never from the body. An item that belongs
  to another user is answered with 404, as if it did not exist.
- **All or nothing**: a write is one MongoDB transaction. Everything it changes is saved, or nothing.
- **Sending a request again**: every POST of a signed-in user can carry the header `Idempotency-Key`, 8 to 100 letters, digits,
  `-` or `_` (the app takes a new UUID for each thing it makes). When its answer got lost, the same request with the same key
  is not done a second time: it gets the first answer again, with the header `Idempotent-Replayed: true`. The answers are kept
  for 24 hours, but never one with a token or a code that opens an account. The same key for another address or body is refused
  (409 `IDEMPOTENCY_KEY_REUSED`). A new transaction can also carry a `clientId`, a UUID that stays with it for good: a device
  that was offline for days can send it again and gets the one that is there.
- **Two devices, one object**: every saved object has a `version` that counts its changes (left out in the examples below). A
  PATCH or PUT may name the one it was made from, `"version": 3`. When it was changed in the meantime, nothing is written: 409
  `VERSION_CONFLICT`, with the newest object in `data`. Without a `version` the last change wins.
- **Nothing new**: the answer to a GET of a signed-in user has an `ETag`. Send it back as `If-None-Match`: as long as this user
  has not written anything, and the day, the language and the server are the same, the answer is 304 without a body, and the
  database is not asked for the data. Nobody on the way may keep an answer (`Cache-Control: no-store`).
- **Finding a request again**: every answer has an `X-Request-Id`. The log of the server has one line per request with this id,
  the route, the status, the time and the number of MongoDB commands, without the address, the token or any data.
- **Month filter**: `month=YYYY-MM` covers Vietnam time (UTC+7), from the 1st at 00:00 +07:00
  to the 1st of the next month at 00:00 +07:00.
  Example `2026-10` → `2026-09-30T17:00:00.000Z` ≤ date < `2026-10-31T17:00:00.000Z`.
- **Dates** are ISO 8601 strings; the server stores them in UTC.
- **Limits** (per IP address of the visitor, counted in the memory of the server, so they start again after a restart;
  on Render the address is the `CF-Connecting-IP` header that Cloudflare writes, which a visitor cannot send himself;
  without it, the third address from the right of `X-Forwarded-For`, `trust proxy` = 3; IPv6 counts per /56 block):
  in 15 minutes 3,000 requests to `/api` (`/api/health` is free), 20 refused `POST /auth/login` (one that succeeds does not
  count), 60 `POST /auth/register`, 200 `POST /auth/demo`, 20 refused `POST /auth/reset-with-link` and 5 refused
  `POST /auth/reset-password` (these also per email). Everybody on one Wi-Fi has the same address, so a whole class
  has room. More gets 429 `RATE_LIMITED`. A JSON body can be at most 100 kB (300 kB for `POST /transactions/import`, 200 kB for `PATCH /users/me/avatar`); a bigger one gets 413 `PAYLOAD_TOO_LARGE`.
- **Input safety**: a body key that starts with `$` or contains `.`, or a query key that starts with `$` or contains `[`
  (for example `?month[$ne]=x`), gets 400 `INVALID_INPUT`. Besides that, every route turns each field into the type it
  expects (string, number, ObjectId) before it reaches the database; a query value sent twice (`?month=a&month=b`) is refused.
- **Security headers** (helmet) are on every answer, and answers are gzip-compressed when the client accepts it.
- **Updates** use PATCH: send only the fields you want to change (at least one). The exceptions are `PUT /recurring/:id` and
  `PUT /goals/:id`, which replace the whole rule or goal.

### Status codes

| Code | When |
|------|------|
| 200 | OK (read, update, delete) |
| 201 | Created |
| 304 | Nothing has changed since the `ETag` you sent |
| 400 | Invalid input (validation failed, unknown field value, bad format, body that is not valid JSON → `"Invalid JSON body"`) |
| 401 | Missing/invalid/expired token (also a token made before the password changed or "log out of all devices", or of a deleted account), wrong email or password at login |
| 403 | Signed in but not allowed: not an admin on `/api/admin/*` (`FORBIDDEN`), a disabled account at login (`ACCOUNT_DISABLED`), an admin trying to do something to themselves, to the owner or to another admin, somebody new while the site is closed (`REGISTRATION_CLOSED`) or full (`STORAGE_FULL`), or the demo account changing its password, avatar, logging out of all devices or deleting itself (`DEMO_READ_ONLY`) |
| 404 | Not found, belongs to another user, malformed `:id` in the URL, or unknown route (`"Route not found"`) |
| 409 | Duplicate (email, category name, budget of the same category and month, two transactions of one recurring rule on the same date) or conflict (category still has transactions or recurring rules, a system category, a debt opening with payments, a savings line that is changed in Transactions), a change made on an older version (`VERSION_CONFLICT`), an `Idempotency-Key` that was used for another request |
| 413 | JSON body bigger than 100 kB (300 kB for the CSV import, 200 kB for an avatar photo), or a photo bigger than 120 kB → `PAYLOAD_TOO_LARGE` |
| 429 | Too many requests from one IP address → `RATE_LIMITED` |
| 503 | `POST /auth/demo` when the demo account has not been seeded → `DEMO_UNAVAILABLE`; any route when the database cannot be reached or needs more than 10 seconds → `DATABASE_UNAVAILABLE`, with the header `Retry-After` |
| 500 | Server error (the answer never holds a stack trace; the details go to the server log) |

### Error codes

Every error has a `code`. A code never changes meaning, so the client can show its own translation of
`errors.<code>` (see `client/src/locales/*.json`); for a code it does not know it shows `message`.
All of them, each with its status, are in `server/src/core/errors.ts`; a wrong value without a code of its own gets
`VALIDATION_ERROR`. What the web server refuses before a route is asked (for example 415 for an unsupported charset) gets
`REQUEST_ERROR`. In production a database validation error answers 400 `VALIDATION_ERROR` with the fixed message `"Invalid input"` (the schema's own text, which names models and paths, is only shown outside production).

| Status | Codes |
|--------|-------|
| 400 | `VALIDATION_ERROR`, `INVALID_JSON`, `NAME_REQUIRED`, `NAME_TOO_LONG`, `EMAIL_INVALID`, `PASSWORD_REQUIRED`, `PASSWORD_TOO_SHORT`, `PASSWORD_TOO_LONG`, `CURRENT_PASSWORD_REQUIRED`, `NEW_PASSWORD_TOO_SHORT`, `PASSWORD_UNCHANGED`, `WRONG_PASSWORD`, `TYPE_INVALID`, `TYPE_LOCKED`, `COLOR_INVALID`, `ICON_INVALID`, `CATEGORY_REQUIRED`, `AMOUNT_INVALID`, `CURRENCY_INVALID`, `NOTE_TOO_LONG`, `DATE_INVALID`, `TAG_INVALID`, `TOO_MANY_TAGS`, `MONTH_INVALID`, `BUDGET_EXPENSE_ONLY`, `END_BEFORE_START`, `TARGET_INVALID`, `SCENE_INVALID`, `DEADLINE_IN_PAST`, `WITHDRAW_TOO_MUCH`, `DEPOSIT_IN_USE`, `IMPORT_TOO_MANY_ROWS`, `IMPORT_TYPE_INVALID`, `STATUS_INVALID`, `INVALID_INPUT`, `INVALID_AVATAR`, `INVALID_AVATAR_IMAGE`, `WALLET_TYPE_INVALID`, `WALLET_BALANCE_INVALID`, `TRANSFER_SAME_WALLET`, `CATEGORY_NOT_ALLOWED`, `IDEMPOTENCY_KEY_INVALID`, `DEBT_KIND_INVALID`, `DEBT_REQUIRED`, `DEBT_KIND_MISMATCH`, `PAYMENT_TOO_MUCH`, `PAYMENT_BEFORE_DEBT`, `DEBT_BELOW_PAID`, `DUE_BEFORE_DATE`, `SAVING_TOO_MUCH`, `RECOVERY_FAILED`, `RESET_LINK_INVALID`, `BACKUP_INVALID`, `BACKUP_TOO_NEW`, `PUSH_ADDRESS_INVALID` |
| 401 | `TOKEN_MISSING`, `TOKEN_INVALID`, `INVALID_CREDENTIALS` |
| 403 | `FORBIDDEN`, `ACCOUNT_DISABLED`, `CANNOT_DISABLE_SELF`, `CANNOT_DISABLE_ADMIN`, `CANNOT_CHANGE_SELF`, `ADMIN_PROTECTED`, `OWNER_ONLY`, `REGISTRATION_CLOSED`, `STORAGE_FULL`, `DEMO_READ_ONLY` |
| 404 | `USER_NOT_FOUND`, `ROUTE_NOT_FOUND`, `CATEGORY_NOT_FOUND`, `TRANSACTION_NOT_FOUND`, `BUDGET_NOT_FOUND`, `RULE_NOT_FOUND`, `GOAL_NOT_FOUND`, `CONTRIBUTION_NOT_FOUND`, `TEMPLATE_NOT_FOUND`, `NOTIFICATION_NOT_FOUND`, `WALLET_NOT_FOUND`, `TRANSFER_NOT_FOUND`, `DEBT_NOT_FOUND`, `DEVICE_NOT_FOUND` |
| 409 | `EMAIL_TAKEN`, `CATEGORY_EXISTS`, `CATEGORY_IN_USE`, `CATEGORY_HAS_RULES`, `CATEGORY_LOCKED`, `BUDGET_EXISTS`, `WALLET_EXISTS`, `WALLET_ARCHIVED`, `WALLET_IN_USE`, `WALLET_DEFAULT_LOCKED`, `DEBT_HAS_PAYMENTS`, `TRANSACTION_LOCKED`, `SAVINGS_IN_SELECTION`, `LOCKED_IN_SELECTION`, `DUPLICATE_VALUE`, `VERSION_CONFLICT`, `IDEMPOTENCY_KEY_REUSED` |
| 413 | `PAYLOAD_TOO_LARGE`, `BACKUP_TOO_BIG` |
| 429 | `RATE_LIMITED`, `ANNOUNCEMENT_LIMIT` |
| 500 | `INTERNAL_ERROR` |
| 503 | `DEMO_UNAVAILABLE`, `DATABASE_UNAVAILABLE` |
| other 4xx | `REQUEST_ERROR` |

Example: `{ "success": false, "message": "Email is already registered", "code": "EMAIL_TAKEN" }`.
The tables below list the `message` of each endpoint; the matching code is in the table above.

### Validation rules

| Field | Rule |
|-------|------|
| `name` (user) | string, trimmed, 1–50 chars |
| `email` | valid email, at most 254 characters, stored lowercase, unique |
| `password` (register) | string, 8–72 chars (72 = bcrypt limit) |
| `newPassword` (change password) | string, 8–72 chars, different from `currentPassword` |
| `name` (category) | string, trimmed, 1–30 chars, unique per user + type (case-insensitive) |
| `type` (category) | `"income"`, `"expense"` or `"debt"` (the hidden `"saving"` category is made by the app only) |
| `debtKind` (debt category) | required for a debt category, refused for any other: `"lend"`, `"borrow"`, `"collect"` or `"repay"` (`DEBT_KIND_INVALID`); cannot be changed |
| `language` (register) | optional, one of `en`, `vi`, `fr`, `de`, `es`, `zh-CN`, `ja`, `ko`: names the default categories and the Cash wallet. Left out: the `X-Language` header the app sends, else English |
| `color` | hex `#RRGGBB` |
| `icon` (category) | optional; an icon name from the app's icon set (e.g. `utensils`, `bus`, `receipt`, `banknote`; the full list is `server/src/modules/categories/categoryIcons.ts`) or, for older clients, exactly one emoji (e.g. `🍜`). `null` or `""` means no icon: the client then picks an icon from the name. Default categories get an icon name |
| `categoryId` | valid ObjectId of one of the user's categories |
| `amount` | JSON number, **whole VND from 1 to 999,999,999,999** (a string like `"45000"`, a decimal like `1000.5` or 13 digits are refused with `AMOUNT_INVALID`) |
| `currency` (transaction body) | 3 letters (ISO 4217); lower case is converted to upper case; default `"VND"` |
| `currency` (stats query) | 3 **uppercase** letters; lower case like `usd` is refused with 400; default `"VND"` |
| `note` | string, trimmed, max 200 chars, optional, default `""` |
| `tags` | array of up to 5 tags, optional, default `[]`. Each tag is trimmed, converted to lower case, 1–20 characters of `a-z 0-9 -`; duplicates are removed |
| `date` | ISO 8601 date, default: now. Its day must exist (`2026-02-30T10:00:00Z` is refused, not moved to 2 March) and its year must be 1970–2100 (`DATE_INVALID`) |
| `month` (query) | `YYYY-MM` |
| `page` (query of a paginated list) | whole number from 1 to 100,000 |
| `initialBalance` (wallet body) | whole VND from 0 to 999,999,999,999 (`WALLET_BALANCE_INVALID`) |
| `month` (budget body) | `YYYY-MM`, required; cannot be changed after the budget is created |
| `categoryId` (budget body) | valid ObjectId of one of the user's **expense** categories |
| `amount` (budget body) | the limit, whole VND from 1 to 999,999,999,999 |
| `frequency` (recurring body) | `"weekly"` or `"monthly"`, required |
| `startDate` (recurring body) | a day that exists, `YYYY-MM-DD` in Vietnam time, year 1970–2100, required |
| `name` (template) | string, trimmed, 1–40 chars |
| `ids` (bulk body) | array of 1–200 transaction ids (24-hex strings); duplicates are removed (in lower case); more than 200 → 400; one id that is not yours → 404 and nothing changes |
| `endDate` (recurring body) | a day that exists, `YYYY-MM-DD`, after `startDate`; optional, `null` or left out means no end |
| `kind` (debt body) | `"borrow"` or `"lend"`, required, cannot be changed (`DEBT_KIND_INVALID`) |
| `person` (debt body) | string, trimmed, 1–60 chars |
| `dueDate` (debt body) | optional day `YYYY-MM-DD`, not before the day of the debt (`DUE_BEFORE_DATE`); `null` or `""` means none |
| `debtId` (transaction body) | the debt a Trả nợ / Thu nợ payment pays back: required with a repay or collect category (`DEBT_REQUIRED`), refused with any other |
| `walletId` (contribution body) | optional, the wallet the money is set aside in or goes back to; default: the default wallet |

## Endpoint summary

| # | Method | Path | Auth | Description |
|---|--------|------|------|-------------|
| 1 | GET | `/api/health` | No | Server health check |
| 80 | GET | `/api/ready` | No | Is the database there too? |
| 71 | GET | `/api/` | No | Front page of the API: links to the docs, the health check and the code |
| 2 | POST | `/api/auth/register` | No | Create an account, returns a token |
| 3 | POST | `/api/auth/login` | No | Log in, returns a token |
| 4 | GET | `/api/auth/me` | Yes | Current user profile |
| 5 | GET | `/api/categories` | Yes | List my categories (`?type=`) |
| 6 | POST | `/api/categories` | Yes | Create a category |
| 7 | GET | `/api/categories/:id` | Yes | Get one category |
| 8 | PATCH | `/api/categories/:id` | Yes | Update name / color |
| 9 | DELETE | `/api/categories/:id` | Yes | Delete (409 if it has transactions or recurring rules) |
| 10 | GET | `/api/transactions` | Yes | List my transactions, paginated (`?month=&from=&to=&type=&categoryId=&walletId=&tag=&q=&sort=&page=&limit=&totals=`) |
| 11 | POST | `/api/transactions` | Yes | Create a transaction |
| 12 | GET | `/api/transactions/:id` | Yes | Get one transaction |
| 13 | PATCH | `/api/transactions/:id` | Yes | Update a transaction |
| 14 | DELETE | `/api/transactions/:id` | Yes | Delete a transaction |
| 15 | GET | `/api/stats/summary` | Yes | Month totals, expense per category, last 6 months (`?month=&currency=`) |
| 16 | GET | `/api/budgets` | Yes | List my budgets of a month with spent / remaining / percent / status (`?month=`) |
| 17 | POST | `/api/budgets` | Yes | Create a budget for an expense category and month |
| 18 | PATCH | `/api/budgets/:id` | Yes | Change the amount of a budget |
| 19 | DELETE | `/api/budgets/:id` | Yes | Delete a budget |
| 20 | POST | `/api/budgets/copy` | Yes | Copy my budgets from one month to another |
| 21 | GET | `/api/transactions/export` | Yes | Download my transactions as a CSV file, same filters as endpoint 10 without `page` / `limit` (max 5000 rows) |
| 22 | POST | `/api/transactions/import` | Yes | Import up to 500 rows read from a CSV file; valid rows are saved, bad rows are listed |
| 23 | GET | `/api/tags` | Yes | The tags I have used, with how many transactions carry each |
| 24 | GET | `/api/recurring` | Yes | List my recurring rules |
| 25 | POST | `/api/recurring` | Yes | Create a recurring rule |
| 26 | PUT | `/api/recurring/:id` | Yes | Replace a recurring rule |
| 27 | PATCH | `/api/recurring/:id/toggle` | Yes | Turn a rule on or off |
| 28 | DELETE | `/api/recurring/:id` | Yes | Delete a rule (its transactions are kept) |
| 29 | GET | `/api/goals` | Yes | List my savings goals with progress (no history) |
| 30 | POST | `/api/goals` | Yes | Create a goal |
| 31 | GET | `/api/goals/:id` | Yes | Get one goal with its contribution history |
| 32 | PUT | `/api/goals/:id` | Yes | Replace name, target, deadline, color and scene |
| 33 | DELETE | `/api/goals/:id` | Yes | Delete a goal and its history |
| 34 | POST | `/api/goals/:id/contributions` | Yes | Add money (amount > 0) or withdraw money (amount < 0) |
| 35 | DELETE | `/api/goals/:id/contributions/:contributionId` | Yes | Delete a contribution entered by mistake |
| 36 | GET | `/api/reports/monthly` | Yes | One month compared with the same days of the month before, top categories, daily expense, top tags (`?month=&currency=`) |
| 37 | GET | `/api/reports/yearly` | Yes | Income and expense of the 12 months of a year (`?year=&currency=`) |
| 38 | GET | `/api/insights` | Yes | Up to 6 rule-based tips about a month (`?month=&currency=`) |
| 39 | GET | `/api/templates` | Yes | List my transaction templates |
| 40 | POST | `/api/templates` | Yes | Create a template (name, category, amount, note) |
| 41 | GET | `/api/templates/:id` | Yes | Get one template |
| 42 | PATCH | `/api/templates/:id` | Yes | Update a template |
| 43 | DELETE | `/api/templates/:id` | Yes | Delete a template |
| 44 | POST | `/api/transactions/bulk-delete` | Yes | Delete up to 200 of my transactions at once |
| 45 | PATCH | `/api/transactions/bulk-category` | Yes | Move up to 200 of my transactions to another category |
| 46 | GET | `/api/notifications` | Yes | List my notifications, newest first (`?unread=&page=&limit=`) |
| 47 | GET | `/api/notifications/unread-count` | Yes | How many notifications I have not read |
| 48 | PATCH | `/api/notifications/read-all` | Yes | Mark all my notifications as read |
| 49 | PATCH | `/api/notifications/:id/read` | Yes | Mark one notification as read |
| 50 | DELETE | `/api/notifications/:id` | Yes | Delete a notification |
| 51 | PATCH | `/api/users/me/preferences` | Yes | Change theme, light of the scenes, first day of the week, language and the notification switches |
| 52 | PATCH | `/api/users/me` | Yes | Change my name |
| 53 | PATCH | `/api/users/me/password` | Yes | Change my password (logs out the other devices, returns a new token) |
| 54 | POST | `/api/auth/logout-all` | Yes | Log out of all devices (returns a new token for this one) |
| 55 | GET | `/api/users/me/export` | Yes | Download all my data as JSON |
| 56 | DELETE | `/api/users/me` | Yes | Delete my account and all my data (password needed) |
| 57 | GET | `/api/admin/stats` | Admin | Totals and the last 30 days: users, active users, transactions |
| 58 | GET | `/api/admin/users` | Admin | List the accounts with their number of transactions (`?q=&page=&limit=`) |
| 59 | PATCH | `/api/admin/users/:id/status` | Admin | Disable or enable an account |
| 60 | POST | `/api/auth/demo` | No | Sign in to the shared demo account (the "Try the demo" button) |
| 61 | PATCH | `/api/users/me/avatar` | Yes | Choose a ready-made avatar or upload my own photo |
| 62 | DELETE | `/api/users/me/avatar` | Yes | Remove my avatar (the app shows the first letter of my name again) |
| 63 | GET | `/api/wallets` | Yes | List my wallets with their balances (every account starts with the default Cash wallet) |
| 64 | POST | `/api/wallets` | Yes | Create a wallet |
| 65 | GET | `/api/wallets/:id` | Yes | Get one of my wallets with its balance |
| 66 | PATCH | `/api/wallets/:id` | Yes | Update a wallet, or archive it and bring it back |
| 67 | DELETE | `/api/wallets/:id` | Yes | Delete a wallet without a history |
| 68 | GET | `/api/transfers` | Yes | List my transfers, newest first, one page (`?walletId=&page=&limit=`) |
| 69 | POST | `/api/transfers` | Yes | Move money between two of my wallets |
| 70 | DELETE | `/api/transfers/:id` | Yes | Delete a transfer (the money goes back) |
| 72 | GET | `/api/debts` | Yes | List my debts with what is left of each (`?status=&kind=`) |
| 73 | POST | `/api/debts` | Yes | Borrow money from someone or lend money to someone (a new debt and its first transaction) |
| 74 | GET | `/api/debts/:id` | Yes | Get one debt with its history |
| 75 | PATCH | `/api/debts/:id` | Yes | Change a debt (who, how much, wallet, day, due date, note) |
| 76 | DELETE | `/api/debts/:id` | Yes | Delete a debt and every transaction of it |
| 77 | GET | `/api/stats/daily` | Yes | The expense of every day of a month, spent and set aside (`?month=&currency=`) |
| 78 | GET | `/api/dashboard` | Yes | Everything the Dashboard shows of a month (`?month=`) |
| 81 | POST | `/api/auth/reset-password` | No | Choose a new password with the recovery code |
| 82 | POST | `/api/auth/reset-with-link` | No | Choose a new password with a link from an admin |
| 83 | POST | `/api/users/me/recovery-code` | Yes | Make a new recovery code (password needed) |
| 84 | POST | `/api/users/me/import` | Yes | Bring a copy of my data back in: look first, then merge or replace |
| 85 | GET | `/api/admin/site` | Admin | Settings of the site and room in the database |
| 86 | PATCH | `/api/admin/site` | Admin | Let new people in, or not |
| 87 | POST | `/api/admin/announcements` | Admin | Send a message to everybody (at most 3 a day) |
| 88 | POST | `/api/admin/demo` | Admin | Make the demo account as it was at first |
| 89 | GET | `/api/admin/log` | Admin | What the admins did (`?page=&limit=`) |
| 90 | POST | `/api/admin/users/:id/logout` | Admin | Log somebody out of every device |
| 91 | POST | `/api/admin/users/:id/reset-link` | Admin | Make a link for a new password (password of the admin needed) |
| 92 | PATCH | `/api/admin/users/:id/role` | Owner | Make somebody an admin, or take the role away (password needed) |
| 93 | DELETE | `/api/admin/users/:id` | Admin | Delete an account with everything in it (password needed) |
| 94 | GET | `/api/push/key` | Yes | The public key a browser needs to say yes to the messages of the server |
| 95 | PUT | `/api/push/devices` | Yes | Send my notifications to this device, also while the app is closed |
| 96 | DELETE | `/api/push/devices/:id` | Yes | Send nothing more to this device |
| 97 | POST | `/api/push/devices/:id/test` | Yes | Send a message to this device to try it out |
| 79 | GET | `/api/lookups` | Yes | Several of my lists that fill the choices of a form (`?lists=categories,wallets,templates,tags`), also with the numbers of a month (`summary`) |

Every protected route (Auth = Yes) can also return **401** (`"Not authorized, token missing"` /
`"Not authorized, invalid token"`) and every route can return **500** (`"Internal server error"`).
These are not repeated below.

---

## Health

### 1. GET /api/health
Auth: no.

**200**
```json
{ "success": true, "data": { "version": "1ca2479a1b2c3d4e5f60718293a4b5c6d7e8f901" } }
```
`version` is the Git commit Render deployed (`RENDER_GIT_COMMIT`), or the time the server started when it runs
elsewhere. The live smoke workflow waits until it shows the commit that was just merged. Never rate-limited.

### 80. GET /api/ready
Auth: no. `/health` says that the server runs, `/ready` that it can work: it asks the database.

**200**
```json
{ "success": true, "data": { "database": "ready" } }
```
**Errors**: 503 `DATABASE_UNAVAILABLE` with `Retry-After: 5`.

### 71. GET /api/
Auth: no. Also answers at `/api` without the slash. What a browser shows at the base URL.

**200**
```json
{
  "success": true,
  "data": {
    "name": "Ledgerling API",
    "description": "REST API of Ledgerling, a personal expense tracker",
    "version": "c9110dee8ef5f0777cfb26b4ead729dbefc54437",
    "docs": "https://ledgerling-api.onrender.com/api-docs",
    "health": "https://ledgerling-api.onrender.com/api/health",
    "app": "https://ledgerling-ten.vercel.app",
    "repository": "https://github.com/minhtriqn05/ledgerling"
  }
}
```
`docs` and `health` are built from the address of the request; `app` is the first address of `CLIENT_URL` (`null` when
it is empty). Counted by the rate limit of `/api` like every route except `/health`.

The bare server address (`GET /`, outside `/api`) answers 302 to `/api-docs/`, so opening
https://ledgerling-api.onrender.com shows Swagger UI.

---

## Auth

### 2. POST /api/auth/register
Auth: no.

**Body**
```json
{ "name": "Minh Tri", "email": "tri@example.com", "password": "secret123" }
```

**201**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "_id": "6720a1b2c3d4e5f601234567",
      "name": "Minh Tri",
      "email": "tri@example.com",
      "hasRecoveryCode": true,
      "createdAt": "2026-10-27T03:00:00.000Z",
      "updatedAt": "2026-10-27T03:00:00.000Z"
    },
    "recoveryCode": "7KQM-X2RT-9BHW-C4NE"
  },
  "meta": { "unreadNotifications": 0, "hasTransactions": false }
}
```
`passwordHash` is never returned. `recoveryCode` opens the account when its password is forgotten (endpoint 81); only this
answer shows it, the server keeps its hash. `meta` is what the app shows before anything else is loaded: the number on the bell, and
whether the Dashboard opens with its charts or with the first steps of an account without a single transaction.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Name is required"`, `"Name must be at most 50 characters"`, `"Email is invalid"`, `"Password must be at least 8 characters"`, `"Password must be at most 72 characters"` |
| 403 | `"New accounts are not accepted at the moment"` (`REGISTRATION_CLOSED`: an admin closed the site), `"There is no room for new accounts at the moment"` (`STORAGE_FULL`: the database is 80% full) |
| 409 | `"Email is already registered"` |

A new account also gets its Cash wallet and 19 default categories: 9 for expenses (Food, Clothing, Weddings & funerals,
Health, Home, Entertainment, Self-improvement, Bank, Other), 6 for income (Salary, Bonus, Gifts, Interest, Savings
interest, Other Income) and 4 for debts (Borrow, Lend, Repay debt, Collect debt), plus the hidden category of the savings
lines. All of them are named in the language of the app (`language` in the body, else the `X-Language` header, else English).

### 3. POST /api/auth/login
Auth: no.

**Body**
```json
{ "email": "tri@example.com", "password": "secret123" }
```

**200** – same shape as register, for example with `"meta": { "unreadNotifications": 2, "hasTransactions": true }`.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Email is invalid"`, `"Password is required"` |
| 401 | `"Invalid email or password"` (same message for unknown email and wrong password) |
| 403 | `"Account disabled"` (`ACCOUNT_DISABLED`): the password is right but an admin disabled the account. The password is checked first, so someone who does not know it cannot find out that an account is disabled |

### 81. POST /api/auth/reset-password
Auth: no. For somebody who has forgotten the password and kept the recovery code.

**Body**
```json
{ "email": "tri@example.com", "code": "7KQM-X2RT-9BHW-C4NE", "newPassword": "a-better-secret" }
```
The code is read in capitals or small letters, with or without dashes and spaces.

**200** – same shape as register: the token of this device, and the next `recoveryCode`, because the one that was used is gone.
Every other device is logged out.

**Errors**

| Code | message |
|------|---------|
| 400 | `"The email or the recovery code is wrong"` (`RECOVERY_FAILED`): the same answer, after the same time, for an unknown email, an account that never made a code and a wrong code; `"Email is invalid"`, `"Password must be at least 8 characters"`, `"Password must be at most 72 characters"` |
| 403 | `"Account disabled"` (only with the right code) |
| 429 | After 5 wrong tries in 15 minutes, for one email or from one address |

### 82. POST /api/auth/reset-with-link
Auth: no. The app has the address `/reset-password#token`: what stands behind the `#` never reaches a server on the way.

**Body** `{ "token": "Vq3k...", "newPassword": "a-better-secret" }`

**200** – as endpoint 81. The owner of the account finds a notification (`password_reset`) that a link of an admin was used.

**Errors**: 400 `"This link has expired or was already used"` (`RESET_LINK_INVALID`: it works once and for 30 minutes, and a newer
link takes its place), or a password that is too short or too long; 403 `"Account disabled"`.

### 60. POST /api/auth/demo
Auth: no. No body. Signs in to the shared demo account (`demo@example.com`) without a password: this is the "Try the demo" button of the
landing page. The account is made by `cd server && npm run seed` (see below). 200 requests per 15 minutes and address.

**200** – same shape as login: `data` is `{ "token": "...", "user": { ..., "isDemo": true } }`, with `meta`.

**Errors**

| Code | message |
|------|---------|
| 429 | `RATE_LIMITED` |
| 503 | `"Demo account is not available"` (`DEMO_UNAVAILABLE`): the account has not been seeded on this server (or an admin disabled it) |

The demo account is full of sample data (22 categories with icons, 25-40 transactions a month over the current month and the three before,
counted back from the day of the seed and never in the future; budgets of the current month with Food over 100% and two over 80%;
four recurring rules (Salary, Rent and Spotify monthly, tutoring weekly) that make their own transactions; three savings goals at
different stages, three debts (one of them settled), three wallets with transfers, three templates, tags and a few notifications).
Its visitors share it, so each keeps the theme, the light and the language of their own device: `PATCH /users/me/preferences` (51) does
not save these three for it, and the server writes in the language of `X-Language`.
Everything else works as for any user, except three actions
that would lock out the next visitor or destroy the account. They answer **403** `"Not available in the demo account"` (`DEMO_READ_ONLY`):
`PATCH /users/me/password` (53), `POST /auth/logout-all` (54), `DELETE /users/me` (56), and `PATCH` / `DELETE /users/me/avatar` (61, 62): the demo account keeps one fixed avatar (`panda`).

**Seed**: `cd server && npm run seed` connects to `MONGODB_URI` and the password of the account comes from `DEMO_PASSWORD` in `server/.env`.
It deletes and makes again only the documents of the demo user (the user document stays), so it is safe to run twice; run it again any time to
move the sample dates up to today. **"Try the demo" answers 503 until this has been run against the database the server uses** (on Render: the one in its `MONGODB_URI`); the server also writes a warning to its log at start-up when the demo user is missing. Playwright's API (`npm run start:e2e`) seeds the same data in its in-memory database.

### 4. GET /api/auth/me
The user has `avatar` (`{ type, value }`) when it has one, see endpoint 61.

Auth: yes. No body.

**200**
```json
{
  "success": true,
  "data": {
    "_id": "6720a1b2c3d4e5f601234567",
    "name": "Minh Tri",
    "email": "tri@example.com",
    "role": "user",
    "status": "active",
    "preferences": {
      "theme": "system",
      "daylight": "hour",
      "weekStartsOn": "monday",
      "notifications": { "budget": true, "goals": true, "recurring": true, "weekly": true }
    },
    "createdAt": "2026-10-27T03:00:00.000Z",
    "updatedAt": "2026-10-27T03:00:00.000Z"
  },
  "meta": { "unreadNotifications": 2 }
}
```
`meta.unreadNotifications` is the number on the bell, the same as endpoint 47, so the app does not have to ask for it.

**Errors**: 401 also if the user in the token no longer exists or the account is disabled.

`role` is `"user"` or `"admin"`; the app shows the Admin page only to an admin. Every user object (register, login, `me`) carries `role`, `status` and `isDemo`.
`isDemo` is `true` only for the shared demo account (`demo@example.com`); the app then hides the Password, Sessions and Danger zone settings.

`preferences.language` is only there after the user picked a language. The token version (`tokenVersion`) never leaves the server.

Logout of this device: no endpoint, the client deletes the token from localStorage. To end the session on every device, use
`POST /auth/logout-all` (endpoint 54).

### How a token stops working
The token holds `sub` (user id) and `tv` (token version). On every protected request `requireAuth` checks the signature,
reads the user and compares `tv` with `User.tokenVersion`. A different version, or a user that no longer exists, is a
**401** `TOKEN_INVALID`. Changing the password and `logout-all` raise the version by 1, so every older token is refused at once.
A token made before this field existed has no `tv` and counts as version 0.

The server remembers who a token belongs to for at most 60 seconds, so a page that sends several requests reads the user once.
Every change of the account empties that memory (hooks in `server/src/modules/users/User.ts`), so all of the above still works at once.

---

## Categories

Three groups: `income`, `expense` and `debt`. A debt category works as one of four kinds (`debtKind`), which says how its money
moves: `borrow` (Đi vay) and `collect` (Thu nợ) bring money into the wallet, `lend` (Cho vay) and `repay` (Trả nợ) take it out
(see [Debts](#debts)). Every account starts with these defaults, named in the language it was made in (Vietnamese here):

- Expense: Ăn uống, Trang phục, Hiếu hỉ, Sức khoẻ, Nhà cửa, Hưởng thụ, Phát triển bản thân, Ngân hàng, Khác
- Income: Lương, Thưởng, Được tặng, Tiền lãi, Lãi tiết kiệm, Khác
- Debt: Cho vay, Đi vay, Thu nợ, Trả nợ: `system` categories, which can be renamed but never deleted (409 `CATEGORY_LOCKED`)

An account made before this list existed gets the defaults it does not have yet, on the first request that says its
language: the language saved on the account, or the `X-Language` header the app sends (`requireAuth`). Its older
categories stay, with their transactions. There is also one hidden category of type `saving` per account: it only
labels the savings lines (see [Goals](#goals)) and is never listed or accepted by the routes that take a category id.

Category object:
```json
{
  "_id": "6720b1b2c3d4e5f601234568",
  "name": "Food",
  "type": "expense",
  "debtKind": null,
  "system": false,
  "color": "#FF7043",
  "createdAt": "2026-10-27T03:05:00.000Z",
  "updatedAt": "2026-10-27T03:05:00.000Z"
}
```
(`userId` is not returned.)

### 5. GET /api/categories
Auth: yes.

**Query**: `type` (optional) = `income` | `expense` | `debt`. Sorted by `type`, then `name`. The hidden savings category is never in the list.

**200**
```json
{ "success": true, "data": [ { "_id": "...", "name": "Food", "type": "expense", "color": "#FF7043", "icon": "utensils", "createdAt": "...", "updatedAt": "..." } ] }
```

**Errors**: 400 `"Type must be income, expense or debt"`.

### 6. POST /api/categories
Auth: yes.

**Body**
```json
{ "name": "Food", "type": "expense", "color": "#FF7043", "icon": "utensils" }
```
`icon` is optional: an icon name or one emoji. A debt category also needs `debtKind`:
```json
{ "name": "Vay ngân hàng", "type": "debt", "debtKind": "borrow", "color": "#4A9FE3" }
```
`system` is never read from the body.

**201** – `data` is the new category object.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Name is required"`, `"Name must be at most 30 characters"`, `"Type must be income, expense or debt"`, `"A debt category works as one of lend, borrow, collect, repay"`, `"Only a debt category has a debt kind"`, `"Color must be a hex code like #FF7043"`, `"Icon must be an icon name or a single emoji"` |
| 409 | `"Category already exists"` (same name + type for this user, case-insensitive) |

### 7. GET /api/categories/:id
Auth: yes.

**200** – `data` is the category object.

**Errors**: 404 `"Category not found"`.

### 8. PATCH /api/categories/:id
Auth: yes.

**Body** (at least one field)
```json
{ "name": "Eating out", "color": "#E53935", "icon": "pizza" }
```
`icon: null` (or `""`) removes the icon.
`type` and `debtKind` cannot be changed (they are copied into every transaction of this category). A system debt category can be renamed.

**200** – `data` is the updated category object.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Nothing to update"`, `"Type cannot be changed"` (any `type` in the body, even the same value), `"Name is required"`, `"Name must be at most 30 characters"`, `"Color must be a hex code like #FF7043"`, `"Icon must be an icon name or a single emoji"` |
| 404 | `"Category not found"` |
| 409 | `"Category already exists"` |

### 9. DELETE /api/categories/:id
Auth: yes.

**200**
```json
{ "success": true, "data": { "_id": "6720b1b2c3d4e5f601234568" } }
```

**Errors**

| Code | message |
|------|---------|
| 404 | `"Category not found"` |
| 409 | `"This category is needed by the app and cannot be deleted"` (a system category: Cho vay, Đi vay, Thu nợ, Trả nợ) |
| 409 | `"Category still has transactions"` |
| 409 | `"Category still has recurring rules"` (also when the rule is turned off) |

When the delete succeeds, the budgets of the category (every month) and its transaction templates are deleted with it.

---

## Transactions

Transaction object (category and wallet populated for display):
```json
{
  "_id": "6720c1b2c3d4e5f601234569",
  "category": { "_id": "6720b1b2c3d4e5f601234568", "name": "Food", "color": "#FF7043" },
  "wallet": { "_id": "6720f1b2c3d4e5f601234601", "name": "Cash", "type": "cash", "color": "#3DB383", "archived": false },
  "type": "expense",
  "amount": 45000,
  "currency": "VND",
  "note": "Lunch",
  "tags": ["work"],
  "date": "2026-10-27T05:30:00.000Z",
  "createdAt": "2026-10-27T05:31:00.000Z",
  "updatedAt": "2026-10-27T05:31:00.000Z"
}
```
(Stored as `categoryId` and `walletId` in MongoDB, returned as `category` and `wallet` via `populate`.)

Every new transaction is stored with a `walletId`. A transaction saved before wallets existed has none: it counts in the
default Cash wallet, the answers show that wallet, and the document is not changed.

Two more kinds of transaction exist next to income and expense:
- A **debt transaction** (`type: "debt"`, with `debtKind` and `debt: { _id, person, kind, dueDate }`): the opening of a debt
  (borrow / lend, made by `POST /debts`) or a payment of it (repay / collect, made here). It moves money in its wallet but
  is in **no** income or expense total, budget, report or insight. The app shows it with the label "Vay nợ".
- A **savings line** (`type: "expense"`, with `goal: { _id, name, color }`, in the hidden savings category): made by
  `POST /goals/:id/contributions`, with the note "Tiết kiệm 2.000.000đ cho Macbook" (in the user's language). It counts in
  the expenses of its month but stays in its wallet. Its amount is negative when money was taken back. It cannot be
  edited here (409 `TRANSACTION_LOCKED`); deleting it takes its contribution back from the goal.

### 10. GET /api/transactions
Auth: yes.

**Query** (all optional)

| Param | Example | Note |
|-------|---------|------|
| `month` | `2026-10` | `YYYY-MM`, Vietnam time. Used when neither `from` nor `to` is sent; default: current month |
| `from` | `2026-10-01` | `YYYY-MM-DD`, first day included, from 00:00 +07:00 |
| `to` | `2026-10-31` | `YYYY-MM-DD`, last day included (until 00:00 +07:00 of the next day) |
| `type` | `expense` | `income` \| `expense` \| `debt` |
| `kind` | `saving` | `expense` \| `income` \| `saving` \| `debt`: like `type`, but the savings lines are a kind of their own and no expenses |
| `categoryId` | `6720b1b2...` | only transactions of this category. Another user's category: 404 `CATEGORY_NOT_FOUND` |
| `walletId` | `6720f1b2...` | only transactions of this wallet; the default wallet also has the ones saved before wallets existed. Another user's wallet: 404 `WALLET_NOT_FOUND` |
| `tag` | `work` | only transactions that have this tag; one tag, upper case is converted to lower case |
| `q` | `lunch` | search in the note, the tags, the names of the category and the wallet, and the digits of the amount; ignores upper / lower case and accents; trimmed, empty is ignored, max 100 characters |
| `sort` | `-amount` | `date`, `-date` (default), `amount`, `-amount` (`-` = descending) |
| `page` | `2` | whole number ≥ 1, default `1` |
| `limit` | `20` | whole number 1–100, default `20` |
| `totals` | `true` | adds `meta.totals`, the numbers of the whole month whatever the other filters are; not with `from` / `to` (400) |
| `days` | `true` | adds `meta.days`: for each day of this page, what came in minus what went out, and what was spent |

- `month` cannot be sent together with `from` / `to` (400). `from` alone has no end, `to` alone has no start.
- All the filters are combined (AND).
- `q` is matched as plain text: `(` or `.` are not regex syntax. Accents are ignored: `an` finds `ăn`.
- Ties keep a fixed order so pages never overlap: `-date` = date, createdAt, `_id` descending (the old order);
  `date` = the same ascending; `amount` / `-amount` = amount, then date and `_id` descending.
- `meta.totalPages` = `Math.ceil(total / limit)`, `0` when nothing matches. A page after the last one returns `data: []`.

**200** – `data` is one page (still an array), `meta` describes the pages
```json
{
  "success": true,
  "data": [ { "_id": "...", "category": { "_id": "...", "name": "Food", "color": "#FF7043" }, "type": "expense", "amount": 45000, "currency": "VND", "note": "Lunch", "date": "...", "createdAt": "...", "updatedAt": "..." } ],
  "meta": { "page": 1, "limit": 20, "total": 47, "totalPages": 3 }
}
```
With `totals=true`, `meta` also has `"totals": { "month": "2026-10", "totalIncome": 21500000, "totalExpense": 13600000,
"actualExpense": 11600000, "savingExpense": 2000000, "balance": 7900000 }`: the same numbers as endpoint 15.
With `days=true` it has `"days": [ { "day": "2026-10-25", "net": -45000, "spent": 45000 } ]`, newest first. A sum covers the whole day under the
same filters, also when the day goes on on the next page.

**Errors** (400)
- `"Use either month or from/to, not both"`, `"Month must be in YYYY-MM format"`, `"Totals are for a month, not for from/to"`
- `"From must be a date in YYYY-MM-DD format"`, `"To must be a date in YYYY-MM-DD format"` (also for days that do not exist like `2026-02-30`), `"From must be before or equal to to"`
- `"Type must be income, expense or debt"`, `"Category id is invalid"`
- `"Each tag must be 1-20 letters, digits or hyphens"` (bad `tag`, e.g. `work!` or an empty `?tag=`)
- `"Search must be a string"` (e.g. `?q=a&q=b`), `"Search must be at most 100 characters"`
- `"Sort must be one of date, -date, amount, -amount"`
- `"Page must be a whole number from 1"`, `"Limit must be a whole number from 1 to 100"`

### 11. POST /api/transactions
Auth: yes.

**Body**
```json
{
  "categoryId": "6720b1b2c3d4e5f601234568",
  "amount": 45000,
  "currency": "VND",
  "note": "Lunch",
  "tags": ["work", "team-lunch"],
  "date": "2026-10-27T12:30:00+07:00"
}
```
Required: `categoryId`, `amount`. `type` is not sent: the server copies it from the category.

**A debt payment** (Trả nợ in the expenses, Thu nợ in the income): a category with `debtKind` `repay` or `collect` and the
`debtId` it pays back. Trả nợ pays a debt the user borrowed, Thu nợ one the user lent (`DEBT_KIND_MISMATCH`), and the
amount cannot be more than what is left (`PAYMENT_TOO_MUCH`), nor the date before the day of the debt
(`PAYMENT_BEFORE_DEBT`); interest is a transaction of its own (Ngân hàng / Tiền lãi). A debt can be paid back in several
payments; it is settled once nothing remains.
```json
{ "categoryId": "6720b1b2c3d4e5f601234577", "debtId": "6720f1b2c3d4e5f601234801", "amount": 2000000, "walletId": "6720f1b2c3d4e5f601234601" }
```
A borrow or lend category is refused here (`CATEGORY_NOT_ALLOWED`, a new debt is made with `POST /debts`), and so is the
savings category.

**201** – `data` is the new transaction object.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Category id is invalid"`, `"Debt id is invalid"`, `"Amount must be greater than 0"`, `"Currency must be a 3-letter ISO code"`, `"A debt is always in VND"`, `"Note must be a string"`, `"Note must be at most 200 characters"`, `"Date is invalid, use ISO 8601 like 2026-10-27T12:30:00+07:00"`, `"Tags must be an array"`, `"Each tag must be 1-20 letters, digits or hyphens"`, `"A transaction can have at most 5 tags"` |
| 400 | `"Choose the debt this payment is for"`, `"This category cannot pay back this debt"`, `"The amount is more than what is left of this debt"`, `"A payment cannot be dated before the day of its debt"`, `"A new loan or debt is created in Debts"`, `"Money is set aside on the Savings page"`, `"Only a debt payment can name a debt"` |
| 404 | `"Category not found"`, `"Debt not found"` |

`walletId` is optional: one of your wallets (not an archived one, 409 `WALLET_ARCHIVED`; another user's: 404 `WALLET_NOT_FOUND`). Left out, the transaction goes to the default Cash wallet, so every new transaction has a wallet.

### 12. GET /api/transactions/:id
Auth: yes.

**200** – `data` is the transaction object.

**Errors**: 404 `"Transaction not found"`.

### 13. PATCH /api/transactions/:id
Auth: yes.

**Body** (at least one of `categoryId`, `amount`, `currency`, `note`, `tags`, `date`)
```json
{ "amount": 50000, "note": "Lunch with friends" }
```
If `categoryId` changes, `type` is copied again from the new category.
`tags` replaces all the tags of the transaction; `[]` removes them.
A debt transaction keeps its debt kind: its category can only change to another debt category of the same kind. A
payment can move to another debt (`debtId`) and change its amount, never past what is left; the opening of a debt
cannot go below what was already paid (`DEBT_BELOW_PAID`). Neither date can put a payment before the day of its debt
(`PAYMENT_BEFORE_DEBT`). An income or expense cannot become a debt or a savings line.

**200** – `data` is the updated transaction object.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Nothing to update"` + same validation messages as create, `"This category cannot be used for this transaction"`, `"The amount cannot be less than what was already paid"`, `"The due date cannot be before the day of the debt"`, `"The amount is more than what is left of this debt"`, `"A payment cannot be dated before the day of its debt"` |
| 404 | `"Transaction not found"`, `"Category not found"`, `"Debt not found"` |
| 409 | `"Duplicate value"` (the new date is already used by another transaction of the same recurring rule), `"A savings line cannot be edited. Delete it and add it again"` (`TRANSACTION_LOCKED`) |

`walletId` moves the transaction to another of your wallets (not an archived one). Keeping an archived wallet is fine.

### 14. DELETE /api/transactions/:id
Auth: yes. Deleting a savings line takes its contribution back from the goal (the rules of endpoint 35). The opening
transaction of a debt is deleted together with its debt, only when the debt has no payments left.

**200**
```json
{ "success": true, "data": { "_id": "6720c1b2c3d4e5f601234569" } }
```

**Errors**: 404 `"Transaction not found"`; 400 `DEPOSIT_IN_USE`, `SAVING_TOO_MUCH` (a savings line); 409 `"Delete the payments of this debt first, or delete the whole debt in Debts"` (`DEBT_HAS_PAYMENTS`).

### 21. GET /api/transactions/export
Auth: yes. Declared **before** `/api/transactions/:id`, so `export` is never read as an id.

**Query**: the same filters as endpoint 10 (`month`, `from`, `to`, `type`, `categoryId`, `walletId`, `tag`, `q`, `sort`), with the same rules.
`page` and `limit` are ignored (even if invalid). At most **5000 rows**; if more match, only the first 5000 of the chosen sort are in the file.

**200** – a file, not JSON
- `Content-Type: text/csv; charset=utf-8`
- `Content-Disposition: attachment; filename="ledgerling-2026-10.csv"` – `ledgerling-YYYY-MM.csv` for a month (default: current month),
  `ledgerling-FROM_TO.csv` for a date range (`start` / `end` when one side is missing)
- Columns: `Date` (Vietnam time, `YYYY-MM-DD HH:mm`), `Type`, `Category`, `Amount`, `Currency`, `Note`, `Tags` (the tags of the transaction joined with `;`, empty when none)
- Starts with a UTF-8 BOM; lines end with CRLF
- A cell with a comma, a double quote or a line break is wrapped in `"` (each `"` inside is doubled)
- A text that starts with `=`, `+`, `-`, `@` (or a tab / carriage return) gets a `'` in front, so a spreadsheet does not run it as a formula (CSV injection). The amount is a number and stays one, also below 0 (savings taken back)

```
Date,Type,Category,Amount,Currency,Note,Tags
2026-10-27 12:30,expense,Food,45000,VND,Lunch,work
2026-10-27 18:30,expense,Food,85000,VND,"Dinner, with team",work;trip
```

**Errors** (400): the same as endpoint 10 for the filters (nothing for `page` / `limit`). The error body is JSON as usual.

### 22. POST /api/transactions/import
Auth: yes. Declared **before** `/api/transactions/:id`.

The browser reads the CSV file (papaparse) and sends its rows as JSON, so the file itself is never uploaded.
Every row is checked like a new transaction (endpoint 11); the category is found by **name and type** among the
user's categories, ignoring upper / lower case. A category that does not exist (or has the other type) is an error for
that row: an import never creates categories. Only the valid rows are saved.

**Body** – `rows`: 1 to 500 items
```json
{
  "rows": [
    { "date": "2026-10-27 12:30", "type": "expense", "category": "Food", "amount": 45000, "currency": "VND", "note": "Lunch", "tags": ["work"] },
    { "date": "2026-10-28", "type": "expense", "category": "Unknown", "amount": 10000 }
  ]
}
```

| Field of a row | Rule |
|----------------|------|
| `type` | required, `income` or `expense` |
| `category` | required, the name of one of the user's categories of this `type` |
| `amount` | required, whole VND from 1 to 999,999,999,999 |
| `date` | `YYYY-MM-DD HH:mm` or `YYYY-MM-DD` (Vietnam time, the export format; a day alone is 00:00), or ISO 8601 with an offset; empty = now |
| `currency`, `note`, `tags` | as in endpoint 11; empty = the default (`VND`, `""`, `[]`) |

An empty value (`""` or `null`) counts as missing. `userId` and any other field in a row are ignored.

**200** – also when some rows are refused (a partial import is not an error). `errors[].row` is the position of the row in `rows` (1 = the first row).
```json
{
  "success": true,
  "data": {
    "imported": 1,
    "failed": 1,
    "errors": [ { "row": 2, "message": "Category \"Unknown\" (expense) not found",
                  "code": "IMPORT_CATEGORY_NOT_FOUND", "params": { "name": "Unknown", "type": "expense" } } ]
  }
}
```

**Errors**

| Code | message |
|------|---------|
| 400 | `"Rows must be a non-empty array"`, `"You can import at most 500 rows at a time"` |

Row messages (in `errors`): the validation messages of endpoint 11 (`"Amount must be greater than 0"`, tags messages...),
`"Type must be income or expense"`, `"Category is required"`, `"Date is invalid, use YYYY-MM-DD HH:mm or ISO 8601"`,
`"Row must be an object"` and `"Category \"X\" (expense) not found"`.
Every row error also has a `code` (the codes of the table above, plus `IMPORT_CATEGORY_NOT_FOUND` with `params: { name, type }`).
Sending the same rows twice saves them twice (no duplicate check). The JSON body limit is 300 kB.

### 23. GET /api/tags
Auth: yes. Used for the tag suggestions in the transaction form.

**200** – the tags the user has used (on all transactions, any month), most used first, then A to Z. `[]` when none.
```json
{ "success": true, "data": [ { "tag": "work", "count": 12 }, { "tag": "trip", "count": 3 } ] }
```

---

## Stats

### 15. GET /api/stats/summary
Auth: yes. Data for the dashboard cards and charts, computed with MongoDB aggregation.

**Query** (all optional)

| Param | Default | Note |
|-------|---------|------|
| `month` | current month (Vietnam time) | `YYYY-MM` |
| `currency` | `VND` | 3 uppercase letters; only transactions in this currency are summed |

**200**
```json
{
  "success": true,
  "data": {
    "month": "2026-10",
    "currency": "VND",
    "totalIncome": 21500000,
    "totalExpense": 13600000,
    "actualExpense": 11600000,
    "savingExpense": 2000000,
    "balance": 7900000,
    "expenseByCategory": [
      { "categoryId": "6720b1b2c3d4e5f601234568", "name": "Ăn uống", "color": "#F07D62", "icon": "utensils", "type": "expense", "total": 4800000, "previousTotal": 4100000 },
      { "categoryId": "6720b1b2c3d4e5f601234571", "name": "Nhà cửa", "color": "#5D7FD8", "icon": "house", "type": "expense", "total": 3200000, "previousTotal": 3200000 },
      { "categoryId": "6720b1b2c3d4e5f601234572", "name": "Trang phục", "color": "#7D8CE8", "icon": "shirt", "type": "expense", "total": 2300000, "previousTotal": 900000 },
      { "categoryId": "6720b1b2c3d4e5f601234573", "name": "Tiết kiệm", "color": "#3DB383", "icon": "piggy-bank", "type": "saving", "total": 2000000, "previousTotal": 2000000 },
      { "categoryId": "6720b1b2c3d4e5f601234574", "name": "Hưởng thụ", "color": "#22ADA3", "icon": "clapperboard", "type": "expense", "total": 1300000, "previousTotal": 1500000 }
    ],
    "byMonth": [
      { "month": "2026-05", "income": 18500000, "expense": 12100000, "saving": 1000000 },
      { "month": "2026-06", "income": 18500000, "expense": 14800000, "saving": 1000000 },
      { "month": "2026-07", "income": 21000000, "expense": 13200000, "saving": 1500000 },
      { "month": "2026-08", "income": 18500000, "expense": 16400000, "saving": 0 },
      { "month": "2026-09", "income": 19200000, "expense": 11900000, "saving": 2000000 },
      { "month": "2026-10", "income": 21500000, "expense": 13600000, "saving": 2000000 }
    ],
    "accounts": { "balance": 12200000, "saved": 2000000, "available": 10200000, "payable": 3000000, "receivable": 600000 },
    "hasTransactions": true
  }
}
```
- `balance` = `totalIncome` − `totalExpense` of the month.
- `totalExpense` = `actualExpense` (really spent) + `savingExpense` (money set aside for savings goals in the month, minus
  what was taken back). Debt transactions are in none of these numbers.
- `expenseByCategory`: expense categories and the savings category (`type: "saving"`), sorted by `total` descending (then
  name). A category whose month adds up to 0 or less is left out. `previousTotal` is the same category in the days of the month
  before that this month is compared with: a running month with its first days, a month that is over with the whole one.
- `accounts` is the money now, whatever the month: `balance`, `saved` and `available` of all the wallets together, and what
  is still to pay back (`payable`, open borrow debts) and to collect (`receivable`, open lend debts).
- `hasTransactions` is `false` only for an account without a single transaction, of any kind and in any month. The app then
  shows the first steps; totals of 0 do not say that (a debt borrowed and paid back adds up to 0).
- `byMonth`: always 6 entries, oldest first, ending with `month` (for `2026-03`: `2025-10` … `2026-03`). A month
  without transactions has `0`. The last entry has the same numbers as `totalIncome` / `totalExpense`.
- Every transaction counts in its month in Vietnam time: `2026-11-01T00:30:00+07:00` is November, although it is
  still October 31 in UTC.

**Errors**: 400 `"Month must be in YYYY-MM format"`, `"Currency must be a 3-letter ISO code"` (also for lower case
like `usd`).

### 77. GET /api/stats/daily
Auth: yes. The daily chart of the Dashboard: every day of a month, the 1st first, a day without expenses with 0. `actual` is what
was really spent that day, `saving` the money set aside for goals (negative when more was taken back). Same query and
errors as endpoint 15. The transactions of one day: `GET /transactions?from=2026-12-24&to=2026-12-24&type=expense`.

**200**
```json
{ "success": true, "data": { "month": "2026-12", "currency": "VND", "days": [ { "date": "2026-12-01", "actual": 0, "saving": 0 }, { "date": "2026-12-02", "actual": 200000, "saving": 2000000 } ] } }
```

### 78. GET /api/dashboard
Auth: yes. Everything the Dashboard shows of a month, with one request. `?month=` as in endpoint 15; all numbers are in VND.

**200** – each part is exactly the `data` of its own endpoint, so the app also shows Wallets, Savings, Debts and Budgets from it:

| Part | Same as |
|------|---------|
| `summary` | `GET /stats/summary?month=` (15) |
| `daily` | `GET /stats/daily?month=` (77) |
| `insights` | `GET /insights?month=` (38) |
| `budgets` | `GET /budgets?month=` (16) |
| `recent` | `GET /transactions?month=&limit=5` (10), the items only |
| `wallets`, `goals`, `debts` | `GET /wallets` (63), `GET /goals` (29), `GET /debts` (72) |

`server/src/modules/reports/dashboard.test.js` compares every part with its endpoint. The answer takes 11 MongoDB commands (13 with
the session check and the look at the recurring rules, which the first request of a day makes): the services share what was
read (`server/src/modules/ledger/books.ts`), and no transaction is added up for it.

**Errors**: 400 `"Month must be in YYYY-MM format"` (`MONTH_INVALID`).

### 79. GET /api/lookups
Auth: yes. The lists that fill the choices of a form or a filter, with one request. `?lists=` is required: one or more of
`categories`, `wallets`, `templates`, `tags` and `summary`, with a comma between them. `?month=` (`YYYY-MM`, default: the current
month) is the month of `summary`.

**200** – only the lists that were asked for, each exactly the `data` of its own endpoint (5, 63, 39, 23, 15):
```json
{ "success": true, "data": { "categories": [ { "_id": "...", "name": "Food", "type": "expense" } ], "tags": [ { "tag": "work", "count": 12 } ] } }
```

**Errors**: 400 `"Lists must be one or more of categories, wallets, templates, tags, summary"`,
`"Month must be in YYYY-MM format"`.

---

## Budgets

A budget is a monthly spending limit (in VND) for one expense category. Unique per user + category + month.

Budget object (category populated, progress computed by the server):
```json
{
  "_id": "6720d1b2c3d4e5f601234581",
  "category": { "_id": "6720b1b2c3d4e5f601234568", "name": "Food", "color": "#F07D62" },
  "month": "2026-10",
  "amount": 5000000,
  "spent": 4250000,
  "remaining": 750000,
  "percent": 85,
  "status": "warning",
  "createdAt": "2026-10-01T02:01:00.000Z",
  "updatedAt": "2026-10-01T02:01:00.000Z"
}
```
- `spent`: total of the category's **VND expense** transactions in the month (Vietnam time). Other currencies are not counted.
- `remaining` = `amount` − `spent` (negative when over budget).
- `percent` = `spent / amount × 100`, rounded to 1 decimal (e.g. `85.3`).
- `status`: `"ok"` (below 80%), `"warning"` (from 80% up to 100%, the limit itself included), `"over"` (more than 100%).
  It uses the exact ratio, so 79.96% shows `percent: 80` but is still `"ok"`, and 100.04% shows `percent: 100` but is `"over"`.
- `GET /api/budgets` computes `spent` of all the budgets with one MongoDB aggregation (expense transactions grouped by `categoryId`).
- `userId` is not returned. Stored as `categoryId`, returned as `category`.

### 16. GET /api/budgets
Auth: yes.

**Query** (optional): `month` = `YYYY-MM`, default: current month in Vietnam time.

Sorted by category name. A month without budgets returns `[]`.

**200** – `data` is an array of budget objects.

**Errors**: 400 `"Month must be in YYYY-MM format"`.

### 17. POST /api/budgets
Auth: yes.

**Body**
```json
{ "categoryId": "6720b1b2c3d4e5f601234568", "month": "2026-10", "amount": 5000000 }
```

**201** – `data` is the new budget object (with `spent`, `remaining`, `percent`, `status`).

**Errors**

| Code | message |
|------|---------|
| 400 | `"Category id is invalid"`, `"Month must be in YYYY-MM format"`, `"Amount must be greater than 0"`, `"Budgets are only for expense categories"` |
| 404 | `"Category not found"` (does not exist or belongs to another user) |
| 409 | `"Budget already exists for this category and month"` |

### 18. PATCH /api/budgets/:id
Auth: yes.

**Body** (only the amount can change)
```json
{ "amount": 6000000 }
```

**200** – `data` is the updated budget object.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Nothing to update"`, `"Only the amount can be changed"` (any `categoryId` or `month` in the body), `"Amount must be greater than 0"` |
| 404 | `"Budget not found"` (also for another user's budget or a malformed id) |

### 19. DELETE /api/budgets/:id
Auth: yes. Transactions are not touched.

**200**
```json
{ "success": true, "data": { "_id": "6720d1b2c3d4e5f601234581" } }
```

**Errors**: 404 `"Budget not found"`.

### 20. POST /api/budgets/copy
Auth: yes.

Creates, in `toMonth`, a budget with the same category and amount for every budget of `fromMonth`.
A category that already has a budget in `toMonth` is skipped (its amount is not changed).

**Body**
```json
{ "fromMonth": "2026-09", "toMonth": "2026-10" }
```

**200** – `data.copied` is the number of budgets created. It is `0` when `fromMonth` has no budgets or
every category already has one in `toMonth`.
```json
{ "success": true, "data": { "copied": 3 } }
```

**Errors**

| Code | message |
|------|---------|
| 400 | `"From month must be in YYYY-MM format"`, `"To month must be in YYYY-MM format"`, `"From month and to month must be different"` |

---

## Recurring

A rule creates real transactions by itself, weekly or monthly. The rule has no currency: its transactions are in VND.

Rule object (category and wallet populated):
```json
{
  "_id": "6720e1b2c3d4e5f601234590",
  "category": { "_id": "6720b1b2c3d4e5f601234571", "name": "Bills", "color": "#F19A52", "type": "expense" },
  "wallet": { "_id": "6720f1b2c3d4e5f601234601", "name": "Vietcombank", "type": "bank", "color": "#4A9FE3", "archived": false },
  "amount": 3500000,
  "note": "Rent",
  "frequency": "monthly",
  "startDate": "2026-08-31T05:00:00.000Z",
  "nextRunDate": "2026-11-30T05:00:00.000Z",
  "endDate": null,
  "active": true,
  "ended": false,
  "createdAt": "2026-08-31T02:01:00.000Z",
  "updatedAt": "2026-10-31T02:01:00.000Z"
}
```
- All dates of a rule are stored at noon Vietnam time, so one day is always exactly one `Date`.
- `ended` is computed: `true` when `nextRunDate` is after `endDate`, so the rule will not run again.
- `userId` is not returned. Stored as `categoryId` and `walletId`, returned as `category` and `wallet`.
- A rule without a `wallet` uses the default wallet. When a wallet is archived or deleted, its rules go on in the default one.

### How the transactions are created
There is no cron job, because the free Render server sleeps when nobody is using it. Instead, the requests that show
transactions, or numbers made of them, first call `processDueRules(userId)`: `GET /api/auth/me`, `GET /api/dashboard`,
`GET /api/transactions`, `GET /api/stats/summary`, `GET /api/stats/daily`, `GET /api/budgets`, `GET /api/wallets`,
`GET /api/lookups`, `GET /api/recurring`, `GET /api/reports/monthly`, `GET /api/reports/yearly` and `GET /api/insights`. It
goes through the user's active rules once a day, and again after a rule has changed:
- It creates a transaction for every date from `nextRunDate` up to today (Vietnam time), at most **60 per rule per request**.
  A rule with more due dates continues on the next request.
- A created transaction gets `type` from the category, `note`, `amount` and wallet from the rule, `date` = the run date and
  `recurringRuleId` = the rule. `recurringRuleId` can never be set by a client. It stays after the rule is deleted.
- A **monthly** rule always counts from the day of `startDate`: 31 Jan → 28 Feb → 31 Mar. A month that is too short uses its last day.
- A **weekly** rule runs every 7 days.
- `endDate` is the last day that can run. A rule past its end stops, and moving `endDate` later makes it run again.

**Safe when many requests run at once** (two open tabs, a phone and a computer):
1. A partial unique index on Transaction (`recurringRuleId + date`, only for transactions that have a `recurringRuleId`)
   refuses a second transaction for the same date. The duplicate error (E11000) is ignored.
2. `nextRunDate` moves with `findOneAndUpdate({ _id, active: true, nextRunDate: <the date just used> })`, so only one
   request can move it, and no date is ever skipped.

### 24. GET /api/recurring
Auth: yes. Active rules first, then the rule that runs soonest. No rules returns `[]`.

### 25. POST /api/recurring
Auth: yes.

**Body**
```json
{ "categoryId": "6720b1b2c3d4e5f601234571", "walletId": "6720f1b2c3d4e5f601234601", "amount": 3500000, "note": "Rent", "frequency": "monthly", "startDate": "2026-08-31", "endDate": null }
```
`walletId` (left out: the default wallet), `note` and `endDate` are optional. A `startDate` in the past is allowed: the missed transactions are created on the next
call of one of the routes above.

**201** – the rule, with `nextRunDate` = `startDate`.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Category id is invalid"`, `"Amount must be greater than 0"`, `"Frequency must be weekly or monthly"`, `"Start date must be a date in YYYY-MM-DD format"`, `"End date must be a date in YYYY-MM-DD format"`, `"End date must be after the start date"`, `"Note must be a string"`, `"Note must be at most 200 characters"`, `"This category cannot be used here"` (`CATEGORY_NOT_ALLOWED`: a rule repeats an income or an expense, never a debt) |
| 404 | `"Category not found"`, `"Wallet not found"` (does not exist or belongs to another user) |
| 409 | `"Wallet is archived"` (`WALLET_ARCHIVED`) |

### 26. PUT /api/recurring/:id
Auth: yes. Same body as POST. It replaces the whole rule: a missing `note` becomes empty, a missing `endDate` removes the end date,
a missing `walletId` means the default wallet.

Changing `frequency` or `startDate` recalculates `nextRunDate`: the first date of the new schedule **after the last
transaction the rule created** (`startDate` if it has created none), so changing monthly to weekly does not create
every past week. When only the day moves, the next run is after the month (weekly: the week, from Monday) of that
transaction: a salary that came on the 5th and moves to the 10th is not booked twice this month. A `startDate` from today
on is used as it is. Transactions already created are never changed.

**200** – the updated rule. **Errors**: same as POST; 404 `"Recurring rule not found"`.

### 27. PATCH /api/recurring/:id/toggle
Auth: yes. A rule that is off creates nothing. Turning it back on skips the dates that passed while it was off:
`nextRunDate` becomes the first date of the schedule from today on.

**Body** (optional): `{ "active": false }`, the wanted state. A rule that is like that already stays as it is, so a list
that is a little old cannot turn the wrong way. Without it the rule changes to the other state.

**200** – the rule with its new `active`. **Errors**: 400 `"Active must be true or false"`; 404 `"Recurring rule not found"`.

### 28. DELETE /api/recurring/:id
Auth: yes. The transactions the rule created are kept.

**200**
```json
{ "success": true, "data": { "_id": "6720e1b2c3d4e5f601234590" } }
```
**Errors**: 404 `"Recurring rule not found"`.

---

## Goals

A savings goal ("Tiết kiệm" in the app) with a target in VND, an optional deadline and a history of contributions.

Money is set aside **from a wallet**: it stays in the wallet (its `balance` does not change) but is no longer `available`
there. A deposit cannot be more than the money available in that wallet (`SAVING_TOO_MUCH`); a withdrawal cannot be
more than what the goal holds in that wallet (`WITHDRAW_TOO_MUCH`). Each contribution also makes a **savings line** in
the expenses (same `_id`, the note "Tiết kiệm 2.000.000đ cho Macbook" plus the user's note), so the money set aside counts
in the total expense of its month; a withdrawal is a negative line that takes it out again. A contribution made before
savings came from wallets has no wallet and no line: its money counts in the default wallet. That money was never counted
as an expense, so taking it back does not lower the expenses: a withdrawal first takes back the counted money, and its
line has that part only (no line when it is 0).

```json
{
  "_id": "6720f1b2c3d4e5f601234601",
  "name": "New laptop",
  "targetAmount": 20000000,
  "savedAmount": 5000000,
  "deadline": "2027-03-31T05:00:00.000Z",
  "color": "#4A9FE3",
  "progress": 25,
  "remaining": 15000000,
  "completed": false,
  "wallets": [ { "wallet": { "_id": "6720f1b2c3d4e5f601234601", "name": "Vietcombank", "type": "bank", "color": "#4A9FE3", "archived": false }, "saved": 5000000 } ],
  "contributions": [
    { "_id": "6720f1b2c3d4e5f601234611", "amount": 5000000, "note": "October bonus", "date": "2026-10-30T05:00:00.000Z", "wallet": { "_id": "6720f1b2c3d4e5f601234601", "name": "Vietcombank" } }
  ],
  "createdAt": "2026-10-30T02:01:00.000Z",
  "updatedAt": "2026-10-30T02:05:00.000Z"
}
```
- `progress`, `remaining` and `completed` are computed, not stored. `progress` is `savedAmount / targetAmount` in %, with
  1 decimal **rounded down** and at most 100, so `100` always means the goal is reached (99.96% shows as `99.9`).
  `remaining` is `targetAmount - savedAmount` and never below 0. `completed` is `savedAmount >= targetAmount`.
- `deadline` and the `date` of a contribution are days in Vietnam time, stored at noon (like recurring rules).
  `deadline` is `null` when the goal has none.
- `GET /api/goals` leaves `contributions` out. Every other route returns the goal with `contributions`, newest first.
- `wallets` lists the wallets that hold the money of the goal, the most first: what can be taken back from each.
- All amounts are **whole numbers** (no decimals), up to 999.999.999.999. This keeps `$inc` exact.
- `userId` is not returned. `savedAmount` can only change through the contribution routes.

### How the saved amount stays correct
A contribution changes `savedAmount` and the history with **one** `findOneAndUpdate`:
`{ _id, userId, $expr: { <what the goal holds in the wallet> >= -amount } }` → `{ $inc: { savedAmount: amount }, $push: { contributions: ... } }`.
- For a deposit (`amount > 0`) the goal has no condition; the money available in the wallet is checked before, and again
  once the line is saved. Two deposits at the same moment can both pass the first check: one that finds the wallet below 0
  at the second is undone with a 400 (both can be; nothing is lost, and the user sends it again).
- For a withdrawal (`amount < 0`) the condition only matches while the goal holds at least `-amount` **in that wallet**
  (`$sum` of its contributions there, in the filter). A bigger withdrawal matches nothing and the API answers 400, so
  neither the goal nor the wallet ever goes below 0.
- The savings line is created after the update with the same `_id`; if that fails, the contribution is taken back.
- MongoDB applies one update to a document at a time, so requests sent at the same moment cannot lose an addition,
  and two withdrawals cannot spend the same money.

Deleting a contribution is also one update: `$inc: { savedAmount: -amount }` and `$pull`, with the filter
`{ contributions: { $elemMatch: { _id, amount } }, $expr: { <held in its wallet> - amount >= 0 } }`, then the savings
lines are matched with the contributions again: the line of the entry goes, and the line of a later withdrawal is
corrected when it now takes back more or less counted money. Deleting the same entry twice at the same moment takes it
back only once (the second request gets 404).

### 29. GET /api/goals
Auth: yes. Goals still to reach come first, the nearest `deadline` first (goals without a deadline after them, newest
first). Completed goals come last. No goals returns `[]`. The goals have no `contributions`.

### 30. POST /api/goals
Auth: yes.

**Body**
```json
{ "name": "New laptop", "targetAmount": 20000000, "deadline": "2027-03-31", "color": "#4A9FE3", "scene": "bay" }
```
`deadline` is optional; when it is sent it must be **after today** (Vietnam time). `scene` is optional: the landscape that grows with
the goal, one of the names in [erd.md](erd.md). A goal without one gets a landscape from its id in the app.

**201** – the goal with `savedAmount` 0 and no contributions.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Name is required"`, `"Name must be at most 60 characters"`, `"Target amount must be a whole number greater than 0"`, `"Deadline must be a date in YYYY-MM-DD format"`, `"Deadline must be after today"`, `"Color must be a hex code like #FF7043"`, `"Scene must be one of the landscapes of the app"` |

### 31. GET /api/goals/:id
Auth: yes. **200** – the goal with its `contributions`, newest first (same day: the last added first).
**Errors**: 404 `"Goal not found"` (does not exist, malformed id, or belongs to another user).

### 32. PUT /api/goals/:id
Auth: yes. Same body as POST. It replaces `name`, `targetAmount`, `deadline` and `color`: a missing `deadline` removes it. A missing `scene`
keeps the one there is: a version of the app without landscapes must not take it away.
`savedAmount` and the history are not changed (a `savedAmount` in the body is ignored). The deadline is **not** checked
against today here, so a goal whose deadline has passed can still be edited.

**200** – the updated goal. **Errors**: same 400 as POST (except `"Deadline must be after today"`); 404 `"Goal not found"`.

### 33. DELETE /api/goals/:id
Auth: yes. Deletes the goal, its history and its savings lines: the money is available again in its wallets, and the lines
leave the expenses of their months.

**200**
```json
{ "success": true, "data": { "_id": "6720f1b2c3d4e5f601234601" } }
```
**Errors**: 404 `"Goal not found"`.

### 34. POST /api/goals/:id/contributions
Auth: yes. A positive `amount` sets money aside from a wallet, a negative `amount` takes it back to that wallet.

**Body**
```json
{ "amount": 500000, "walletId": "6720f1b2c3d4e5f601234601", "note": "October bonus", "date": "2026-10-30" }
```
`walletId` (default: the default wallet; a deposit needs one that is not archived), `note` (up to 200 characters) and `date`
(a day, default today in Vietnam time) are optional.

**201** – the goal with its new `savedAmount`, `progress`, `completed` and `contributions`. Saving more than the target is
allowed: the goal stays completed and `remaining` is 0.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Amount must be a whole number other than 0"`, `"Note must be a string"`, `"Note must be at most 200 characters"`, `"Date must be a date in YYYY-MM-DD format"` |
| 400 | `"You cannot withdraw more than the saved amount"` (more than the goal holds in that wallet), `"You cannot set aside more than the money available in this wallet"`, `"Wallet id is invalid"` |
| 404 | `"Goal not found"`, `"Wallet not found"` |
| 409 | `"Wallet is archived"` (a deposit) |

### 35. DELETE /api/goals/:id/contributions/:contributionId
Auth: yes. Takes a contribution back: deleting a deposit lowers `savedAmount`, deleting a withdrawal raises it.

**200** – the goal with its new `savedAmount` and `contributions`.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Deleting this deposit would make the saved amount negative"` (the money of that deposit was already withdrawn), `"You cannot set aside more than the money available in this wallet"` (taking back a withdrawal sets the money aside again) |
| 404 | `"Goal not found"`, `"Contribution not found"` (also when the id belongs to another goal) |


---

## Wallets

A wallet is a place where money is: cash, a bank account or an e-wallet. Every user has one **default wallet**
(`isDefault: true`), made at sign-up and named in the language of the app (Cash, "Tiền mặt" ...). An account from before
wallets existed gets one the first time it is needed.

Wallet object:
```json
{
  "_id": "6720f1b2c3d4e5f601234601",
  "name": "Vietcombank",
  "type": "bank",
  "color": "#4A9FE3",
  "initialBalance": 5000000,
  "archived": false,
  "isDefault": false,
  "income": 18000000,
  "expense": 7500000,
  "debtIn": 5000000,
  "debtOut": 2000000,
  "transfersIn": 0,
  "transfersOut": 3000000,
  "balance": 15500000,
  "saved": 2000000,
  "available": 13500000,
  "createdAt": "2026-11-01T03:00:00.000Z",
  "updatedAt": "2026-11-01T03:00:00.000Z"
}
```

### How the balance is worked out
Three numbers, over all time. Nothing is stored: every read adds them up.
- `balance` (Số dư thực tế, the money really in the wallet) = `initialBalance + income − expense + debtIn − debtOut + transfersIn − transfersOut`.
  `expense` leaves out the savings lines, so setting money aside never changes it. `debtIn` is money borrowed and debts
  collected, `debtOut` money lent and debts paid back.
- `saved` (Đã để dành) = the contributions of the savings goals in this wallet (deposits − withdrawals).
- `available` (Có thể sử dụng) = `balance − saved`: what can still be spent or set aside.

- Only VND transactions count, like the stats, so 10 USD is never added as 10 VND.
- A transaction without a `walletId` counts in the default wallet: `$group` uses `{ $ifNull: ["$walletId", <default wallet id>] }`.
- A CSV import puts its transactions in the default wallet, and so does a recurring rule that names no wallet.
- A wallet may go below 0.

### 63. GET /api/wallets
Auth: yes. Wallets in use first, the default one at the top, then oldest first. **200** – `data` is an array of wallets.

### 64. POST /api/wallets
Auth: yes.
```json
{ "name": "Vietcombank", "type": "bank", "color": "#4A9FE3", "initialBalance": 5000000 }
```
- `name`: 1–30 characters, unique per user (ignores upper / lower case).
- `type`: `cash`, `bank` or `ewallet`. `color`: hex like `#4A9FE3`. `initialBalance`: optional, a number from 0, default 0.

**201** – `data` is the wallet. **Errors**: 400 `NAME_REQUIRED`, `NAME_TOO_LONG`, `WALLET_TYPE_INVALID`, `COLOR_INVALID`, `WALLET_BALANCE_INVALID`; 409 `WALLET_EXISTS`.

### 65. GET /api/wallets/:id
Auth: yes. **200** – `data` is the wallet. **Errors**: 404 `WALLET_NOT_FOUND` (does not exist, malformed id, or another user's).

### 66. PATCH /api/wallets/:id
Auth: yes. Any of `name`, `type`, `color`, `initialBalance`, `archived` (at least one). An archived wallet keeps its balance and still counts in
the total, but takes no new transactions or transfers. A transaction already in it can still be edited.

**200** – `data` is the wallet. **Errors**: 400 as above and `"Nothing to update"`; 404 `WALLET_NOT_FOUND`; 409 `WALLET_EXISTS`, `WALLET_DEFAULT_LOCKED` (archiving the default wallet).

### 67. DELETE /api/wallets/:id
Auth: yes. **200** – `data` is `{ "_id": "..." }`. **Errors**: 404 `WALLET_NOT_FOUND`; 409 `WALLET_IN_USE` (it has transactions or transfers: archive it instead), `WALLET_DEFAULT_LOCKED`.

## Transfers

A transfer moves money between two wallets of one user. It lives in its own collection and is **not** a transaction, so income, expense,
budgets, reports, insights and notifications never see it. Only the wallet balances read it.

Transfer object:
```json
{
  "_id": "6720f1b2c3d4e5f601234700",
  "from": { "_id": "6720f1b2c3d4e5f601234601", "name": "Vietcombank", "type": "bank", "color": "#4A9FE3", "archived": false },
  "to": { "_id": "6720f1b2c3d4e5f601234602", "name": "Cash", "type": "cash", "color": "#3DB383", "archived": false },
  "amount": 300000,
  "note": "ATM withdrawal",
  "date": "2026-10-27T05:30:00.000Z",
  "createdAt": "2026-10-27T05:31:00.000Z",
  "updatedAt": "2026-10-27T05:31:00.000Z"
}
```

### 68. GET /api/transfers
Auth: yes. Query (all optional): `walletId` (from or to this wallet), `page` (default 1), `limit` (1–100, default 20). Newest first.

**200** – `data` is one page, `meta` is `{ page, limit, total, totalPages }`. **Errors**: 400 (a malformed wallet id, page or limit); 404 `WALLET_NOT_FOUND`.

### 69. POST /api/transfers
Auth: yes.
```json
{ "fromWalletId": "6720f1b2c3d4e5f601234601", "toWalletId": "6720f1b2c3d4e5f601234602", "amount": 300000, "date": "2026-10-27T12:30:00+07:00", "note": "ATM withdrawal" }
```
`date` (ISO 8601, now by default) and `note` (up to 200 characters) are optional.

**201** – `data` is the transfer. **Errors**: 400 `TRANSFER_SAME_WALLET`, `AMOUNT_INVALID`, `DATE_INVALID`, `NOTE_TOO_LONG` or a malformed wallet id; 404 `WALLET_NOT_FOUND`; 409 `WALLET_ARCHIVED`.

### 70. DELETE /api/transfers/:id
Auth: yes. The money goes back, because a balance is always worked out from what exists. **200** – `data` is `{ "_id": "..." }`. **Errors**: 404 `TRANSFER_NOT_FOUND`.

## Debts

Money borrowed from someone (`kind: "borrow"`, Đi vay) or lent to someone (`kind: "lend"`, Cho vay). The money of a debt is in
transactions of `type: "debt"`, which move money in their wallets but are in no income or expense total:

| Kind | Wallet balance | The debt |
|------|----------------|----------|
| Đi vay (`borrow`) | goes up | "still to pay" goes up |
| Trả nợ (`repay`) | goes down | "still to pay" goes down |
| Cho vay (`lend`) | goes down | "still to collect" goes up |
| Thu nợ (`collect`) | goes up | "still to collect" goes down |

A debt is opened by `POST /debts` (its first transaction) and paid back with `POST /transactions` (a repay or collect
category and the `debtId`), in as many payments as needed, never more than what is left. Interest is a transaction of its
own: paid interest in Chi tiêu › Ngân hàng, received interest in Thu nhập › Tiền lãi.

Debt object (`principal`, `paid`, `remaining` and `status` are worked out from its transactions on every read; `date`,
`wallet`, `category` and `note` are those of its opening transaction):
```json
{
  "_id": "6720f1b2c3d4e5f601234801",
  "kind": "borrow",
  "person": "Anh Nam",
  "dueDate": "2027-03-01T05:00:00.000Z",
  "principal": 5000000,
  "paid": 2000000,
  "remaining": 3000000,
  "status": "open",
  "date": "2026-12-01T05:00:00.000Z",
  "wallet": { "_id": "6720f1b2c3d4e5f601234601", "name": "Cash", "type": "cash", "color": "#3DB383", "archived": false },
  "category": { "_id": "6720b1b2c3d4e5f601234576", "name": "Đi vay", "type": "debt", "debtKind": "borrow", "system": true },
  "note": "Sửa xe",
  "openingId": "6720f1b2c3d4e5f601234802",
  "payments": 1,
  "lastPaymentDate": "2026-12-10T05:00:00.000Z",
  "createdAt": "2026-12-01T05:00:00.000Z",
  "updatedAt": "2026-12-01T05:00:00.000Z"
}
```
- `status` is `"settled"` (Đã tất toán) once `remaining` is 0, `"open"` (Còn nợ) before.
- A payment pays back a debt of its pair only: Trả nợ a debt the user borrowed, Thu nợ one the user lent.
- Two payments sent or changed at the same moment can both pass the check of what is left, so it is made again once a
  payment is saved: one that finds the debt paid back too much is undone (400 `PAYMENT_TOO_MUCH`; both can be). The same
  goes for a debt whose amount was lowered (400 `DEBT_BELOW_PAID`), so `remaining` never stays below 0.

### 72. GET /api/debts
Auth: yes. Query (optional): `status` = `open` | `settled`, `kind` = `borrow` | `lend`. Open debts first (the nearest due date
first, then the newest), settled debts last (the most recently paid first). **200** – `data` is an array of debts.
**Errors**: 400 `"Status must be open or settled"` (`STATUS_INVALID`), `"Kind must be borrow or lend"` (`DEBT_KIND_INVALID`).

### 73. POST /api/debts
Auth: yes.
```json
{ "kind": "borrow", "person": "Anh Nam", "amount": 5000000, "walletId": "6720f1b2c3d4e5f601234601", "date": "2026-12-01T12:00:00+07:00", "dueDate": "2027-03-01", "note": "Sửa xe" }
```
Required: `kind`, `person`, `amount`. `walletId` (default: the default wallet, not an archived one), `date` (default now),
`dueDate`, `note` and `categoryId` (one of my debt categories of this kind; default: Đi vay / Cho vay) are optional.

**201** – the debt with its `history`. **Errors**: 400 `DEBT_KIND_INVALID`, `NAME_REQUIRED`, `NAME_TOO_LONG`, `AMOUNT_INVALID`,
`DATE_INVALID`, `NOTE_TOO_LONG`, `DUE_BEFORE_DATE`, `CATEGORY_NOT_ALLOWED`; 404 `WALLET_NOT_FOUND`, `CATEGORY_NOT_FOUND`; 409 `WALLET_ARCHIVED`.

### 74. GET /api/debts/:id
Auth: yes. **200** – the debt with its `history`: every transaction of it, newest first. **Errors**: 404 `DEBT_NOT_FOUND`
(does not exist, malformed id, or another user's).

### 75. PATCH /api/debts/:id
Auth: yes. Any of `person`, `amount`, `walletId`, `categoryId`, `date`, `dueDate` (`null` removes it) and `note`, at
least one. The money fields change the opening transaction. `kind` cannot change (400 `TYPE_LOCKED`).

**200** – the debt with its `history`. **Errors**: 400 `"Nothing to update"`, `DEBT_BELOW_PAID` (the amount is less than what was
already paid), `DUE_BEFORE_DATE`, `PAYMENT_BEFORE_DEBT` (the day of the debt after one of its payments) and the messages of endpoint 73; 404 `DEBT_NOT_FOUND`; 409 `WALLET_ARCHIVED`.

### 76. DELETE /api/debts/:id
Auth: yes. Deletes the debt and every transaction of it (a debt entered by mistake): the wallets are as if it never
happened. **200** – `{ "_id": "...", "deletedTransactions": 3 }`. **Errors**: 404 `DEBT_NOT_FOUND`.

## Reports and insights

Read-only routes for the Reports page and the Dashboard card. Like `GET /transactions`, each one first creates the
transactions of my recurring rules that are due, so their numbers include them. Everything is computed by MongoDB
aggregation. Months and days are read in **Vietnam time (UTC+7)**: an expense at 23:30 on the last day of a month stays
in that month and on that day. Only transactions in one currency are summed (`currency`, default `VND`, 3 **uppercase**
letters), so 10 USD is never added as 10 VND.

### 36. GET /api/reports/monthly
Auth: yes. Query: `month=YYYY-MM` (default: the current month in Vietnam time), `currency` (default `VND`).

**200**
```json
{
  "success": true,
  "data": {
    "month": "2025-10",
    "currency": "VND",
    "totals": { "income": 21500000, "expense": 1250000, "balance": 20250000 },
    "previousMonth": "2025-09",
    "previousTotals": { "income": 18000000, "expense": 1100000, "balance": 16900000 },
    "changes": { "income": 19.4, "expense": 13.6, "balance": 19.8 },
    "topCategories": [
      { "categoryId": "6720b1b2c3d4e5f601234568", "name": "Bills", "color": "#F19A52", "icon": "🧾", "type": "expense",
        "total": 1000000, "percent": 80, "previousTotal": 800000, "changePercent": 25 }
    ],
    "dailyExpense": [ { "date": "2025-10-01", "total": 0, "saving": 0 }, { "date": "2025-10-02", "total": 0, "saving": 0 } ],
    "averagePerDay": 40323,
    "noSpendDays": 27,
    "largestExpense": {
      "_id": "6720c1b2c3d4e5f601234569", "amount": 1000000, "note": "Electricity", "date": "2025-10-10T02:00:00.000Z",
      "category": { "_id": "6720b1b2c3d4e5f601234568", "name": "Bills", "color": "#F19A52", "icon": "🧾" }
    },
    "previousDailyExpense": [ 0, 35000 ],
    "topTags": [ { "tag": "work", "total": 200000, "count": 2 } ]
  }
}
```
(`dailyExpense` and `previousDailyExpense` are shortened here: they have one entry for every day of their month.)

| Field | How it is calculated |
|-------|----------------------|
| `totals`, `previousTotals` | Income, expense and `balance = income - expense` of the month, and of the days of the month before that it is compared with. A month that is still running is compared with the **same days**: 1-15 October with 1-15 September. From its last day on, it is compared with the whole month before |
| `changes` | `(current - previous) / abs(previous) * 100`, 1 decimal. **`null` when the previous value is 0.** A positive `expense` change means more spending |
| `topCategories` | Up to 5 expense categories with an expense this month, biggest first (same total: by name). `percent` = share of all the categories with an expense, 1 decimal: savings taken back lower the total expense, but never push a share above 100. `changePercent` compares with the same category in those days of the month before (`null` when it had 0). `icon` is the emoji of the category, or `null` when it has none. `type` is `expense`, or `saving` for the money set aside for savings goals |
| `dailyExpense` | **Every** day of the month in order (28-31 entries); a day without expenses has `total` 0. `saving` is the part of `total` set aside for savings goals (below 0 when money was taken back) |
| `averagePerDay` | Expense / days that have started, rounded to a whole number; 0 when more savings were taken back than was spent. A past month: all its days. The current month: up to and including today. A future month: 0 |
| `noSpendDays` | Finished days without any expense (a day that only took savings back is one). Today is not counted (it may still get one). A future month: 0 |
| `largestExpense` | The biggest single expense (the latest when two are equal), or `null` |
| `previousDailyExpense` | The expense of every day of the month before, in order: the line a chart compares with |
| `topTags` | Up to 5 tags with the most expense, `total` = sum of the transactions that carry the tag. A transaction with 2 tags counts in both |

A month without transactions is **not** an error: totals are 0, `changes` are `null`, `topCategories` and `topTags` are
`[]`, `largestExpense` is `null`, `dailyExpense` is all zeros.

**Errors**: 400 `"Month must be in YYYY-MM format"`, `"Currency must be a 3-letter ISO code"`.

### 37. GET /api/reports/yearly
Auth: yes. Query: `year=YYYY` (1970-2100, default: the current year in Vietnam time), `currency` (default `VND`).

**200**
```json
{
  "success": true,
  "data": {
    "year": 2025,
    "currency": "VND",
    "months": [
      { "month": "2025-01", "income": 0, "expense": 0, "saving": 0, "balance": 0, "previousExpense": 0 },
      { "month": "2025-10", "income": 21500000, "expense": 1250000, "saving": 500000, "balance": 20250000, "previousExpense": 980000 }
    ],
    "totals": { "income": 39500000, "expense": 2430000, "balance": 37070000 },
    "topExpenseMonth": { "month": "2025-10", "expense": 1250000 }
  }
}
```
(`months` is shortened here: it always has 12 entries, January first, and a month without transactions has 0.
`previousExpense` is the expense of the same month a year before, `saving` what was set aside minus what was taken
back in the month: it is part of `expense`.)
`topExpenseMonth` is the month with the most expense (the earlier month when two are equal), or `null` when the whole
year has no expenses.

**Errors**: 400 `"Year must be a 4-digit year from 1970 to 2100"`, `"Currency must be a 3-letter ISO code"`.

### 38. GET /api/insights
Auth: yes. Query: `month=YYYY-MM` (default: the current month), `currency` (default `VND`).

**200**
```json
{
  "success": true,
  "data": {
    "month": "2025-10",
    "currency": "VND",
    "insights": [
      { "type": "category-up", "severity": "warning",
        "message": "You spent 200.000 ₫ (25%) more on Bills than in the same period last month.",
        "code": "CATEGORY_UP", "params": { "amount": 200000, "percent": 25, "category": "Bills" },
        "link": "/transactions?month=2025-10&category=6720b1b2c3d4e5f601234568" },
      { "type": "savings-rate", "severity": "success",
        "message": "Great! In October 2025 you kept 94% of your income, savings included.",
        "code": "SAVINGS_GOOD", "params": { "rate": 94, "month": "2025-10", "target": 20 },
        "link": "/reports?tab=monthly&month=2025-10" }
    ]
  }
}
```
Built from simple rules (no AI). `severity` is `info`, `warning` or `success`. The list is sorted warning, success, info and has
**at most 6** items; a month without any income or expense returns `[]`.

| `type` | Condition | `severity` |
|--------|-----------|------------|
| `budget-forecast` | **Current month, VND only.** `paid once + rest / days passed * days in month` is above the budget, and there were expenses on **3 days or more**. Paid once: what recurring rules paid and the largest other expense of the category (a rent or a bill is not paid again every day). The amount in the sentence is rounded up to 10,000 ₫ (to 100,000 ₫ from 10,000,000 ₫ on). A budget already used up says so in any case. At most 2 budgets, the biggest overshoot first | warning |
| `category-up` | The category with the biggest increase in money, when it is **+20% or more** from the same days of last month (those days must be above 0) | warning |
| `category-down` | The category with the biggest decrease in money, when it is **-20% or less** (a category that dropped to 0 counts) | success |
| `savings-rate` | `(income - spent) / income`, where money set aside for savings goals is not spent: 20% or more | success |
| | 0% to 19% | info |
| | below 0%, or an expense with no income | warning |
| `no-spend-days` | Finished days without an expense: 5 or more | success |
| | 1 to 4 days, or 0 days ("you spent every day") | info |
| `largest-expense` | The biggest single expense of the month, `link` opens its day | info |

`link` is a path inside the app. Amounts in `message` are written like the client does (`1.000.000 ₫`).

`message` is English. `code` and `params` let the client write the sentence in the user's language
(`insights.codes.<code>` in the locale files); amounts in `params` are VND numbers, `month` is `YYYY-MM`, `day` is `YYYY-MM-DD`.

| `code` | `params` |
|--------|----------|
| `CATEGORY_UP`, `CATEGORY_DOWN` | `amount`, `percent`, `category` |
| `BUDGET_OVER`, `BUDGET_FORECAST` | `spent`, `budget`, `projected`, `category` |
| `SAVINGS_GOOD`, `SAVINGS_LOW` | `rate`, `month`, `target` |
| `SAVINGS_NEGATIVE` | `amount`, `month`, `rate` |
| `SAVINGS_NO_INCOME` | `amount`, `month` |
| `NO_SPEND_DAYS` | `count`, `month` |
| `NO_SPEND_NONE` | `month` |
| `LARGEST_EXPENSE` | `amount`, `category`, `day` |

**Errors**: 400 `"Month must be in YYYY-MM format"`, `"Currency must be a 3-letter ISO code"`.

---

## Bulk actions

Both routes act only on the signed-in user's transactions, **all or nothing**: when one id does not exist or belongs
to another user, the answer is 404 `TRANSACTION_NOT_FOUND` and nothing changes. Both cases get the same answer, so it
never reveals whether another user's id exists.
They are declared before `/transactions/:id`, so `bulk-category` is never read as an id.

### 44. POST /api/transactions/bulk-delete
Auth: yes.

**Body**
```json
{ "ids": ["6720c1b2c3d4e5f601234569", "6720c1b2c3d4e5f60123456a"] }
```

**200**
```json
{ "success": true, "data": { "deleted": 2 } }
```

**Errors**

| Code | message |
|------|---------|
| 400 | `"Ids must be a non-empty array"`, `"You can change at most 200 transactions at a time"` (nothing is deleted), `"Every id must be a valid transaction id"` |
| 404 | `"Transaction not found"` (one of the ids is not yours; nothing is deleted) |
| 409 | `"The selection has savings lines: they are deleted one at a time"` (`SAVINGS_IN_SELECTION`), `"Delete the payments of this debt first, or delete the whole debt in Debts"` (`DEBT_HAS_PAYMENTS`: the opening of a debt goes with its debt, only when all its payments are in the list too); nothing is deleted |

### 45. PATCH /api/transactions/bulk-category
Auth: yes.

**Body**
```json
{ "ids": ["6720c1b2c3d4e5f601234569"], "categoryId": "6720b1b2c3d4e5f601234568" }
```
The `type` of every changed transaction is copied from the new category (an expense moved to an income category becomes income).

**200**
```json
{ "success": true, "data": { "updated": 1 } }
```
`updated` counts the transactions that really changed; one that already had the category is left alone and not counted.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Ids must be a non-empty array"`, `"You can change at most 200 transactions at a time"`, `"Every id must be a valid transaction id"`, `"Category id is invalid"`, `"This category cannot be used here"` (`CATEGORY_NOT_ALLOWED`: a debt category) |
| 404 | `"Category not found"` (does not exist or belongs to another user), `"Transaction not found"` (one of the ids is not yours); nothing is changed |
| 409 | `"Debt transactions and savings lines keep their category"` (`LOCKED_IN_SELECTION`: one of the ids is such a transaction); nothing is changed |

---

## Templates

A template is a saved category + amount + note. The quick add dialog shows the templates as chips; a click creates a normal
transaction dated today through `POST /api/transactions` (the server has no special "use template" route).

Template object: `{ "_id", "name", "category": { "_id", "name", "color", "icon", "type" }, "amount", "note", "createdAt", "updatedAt" }`.

### 39. GET /api/templates
Auth: yes. Oldest first. **200** – `data` is an array (empty when there are none).

### 40. POST /api/templates
Auth: yes.

**Body**
```json
{ "name": "Morning coffee", "categoryId": "6720b1b2c3d4e5f601234568", "amount": 35000, "note": "Coffee" }
```
`note` is optional (default `""`).

**201** – `data` is the new template.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Name is required"`, `"Name must be at most 40 characters"`, `"Category id is invalid"`, `"Amount must be greater than 0"`, `"Note must be at most 200 characters"`, `"This category cannot be used here"` (`CATEGORY_NOT_ALLOWED`: a template makes an income or an expense, never a debt) |
| 404 | `"Category not found"` (does not exist or belongs to another user) |

### 41. GET /api/templates/:id
Auth: yes. **200** – `data` is the template. **Errors**: 404 `"Template not found"` (also a malformed id or another user's template).

### 42. PATCH /api/templates/:id
Auth: yes. **Body**: at least one of `name`, `categoryId`, `amount`, `note`. **200** – `data` is the updated template.

**Errors**: 400 `"Nothing to update"` and the messages of endpoint 40; 404 `"Template not found"` / `"Category not found"`.

### 43. DELETE /api/templates/:id
Auth: yes. **200** – `{ "success": true, "data": { "_id": "..." } }`. **Errors**: 404 `"Template not found"`.

---

## Notifications

In-app notifications. They are created by the server when something happens, never by the client:

| Type | switch | Created when | `link` | `params` |
|------|--------|--------------|--------|----------|
| `budget_warning` | `budget` | An expense is created or edited and the budget of its category in that month reaches 80% | `/budgets?month=YYYY-MM` | `categoryName`, `month`, `percent`, `spent`, `amount` |
| `budget_over` | `budget` | The same, when it goes past 100% (a jump from below 80% past 100% creates only this one) | `/budgets?month=YYYY-MM` | same as above |
| `goal_completed` | `goals` | A deposit makes `savedAmount` reach `targetAmount` | `/savings` | `goalName`, `targetAmount` |
| `recurring_created` | `recurring` | A pass of the recurring rules created transactions (one notification for the whole pass) | `/transactions` | `count` |
| `weekly_summary` | `weekly` | `GET /api/notifications` finds no summary in the last 7 days and the user has at least one transaction that is not a savings line | `/reports` | `total`, `count`, `topCategory`, `from`, `to` (last 7 days, Vietnam time) |
| `entry_reminder` | `entries` | Nothing was written down today. At the hour in `notifications.entryHour` (19, 20 or 21), only for somebody with a device below; after three evenings on which the app was not opened it stops | `/?quickAdd=1` | none |
| `recurring_due` | `recurring` | A recurring rule is due tomorrow (at 20:00) | `/recurring` | `which` (`enough`, `short`, `income`), `name`, `amount`, `wallet`, `available` |
| `debt_due` | `debts` | An open debt is due in three days or today (at 7:00) | `/debts` | `which` (`borrowSoon`, `borrowToday`, `lendSoon`, `lendToday`), `person`, `amount`, `due` |
| `monthly_summary` | `monthly` (off at first) | The 1st of a month (at 7:00) | `/reports?month=YYYY-MM` | `which` (`less`, `more`, `same`), `month`, `spent`, `difference` |
| `password_reset` | none | Somebody came back with a link from an admin | `` | none |
| `announcement` | none | An admin wrote to everybody | `` | none |

- Each event notifies **once**: the notification has a `dedupeKey` (unique per user, not sent to the client), for example
  `budget:<budgetId>:2026-10:80` or `weekly:2026-W44` (ISO week, Vietnam time). The database refuses a second one.
- A kind the user turned off in `PATCH /api/users/me/preferences` is not created at all (nothing is stored for it).
- Only VND expenses count towards a budget, like on the Budgets page. Income and other currencies never notify.
- The reminders are looked for when the server starts and every 10 minutes while it is awake, in Vietnam time. One that is more than three hours late is left out. The weekly summary is created by the list route; `unread-count` creates nothing, and the app asks for it every minute only while it has no live connection.
- Creating a notification never makes the request that caused it fail.
- `title` and `message` are English text for people reading the API. The app builds its own text, in the user's language,
  from `type` + `params`.

Notification object: `{ "_id", "type", "title", "message", "link", "params", "read", "createdAt", "updatedAt" }`.

### 46. GET /api/notifications
Auth: yes. Newest first.

**Query** (all optional)

| Param | Description |
|-------|-------------|
| `unread` | `true` = only unread ones. Default `false` |
| `page` | Whole number from 1. Default 1 |
| `limit` | 1-50. Default 20 |

**200** – `data` is an array (one page), `meta` is `{ page, limit, total, totalPages, unreadNotifications }`. The last one is
the number on the bell, with the weekly summary if this request just created it.
```json
{
  "success": true,
  "data": [
    {
      "_id": "6720f1b2c3d4e5f601234701",
      "type": "budget_warning",
      "title": "Budget warning: Food",
      "message": "Food has used 85% of its 2026-10 budget (850,000 VND of 1,000,000 VND).",
      "link": "/budgets?month=2026-10",
      "params": { "categoryName": "Food", "month": "2026-10", "percent": 85, "spent": 850000, "amount": 1000000 },
      "read": false,
      "createdAt": "2026-10-31T03:00:00.000Z",
      "updatedAt": "2026-10-31T03:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1, "unreadNotifications": 1 }
}
```

**Errors**: 400 `"Page must be a whole number from 1"`, `"Limit must be a whole number from 1 to 50"`, `"Unread must be true or false"`.

### 47. GET /api/notifications/unread-count
Auth: yes. **200** – `{ "success": true, "data": { "count": 3 } }`.

### 48. PATCH /api/notifications/read-all
Auth: yes. No body. **200** – `{ "success": true, "data": { "updated": 3 } }` (how many were unread; 0 when none).

### 49. PATCH /api/notifications/:id/read
Auth: yes. No body. **200** – `data` is the notification, now read (also when it already was).
**Errors**: 404 `"Notification not found"` (also a malformed id or another user's notification).

### 50. DELETE /api/notifications/:id
Auth: yes. **200** – `{ "success": true, "data": { "_id": "..." } }`. **Errors**: 404 `"Notification not found"`.

---

## Push messages

The devices that show the notifications also while the app is closed (Web Push). Every notification that is created goes to all
devices of the user, but for one on which the app is open right now, in the language of the device. With the switch `quiet` on,
nothing goes out between 22:00 and 7:00 (Vietnam time): it waits until 7:00. A device that the push service does not know any more
is forgotten. Raising the `tokenVersion` of a user (a new password, "log out of all devices", an admin) signs out the devices too.

### 94. GET /api/push/key
Auth: yes. **200** – `{ "success": true, "data": { "publicKey": "BJ3x..." } }`. The pair of keys is made by the server the first time
and kept in the database, the private one sealed.

### 95. PUT /api/push/devices
Auth: yes, not for the demo account. Safe to repeat: the app sends it each time it is opened on a device that said yes. A user
has at most 10 devices; one more takes the place of the one that has not been used for the longest time. An address that
belonged to somebody else on the same device changes hands.

**Body**
```json
{
  "endpoint": "https://fcm.googleapis.com/fcm/send/...",
  "keys": { "p256dh": "BNcR...", "auth": "tBHI..." },
  "name": "Chrome · Android",
  "language": "vi"
}
```
**200** – `{ "success": true, "data": { "_id": "...", "name": "Chrome · Android" } }`.

**Errors**: 400 `PUSH_ADDRESS_INVALID` (only https addresses of the push services of Google, Mozilla, Microsoft and Apple are
taken), `VALIDATION_ERROR`; 403 `DEMO_READ_ONLY`.

### 96. DELETE /api/push/devices/:id
Auth: yes. Logging out in the app does it too. **200** – `{ "success": true, "data": { "_id": "..." } }`. **Errors**: 404 `DEVICE_NOT_FOUND`
(also a malformed id or a device of another user).

### 97. POST /api/push/devices/:id/test
Auth: yes. No body. Sends a real message, at most one every 5 seconds. **200** – `{ "success": true, "data": { "sent": true } }`.
**Errors**: 404 `DEVICE_NOT_FOUND`.

---

## Users

### 51. PATCH /api/users/me/preferences
Auth: yes. Changes only the fields that are sent; the others keep their value. At least one field. An account made before
these fields existed counts as theme `system`, light `hour`, week on `monday`, no language and all notification switches on but `monthly`.

**Body** (any of them)
```json
{ "theme": "dark", "weekStartsOn": "sunday", "language": "vi", "notifications": { "budget": false } }
```
- `theme`: `light`, `dark` or `system` (follows the device). The app applies it at once and keeps a copy in localStorage.
- `daylight`: the light over the scenes of the app: `hour` (default, follows the clock), `dawn`, `noon` or `dusk`. The dark
  theme always shows the night.
- `weekStartsOn`: `monday` or `sunday`. The calendar in Reports starts its weeks on that day.
- `language`: one of `en`, `vi`, `fr`, `de`, `es`, `zh-CN`, `ja`, `ko`. Signing in on another device opens the app in it.
- The demo account does not save `theme`, `daylight` and `language`: they stay on the device of the visitor (the answer is 200 as usual).
- `notifications`: at least one of the switches `entries`, `recurring`, `debts`, `budget`, `goals`, `weekly`, `monthly`, `quiet` (booleans) and
  `entryHour` (19, 20 or 21): about when the app asks for what was not written down.

**200** – `data` is the user (same as `GET /api/auth/me`), for example
`"preferences": { "theme": "dark", "daylight": "hour", "weekStartsOn": "sunday", "language": "vi", "notifications": { "entries": true, "recurring": true, "debts": true, "budget": false, "goals": true, "weekly": true, "monthly": false, "quiet": true, "entryHour": 21 } }`.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Nothing to update"`, `"Only notifications, theme, daylight, weekStartsOn, language can be changed"`, `"Theme must be one of light, dark, system"`, `"Daylight must be one of hour, dawn, noon, dusk"`, `"weekStartsOn must be one of monday, sunday"`, `"Language must be one of en, vi, fr, de, es, zh-CN, ja, ko"`, `"Notifications must be an object"`, `"Notifications can only have entries, recurring, debts, budget, goals, weekly, monthly, quiet, entryHour"`, `"entryHour must be one of 19, 20, 21"`, `"Notification setting \"budget\" must be true or false"` |

### 52. PATCH /api/users/me
Auth: yes. Changes the name. Any other field in the body (email, role...) is ignored.

**Body** `{ "name": "Minh Tri" }`

**200** – `data` is the user. **Errors**: 400 `"Name is required"` (`NAME_REQUIRED`), `"Name must be at most 50 characters"` (`NAME_TOO_LONG`).

### 53. PATCH /api/users/me/password
Auth: yes. Checks the current password, saves the new one (bcrypt) and raises the token version, so **every other device is
logged out**. The answer holds a new token for the device that asked; the client must store it.

**Body** `{ "currentPassword": "secret123", "newPassword": "a-better-secret" }`

**200** – `data` is `{ "token": "...", "user": { ... } }` (like login).

**Errors**

| Code | message |
|------|---------|
| 400 | `"Current password is required"` (`CURRENT_PASSWORD_REQUIRED`), `"New password must be at least 8 characters"` (`NEW_PASSWORD_TOO_SHORT`), `"Password must be at most 72 characters"` (`PASSWORD_TOO_LONG`), `"New password must be different from the current one"` (`PASSWORD_UNCHANGED`), `"Current password is incorrect"` (`WRONG_PASSWORD`) |

A wrong current password is a **400**, not a 401: the client logs the user out when it sees a 401.

### 54. POST /api/auth/logout-all
Auth: yes. No body. Raises the token version: every token made before, on every device, stops working. The device that
asked gets a new token and stays signed in (the app uses this for "Log out of all other devices").

**200** – `data` is `{ "token": "...", "user": { ... } }`.

### 55. GET /api/users/me/export
Auth: yes. No body. Everything the user owns, in one document. The app saves `data` as `ledgerling-data-YYYY-MM-DD.json`.
`version` is the shape of the file; endpoint 84 reads it again. Settings shows when the last copy was made (`lastBackupAt`).
It never contains the password hash, the hash of the recovery code, the token version or any `userId`. Transactions, budgets, recurring rules and templates
show their category as `category: { _id, name, type }`.

**200**
```json
{
  "success": true,
  "data": {
    "version": 1,
    "exportedAt": "2026-10-31T03:00:00.000Z",
    "profile": { "_id": "...", "name": "Minh Tri", "email": "tri@example.com", "preferences": {} },
    "categories": [],
    "transactions": [],
    "budgets": [],
    "recurringRules": [],
    "goals": [],
    "templates": [],
    "wallets": [],
    "transfers": [],
    "debts": []
  }
}
```
The route is declared before any route with a parameter, so `export` is never read as an id.

### 56. DELETE /api/users/me
Auth: yes. Deletes the user and every category, transaction, budget, recurring rule, goal, debt, wallet, transfer, template
and notification that belongs to the user. It cannot be undone.

**Body** `{ "password": "secret123" }`

**200** – `{ "success": true, "data": { "deleted": true } }`. The token is useless afterwards (the user is gone).

**Errors**: 400 `"Password is required"` (`PASSWORD_REQUIRED`), `"Password is incorrect"` (`WRONG_PASSWORD`).

---

### 61. PATCH /api/users/me/avatar
Auth: yes. Always changes the avatar of the signed-in user (a user id in the body is ignored). This route reads a JSON body of up to **200 kB**
(every other route 100 kB).

**Body** one of
```json
{ "type": "preset", "value": "fox" }
{ "type": "upload", "value": "data:image/webp;base64,UklGR..." }
```
- `preset`: one of the 32 ready-made avatars, in four groups of eight (the drawings are in `client/src/assets/avatars`):
  animals `cat dog panda rabbit fox penguin bear tiger`, food `cupcake milk strawberry avocado donut pancake boba onigiri`,
  nature `cloud tree mushroom sun flower moon cactus rainbow`, fun `robot astronaut dino ghost rocket alien blob gamepad`.
  A new account gets one of them at random.
- `upload`: a data URL of a JPEG, PNG or WebP photo, at most 120 kB once decoded (the app crops a square, shrinks it to 256x256 WebP of about 100 kB
  in the browser before sending it). The first bytes of the file must match its type.

**200** – `data` is the user with the new `avatar`.

**Errors**

| Code | message |
|------|---------|
| 400 | `"Unknown avatar"` / `"Avatar type must be preset or upload"` (`INVALID_AVATAR`), `"The photo must be a JPEG, PNG or WebP image"` (`INVALID_AVATAR_IMAGE`) |
| 401 | `TOKEN_MISSING`, `TOKEN_INVALID` |
| 403 | `"Not available in the demo account"` (`DEMO_READ_ONLY`) |
| 413 | `"Request body is too large"` (`PAYLOAD_TOO_LARGE`): the body is over 200 kB or the photo over 120 kB |

### 62. DELETE /api/users/me/avatar
Auth: yes. Removes the avatar; the app shows the first letter of the name on a color. Removing an avatar that is not there is fine.
**200** – `data` is the user without `avatar`. **Errors**: 401, 403 `DEMO_READ_ONLY`.

### 83. POST /api/users/me/recovery-code
Auth: yes, not the demo account. **Body** `{ "password": "secret123" }`.

**200** – `{ "success": true, "data": { "recoveryCode": "7KQM-X2RT-9BHW-C4NE" } }`. Only this answer shows it. The code from before stops
working. **Errors**: 400 `PASSWORD_REQUIRED`, `WRONG_PASSWORD`; 403 `DEMO_READ_ONLY`.

### 84. POST /api/users/me/import
Auth: yes, not the demo account. Reads the `data` of endpoint 55 again, also in another account. The body may have up to 25 MB; who
asks is checked before it is read.

**Body**
```json
{ "mode": "merge", "preview": true, "backup": { "version": 1, "exportedAt": "2026-10-31T03:00:00.000Z", "...": "..." } }
```
- `mode`: `merge` adds what is missing here and changes nothing that is there. `replace` first deletes everything the account holds
  (not the account itself).
- `preview`: `true` works everything out and saves nothing, so the numbers it answers are the ones that come out afterwards.

Everything gets a new id that follows from the old one and the account. So the same file brought in twice adds nothing the second
time, and a file can never reach the documents of somebody else. The values and what they say about each other are checked (a
payment is not more than its debt, savings match their goal, every category and wallet is there). All of it is saved, or nothing.

**200** – `data` is `{ exportedAt, inFile, added }`; the last two count `transactions`, `wallets`, `categories`, `budgets`, `debts`,
`goals`, `recurringRules`, `templates` and `transfers`.

**Errors**

| Code | message |
|------|---------|
| 400 | `"This file is not a backup of Ledgerling, or it is damaged"` (`BACKUP_INVALID`), `"This backup was made by a newer version of the app"` (`BACKUP_TOO_NEW`), `"Mode must be merge or replace"` |
| 403 | `DEMO_READ_ONLY` |
| 413 | `"This backup holds more than the app can bring in"` (`BACKUP_TOO_BIG`: more than 50,000 transactions or 2,000 of something else), `PAYLOAD_TOO_LARGE` |

## Admin

Every `/api/admin/*` route needs a token **and** `role: "admin"`: no token = **401**, a normal user = **403** `FORBIDDEN`
(`"You do not have permission to do this"`). The role is read from the database, never from the token. The server remembers it for at
most a minute, so a changed role applies after the next login, or within that minute.
An admin never sees the content of a user's transactions, only how many there are, and never a password hash.

The owner of the site is made by hand: `cd server && npm run make-admin -- tri@example.com` (it uses the database in `server/.env`;
the account must exist, and the person logs in again afterwards). The owner can give the role to others (endpoint 92). No admin, not
even a second owner, can disable, log out, delete, change or make a link for the owner; other admins are out of reach for everybody
but the owner; the demo account can only be looked at. What an admin does is written into a log (endpoint 89).

### 57. GET /api/admin/stats
Auth: admin. No body. Counts only. Days are Vietnam days (UTC+7): the last 30, today included, oldest first, and a day without anything is `0`.
"Active" = the user added at least one transaction in the last 7 days; `seenToday` counts who opened the app today.

**200**
```json
{
  "success": true,
  "data": {
    "totalUsers": 42,
    "seenToday": 3,
    "activeUsers7d": 17,
    "totalTransactions": 3150,
    "newUsersPerDay": [{ "date": "2026-10-02", "count": 0 }, "... 28 more ...", { "date": "2026-10-31", "count": 3 }],
    "transactionsPerDay": [{ "date": "2026-10-02", "count": 12 }, "... 28 more ...", { "date": "2026-10-31", "count": 54 }]
  }
}
```

### 58. GET /api/admin/users
Auth: admin. Newest accounts first.

| Query | Rule |
|-------|------|
| `q` | optional; part of the name or the email, case-insensitive, read as plain text (max 100 chars) |
| `page` | optional; whole number from 1, default 1 |
| `limit` | optional; whole number 1–50, default 10 |

**200** – `data` is an array and `meta` is `{ page, limit, total, totalPages }`.
```json
{
  "success": true,
  "data": [
    {
      "_id": "6720a1b2c3d4e5f601234567",
      "name": "Minh Tri",
      "email": "tri@example.com",
      "role": "user",
      "isOwner": false,
      "isDemo": false,
      "status": "active",
      "seenOn": "2026-10-31",
      "createdAt": "2026-10-27T03:00:00.000Z",
      "transactionCount": 128
    }
  ],
  "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 }
}
```
**Errors**: 400 `"Page must be a whole number from 1"`, `"Limit must be a whole number from 1 to 50"`, `"Search must be at most 100 characters"`.

### 59. PATCH /api/admin/users/:id/status
Auth: admin. **Body** `{ "status": "disabled" }` or `{ "status": "active" }`. Any other field is ignored.

Disabling raises the user's `tokenVersion`, so every token the user already has stops working (**401**), and the user cannot log in
(**403** `"Account disabled"`) until an admin enables the account again. Pressing Disable on an account that is already disabled changes nothing.
Enabling does not give old tokens back: the user logs in again.

**200** – `data` is the user in the shape of endpoint 58 (with the new `status`).

**Errors**

| Code | message |
|------|---------|
| 400 | `"Status must be one of active, disabled"` (`STATUS_INVALID`) |
| 403 | `"You cannot disable your own account"` (`CANNOT_DISABLE_SELF`), `"You cannot disable another admin"` (`CANNOT_DISABLE_ADMIN`) |
| 404 | `"User not found"` (`USER_NOT_FOUND`; also for a malformed id) |

### 90. POST /api/admin/users/:id/logout
Auth: admin. No body. For a phone that is lost: raises the token version of the user. **200** – the user in the shape of endpoint 58.
**Errors** of 90 to 93: 403 `"You cannot do this to your own account"` (`CANNOT_CHANGE_SELF`), `"Only the owner can do this to an admin, and
nobody to the owner"` (`ADMIN_PROTECTED`), `DEMO_READ_ONLY`; 404 `USER_NOT_FOUND`. 91 to 93 also ask for the password of the admin:
400 `PASSWORD_REQUIRED`, `WRONG_PASSWORD`.

### 91. POST /api/admin/users/:id/reset-link
Auth: admin. **Body** `{ "password": "..." }` (of the admin).

**200** – `{ "success": true, "data": { "token": "Vq3k...", "expiresAt": "2026-10-31T03:30:00.000Z" } }`. The app makes the address
`/reset-password#token` of it, for the admin to send. The server keeps only the hash of the token. It works once, for 30 minutes
(endpoint 82), and a new one takes the place of the one before.

### 92. PATCH /api/admin/users/:id/role
Auth: the owner. **Body** `{ "role": "admin", "password": "..." }` (`"user"` takes the role away). It applies to the next request of that
user. **200** – the user in the shape of endpoint 58. **Errors**: also 403 `"Only the owner can give or take the role"` (`OWNER_ONLY`).

### 93. DELETE /api/admin/users/:id
Auth: admin. **Body** `{ "password": "..." }`. Deletes the account and everything in it, like endpoint 56. It cannot be undone.
**200** – `{ "success": true, "data": { "deleted": true } }`.

### 85. GET /api/admin/site
Auth: admin.

**200**
```json
{
  "success": true,
  "data": {
    "isOwner": true,
    "registrationOpen": true,
    "storage": { "used": 155000000, "limit": 500000000, "percent": 31, "full": false },
    "people": 6,
    "announcementsLeft": 3
  }
}
```
`storage` is the size of the documents and their indexes, remembered for ten minutes. From 80 percent on, `full` is `true` and nobody
new can register; everybody who has an account goes on as before. `people` is who a message to all would reach.

### 86. PATCH /api/admin/site
Auth: admin. **Body** `{ "registrationOpen": false }`. **200** – as endpoint 85. **Errors**: 400 `"registrationOpen must be true or false"`.

### 87. POST /api/admin/announcements
Auth: admin. **Body** `{ "title": "Something new", "text": "Your book can now be saved as one file." }` (1–60 and 1–240 characters).

**202** – as endpoint 85. Everybody gets it as a notification (`announcement`, no switch turns it off) a moment later, once; disabled
accounts and the demo get none. **Errors**: 400 for a text that is missing or too long, 429 `"At most 3 messages a day"` (`ANNOUNCEMENT_LIMIT`).

### 88. POST /api/admin/demo
Auth: admin. No body. **202** – as endpoint 85. The demo account gets its first data again, counted back from today; who looks at it
stays signed in.

### 89. GET /api/admin/log
Auth: admin. `page` and `limit` as in endpoint 58. The newest first; an entry is kept for a year, and no route changes or deletes one.

**200** – `data` is an array like
`[{ "_id": "...", "action": "linkMade", "admin": "Minh Tri", "person": "Thu Mai", "createdAt": "2026-10-31T03:00:00.000Z" }]`. `action` is one of
`disabled`, `enabled`, `signedOut`, `linkMade`, `deleted`, `madeAdmin`, `madeUser`, `opened`, `closed`, `announced`, `demoRefreshed`.
`person` is the name of the account, or the title of a message.
