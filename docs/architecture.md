# Architecture

Ledgerling is a classic three-part web app: a React single-page app on Vercel, a REST API with Express on Render and a
MongoDB Atlas database. A Socket.IO server runs inside the same Node.js process as the API.

```mermaid
flowchart TB
    subgraph Client["client/ (React 19, Vite)"]
        Pages["pages/ and components/"]
        Ctx["context/<br/>Auth, Theme, Socket, Notifications, Toast"]
        ApiLayer["api/<br/>one Axios instance"]
        I18n["i18n/ + locales/"]
        SWC["service worker<br/>(vite-plugin-pwa, Workbox)"]
    end
    subgraph Server["server/ (Node.js 24, Express 5)"]
        App["app.js<br/>helmet, compression, CORS,<br/>rate limits, JSON limits,<br/>operator filter"]
        Routes["routes/<br/>path + Swagger + validation"]
        Ctrl["controllers/"]
        Svc["services/"]
        Models["models/ (Mongoose)"]
        RT["realtimeService<br/>(Socket.IO)"]
    end
    DB[("MongoDB Atlas")]

    Pages --> Ctx --> ApiLayer
    ApiLayer -->|"REST, Bearer JWT"| App --> Routes --> Ctrl --> Svc --> Models --> DB
    Svc --> RT
    RT -->|"data:changed, notification:new"| Ctx
    ApiLayer -.->|GET| SWC
```

## Server layers

| Layer | Folder | Job | Example |
|-------|--------|-----|---------|
| App | `server/src/app.js` | Middlewares for every request: security headers, gzip, CORS allow-list, rate limits, body size, refusing MongoDB operators | `createApp()` |
| Route | `server/src/routes/` | The path, the Swagger comment and the chain of middlewares | `router.post("/", validateCreateTransaction, create)` |
| Middleware | `server/src/middlewares/` | `requireAuth`, `requireRole("admin")`, `blockDemo`, one `validate*.js` per resource, `liveChanges`, `errorHandler` | `validateTransaction.js` |
| Controller | `server/src/controllers/` | Reads `req`, calls one service, answers `{ success, data }` with the right status | `transactionController.create` |
| Service | `server/src/services/` | Business rules: ownership, money checks, recurring rules, balances, savings, debts, notifications | `transactionService.createTransaction` |
| Model | `server/src/models/` | Mongoose schemas and indexes | `Transaction.js` |

Errors are made with `httpError(status, message, code)` (`server/src/utils/httpError.js`) in any layer and turned into
`{ success: false, message, code }` by `errorHandler.js`. A stack trace never reaches the client.

## The walk of one request

What happens when a user saves a new expense on the Transactions page:

```mermaid
sequenceDiagram
    autonumber
    participant UI as TransactionFormDialog (React)
    participant Ax as api/axios.js
    participant MW as app.js middlewares
    participant RA as requireAuth
    participant V as validateTransaction
    participant C as transactionController
    participant S as transactionService
    participant DB as MongoDB
    participant IO as Socket.IO

    UI->>Ax: createTransaction({ categoryId, amount, date, ... })
    Ax->>MW: POST /api/transactions<br/>Authorization: Bearer token, X-Socket-Id, X-Language
    MW->>MW: helmet, CORS, rate limit, 100 kB JSON, no $ keys
    MW->>RA: router
    RA->>DB: find user by id from the token
    RA-->>RA: same tokenVersion? account active?
    RA->>V: req.user = { id, role, isDemo, language }
    V-->>V: whole VND 1..999,999,999,999, real day, tags, drop unknown fields
    V->>C: cleaned req.body
    C->>S: createTransaction(req.user.id, body)
    S->>DB: category of this user? wallet of this user?
    S->>DB: insert transaction (type copied from the category)
    S->>DB: budget level crossed? create notification (dedupeKey)
    S-->>C: transaction
    C-->>Ax: 201 { success: true, data }
    MW-)IO: liveChanges: data:changed { resource: "transactions" }<br/>to the user's other devices
    Ax-->>UI: success toast, the list loads again
```

1. The page calls a function of `client/src/api/transactions.js`. Every call goes through `client/src/api/axios.js`,
   which adds the token from `localStorage`, the id of this device's socket and the language the app shows
   (`X-Language`).
2. `app.js` runs the shared middlewares. The rate limit counts the visitor by Cloudflare's `CF-Connecting-IP` header on
   Render, or `req.ip` elsewhere.
3. `requireAuth` verifies the JWT, then reads the user from the database: the token's `tv` must equal the user's
   `tokenVersion`, and the account must be `active`. So a changed password or a disabled account stops old tokens at once.
   An account made by an older version of the app is brought up to date here
   ([see below](#accounts-made-by-an-older-version)).
4. The validation middleware turns every field into the type it expects and refuses anything else with a stable code
   (`AMOUNT_INVALID`, `DATE_INVALID`, ...). Unknown fields are dropped, so a client can never set `userId` or `type`.
5. The service checks that the category and the wallet belong to the same user (another user's id answers 404), saves the
   transaction and may create a budget notification.
6. When the answer is sent, `liveChanges` (mounted in front of the whole router) tells the user's other devices that
   `transactions` changed. The device that made the change is skipped through `X-Socket-Id`.
7. On a 401 the Axios interceptor drops the token and the app shows "Session expired". Any other error is shown in the
   user's language from its `code` (`translateApiError`).

## How money is counted

Wallet balances, month totals and what is left of a debt are not stored. The services add them up from the transactions,
the transfers and the savings on every read, so they always agree with the history. Each kind of movement counts in its
own way:

| What happens | Saved as | Actual balance | Available | Income and expense |
|--------------|----------|----------------|-----------|--------------------|
| Money earned | transaction of type `income` | goes up | goes up | income |
| Money spent | transaction of type `expense` | goes down | goes down | expense, "actually spent" |
| Money set aside for a savings goal | contribution of the goal and a savings line (an `expense` with a `goalId`) | stays | goes down | expense, "savings" |
| Money taken back from a goal | the same two, with a negative amount | stays | goes up | lowers the savings part of the expense |
| Borrowing money, collecting a debt | transaction of type `debt` | goes up | goes up | not counted |
| Lending money, paying a debt back | transaction of type `debt` | goes down | goes down | not counted |
| Transfer between two wallets | transfer | moves from one to the other | moves too | not counted |

- **Wallets** (`walletService.js`) return three numbers: `balance` is the money really there, `saved` is the part set
  aside for goals, and `available` is the first minus the second. The app records what really happened, so money can
  leave a wallet beyond what is available, even beyond its balance: the numbers then go below zero, and the form warns
  before saving (`overAvailable` in `client/src/utils/wallets.js`).
- **Savings** (`contributionService.js`): a contribution and its savings line have the same `_id`, so one is always found from
  the other. At most the available money of the wallet can be set aside, and at most what the goal holds in that wallet
  can be taken back. The line cannot be edited on the Transactions page, and deleting it there takes the contribution
  back. `utils/savingLines.js` says how much each line counts, and `matchLines` makes the stored lines agree with it
  after every change.
- **Debts** (`debtService.js`): `POST /debts` makes the debt and the transaction that opens it. A payment is a normal
  `POST /transactions` with a "Repay debt" or "Collect debt" category and the `debtId`, never more than what is left.
  What is paid, what is left and whether the debt is settled come from these transactions. Interest is an expense or an
  income of its own.
- **Budgets** (`budgetService.js`) count the expenses of one category in a month: `ok` below 80% of the limit, `warning`
  from 80% to 100%, `over` above 100%.
- **Two requests at the same moment:** taking money back from a goal is checked and done in one atomic update. What depends
  on more than one document (the available money of a wallet, what is left of a debt) is checked before a change and again
  after it is saved: when another request passed the limit meanwhile, the change is undone and refused.

## Real-time sync

- `server/src/services/realtimeService.js` attaches Socket.IO to the HTTP server. The handshake sends the JWT and runs
  the same checks as `requireAuth`. Each socket joins the room `user:<id>`, so an event can only reach its own user.
- Events carry no data: `data:changed { resource }` and `notification:new { id, type }`. A client that hears one asks the
  normal, protected API again. A bug in the socket code can therefore never leak data.
- A write that changes two lists announces both: savings and debts also make transactions, so `/goals` announces `goals`
  and `transactions`, and `/debts` announces `debts` and `transactions`. A transfer announces `wallets`.
- On the client, `SocketContext.jsx` owns the connection while someone is signed in. Pages subscribe through
  `useLiveRefresh(['transactions', 'categories'], refetch)`, which also refetches after a lost connection comes back.
- "Log out of all devices", a new password, a disabled or deleted account call `disconnectUser`, which closes every open
  socket of that user.

## Offline mode (PWA)

- `vite-plugin-pwa` builds a Workbox service worker with `registerType: 'autoUpdate'`. The built files are precached, so
  the app opens without a network.
- API reads (`GET /api/*`, except `/health` and the CSV export) use **NetworkFirst** with a 5 second timeout: online the
  answer is fresh; offline, or while the free server is waking up, the last saved copy is used (up to 200 answers, 7 days).
- The saved answers are deleted on logout and when another account signs in, so one person never sees another's data.
- While offline, an `OfflineBanner` is shown and every write button is disabled (`useOnline`): a write is never queued
  and replayed later, so nothing can be saved twice.
- The app can be installed from the browser or from **Settings → App**.

## Recurring rules without a cron job

The free Render server sleeps, so a timer would not run. Instead, `GET /transactions`, `/stats/summary`, `/stats/daily`,
`/budgets`, `/recurring`, `/reports/monthly`, `/reports/yearly` and `/insights` first call `processDueRules(userId)`,
which creates the transactions that are due up to today (Vietnam time). Two guards make it safe when the Dashboard sends
several requests at once: a partial unique index on `(recurringRuleId, date)` and a conditional `findOneAndUpdate` that
moves `nextRunDate` only from the value it read.

## Accounts made by an older version

New features can need new data, such as the four debt categories. An account made before them is brought up to date by
the API itself, so a deploy needs no migration script. `User.dataVersion` says how far the account is. When it is too
low, `requireAuth` calls `upgradeAccount` (`server/src/services/upgradeService.js`) once, on the first request that says
the language of the user (saved on the account, or in the `X-Language` header). The copy of the app a browser still has
from before the update does not send that header, so it can never give a Vietnamese account English categories. The
upgrade adds the default categories the account does not have yet and never changes or deletes what is there. Two
requests at the same moment are safe: the unique indexes refuse a second copy.

## Internationalization

- `client/src/i18n/index.js` sets up i18next with `react-i18next` and the browser language detector, reading only
  `localStorage` (`ledgerling.language`). The signed-in user's preference is applied when the app opens, so the choice
  follows the account across devices.
- `en.json` is part of the main bundle; the other languages are separate files loaded the first time they are
  chosen, which keeps the first page small.
- `<html lang>` follows the language, and `:lang(zh-CN)`, `:lang(ja)`, `:lang(ko)` switch to a system font of that script.
- Dates, months and numbers go through `Intl` in `client/src/utils/format.js`. Money is always VND, written `2.000.000đ`
  in Vietnamese and `2,000,000 ₫` in English.
- The API writes `message` in English for people reading logs and Postman, and a stable `code` that the client
  translates (`errors.<code>` in each locale file).
- A few texts are saved in the data itself: the default categories and the Cash wallet of a new account, and the note of
  each savings line. The API writes them in the language saved on the account, else in the one the app shows
  (`X-Language`), else in English.
- `npm run i18n:check` fails when any language misses a key or has an extra one.

## Client structure

| Folder | Job |
|--------|-----|
| `src/api/` | One file per resource; nothing else in the app calls Axios |
| `src/context/` | Auth (token, user, session expired), theme, socket, notifications count, toasts, unsaved changes |
| `src/hooks/` | `useLoad` (loading, empty and error states), `useLiveRefresh`, `useOnline`, `useHotkeys`, `useUndoDelete`, `useTour` ... |
| `src/pages/` | One page per route, loaded with `React.lazy` |
| `src/components/` | Shared UI written by hand: Button, Modal, Drawer, Select, DatePicker, Toast, CommandPalette, Tour ... |
| `src/config/` | `navItems.js` (menu), breadcrumbs, the sections of Settings |
| `src/styles/tokens.css` | Every color, font, radius, shadow and spacing as CSS variables; components never hardcode them |
| `src/utils/` | Formatting, Vietnam dates, CSV, the quick-add parser, the API cache cleanup |

## Pages

The routes of `client/src/App.jsx`. The pages from the Dashboard to the Admin pages need an account. Without one, `/`
leads to `/welcome` and every other page to `/login`.

<!-- facts:pages -->

| Path | Component | What it is |
|------|-----------|------------|
| `/welcome` | `WelcomePage` | The landing page: what the app does, with **Try the demo** and **Get started** |
| `/about` | `StaticPage` | About the project |
| `/privacy` | `StaticPage` | What is stored and who can read it |
| `/terms` | `StaticPage` | The rules of use |
| `/login` | `LoginPage` | Sign in |
| `/register` | `RegisterPage` | Create an account |
| `/` | `DashboardPage` | The month at a glance: totals, wallets, the chart by day, budgets, savings and debts |
| `/transactions` | `TransactionsPage` | The list with search, filters, sorting, bulk actions and CSV |
| `/categories` | `CategoriesPage` | The three groups of categories: expenses, income, debts |
| `/budgets` | `BudgetsPage` | A limit per category and month |
| `/recurring` | `RecurringPage` | Weekly and monthly rules, and what they will do next |
| `/savings` | `GoalsPage` | Savings goals and the history of each one |
| `/goals` | `GoalsRedirect` | The old address of the Savings page, kept for old links |
| `/debts` | `DebtsPage` | What you owe and what others owe you |
| `/wallets` | `WalletsPage` | Wallets with their three numbers, and transfers |
| `/reports` | `ReportsPage` | A month or a year in charts, and a calendar of the spending |
| `/notifications` | `NotificationsPage` | Alerts about budgets, savings and recurring rules |
| `/settings/:section?` | `SettingsPage` | Profile, security, appearance, the first day of the week, notifications, the app, data and deleting the account |
| `/admin` | `AdminPage` | Statistics of the whole app, for the admin role only |
| `/admin/users` | `AdminUsersPage` | The accounts, for the admin role only |
| `*` | `NotFoundPage` | Any other address |

<!-- /facts -->

## Security in one place

| Where | What |
|-------|------|
| `app.js` | helmet headers, CORS allow-list from `CLIENT_URL`, rate limits, body size limits, `query parser: simple` |
| `middlewares/sanitizeInput.js` | refuses `$` keys and dotted keys in a body, `$` and `[` in a query |
| `middlewares/requireAuth.js` | JWT signature, expiry, `tokenVersion`, account status read from the database |
| `middlewares/requireRole.js`, `blockDemo.js` | admin-only routes, and what the shared demo account may not do |
| `services/*` | every query filtered by `userId` from the token; another user's id answers 404 |
| `client/vercel.json` | `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` |
