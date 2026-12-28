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
    subgraph Server["server/ (Node.js 24, Express 5, TypeScript)"]
        App["app.ts<br/>helmet, compression, CORS,<br/>rate limits, JSON limits,<br/>operator filter"]
        Mount["core/http/mount.ts<br/>who asks, zod, ETag,<br/>one change per write"]
        Svc["modules/*<br/>routes, schema, service, model"]
        Ledger["modules/ledger<br/>the sums of every month"]
        Events["core/events<br/>what a write means for others"]
        RT["realtime.ts<br/>(Socket.IO)"]
    end
    DB[("MongoDB Atlas")]

    Pages --> Data --> ApiLayer
    Data <--> IDB
    Pages --> Ctx --> ApiLayer
    ApiLayer -->|"REST, Bearer JWT"| App --> Mount --> Svc --> DB
    Svc --> Ledger --> DB
    Mount --> Events --> RT
    RT -->|"data:changed, notification:new"| Ctx
    Ctx -->|what changed| Data
    SWC -.-> Pages
```

## The server

It is written in TypeScript, and Node.js 24 runs the files as they are: there is no build step. `npm run typecheck` looks for
mistakes, and only syntax that can be erased is allowed. The code is cut by feature, not by kind of file:

| Folder | Job |
|--------|-----|
| `server/src/app.ts`, `server.ts` | The Express app with what every request goes through, and the start of the real server |
| `server/src/api.ts` | The list of all route groups |
| `server/src/core/http/` | How a route is written down (`route.ts`), answered (`mount.ts`) and documented (`openapi.ts`) |
| `server/src/core/db/` | The connection, `change()` for every write, the versions of documents, pages of a list |
| `server/src/core/events/`, `core/jobs/` | What a write means for the other parts of the app, and work that nobody waits for |
| `server/src/modules/<feature>/` | `...Routes.ts`, `...Schema.ts` (zod), `...Service.ts`, the Mongoose model and the tests of one feature |
| `server/src/migrations/` | Steps that bring an existing database up to date |

**A route is data.** It names its path, the zod schemas of what comes in and goes out, the errors it can give and the function
that does the work:

```ts
post("/", { summary: "Create a recurring rule", body: newRule, status: 201, answer: RecurringRule, errors: WRONG },
  ({ userId, body }) => rules.createRule(userId, body));
```

`mount.ts` answers from it and `openapi.ts` writes Swagger UI from it, so the two cannot disagree. In the tests every
answer is compared with its documentation, and one that has an undocumented field or error code fails.

Errors are made with `fail(code, message)` (`server/src/core/errors.ts`, which also knows the status of each code) and turned
into `{ success: false, message, code }` by `errorHandler.ts`. A stack trace never reaches the client. The API answers under
`/api/v1` and, for everything that knew it before it had a number, under `/api`.

## The walk of one request

What happens when a user saves a new expense on the Transactions page:

```mermaid
sequenceDiagram
    autonumber
    participant UI as TransactionFormDialog (React)
    participant D as data/ (kept answers)
    participant Ax as api/client.ts
    participant MW as app.ts middlewares
    participant M as mount.ts
    participant S as transactionService
    participant L as ledger
    participant DB as MongoDB
    participant IO as Socket.IO

    UI->>D: show the new row at once, close the form
    UI->>Ax: createTransaction({ categoryId, amount, date, ... })
    Ax->>MW: POST /api/transactions<br/>Authorization: Bearer token, X-Socket-Id, X-Language, Idempotency-Key
    MW->>MW: helmet, CORS, rate limit, 100 kB JSON, no $ keys
    MW->>M: the route
    M->>DB: find user by id from the token<br/>(remembered for 60 s)
    M-->>M: same tokenVersion? account active?
    M-->>M: zod: whole VND 1..999,999,999,999, real day, tags, drop unknown fields
    M->>DB: start a transaction, count the write (seq + 1)
    M->>DB: this Idempotency-Key was answered before? then the same answer again
    M->>S: createTransaction(userId, body)
    S->>DB: category of this user? wallet of this user?
    S->>DB: insert transaction (type copied from the category)
    S-->>M: transaction
    M->>L: add up the months that were touched
    L->>DB: the new sums, the events, the kept answer
    M->>DB: commit: all of it, or nothing
    M-)IO: data:changed { resource: "transactions", seq }<br/>to the user's other devices
    M-)DB: budget level crossed? create notification
    M-->>Ax: 201 { success: true, data }<br/>X-Changed: transactions
    Ax->>D: what shows transactions is out of date
    D->>Ax: the open page asks again, in the background
    Ax-->>UI: success toast
```

1. The row is in the list before the API has answered, and the form is gone ([below](#why-nothing-has-to-be-waited-for)).
   The page calls a function of `client/src/api/transactions.ts`. Every call goes through `client/src/api/client.ts`, a small
   layer on the browser's own `fetch`, which adds the token from `localStorage`, the id of this device's socket and the
   language the app shows (`X-Language`).
2. `app.ts` runs the shared middlewares. The rate limit counts the visitor by Cloudflare's `CF-Connecting-IP` header on
   Render, or `req.ip` elsewhere.
3. `requireAuth` verifies the JWT, then reads the user: the token's `tv` must equal the user's `tokenVersion`, and the account
   must be `active`. The user is remembered for at most 60 seconds (`core/memory.ts`), and every change of the account makes the
   server forget it (the hooks of `modules/users/User.ts`). So a changed password or a disabled account stops old tokens at once.
   An account made by an older version of the app is brought up to date here
   ([see below](#accounts-made-by-an-older-version)).
4. The zod schema of the route turns every field into the type it expects and refuses anything else with a stable code
   (`AMOUNT_INVALID`, `DATE_INVALID`, ...). Unknown fields are dropped, so a client can never set `userId` or `type`.
5. The service checks that the category and the wallet belong to the same user (another user's id answers 404) and saves the
   transaction. Everything a write saves is one MongoDB transaction ([below](#every-write-is-one-change)).
6. When it is saved, the user's other devices hear that `transactions` changed, and the budgets are looked at. The device that
   made the change is skipped through `X-Socket-Id`: it reads the same from the header `X-Changed` of the answer.
7. A refused change is taken back on the screen, and a message says why, in the user's language from the `code` of the error
   (`translateApiError`). The form opens again with everything that was typed, as long as its page is still open. On a 401 the client drops the token and the app shows
   "Session expired".

## Why nothing has to be waited for

The API is a small server that sleeps after 15 quiet minutes. The app is built so that a person does not notice.

- **One place keeps every answer** (`client/src/data/`, TanStack Query). A page asks through `useAnswer(question)`, and every
  question is written once, in `queries.ts`. A page that was open before shows its numbers at once. While the live connection is
  up the app hears of every change of the person's own data, so an answer is good for ten minutes; without the connection a
  page asks again when it opens and its answer is older than 30 seconds.
- **What a write changes is written once** (`changes.ts`): a transaction changes the wallets, the budgets, the reports and so on.
  The app looks there for its own writes (the header `X-Changed`) and for those of the other devices (`data:changed`). What is on
  the screen is asked for again in the background, the rest when it opens.
- **A copy on the device** (`storage.ts`, IndexedDB) holds the answers. One that is older than 7 days is not shown any more and
  is deleted when the app opens. The app opens with the last numbers
  while the session is checked in the background, and a small line says "Updating" if that takes long. The copy belongs to one
  account: logging out, an ended session and another account delete it.
- **Changes show at once.** A new, changed or deleted row is on the screen before the API has answered (`useSave`,
  `useQuickChange`). Until then nothing in it can be pressed (`utils/locked.ts`). Somebody who closes the app meanwhile is
  asked first, and the request outlives the page (`utils/leaving.ts`). Amounts that the server has to work out, like a payment of a debt or money for a savings goal, wait for the
  answer. A deleted transaction can be brought back for 5 seconds, also from another page (`deletions.ts`).
- **Few questions.** `GET /dashboard` answers everything the Dashboard shows, and `GET /lookups` the lists that the forms and the
  filters need. Pages do not know about them: questions that are asked in the same moment are put together
  (`api/together.ts`). A page opens with two questions at most (`client/e2e/speed.spec.js`), and the Dashboard costs at most 15
  MongoDB commands (`server/src/modules/reports/dashboard.test.js`).
- **Little code at first.** The first download is what every page needs (React, the router, the English texts, the kept
  answers), below the limit of `npm run size`. The frame of the app, every page, the dialogs, the charts, Socket.IO and the code
  that moves things come when they are needed, or a moment before: the menu gets a page ready while the mouse is on its way to
  the link (`config/pages.ts`). The small pieces that many pages share are one file (`client/scripts/sharedParts.js`): a hundred
  small files cost more time than they save.
- **A download that fails takes little with it.** Without the code of a page the menu stays, without that of a dialog the press
  has failed, and without that of a chart only the drawing is missing. The page is loaded again by itself once there is a
  network (`utils/codeReload.ts`).
- **Little drawing.** The React Compiler lets a component draw again only when something it shows has changed. It cannot see
  that a text depends on the language, the theme or the day, so these empty its memory (`utils/compilerMemory.ts`). ESLint
  refuses a component that the compiler would leave out. Only the layout that fits the screen is drawn, a list has at most 20
  rows per page, and nothing is blurred on a surface that moves.
- **Nothing jumps.** A page that waits draws everything it knows already (titles, labels, buttons) and keeps the place of every
  number, card and chart that comes (`components/Skeleton`, `client/e2e/layout-shift.spec.js`).

`npm run perf` measures it on a real build with 5,000 transactions ([testing.md](testing.md)).

## Every write is one change

`change(userId, work)` (`server/src/core/db/change.ts`) is the only way to write something of a user. `mount.ts` opens one for
every request that writes, so a service only does its work.

- **All or nothing.** It is a MongoDB transaction: the transaction of a savings goal, its contribution, the sums, the events and
  the kept answer are saved together. That needs a replica set, which Atlas always is.
- **One after the other.** The first thing a change does is to count itself in the user's `AccountState` (`seq`). Two writes of
  one user can therefore never run through each other: what depends on several documents (the available money of a wallet, what is
  left of a debt) needs no second look.
- **Nothing twice.** The app gives every POST an `Idempotency-Key`. When its answer got lost on the way and it is sent again, it
  gets the first answer again and nothing is saved. Such a key is forgotten after a day; the `clientId` of a transaction is not.
- **Nobody is overwritten.** Every document has a `version`. An edit says which one it had in front of it; when another device was
  faster, it is refused (409 `VERSION_CONFLICT`), with the newest document in the answer.
- **Nothing new, nothing sent.** `seq` is also the version of everything the user sees. A GET with an `If-None-Match` that is
  still right gets a 304, for the price of one small read.

**Events.** A service only says what happened (`say("spent", ...)`), in the same transaction. The notifications and the real-time
news listen (`when("spent", ...)`) and run after the commit. One that fails does not take the write back; it is tried again, also
by the next server when this one stops.

**Jobs.** Work that nobody waits for stands in a small queue in the database (`core/jobs/jobs.ts`). One runs at a time, and a server
that falls asleep in the middle leaves its job to the next one.

**Push messages.** A phone tells its owner something while the app is closed (Web Push, `modules/push/`). Every new notification goes
from the event `notified` to one job per device, except to a device on which the app is open right now (the socket says so).
The reminders (`modules/reminders/`) look for what is due when the server wakes up and every ten minutes after that; the
`dedupeKey` of a notification makes looking twice harmless. A free server falls asleep, so Vercel wakes it four times a day
(`client/api/wake.js` and the `crons` in `client/vercel.json`): at about 7:00, 19:00, 20:00 and 21:00 in Vietnam. On the device,
`client/public/push-sw.js` is a part of the service worker: it shows the message and opens its page.

## How money is counted

The transactions and the transfers are the truth. Their sums are kept per month in the **ledger** (`modules/ledger/`,
`LedgerMonth`), so a page never adds up thousands of rows. Every write makes the sums of the months it touched again, whole, in its
own transaction, with the same formula that makes them from nothing. Only `ledger/store.ts` may write transactions and transfers (a
test looks for others), and after every deploy a job compares the kept sums of all accounts with the transactions. Balances, what
is left of a debt and the state of a budget are worked out from these when they are read. Each kind of movement counts in its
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

- **Wallets** (`walletService.ts`) return three numbers: `balance` is the money really there, `saved` is the part set
  aside for goals, and `available` is the first minus the second. The app records what really happened, so money can
  leave a wallet beyond what is available, even beyond its balance: the numbers then go below zero, and the form warns
  before saving (`overAvailable` in `client/src/utils/wallets.ts`).
- **Savings** (`contributionService.ts`): a contribution and its savings line have the same `_id`, so one is always found from
  the other. At most the available money of the wallet can be set aside, and at most what the goal holds in that wallet
  can be taken back. The line cannot be edited on the Transactions page, and deleting it there takes the contribution
  back. `savingLines.ts` says how much each line counts, and `matchLines` makes the stored lines agree with it
  after every change.
- **Debts** (`debtService.ts`): `POST /debts` makes the debt and the transaction that opens it. A payment is a normal
  `POST /transactions` with a "Repay debt" or "Collect debt" category and the `debtId`, never more than what is left.
  What is paid, what is left and whether the debt is settled come from these transactions. Interest is an expense or an
  income of its own.
- **Budgets** (`budgetService.ts`) count the expenses of one category in a month: `ok` below 80% of the limit, `warning`
  from 80% to 100%, `over` above 100%.
- **Two requests at the same moment** of one user wait for each other ([above](#every-write-is-one-change)), so a limit that was
  checked still holds when the change is saved.

## Real-time sync

- `server/src/core/events/realtime.ts` attaches Socket.IO to the HTTP server. The handshake sends the JWT and runs
  the same checks as `requireAuth`. Each socket joins the room `user:<id>`, so an event can only reach its own user.
- Events carry no data: `data:changed { resource, seq }` and `notification:new { id, type }`. A client that hears one asks the
  normal, protected API again. A bug in the socket code can therefore never leak data.
- Rules that were due and notifications are made by the server itself, so all devices of the user hear of them.
- A write that changes two lists announces both: savings and debts also make transactions, so `/goals` announces `goals`
  and `transactions`, and `/debts` announces `debts` and `transactions`. A transfer announces `wallets`.
- On the client, `SocketContext.tsx` owns the connection while someone is signed in, and `data/useLiveAnswers.ts` hands what
  it hears to the kept answers. Pages have nothing to do with it. On a new day in Vietnam every
  kept answer counts as out of date.
- A device remembers the number of the last write it knows of (`seq`). When it connects again it names that number and hears what
  it has missed. When the events do not reach back that far (they are kept for two weeks), it loads everything again.
- The first numbers are on screen before the connection is there. The server therefore says again what changed in the last 10
  seconds to every device that names no number.
- A tab in the background remembers what changed and asks when somebody looks at it again. When more than five devices are
  connected to one account (a class that tries the demo), the server collects the changes and announces them together.
- The tabs of one browser share the token (`context/useTokenChanges.ts`): a log out closes all of them, a session that expired
  says so in all of them, and a new token after a changed password is used by all of them.
- "Log out of all devices", a new password, a disabled or deleted account call `disconnectUser`, which closes every open
  socket of that user.

## Offline mode (PWA)

- `vite-plugin-pwa` builds a Workbox service worker with `registerType: 'autoUpdate'`. The built files are precached, so
  the app opens without a network.
- The service worker keeps the files of the app only, fonts and avatars included. The numbers come from the copy on the device
  ([above](#why-nothing-has-to-be-waited-for)), so there is one place that keeps data and one place that deletes it.
- A server that sleeps, a lost network and an answer that never comes are the same thing: the app goes on with what it has.
- **Transactions can be written without the server** (`client/src/outbox`). A new, changed or deleted one is an entry in IndexedDB before
  anything is sent. `overlay.ts` lays the waiting entries over every kept answer, so lists, balances and budgets count them at
  once; `sender.ts` sends them one after the other, in the order in which they were made, as soon as the server answers.
  A page that is closed before IndexedDB has the entry leaves it in `localStorage`, and the next start takes it from there (`leftBehind.ts`).
- **Nothing is saved twice.** A new transaction carries a `clientId` the server knows for good, an edit the `version` it was made on. When the
  answer to a request gets lost, the same entry goes again and the server says what it already has. Until then the list knows by the
  `clientId` that both are one row.
- **Another device was faster.** An edit made on an older version stays on the device and is asked about: keep mine or take theirs.
- Everything else (budgets, savings, debts, transfers) needs the server: while offline an `OfflineBanner` is shown and those buttons say why
  they are locked (`useOnline`).
- The app can be installed from the browser or from **Settings → App**.

## Recurring rules without a cron job

The free Render server sleeps, so a timer would not run. Instead, the requests that show transactions, or numbers made of
them, first call `processDueRules(userId)`, which creates the transactions that are due up to today (Vietnam time):
`GET /auth/me` (the number on the bell), `/dashboard`, `/transactions`, `/stats/summary`, `/stats/daily`, `/budgets`,
`/wallets`, `/lookups`, `/recurring`, `/reports/monthly`, `/reports/yearly` and `/insights`. The server remembers whom it has
looked after today, so this happens once a day, and again after a rule has changed. It is one change of the user, so
several requests that arrive at once wait for each other, and a partial unique index on `(recurringRuleId, date)` is the last
guard. The transactions go to the wallet of the rule, or to the default wallet when it names none.

## Accounts made by an older version

New features can need new data, such as the four debt categories. An account made before them is brought up to date by
the API itself, so a deploy needs no migration script. `User.dataVersion` says how far the account is. When it is too
low, `requireAuth` calls `upgradeAccount` (`server/src/modules/users/upgradeService.ts`) once, on the first request that says
the language of the user (saved on the account, or in the `X-Language` header). The copy of the app a browser still has
from before the update does not send that header, so it can never give a Vietnamese account English categories. The
upgrade adds the default categories the account does not have yet and never changes or deletes what is there. The
upgrade is one change, so two requests at the same moment are safe.

Something that concerns the whole database, such as an index that is not needed any more, is a migration in
`server/src/migrations/`. `npm run migrate` shows what it would do and `npm run migrate -- --apply` does it; the database
remembers which ones it has had.

## Internationalization

- `client/src/i18n/index.ts` sets up i18next with `react-i18next`. It reads the choice from `localStorage`
  (`ledgerling.language`). A device where nobody has chosen yet gets its own language when it is one of the eight, otherwise English.
  The signed-in user's preference is applied when the app opens, so the choice follows the account across devices.
- `en.json` is part of the main bundle; the other languages are separate files loaded the first time they are
  chosen, which keeps the first page small.
- `<html lang>` follows the language, and `:lang(zh-CN)`, `:lang(ja)`, `:lang(ko)` switch to a system font of that script. The
  app's own fonts are part of it (`src/styles/fonts.css`), so no other website is asked for them.
- Dates, months and numbers go through `Intl` in `client/src/utils/format.ts`. Money is always VND, written `2.000.000đ`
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
| `src/api/` | One file per resource on top of `client.ts`; nothing else in the app sends a request |
| `src/data/` | The kept answers: the questions, what a write changes, changes that show at once, the copy on the device |
| `src/context/` | Auth (token, user, session expired), theme, socket, toasts, unsaved changes |
| `src/hooks/` | `useDialogs`, `useSave` (a form that closes at once), `useQuickChange`, `useModal`, `useOnline`, `useHotkeys`, `useTour` ... |
| `src/pages/` | One page per route, each a file of its own that is downloaded when it opens |
| `src/components/` | Shared UI written by hand: Form (its fields, and what is wrong with them), Button, Modal, ConfirmDialog, Select, DatePicker, Switch, Toast, CommandPalette, Tour ... |
| `src/config/` | `navItems.ts` (menu), `pages.ts` (the code and the questions of each page), the sections of Settings |
| `src/styles/palette.css`, `tokens.css`, `parts.css` | Every color, font, corner, shadow and space as CSS variables, in three layers; `scripts/design-check.js` finds a value that stands anywhere else |
| `src/utils/` | Formatting, Vietnam dates, CSV, the quick-add parser, loading code when it is needed |

## Pages

The routes of `client/src/App.tsx`. The pages from the Dashboard to the Admin pages need an account. Without one, `/`
leads to `/welcome` and every other page to `/login`.

<!-- facts:pages -->

| Path | Component | What it is |
|------|-----------|------------|
| `/welcome` | `WelcomePage` | The landing page: one day of money in nine scenes, with **Try the demo** and **Create a free account** |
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
| `/admin/users` | `Navigate` | The accounts, for the admin role only |
| `*` | `NotFoundPage` | Any other address |
| `/showcase` | `ShowcasePage` | Every shared component in every state; not part of the build of the live site |
| `/forgot-password` | `ForgotPasswordPage` | A new password with the recovery code |
| `/reset-password` | `ResetPasswordPage` | A new password with a link from an admin |

<!-- /facts -->

## Security in one place

| Where | What |
|-------|------|
| `app.ts` | helmet headers, CORS allow-list from `CLIENT_URL`, rate limits, body size limits, `query parser: simple` |
| `core/http/rejectOperators.ts` | refuses `$` keys and dotted keys in a body, `$` and `[` in a query |
| `core/auth/requireAuth.ts` | JWT signature, expiry, `tokenVersion`, account status (remembered for 60 seconds at most, forgotten when the account changes) |
| `core/auth/requireAdmin.ts`, `blockDemo.ts` | admin-only routes, and what the shared demo account may not do |
| `modules/*/*Schema.ts` | what comes in: only known fields, each of the right type and size |
| `modules/*/*Service.ts` | every query filtered by `userId` from the token; another user's id answers 404 |
| `core/log.ts`, `core/http/requestLog.ts` | one line of JSON per request, with its route and its `X-Request-Id`; never a token, a note or an amount |
| `client/vercel.json` | `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` |
