# Architecture

Ledgerling is a classic three-part web app: a React single-page app on Vercel, a REST API with Express on Render and a
MongoDB Atlas database. A Socket.IO server runs inside the same Node.js process as the API.

```mermaid
flowchart TB
    subgraph Client["client/ (React 19, Vite)"]
        Pages["pages/ and components/"]
        Ctx["context/<br/>Auth, Theme, Socket, Toast"]
        Data["data/<br/>every answer that is kept<br/>(TanStack Query)"]
        ApiLayer["api/<br/>one small layer on fetch"]
        IDB[("IndexedDB<br/>the copy on this device")]
        I18n["i18n/ + locales/"]
        SWC["service worker<br/>the files of the app<br/>(vite-plugin-pwa, Workbox)"]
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

    Pages --> Data --> ApiLayer
    Data <--> IDB
    Pages --> Ctx --> ApiLayer
    ApiLayer -->|"REST, Bearer JWT"| App --> Routes --> Ctrl --> Svc --> Models --> DB
    Svc --> RT
    RT -->|"data:changed, notification:new"| Ctx
    Ctx -->|what changed| Data
    SWC -.-> Pages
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
    participant D as data/ (kept answers)
    participant Ax as api/client.js
    participant MW as app.js middlewares
    participant RA as requireAuth
    participant V as validateTransaction
    participant C as transactionController
    participant S as transactionService
    participant DB as MongoDB
    participant IO as Socket.IO

    UI->>D: show the new row at once, close the form
    UI->>Ax: createTransaction({ categoryId, amount, date, ... })
    Ax->>MW: POST /api/transactions<br/>Authorization: Bearer token, X-Socket-Id, X-Language
    MW->>MW: helmet, CORS, rate limit, 100 kB JSON, no $ keys
    MW->>RA: router
    RA->>DB: find user by id from the token<br/>(remembered for 60 s)
    RA-->>RA: same tokenVersion? account active?
    RA->>V: req.user = { id, role, isDemo, language }
    V-->>V: whole VND 1..999,999,999,999, real day, tags, drop unknown fields
    V->>C: cleaned req.body
    C->>S: createTransaction(req.user.id, body)
    S->>DB: category of this user? wallet of this user?
    S->>DB: insert transaction (type copied from the category)
    S->>DB: budget level crossed? create notification (dedupeKey)
    S-->>C: transaction
    C-->>Ax: 201 { success: true, data }<br/>X-Changed: transactions
    MW-)IO: liveChanges: data:changed { resource: "transactions" }<br/>to the user's other devices
    Ax->>D: what shows transactions is out of date
    D->>Ax: the open page asks again, in the background
    Ax-->>UI: success toast
```

1. The row is in the list before the API has answered, and the form is gone ([below](#why-nothing-has-to-be-waited-for)).
   The page calls a function of `client/src/api/transactions.js`. Every call goes through `client/src/api/client.js`, a small
   layer on the browser's own `fetch`, which adds the token from `localStorage`, the id of this device's socket and the
   language the app shows (`X-Language`).
2. `app.js` runs the shared middlewares. The rate limit counts the visitor by Cloudflare's `CF-Connecting-IP` header on
   Render, or `req.ip` elsewhere.
3. `requireAuth` verifies the JWT, then reads the user: the token's `tv` must equal the user's `tokenVersion`, and the account
   must be `active`. The user is remembered for at most 60 seconds (`utils/memory.js`), and every change of the account makes the
   server forget it (the hooks of `models/User.js`). So a changed password or a disabled account stops old tokens at once.
   An account made by an older version of the app is brought up to date here
   ([see below](#accounts-made-by-an-older-version)).
4. The validation middleware turns every field into the type it expects and refuses anything else with a stable code
   (`AMOUNT_INVALID`, `DATE_INVALID`, ...). Unknown fields are dropped, so a client can never set `userId` or `type`.
5. The service checks that the category and the wallet belong to the same user (another user's id answers 404), saves the
   transaction and may create a budget notification.
6. When the answer is sent, `liveChanges` (mounted in front of the whole router) tells the user's other devices that
   `transactions` changed. The device that made the change is skipped through `X-Socket-Id`: it reads the same from the header
   `X-Changed` of the answer.
7. A refused change is taken back on the screen, and a message says why, in the user's language from the `code` of the error
   (`translateApiError`). The form opens again with everything that was typed, as long as its page is still open. On a 401 the client drops the token and the app shows
   "Session expired".

## Why nothing has to be waited for

The API is a small server that sleeps after 15 quiet minutes. The app is built so that a person does not notice.

- **One place keeps every answer** (`client/src/data/`, TanStack Query). A page asks through `useAnswer(question)`, and every
  question is written once, in `queries.js`. A page that was open before shows its numbers at once. While the live connection is
  up the app hears of every change of the person's own data, so an answer is good for ten minutes; without the connection a
  page asks again when it opens and its answer is older than 30 seconds.
- **What a write changes is written once** (`changes.js`): a transaction changes the wallets, the budgets, the reports and so on.
  The app looks there for its own writes (the header `X-Changed`) and for those of the other devices (`data:changed`). What is on
  the screen is asked for again in the background, the rest when it opens.
- **A copy on the device** (`storage.js`, IndexedDB) holds the answers. One that is older than 7 days is not shown any more and
  is deleted when the app opens. The app opens with the last numbers
  while the session is checked in the background, and a small line says "Updating" if that takes long. The copy belongs to one
  account: logging out, an ended session and another account delete it.
- **Changes show at once.** A new, changed or deleted row is on the screen before the API has answered (`useSave`,
  `useQuickChange`). Until then nothing in it can be pressed (`utils/locked.js`). Somebody who closes the app meanwhile is
  asked first, and the request outlives the page (`utils/leaving.js`). Amounts that the server has to work out, like a payment of a debt or money for a savings goal, wait for the
  answer. A deleted transaction can be brought back for 5 seconds, also from another page (`deletions.js`).
- **Few questions.** `GET /dashboard` answers everything the Dashboard shows, and `GET /lookups` the lists that the forms and the
  filters need. Pages do not know about them: questions that are asked in the same moment are put together
  (`api/together.js`). A page opens with two questions at most (`client/e2e/speed.spec.js`), and the Dashboard costs at most 15
  MongoDB commands (`server/tests/dashboard.test.js`).
- **Little code at first.** The first download is what every page needs (React, the router, the English texts, the kept
  answers), below the limit of `npm run size`. The frame of the app, every page, the dialogs, the charts, Socket.IO and the code
  that moves things come when they are needed, or a moment before: the menu gets a page ready while the mouse is on its way to
  the link (`config/pages.js`). The small pieces that many pages share are one file (`client/scripts/sharedParts.js`): a hundred
  small files cost more time than they save.
- **A download that fails takes little with it.** Without the code of a page the menu stays, without that of a dialog the press
  has failed, and without that of a chart only the drawing is missing. The page is loaded again by itself once there is a
  network (`utils/codeReload.js`).
- **Little drawing.** The React Compiler lets a component draw again only when something it shows has changed. It cannot see
  that a text depends on the language, the theme or the day, so these empty its memory (`utils/compilerMemory.js`). ESLint
  refuses a component that the compiler would leave out. Only the layout that fits the screen is drawn, a list has at most 20
  rows per page, and nothing is blurred on a surface that moves.
- **Nothing jumps.** A page that waits draws everything it knows already (titles, labels, buttons) and keeps the place of every
  number, card and chart that comes (`components/Skeleton`, `client/e2e/layout-shift.spec.js`).

`npm run perf` measures it on a real build with 5,000 transactions ([testing.md](testing.md)).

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
- Rules that were due and notifications are made by the server itself, so all devices of the user hear of them.
- A write that changes two lists announces both: savings and debts also make transactions, so `/goals` announces `goals`
  and `transactions`, and `/debts` announces `debts` and `transactions`. A transfer announces `wallets`.
- On the client, `SocketContext.jsx` owns the connection while someone is signed in, and `data/useLiveAnswers.js` hands what
  it hears to the kept answers. Pages have nothing to do with it. After a lost connection, and on a new day in Vietnam, every
  kept answer counts as out of date.
- The first numbers are on screen before the connection is there. The server therefore says again what changed in the last 10
  seconds to every device that connects.
- A tab in the background remembers what changed and asks when somebody looks at it again. When more than five devices are
  connected to one account (a class that tries the demo), the server collects the changes and announces them together.
- The tabs of one browser share the token (`context/useTokenChanges.js`): a log out closes all of them, a session that expired
  says so in all of them, and a new token after a changed password is used by all of them.
- "Log out of all devices", a new password, a disabled or deleted account call `disconnectUser`, which closes every open
  socket of that user.

## Offline mode (PWA)

- `vite-plugin-pwa` builds a Workbox service worker with `registerType: 'autoUpdate'`. The built files are precached, so
  the app opens without a network.
- The service worker keeps the files of the app only, fonts and avatars included. The numbers come from the copy on the device
  ([above](#why-nothing-has-to-be-waited-for)), so there is one place that keeps data and one place that deletes it.
- While offline, an `OfflineBanner` is shown and every write button is disabled (`useOnline`): a write is never queued
  and replayed later, so nothing can be saved twice.
- The app can be installed from the browser or from **Settings → App**.

## Recurring rules without a cron job

The free Render server sleeps, so a timer would not run. Instead, the requests that show transactions, or numbers made of
them, first call `processDueRules(userId)`, which creates the transactions that are due up to today (Vietnam time):
`GET /auth/me` (the number on the bell), `/dashboard`, `/transactions`, `/stats/summary`, `/stats/daily`, `/budgets`,
`/wallets`, `/lookups`, `/recurring`, `/reports/monthly`, `/reports/yearly` and `/insights`. The server remembers whom it has
looked after today, so this happens once a day, and again after a rule has changed. Two guards make it safe when several
requests arrive at once: a partial unique index on `(recurringRuleId, date)` and a conditional `findOneAndUpdate` that moves
`nextRunDate` only from the value it read.

## Accounts made by an older version

New features can need new data, such as the four debt categories. An account made before them is brought up to date by
the API itself, so a deploy needs no migration script. `User.dataVersion` says how far the account is. When it is too
low, `requireAuth` calls `upgradeAccount` (`server/src/services/upgradeService.js`) once, on the first request that says
the language of the user (saved on the account, or in the `X-Language` header). The copy of the app a browser still has
from before the update does not send that header, so it can never give a Vietnamese account English categories. The
upgrade adds the default categories the account does not have yet and never changes or deletes what is there. Two
requests at the same moment are safe: the unique indexes refuse a second copy.

## Internationalization

- `client/src/i18n/index.js` sets up i18next with `react-i18next`. It reads the choice from `localStorage`
  (`ledgerling.language`), never the language of the browser. The signed-in user's preference is applied when the app opens, so the choice
  follows the account across devices.
- `en.json` is part of the main bundle; the other languages are separate files loaded the first time they are
  chosen, which keeps the first page small.
- `<html lang>` follows the language, and `:lang(zh-CN)`, `:lang(ja)`, `:lang(ko)` switch to a system font of that script. The
  app's own fonts are part of it (`src/styles/fonts.css`), so no other website is asked for them.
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
| `src/api/` | One file per resource on top of `client.js`; nothing else in the app sends a request |
| `src/data/` | The kept answers: the questions, what a write changes, changes that show at once, the copy on the device |
| `src/context/` | Auth (token, user, session expired), theme, socket, toasts, unsaved changes |
| `src/hooks/` | `useDialogs`, `useSave` (a form that closes at once), `useQuickChange`, `useModal`, `useOnline`, `useHotkeys`, `useTour` ... |
| `src/pages/` | One page per route, each a file of its own that is downloaded when it opens |
| `src/components/` | Shared UI written by hand: Form (its fields, and what is wrong with them), Button, Modal, ConfirmDialog, Drawer, Select, DatePicker, Switch, Toast, CommandPalette, Tour ... |
| `src/config/` | `navItems.js` (menu), `pages.js` (the code and the questions of each page), breadcrumbs, the sections of Settings |
| `src/styles/tokens.css` | Every color, font, radius, shadow and spacing as CSS variables; components never hardcode them |
| `src/utils/` | Formatting, Vietnam dates, CSV, the quick-add parser, loading code when it is needed |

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
| `middlewares/requireAuth.js` | JWT signature, expiry, `tokenVersion`, account status (remembered for 60 seconds at most, forgotten when the account changes) |
| `middlewares/requireRole.js`, `blockDemo.js` | admin-only routes, and what the shared demo account may not do |
| `services/*` | every query filtered by `userId` from the token; another user's id answers 404 |
| `client/vercel.json` | `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` |
