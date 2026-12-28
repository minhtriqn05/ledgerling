<div align="center">

<a href="https://ledgerling-ten.vercel.app">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-wordmark-dark.svg">
    <img src="docs/assets/logo-wordmark-light.svg" alt="Ledgerling logo: a round coin made of two gold and two jade L shapes, next to the name Ledgerling" height="64">
  </picture>
</a>

### A personal expense tracker that works on the web, on your phone and offline.

[![CI](https://github.com/minhtriqn05/ledgerling/actions/workflows/ci.yml/badge.svg)](https://github.com/minhtriqn05/ledgerling/actions/workflows/ci.yml)
[![Live smoke](https://github.com/minhtriqn05/ledgerling/actions/workflows/live-smoke.yml/badge.svg)](https://github.com/minhtriqn05/ledgerling/actions/workflows/live-smoke.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2fc79c.svg)](LICENSE)
<!-- facts:versions -->
[![Node.js 24](https://img.shields.io/badge/node-24.x-5fa04e?logo=nodedotjs&logoColor=white)](.nvmrc)
[![React 19](https://img.shields.io/badge/react-19-61dafb?logo=react&logoColor=black)](client/package.json)
[![Express 5](https://img.shields.io/badge/express-5-000000?logo=express&logoColor=white)](server/package.json)
[![MongoDB](https://img.shields.io/badge/mongodb-atlas-47a248?logo=mongodb&logoColor=white)](docs/database.md)
[![Languages: 8](https://img.shields.io/badge/languages-8-4f9ff0)](#internationalization)
<!-- /facts -->

**[Live demo](https://ledgerling-ten.vercel.app)** ·
**[API docs (Swagger)](https://ledgerling-api.onrender.com/api-docs)** ·
**[API base URL](https://ledgerling-api.onrender.com/api)** ·
**[Repository](https://github.com/minhtriqn05/ledgerling)** ·
**[Tiếng Việt](README.vi.md)**

</div>

<br>

[![The Ledgerling landing page at night: the headline "Where did all the money go?" over rice terraces, with a glass coin in the place of the moon](docs/screenshots/welcome-1440.jpg)](https://ledgerling-ten.vercel.app/welcome)

Ledgerling is an individual final project by Nguyễn Minh Trí. The name is *ledger* (the book where income and expenses
are written down) plus *-ling* (small, as in *duckling*): a little ledger that keeps your money in order. The REST API,
the database design and the React app are all built from scratch and deployed on Render, MongoDB Atlas and Vercel.

## Contents

- [Try it in 30 seconds](#try-it-in-30-seconds)
- [Highlights](#highlights)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [API overview](#api-overview)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Performance](#performance) · [Accessibility](#accessibility) · [Security](#security) · [Internationalization](#internationalization)
- [Deployment](#deployment) · [CI/CD](#cicd)
- [Project structure](#project-structure)
- [Known limits](#known-limits)
- [Author](#author) · [Acknowledgements](#acknowledgements) · [License](#license)

More detail lives in [docs/](docs/README.md): architecture, database, API, testing and deployment.

## Try it in 30 seconds

1. Open **https://ledgerling-ten.vercel.app**.
2. Click **Try the demo**. No sign-up: you land in a shared account with four months of sample data
   (transactions, budgets, savings, debts, wallets, recurring rules, notifications).
3. Look around: write something down with `N`, open the search with `Ctrl+K`, change the light over the valley, the theme or
   the language.

> [!NOTE]
> The API runs on Render's free plan, which sleeps after 15 minutes without visitors. The first request can then take
> about **30–60 seconds** while the server wakes up; the app shows a message while it waits, and on a device that has used it
> before, the last numbers are there meanwhile. After that it is fast.

The demo account is shared and reset from time to time, so please do not write anything private in it. To keep your own
data, click **Create a free account** and make one (a name, an email and a password, nothing else).

## Highlights

- **Real-time sync.** Change something on your laptop and your phone updates by itself, without a reload
  (Socket.IO, one private room per user; the events carry no data, the client reads the protected API again).
- **No waiting.** The app opens with the last numbers, also while the server is still asleep. A page you have seen is there
  at once, a new transaction is in the list before the server has answered (and is taken back, with a word, when it is
  refused), and a page asks the API at most two questions.
- **Works offline.** Ledgerling is an installable PWA: what you opened in the last seven days stays readable without a
  network. Transactions can be added, changed and deleted meanwhile: they count at once, wait on the device and are sent when
  the server answers, each exactly once.
- **<!-- facts:languages -->8<!-- /facts --> languages.** <!-- facts:languages.names -->English, Tiếng Việt, Français, Deutsch, Español, 中文（简体）, 日本語, 한국어<!-- /facts -->. Dates and numbers follow
  the language through `Intl`; the API sends stable error codes and the app translates them.
- **It tells you by itself.** Notifications on the phone or the computer, also while the app is closed (Web Push, without any
  paid service): a budget that is nearly used up, a debt that is due, an evening without an entry. Eight switches, quiet hours,
  and the words are in the language of each device.
- **Budgets and insights.** Monthly budgets per expense category with a warning from 80% and an alert above 100%,
  monthly and yearly reports, a spending calendar and tips built from simple rules (no black box).
- **Recurring transactions.** Weekly or monthly rules create real transactions when they are due, and a partial unique
  index makes sure a rule never creates two transactions for the same day, even when two requests race.
- **Wallets and transfers.** Cash, bank and e-wallet balances are worked out from the transactions and transfers on
  every read, so they can never drift from the history.
- **Savings and debts.** Money set aside for a savings goal stays in its wallet but no longer counts as available, so
  every wallet shows its actual balance and what is available. Each goal is a landscape that grows with the money in it. Money you borrow or lend moves a wallet too, but it never
  counts as income or expense.
- **An account that is not lost.** A forgotten password is replaced with a recovery code, without any mail service; a session
  lasts 90 days and renews itself; the whole book fits into one file and can be brought back, all of it or nothing.
- **Admin with limits.** The owner and the admins they appoint look after accounts and the site. Every step is in a log nobody can
  change, and nobody sees the single amounts of somebody else.
- **Tested end to end.** <!-- facts:unit.tests -->3,442<!-- /facts --> unit and API tests, <!-- facts:chrome.tests -->606<!-- /facts --> Playwright tests on Chrome (desktop and phone), the main flows
  again on Firefox and iPhone Safari, axe accessibility checks in both themes, CI on every pull request and every push
  to `main`, and a live smoke test after every deploy.

## Features

### Money: transactions, categories and wallets

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/transactions-dark-1440.jpg">
  <img src="docs/screenshots/transactions-1440.jpg" alt="Transactions page: the valley with a village behind the title, what was spent in the month, a search box and filters, and the transactions under the name of their day with a picture, a note, tags and an amount">
</picture>

- One sheet for everything that happens to money: expense, income, set aside, take back, borrow, lend, pay back and collect.
  With a category, a wallet, a note, up to 5 tags and a date. A "month" follows Vietnam time (UTC+7); amounts are whole VND.
- Search, sort, filters (month, date range, category, wallet, tag) and pagination; the filters stay in the URL.
- Categories in three groups (expense, income and debt), each with a picture of its own. A new account starts with 19 of
  them, named in the language of the app. A category that still has transactions or recurring rules cannot be deleted;
  the four default debt categories can be renamed but never deleted.
- Wallets (cash, bank, e-wallet) with live balances, transfers between them and archiving. Each one shows the money
  available, the actual balance and what is set aside for savings.
- CSV export and import (up to 500 rows: good rows are saved, bad rows are listed with the reason).

<details>
<summary>More screenshots: a new entry, transaction details, categories, wallets</summary>

<br>

![The entry sheet over the Dashboard: a large amount, eight kinds of entry to choose from, and chips for the category, the wallet and the day](docs/screenshots/new-entry-1440.jpg)

![The details of a transaction on a sheet: amount, category, wallet, day, tags and note, with the buttons to edit and delete it](docs/screenshots/transaction-details-1440.jpg)

![Categories page: the expense, income and debt categories, each with a picture of its own](docs/screenshots/categories-1440.jpg)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/wallets-dark-1440.jpg">
  <img src="docs/screenshots/wallets-1440.jpg" alt="Wallets page: the cash, bank and e-wallet, each on a picture of its own with what can be used, what is set aside and the actual balance, and the transfers between them">
</picture>

</details>

### Planning: budgets, savings, debts and recurring rules

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/budgets-dark-1440.jpg">
  <img src="docs/screenshots/budgets-1440.jpg" alt="Budgets page: what is left of the month's budget, and one row per category with a bar in green, gold or coral, the fullest first">
</picture>

- Budgets per expense category and month, with a warning from 80% of the limit and an alert above 100%; copy last
  month's budgets in one click.
- Savings goals with deposits, withdrawals and a history, each as one of fourteen landscapes that fill with life as the money grows. The money stays in its wallet but is no longer available
  there: at most the available money can be set aside, and a goal can never go below zero. Each deposit is also a
  savings line in the expenses, shown apart from what was really spent. Spending more than what is available stays
  possible, with a warning in the form first.
- Debts: money you borrowed or lent, with the person, a due date and what is still to pay back or to collect. A debt
  moves money in a wallet but is neither income nor expense; interest is a transaction of its own.
- Recurring rules (weekly or monthly) that create real transactions when they are due; turning a rule off or deleting
  it keeps the transactions it already made.

<details>
<summary>More screenshots: recurring rules, savings, debts</summary>

<br>

![Recurring page: the rules with their amount, how often they run, the next day and a switch](docs/screenshots/recurring-1440.jpg)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/goals-dark-1440.jpg">
  <img src="docs/screenshots/goals-1440.jpg" alt="Savings page: each goal is a landscape that grows with the money in it, with the saved and the target amount">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/debts-dark-1440.jpg">
  <img src="docs/screenshots/debts-1440.jpg" alt="Debts page: two columns, what is to pay back and what is to collect, with a card per person that shows what is left, what is paid and the due date">
</picture>

</details>

### Understanding: dashboard, reports and notifications

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/dashboard-dark-1440.jpg">
  <img src="docs/screenshots/dashboard-1440.jpg" alt="Dashboard: rice terraces in the light of the hour, a glass coin beside the money that can be used, then the income and expense of the month, what is to pay and to collect, and the spending of each day">
</picture>

- Dashboard: the money available now, the income and the expense of the month, what is still to pay and to collect, the
  state of every budget, what was written down last, the savings goals and the wallets.
- Expense chart by month or by day: the chart by day shows what was spent and what was set aside, and a click on a day
  lists its transactions.
- Reports: a monthly report compared with the same days of the month before, with rule-based insights, a yearly report and a
  calendar of spending per day; printable.
- Notifications in the app and on the device, also while the app is closed: budgets, full savings goals, recurring
  transactions the evening before and when they are written, debts three days before and on their day, an evening without an
  entry, and a summary of the week and the month. Each kind has a switch, and from 22:00 to 7:00 it is quiet.

<details>
<summary>More screenshots: reports, calendar, notifications</summary>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/reports-monthly-dark-1440.jpg">
  <img src="docs/screenshots/reports-monthly-1440.jpg" alt="Monthly report: income, expense and what is left of the month, the spending of each day over a thin line of the month before, and the categories">
</picture>

![Yearly report: income and expense of the twelve months as pairs of columns](docs/screenshots/reports-yearly-1440.jpg)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/reports-calendar-dark-1440.jpg">
  <img src="docs/screenshots/reports-calendar-1440.jpg" alt="Spending calendar: the days of the month, a deeper green the more was spent on a day">
</picture>

![Notifications page: the new ones, the earlier ones, and the switch for messages on this device](docs/screenshots/notifications-1440.jpg)

</details>

### Working fast

- Quick add that understands text like `coffee 35k #work` or `salary 15tr yesterday`, and transaction templates.
- Select several rows to move them to another category or to delete them (the app asks first). After deleting a single
  transaction, **Undo** is there for 5 seconds.
- The transactions are a book: rows under the name of their day, with its sum. Change the note, the amount or the category in the
  row, and choose several with Shift.
- One search (`Ctrl+K`): pages, commands, transactions, categories and people. `coffee 35k` adds an expense and `350000/3`
  is worked out; every amount field understands `45k+30k` too.
- The keyboard does everything: `N` new transaction, `J` `K` through the list, `E` change, `G` and a letter for a page, `?` for
  the whole list. A right click on a row or a card opens what can be done with it.

<details>
<summary>Screenshot: the search</summary>

<br>

![The search opened with Ctrl+K over the Dashboard: a field, the kinds of entry and the latest transactions](docs/screenshots/search-1440.jpg)

</details>

### Account, devices and admin

- Profile with a ready-made picture or your own photo (moved, zoomed and cut in the browser), password change, log out of all
  other devices, theme (light, dark, system), the light over the valley, first day of the week, language and account deletion.
- Recovery code: 16 letters and digits, shown once. With it a new password can be set when the old one is forgotten; the
  server keeps only a hash of it. Without the code, an admin can give out a link that works once, for 30 minutes.
- Backup: the whole book as one JSON file. Bringing it back shows first what is in it, then adds to the book or replaces it.
- Real-time sync between devices; as an installed app it opens and takes new transactions without a network. The step back of
  the phone closes an open sheet before it leaves the page.
- Public landing page at `/welcome` that tells one day of money, from night to night, over a valley of rice terraces. **Try the demo** opens the app
  at once with sample numbers, also while the free server still sleeps.
- Admin page (role `admin`): site statistics and how full the database is, the list of accounts (disable, log out everywhere,
  a link for a new password, delete, appoint admins), new people on or off, a message to everybody, and the log.

<details>
<summary>More screenshots: settings, admin, other languages</summary>

<br>

![Settings page: the photo and the name, then the theme, the light over the valley, the language, the notifications and the data on one page](docs/screenshots/settings-1440.jpg)

![Admin page: how many people and transactions there are, how full the database is, the list of accounts, the switches for the whole site and the log](docs/screenshots/admin-1440.jpg)

![The Dashboard in German](docs/screenshots/dashboard-de-1440.jpg)

![The Dashboard in Japanese](docs/screenshots/dashboard-ja-1440.jpg)

</details>

### On a phone

The places a thumb needs are at the bottom. Sheets follow the finger, a row can be pulled to the side to change or delete it, a
long press selects, and a chart takes the whole screen when the phone is turned.

<p>
  <img src="docs/screenshots/dashboard-dark-390.jpg" alt="Dashboard on a phone, dark theme" width="180">
  <img src="docs/screenshots/transactions-dark-390.jpg" alt="Transactions on a phone, dark theme" width="180">
  <img src="docs/screenshots/budgets-390.jpg" alt="Budgets on a phone, light theme" width="180">
  <img src="docs/screenshots/reports-calendar-390.jpg" alt="Spending calendar on a phone, light theme" width="180">
</p>

More 390 px pictures are in [docs/screenshots](docs/screenshots/README.md), and the main pages are also there in the
dark theme.

## Tech stack

<!-- facts:versions -->

| Part | Technology |
|------|------------|
| **Frontend** | ![React](https://img.shields.io/badge/React_19-20232a?logo=react&logoColor=61dafb) ![Vite](https://img.shields.io/badge/Vite_8-646cff?logo=vite&logoColor=white) ![React Router](https://img.shields.io/badge/React_Router_7-ca4245?logo=reactrouter&logoColor=white) ![TanStack Query](https://img.shields.io/badge/TanStack_Query_5-ff4154?logo=reactquery&logoColor=white) <br> CSS Modules with design tokens, React Compiler, i18next, motion, vite-plugin-pwa |
| **Backend** | ![Node.js](https://img.shields.io/badge/Node.js_24-5fa04e?logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express_5-000000?logo=express&logoColor=white) ![Swagger](https://img.shields.io/badge/Swagger-85ea2d?logo=swagger&logoColor=black) <br> TypeScript run directly by Node.js, REST API, zod, JWT + bcryptjs, helmet, express-rate-limit, compression, pino, swagger-ui-express |
| **Database** | ![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-47a248?logo=mongodb&logoColor=white) ![Mongoose](https://img.shields.io/badge/Mongoose_9-880000?logo=mongoose&logoColor=white) |
| **Realtime** | ![Socket.IO](https://img.shields.io/badge/Socket.IO_4-010101?logo=socketdotio&logoColor=white) on the same server as the API |
| **Testing** | ![Vitest](https://img.shields.io/badge/Vitest_5-6e9f18?logo=vitest&logoColor=white) ![Testing Library](https://img.shields.io/badge/Testing_Library-e33332?logo=testinglibrary&logoColor=white) ![Playwright](https://img.shields.io/badge/Playwright-2ead33?logo=playwright&logoColor=white) <br> Supertest, mongodb-memory-server, axe-core, ESLint |
| **CI/CD** | ![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088ff?logo=githubactions&logoColor=white) `ci.yml` on every pull request and every push to `main`, `live-smoke.yml` after every deploy of `main` |
| **Hosting** | ![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white) app · ![Render](https://img.shields.io/badge/Render-46e3b7?logo=render&logoColor=black) API · ![MongoDB Atlas](https://img.shields.io/badge/Atlas-47a248?logo=mongodb&logoColor=white) database |

<!-- /facts -->

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        App["React app (PWA)<br/>pages, context, src/api"]
        SW["Service worker<br/>the files of the app"]
        IDB[("IndexedDB<br/>the last answers, 7 days")]
    end
    Vercel["Vercel<br/>static build, SPA rewrite,<br/>security headers"]
    subgraph Render["Render (Node.js 24)"]
        MW["Express middlewares<br/>helmet, CORS, rate limit,<br/>JSON limit, operator filter"]
        Layers["modules: routes + zod →<br/>services → models"]
        Ledger["ledger<br/>the sums of every month"]
        Socket["Socket.IO<br/>data:changed, notification:new"]
        Docs["Swagger UI /api-docs"]
    end
    Atlas[("MongoDB Atlas")]

    Vercel -->|HTML, JS, CSS| App
    App -->|"HTTPS + Bearer JWT"| MW
    MW --> Layers
    Layers -->|"Mongoose, one transaction per write"| Atlas
    Layers --> Ledger --> Atlas
    Layers -->|after each write| Socket
    Socket <-->|"WebSocket + JWT"| App
    App -.- SW
    App <-.-> IDB
```

The server is written in TypeScript and cut by feature. In each one a **route** is written down as data (its path, the zod
schemas of what comes in and goes out, its errors), a **service** holds the business logic and a **model** is the Mongoose
schema; Swagger UI is made from the same routes. Every write is one MongoDB transaction, and the sums of each month are kept
beside the transactions, so a page never adds up thousands of rows. The client calls the API only through `client/src/api` (one small layer on `fetch` that adds the token and
turns the API's error codes into translated messages) and keeps every answer in `client/src/data`. The full walk of a request, why
nothing has to be waited for, the real-time flow, offline mode and i18n are explained in [docs/architecture.md](docs/architecture.md).

### Data model

The database has <!-- facts:collections -->22<!-- /facts --> collections; every document except a user belongs to one user through `userId`. Fields, indexes and the reasons
behind them: [docs/database.md](docs/database.md).

<!-- facts:erd-short -->

```mermaid
erDiagram
    USER ||--o{ CATEGORY : owns
    USER ||--o{ TRANSACTION : records
    USER ||--o{ WALLET : holds
    USER ||--o{ TRANSFER : makes
    USER ||--o{ BUDGET : sets
    USER ||--o{ RECURRING_RULE : schedules
    USER ||--o{ GOAL : saves
    USER ||--o{ DEBT : "borrows / lends"
    USER ||--o{ TRANSACTION_TEMPLATE : keeps
    USER ||--o{ NOTIFICATION : receives
    CATEGORY ||--o{ TRANSACTION : classifies
    CATEGORY ||--o{ BUDGET : limits
    CATEGORY ||--o{ RECURRING_RULE : classifies
    CATEGORY ||--o{ TRANSACTION_TEMPLATE : prefills
    WALLET |o--o{ TRANSACTION : keeps
    WALLET ||--o{ TRANSFER : "sends / receives"
    RECURRING_RULE |o--o{ TRANSACTION : creates
    DEBT |o--o{ TRANSACTION : "opened and paid back by"
    GOAL |o--o{ TRANSACTION : "savings lines"
    GOAL ||--o{ CONTRIBUTION : "holds (embedded)"
    WALLET |o--o{ CONTRIBUTION : "sets money aside"
    WALLET |o--o{ RECURRING_RULE : "pays or receives"
    USER ||--o{ ADMIN_LOG : does
    USER |o--o{ USER : "makes an admin"

    ADMIN_LOG {
        ObjectId adminId FK
        string action "disabled | enabled | signedOut | linkMade | deleted | madeAdmin | madeUser | opened | closed | announced | demoRefreshed"
        string admin
        string person
    }
    BUDGET {
        ObjectId userId FK
        ObjectId categoryId FK
        string month "YYYY-MM"
        number amount
        number version
    }
    CATEGORY {
        ObjectId userId FK
        string name "unique per user and type"
        string type "income | expense | debt | saving"
        string debtKind "lend | borrow | collect | repay"
        boolean system "cannot be deleted"
        string color
        string icon
        number version
    }
    DEBT {
        ObjectId userId FK
        string kind "borrow | lend"
        string person
        date dueDate
        number version
    }
    GOAL {
        ObjectId userId FK
        string name
        number targetAmount
        number savedAmount
        date deadline
        string color
        string scene "beach | bay | blossom | tea | snow | lavender | city | autumn | aurora | pines | balloons | terraces | hillside | farmhouse"
        number version
    }
    CONTRIBUTION {
        number amount "+ deposit, - withdrawal"
        string note
        date date
        ObjectId walletId FK
    }
    NOTIFICATION {
        ObjectId userId FK
        string type "budget_warning | budget_over | goal_completed | recurring_created | weekly_summary | entry_reminder | recurring_due | debt_due | monthly_summary | password_reset | announcement"
        string title
        string message
        string link
        object params
        boolean read
        string dedupeKey "unique per user"
        number version
    }
    RECURRING_RULE {
        ObjectId userId FK
        ObjectId categoryId FK
        ObjectId walletId FK
        number amount
        string note
        string frequency "weekly | monthly"
        date startDate
        date nextRunDate
        date endDate
        boolean active
        number version
    }
    TRANSACTION {
        ObjectId userId FK
        ObjectId categoryId FK
        ObjectId walletId FK
        string type "income | expense | debt"
        number amount "whole VND"
        string currency
        string note
        date date
        string_array tags
        ObjectId recurringRuleId FK
        string debtKind "lend | borrow | collect | repay"
        ObjectId debtId FK
        ObjectId goalId FK
        string clientId
        number version
    }
    TRANSACTION_TEMPLATE {
        ObjectId userId FK
        string name
        ObjectId categoryId FK
        number amount
        string note
        number version
    }
    TRANSFER {
        ObjectId userId FK
        ObjectId fromWalletId FK
        ObjectId toWalletId FK
        number amount
        string note
        date date
        number version
    }
    USER {
        string name
        string email UK
        string passwordHash
        string recoveryHash
        object avatar
        number tokenVersion
        string role "user | admin"
        ObjectId adminBy FK
        string status "active | disabled"
        number dataVersion
        string seenOn
        date lastBackupAt
        object preferences
    }
    WALLET {
        ObjectId userId FK
        string name
        string type "cash | bank | ewallet"
        string color
        number initialBalance
        boolean archived
        boolean isDefault
        number version
    }
```

<!-- /facts -->

## API overview

Base URL **[https://ledgerling-api.onrender.com/api](https://ledgerling-api.onrender.com/api)** (open it in a browser: it answers with links to the docs and the health check). Every answer is `{ success: true, data }` or
`{ success: false, message, code }`; only the CSV export is a file. **JWT** means the header `Authorization: Bearer <token>`; **Admin** means a JWT of
an account with the `admin` role. Try every route in **[Swagger UI](https://ledgerling-api.onrender.com/api-docs)**;
conventions, error codes, pagination and `curl` examples are in [docs/api.md](docs/api.md), and every request and
answer in [docs/api-plan.md](docs/api-plan.md).

<details>
<summary><b>All <!-- facts:endpoints.count -->97<!-- /facts --> endpoints</b> (click to open)</summary>

<!-- facts:endpoints -->

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | – | Front page of the API: links to the docs, the health check and the code |
| GET | `/health` | – | Is the API up, and which commit answers |
| POST | `/auth/register` | – | Create an account and get a token |
| POST | `/auth/login` | – | Log in and get a token |
| POST | `/auth/demo` | – | Sign in to the shared demo account |
| GET | `/auth/me` | JWT | The current user |
| POST | `/auth/logout-all` | JWT | Log out of all devices (not for the demo) |
| POST | `/auth/reset-password` | – | Choose a new password with the recovery code |
| POST | `/auth/reset-with-link` | – | Choose a new password with a link from an admin |
| GET | `/categories` | JWT | List my categories (`?type=`) |
| POST | `/categories` | JWT | Create a category |
| GET | `/categories/:id` | JWT | One category |
| PATCH | `/categories/:id` | JWT | Change name, color or icon |
| DELETE | `/categories/:id` | JWT | Delete (409 while transactions or rules use it, or for a default debt category) |
| GET | `/transactions` | JWT | List with search, filters, sort and pages |
| POST | `/transactions` | JWT | Create a transaction or a debt payment (type comes from the category) |
| GET | `/transactions/export` | JWT | Download as CSV (same filters, no pages) |
| POST | `/transactions/import` | JWT | Import CSV rows (up to 500) |
| POST | `/transactions/bulk-delete` | JWT | Delete 1–200 transactions at once |
| PATCH | `/transactions/bulk-category` | JWT | Move 1–200 transactions to another category |
| GET | `/transactions/:id` | JWT | One transaction |
| PATCH | `/transactions/:id` | JWT | Update a transaction |
| DELETE | `/transactions/:id` | JWT | Delete a transaction |
| GET | `/tags` | JWT | My tags with how many transactions carry each |
| GET | `/wallets` | JWT | My wallets: actual balance, set aside and available |
| POST | `/wallets` | JWT | Create a wallet |
| GET | `/wallets/:id` | JWT | One wallet with the same three numbers |
| PATCH | `/wallets/:id` | JWT | Update, archive or bring back a wallet |
| DELETE | `/wallets/:id` | JWT | Delete (409 for the default wallet or one with history) |
| GET | `/transfers` | JWT | My transfers, newest first, one page |
| POST | `/transfers` | JWT | Move money between two of my wallets |
| DELETE | `/transfers/:id` | JWT | Delete a transfer (the money goes back) |
| GET | `/stats/summary` | JWT | Dashboard numbers of a month |
| GET | `/stats/daily` | JWT | The expense of every day of a month, spent and set aside |
| GET | `/budgets` | JWT | Budgets of a month, with what is spent |
| POST | `/budgets` | JWT | Create a budget for an expense category |
| POST | `/budgets/copy` | JWT | Copy budgets from one month to another |
| PATCH | `/budgets/:id` | JWT | Change the amount |
| DELETE | `/budgets/:id` | JWT | Delete a budget |
| GET | `/recurring` | JWT | List my recurring rules |
| POST | `/recurring` | JWT | Create a rule |
| PUT | `/recurring/:id` | JWT | Replace a rule |
| PATCH | `/recurring/:id/toggle` | JWT | Turn a rule on or off |
| DELETE | `/recurring/:id` | JWT | Delete a rule (its transactions stay) |
| GET | `/goals` | JWT | List my savings goals |
| POST | `/goals` | JWT | Create a goal |
| GET | `/goals/:id` | JWT | One goal with its history |
| PUT | `/goals/:id` | JWT | Replace a goal |
| DELETE | `/goals/:id` | JWT | Delete a goal, its history and its savings lines |
| POST | `/goals/:id/contributions` | JWT | Set money aside from a wallet, or take it back |
| DELETE | `/goals/:id/contributions/:contributionId` | JWT | Delete a contribution and its savings line |
| GET | `/debts` | JWT | List my debts with what is left of each (`?status=&kind=`) |
| POST | `/debts` | JWT | Borrow or lend money: a new debt and its first transaction |
| GET | `/debts/:id` | JWT | One debt with its history |
| PATCH | `/debts/:id` | JWT | Change a debt: person, amount, wallet, date, due date, note |
| DELETE | `/debts/:id` | JWT | Delete a debt and all its transactions |
| GET | `/reports/monthly` | JWT | One month compared with the month before |
| GET | `/reports/yearly` | JWT | Income and expense of the 12 months |
| GET | `/insights` | JWT | Up to 6 rule-based tips about a month |
| GET | `/templates` | JWT | List my transaction templates |
| POST | `/templates` | JWT | Create a template |
| GET | `/templates/:id` | JWT | One template |
| PATCH | `/templates/:id` | JWT | Update a template |
| DELETE | `/templates/:id` | JWT | Delete a template |
| GET | `/notifications` | JWT | My notifications, newest first |
| GET | `/notifications/unread-count` | JWT | How many are unread |
| PATCH | `/notifications/read-all` | JWT | Mark all as read |
| PATCH | `/notifications/:id/read` | JWT | Mark one as read |
| DELETE | `/notifications/:id` | JWT | Delete a notification |
| PATCH | `/users/me` | JWT | Change my name |
| DELETE | `/users/me` | JWT | Delete my account and all its data (not for the demo) |
| PATCH | `/users/me/password` | JWT | Change my password (not for the demo) |
| PATCH | `/users/me/avatar` | JWT | Choose a ready-made avatar or upload a photo (not for the demo) |
| DELETE | `/users/me/avatar` | JWT | Remove my avatar (not for the demo) |
| PATCH | `/users/me/preferences` | JWT | Theme, first day of the week, language, notifications |
| GET | `/users/me/export` | JWT | Download all my data as JSON |
| POST | `/users/me/recovery-code` | JWT | Make a new recovery code |
| POST | `/users/me/import` | JWT | Bring a copy of my data back in |
| GET | `/admin/stats` | Admin | Numbers for the Admin page |
| GET | `/admin/users` | Admin | List the accounts, newest first |
| PATCH | `/admin/users/:id/status` | Admin | Disable or enable an account |
| GET | `/admin/log` | Admin | What the admins did, newest first |
| POST | `/admin/users/:id/logout` | Admin | Log somebody out of every device |
| POST | `/admin/users/:id/reset-link` | Admin | Make a link for a new password |
| PATCH | `/admin/users/:id/role` | Admin | Make somebody an admin, or take the role away |
| DELETE | `/admin/users/:id` | Admin | Delete an account with everything in it |
| GET | `/admin/site` | Admin | Settings of the site and room in the database |
| PATCH | `/admin/site` | Admin | Let new people in, or not |
| POST | `/admin/announcements` | Admin | Send a message to everybody |
| POST | `/admin/demo` | Admin | Make the demo account as it was at first |
| GET | `/lookups` | JWT | Several of my lists that fill the choices of a form, with one request |
| GET | `/dashboard` | JWT | Everything the dashboard shows of a month, with one request |
| GET | `/ready` | – | Check that the database answers too |
| GET | `/push/key` | JWT | The public key a browser needs to say yes to the messages of this server |
| PUT | `/push/devices` | JWT | Send my notifications to this device |
| DELETE | `/push/devices/:id` | JWT | Send nothing more to this device |
| POST | `/push/devices/:id/test` | JWT | Send a message to this device to try it out |

<!-- /facts -->

</details>

## Getting started

### The quickest way

Two commands start the whole of Ledgerling with sample data. They need **Node.js 24** and nothing else: no database, no
account and no `.env` file.

```bash
git clone https://github.com/minhtriqn05/ledgerling.git
cd ledgerling
npm run setup     # installs all packages
npm run demo      # starts both and opens http://localhost:5174
```

Click **Try the demo** there. The database lives in memory, so everything is forgotten when you stop it with `Ctrl+C`. The
first time, MongoDB itself is downloaded: about 100 MB on macOS and Linux, 800 MB on Windows.

### Requirements of the full set-up

- **Node.js 24** (the `engines` field of both packages and [.nvmrc](.nvmrc); with nvm: `nvm use 24`)
- **MongoDB**: a free [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database) cluster, or a MongoDB server on your computer that runs as a replica set ([how](docs/deployment.md#1-mongodb-atlas))
- Git, and a terminal for each side

### Run it with your own database

```bash
git clone https://github.com/minhtriqn05/ledgerling.git
cd ledgerling

# 1. API on http://localhost:4000 (Swagger on http://localhost:4000/api-docs)
cd server
npm ci
cp .env.example .env      # then fill in MONGODB_URI, JWT_SECRET and DEMO_PASSWORD
npm run seed              # optional: creates the demo account with sample data
npm run dev

# 2. App on http://localhost:5173 (in a second terminal)
cd client
npm ci
cp .env.example .env      # VITE_API_URL=http://localhost:4000/api
npm run dev
```

- `npm run seed` only touches the documents of the demo user (`demo@example.com`), so it is safe to run again; it moves
  the sample dates up to today. Without it, **Try the demo** answers 503 `DEMO_UNAVAILABLE`.
- The owner of the site is made from the terminal only (no route can do it): `npm run make-admin -- you@example.com` in
  `server/`. The owner can make other people admins in the app.

### Environment variables

**server/.env** (copy of [server/.env.example](server/.env.example))

<!-- facts:env-server -->

| Name | Required | Example (fake) | What it does |
|------|----------|----------------|--------------|
| `MONGODB_URI` | yes | `mongodb+srv://user:password@cluster0.example.mongodb.net/ledgerling` | The database connection string |
| `JWT_SECRET` | yes | `change-me-to-a-long-random-string` | Signs the tokens |
| `CLIENT_URL` | yes | `http://localhost:5173` | App addresses allowed by CORS and Socket.IO, comma-separated |
| `PORT` | no | `4000` | Port of the API (Render sets its own) |
| `NODE_ENV` | no | `production` | On Render; hides database validation details in errors |
| `DEMO_PASSWORD` | for `npm run seed` | `demo-password-123` | Password of the demo account, at least 6 characters |
| `RATE_LIMIT_OFF` | no | `true` | Turns the rate limits off; only for the end-to-end API |
| `RENDER_GIT_COMMIT` | set by Render | – | Shown by `/api/health` as `version` |
| `LOG_LEVEL` | no | `info` (default) | How much the server writes to its log: `debug`, `info`, `warn` or `error` |

<!-- /facts -->

The server refuses to start, with a message naming the variable, when `MONGODB_URI`, `JWT_SECRET` or `CLIENT_URL` is
missing.

**client/.env** (copy of [client/.env.example](client/.env.example))

<!-- facts:env-client -->

| Name | Required | Example (fake) | What it does |
|------|----------|----------------|--------------|
| `VITE_API_URL` | yes | `http://localhost:4000/api` | The API base URL, ending in `/api` |
| `VITE_SITE_URL` | no | `https://ledgerling.example.com` | Public address for the canonical link and share cards; default: the address Vercel gives the build |
| `VITE_SHOWCASE` | no | `true` | Keeps the page `/showcase`, with every shared component in every state, in a build; `npm run dev` always has it |

<!-- /facts -->

### npm scripts

<!-- facts:scripts -->

| Folder | Script | What it does |
|--------|--------|--------------|
| root | `npm run setup` | Installs the packages of the API, of the app and of the checks |
| root | `npm run demo` | The whole app with sample data and a MongoDB in memory, opened in your browser |
| root | `npm run ci:local` | Every step of the CI in a clean copy; `-- --quick` stays in the working folder and leaves out the browsers and the special days |
| root | `npm run docs:sync` | Writes what the code says into the documents: tables, diagrams and numbers |
| root | `npm run docs:check` | Fails when a document and the code disagree, or a link leads nowhere |
| root | `npm run docs:links` | Opens every address the documents and the app show |
| root | `npm run repo:check` | Imports, lock files, workflow files and private data |
| root | `npm run lint` | ESLint for the scripts of the root folder |
| root | `npm run quality` | Copied code, import cycles, code nothing uses, files that are too long |
| root | `npm run test:scripts` | Tests of these scripts |
| root | `npm run perf` | Measures in a real browser how quick the app feels, with 5,000 transactions, on a wide screen and on a slow phone |
| root | `npm run perf:api` | Measures how quickly the API answers an account with 5,000 and one with 50,000 transactions |
| server | `npm start` | API with Node (Render uses this) |
| server | `npm run dev` | API that restarts on save |
| server | `npm run start:e2e` | API on port 4100 with a MongoDB in memory, for Playwright and the demo |
| server | `npm run make-admin -- <email>` | Give an account the admin role |
| server | `npm run seed` | Create or refresh the demo account |
| server | `npm test` | Vitest + Supertest |
| server | `npm run test:coverage` | The same tests, with coverage thresholds |
| server | `npm run test:dates` | The same tests on New Year's Eve, a leap day and other difficult days |
| server | `npm run lint` | ESLint, zero warnings allowed |
| server | `npm run migrate` | Shows what the open migrations would change; `-- --apply` does it |
| server | `npm run typecheck` | Looks for wrong types (TypeScript) |
| server | `npm run demo:pack` | Packs the sample data of the demo into files that the client can show without the server |
| client | `npm run dev` | Vite dev server on port 5173 |
| client | `npm run build` | Production build into `dist/` |
| client | `npm run size` | Checks the JavaScript of the first load against its budget |
| client | `npm run preview` | Serves the production build |
| client | `npm run lint` | ESLint, zero warnings allowed |
| client | `npm test` | Vitest + React Testing Library |
| client | `npm run test:coverage` | The same tests, with coverage thresholds |
| client | `npm run test:dates` | The same tests on New Year's Eve, a leap day and other difficult days |
| client | `npm run test:e2e` | Playwright: both parts below, one after the other |
| client | `npm run test:e2e:chromium` | Every browser test on Chrome, desktop and phone |
| client | `npm run test:e2e:smoke` | The `@smoke` tests on Firefox and WebKit |
| client | `npm run test:e2e:live` | Checks the deployed site with one temporary account |
| client | `npm run i18n:check` | Every key present in every language |
| client | `npm run og-image` | Makes the picture of a shared link |
| client | `npm run terraces` | Draws the rice terraces of the landing page again |
| client | `npm run screenshots:docs` | Takes the pictures of `docs/screenshots` again |
| client | `npm run typecheck` | Looks for wrong types (TypeScript) |

<!-- /facts -->

## Testing

| Kind | Tools | Result (<!-- facts:measured.date -->28 December 2026<!-- /facts -->) |
|------|-------|--------------------------|
| API tests | Vitest, Supertest, mongodb-memory-server | **<!-- facts:server.tests -->1,197<!-- /facts --> tests** in <!-- facts:server.files -->73<!-- /facts --> files: every route, ownership (404 for another user's ids), validation, Vietnam time, money cross-checks, concurrency, indexes, and the docs against the code |
| API coverage | @vitest/coverage-v8 | **<!-- facts:server.lines -->94.7%<!-- /facts --> lines, <!-- facts:server.branches -->91.3%<!-- /facts --> branches** (the run fails below 80%) |
| Client unit tests | Vitest, React Testing Library, jsdom | **<!-- facts:client.tests -->2,245<!-- /facts --> tests** in <!-- facts:client.files -->228<!-- /facts --> files |
| Client coverage | @vitest/coverage-v8 | **<!-- facts:client.lines -->89.8%<!-- /facts --> lines**; `src/utils` <!-- facts:client.utils -->94.5%<!-- /facts -->, `src/hooks` <!-- facts:client.hooks -->98.1%<!-- /facts --> (fails below 60% / 80%) |
| End-to-end | Playwright on the production build | **<!-- facts:chrome.passed -->570<!-- /facts --> passed, <!-- facts:chrome.skipped -->36<!-- /facts --> skipped** (phone-only or desktop-only) on Chrome desktop + Pixel 7; **<!-- facts:smoke.passed -->79<!-- /facts --> passed** `@smoke` tests on Firefox + iPhone 14 Safari |
| Accessibility | axe-core in Playwright | **0 serious or critical issues** on every page (the signed-in ones in both themes), the entry sheet, the details of a transaction, the tour and the search |
| Live | Playwright against the deployed site | health, Swagger, the app and its headers, the demo, the rate limit and the main flow with one temporary account that is deleted at the end |
| Static | ESLint, `i18n:check` | 0 warnings on both sides; <!-- facts:languages -->8<!-- /facts --> languages × <!-- facts:keys -->1,515<!-- /facts --> keys |

The end-to-end tests start their own API with an in-memory database, so they never touch Atlas. How each suite is
organised and how to run one file: [docs/testing.md](docs/testing.md).

## Performance

- Every page is a file of its own, and so are the dialogs, the charts, the movements, the real-time connection and every
  language but English. They come when they are needed or when the browser has nothing else to do: the first page needs about **<!-- facts:build.firstLoad -->200 kB<!-- /facts --> of gzip JavaScript** (down from 370 kB).
- The answers of the API are kept, in memory and on the device (TanStack Query, IndexedDB; searches and the Admin pages in
  memory only). They are asked for again when something changed them, or after ten minutes (30 seconds without the live
  connection). The Dashboard is one request instead of six, and at most 15 MongoDB commands instead of 50.
- The React Compiler keeps what did not change from being drawn again. The two fonts are files of the app, cut into
  alphabets, so no other website is asked for them.
- `npm run perf` measures all of it in a real browser with 5,000 transactions: [docs/testing.md](docs/testing.md).
- The API compresses its answers (gzip), and every list and check reads through an index
  (`server/src/core/db/indexes.test.js` checks the main queries with `explain()`).
- Lighthouse, first visit of the production build (<!-- facts:lighthouse.date -->28 December 2026<!-- /facts -->): performance on desktop is **<!-- facts:lighthouse.welcome.desktop -->100<!-- /facts -->** for `/welcome` and
  **<!-- facts:lighthouse.dashboard.desktop -->98<!-- /facts -->** for the Dashboard; on a throttled phone it is **<!-- facts:lighthouse.welcome.phone -->98–99<!-- /facts -->** and **<!-- facts:lighthouse.dashboard.phone -->69–75<!-- /facts -->**.
  `/welcome` is HTML from the server already, the Dashboard is drawn by JavaScript. These are the lowest of three runs, and
  on a phone the lowest and the highest. Accessibility, Best Practices and SEO are **100**.

## Accessibility

- axe-core runs on every page in the end-to-end suite, on the signed-in ones in both themes: no serious or critical
  issue is allowed.
- Every text color passes WCAG AA contrast (4.5:1) on the surface it sits on; color is never the only signal (amounts
  carry `+` / `−`, a budget shows its percentage, other statuses have an icon or a word, the savings in the daily chart
  are striped).
- Full keyboard use: skip link, visible focus, focus returns to the button that opened a dialog, shortcuts.
- All motion follows `prefers-reduced-motion`.

## Security

- Passwords and recovery codes hashed with bcrypt; a login and a forgotten password take the same time and answer the same whether
  the email exists or not. Five wrong recovery codes in 15 minutes, and it is over for a while.
- A session lasts 90 days from its last use.
- JWT with an expiry and a token version: a new password, "log out of all devices" or a disabled account makes every
  older token invalid and closes its real-time connections.
- Every route validates its input and drops unknown fields; MongoDB operators in a body or query are refused; body sizes
  are limited (100 kB, 300 kB for an import, 200 kB for a photo).
- Every query is scoped to the signed-in user: another user's id answers 404, so ids reveal nothing.
- helmet headers, a CORS allow-list, rate limits per address (20 wrong logins, 60 new accounts and 3,000 requests in 15
  minutes: enough for a whole class on one Wi-Fi), and no stack trace in an error answer.
- A log out, a session that expired and a changed password count in every open tab of the browser at once.
- An admin sees how much an account holds, never what. Deleting, appointing and giving out a link ask for the admin's password
  again, the owner cannot be touched by anybody, and every step is in the log.
- Messages go only to the four services of the browsers (Google, Mozilla, Microsoft, Apple), encrypted for the one device; the
  private key of the server is kept encrypted.
- CSV exports are protected against formula injection; uploaded photos are checked by their real file type.
- Report a problem privately: [SECURITY.md](SECURITY.md).

## Internationalization

- The app speaks <!-- facts:languages -->8<!-- /facts --> languages: <!-- facts:languages.names -->English, Tiếng Việt, Français, Deutsch, Español, 中文（简体）, 日本語, 한국어<!-- /facts -->. English is the default and the source of the others.
- i18next; a first visit follows the language of the device when it is one of these, otherwise it is in English. The choice is kept in `localStorage` and in the user's preferences, and
  `<html lang>` follows it. Chinese, Japanese and Korean switch to a system font of that script.
- Dates and numbers go through `Intl` (`client/src/utils/format.ts`); amounts stay in VND, written `2.000.000đ` in
  Vietnamese and `2,000,000 ₫` in English.
- The default categories and the Cash wallet of a new account are named in the language of the app.
- The API answers in English with a stable `code`, and the app shows its own translation of that code.
- `npm run i18n:check` fails when a key is missing in any language; a server test checks that every API error code has a
  translation.

## Deployment

| Part | Host | Settings |
|------|------|----------|
| API | [Render](https://render.com) web service | root `server`, build `npm ci`, start `npm start`, Node 24 from `engines`, env vars from the table above |
| App | [Vercel](https://vercel.com) | root `client`, framework Vite, build `npm run build`, output `dist`, `VITE_API_URL` |
| Database | [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database) | free M0 cluster, a database user for the API, network access for Render |

A push to `main` deploys both sides. Step by step, including how to redeploy and roll back:
[docs/deployment.md](docs/deployment.md).

## CI/CD

| Workflow | When | What it does |
|----------|------|--------------|
| [ci.yml](.github/workflows/ci.yml) | every pull request into `main`, every push to `main`, or by hand | documents, repository and clean code checks; lint and tests with coverage on both sides; the build of the app and its size; the unit tests on difficult days in two time zones; Playwright on Chrome in four parts (every test) and on Firefox + WebKit (`@smoke`); **CI passed** at the end, green only when every job is |
| [live-smoke.yml](.github/workflows/live-smoke.yml) | after every push to `main`, or by hand | waits until Render serves the new commit (`/api/health` shows it) and Vercel has deployed it, then runs `npm run test:e2e:live` |

`npm run ci:local` runs the same steps on your computer before a push. No secrets are needed: the tests use an in-memory
MongoDB and the live test makes its own temporary account.

## Project structure

<!-- facts:tree -->

```text
ledgerling/
├── .github/            CI and live-smoke workflows, issue forms, pull request template
├── client/             React app (Vite)
│   ├── e2e/            Playwright tests (e2e/live/ checks the deployed site)
│   ├── public/         icons, share image, robots.txt
│   ├── scripts/        i18n check, site address, share image
│   ├── src/
│   │   ├── api/        every call to the API (one small layer on fetch)
│   │   ├── data/       every answer that is kept: the questions, what a write changes, the copy on the device
│   │   ├── components/ shared UI: Page, Scene, Entry, Button, Modal, Select, DatePicker, Tour ...
│   │   ├── config/     navigation, the questions of every page, settings sections
│   │   ├── context/    auth, theme, toasts, real-time socket, unsaved changes
│   │   ├── hooks/      reusable React hooks
│   │   ├── i18n/       i18next set-up
│   │   ├── locales/    en.json (source) and its translations
│   │   ├── pages/      one file or folder per page
│   │   ├── styles/     palette, tokens, parts: every color, font and space
│   │   ├── utils/      formatting, Vietnam dates, CSV, quick add parser ...
│   │   ├── assets/     the avatars, the fonts and the pictures of the landing page
│   │   ├── test/       set-up of the unit tests
│   │   ├── demo/       the demo of the landing page, which works before the server is awake
│   │   └── outbox/     what was entered without a connection, until the server has it
│   └── api/            the function that wakes the API up for the reminders
├── server/             Express API
│   ├── src/
│   │   ├── scripts/    make-admin
│   │   ├── core/       what every feature uses: HTTP, database, sign-in, money, time, events, jobs
│   │   ├── migrations/ changes to the stored data, one numbered file each
│   │   └── modules/    one folder for each feature: model, schemas, service, routes and tests
│   └── tests/          Vitest + Supertest
├── docs/               architecture, database, API, testing, deployment, screenshots, assets
└── scripts/            the whole CI on your computer, documents written from the code
```

<!-- /facts -->

## Known limits

- Every amount is VND; there are no other currencies.
- The API is made for one server at a time: rate limits are counted in its memory.
- It runs on free plans. After 15 minutes without visitors the server sleeps, so a notification can come up to an hour after its
  time, and the database holds 0.5 GB: from 80% on, no new accounts are taken in until there is room again.
- On an iPhone notifications only reach the app after it was added to the home screen; that is a rule of iOS.

Questions and ideas are welcome in [Issues](https://github.com/minhtriqn05/ledgerling/issues); see
[CONTRIBUTING.md](CONTRIBUTING.md) first.

## Author

**Nguyễn Minh Trí** · [github.com/minhtriqn05/ledgerling](https://github.com/minhtriqn05/ledgerling)

## Acknowledgements

- [React](https://react.dev), [Vite](https://vite.dev), [React Router](https://reactrouter.com),
  [TanStack Query](https://tanstack.com/query), [idb](https://github.com/jakearchibald/idb),
  [i18next](https://www.i18next.com), [motion](https://motion.dev),
  [vite-plugin-pwa](https://vite-pwa-org.netlify.app) and [PapaParse](https://www.papaparse.com) on the client.
- [Express](https://expressjs.com), [Mongoose](https://mongoosejs.com), [Socket.IO](https://socket.io),
  [zod](https://zod.dev), [pino](https://getpino.io), [helmet](https://helmet.js.org) and
  [bcrypt.js](https://github.com/dcodeIO/bcrypt.js) on the server.
- [Vitest](https://vitest.dev), [Testing Library](https://testing-library.com), [Playwright](https://playwright.dev),
  [axe-core](https://github.com/dequelabs/axe-core) and
  [mongodb-memory-server](https://github.com/typegoose/mongodb-memory-server) for the tests.
- [React Bits](https://reactbits.dev), [GSAP](https://gsap.com) and [Lenis](https://lenis.dev): their
  demos were the inspiration for the motion of the landing page. The app itself animates with `motion` and CSS; none of
  these three is bundled.
- Icons: most of the line icons are drawn like those of [Lucide](https://lucide.dev) (ISC license). Font:
  [Manrope](https://fonts.google.com/specimen/Manrope), kept in the project with its
  [SIL Open Font License](client/src/assets/fonts/manrope-OFL.txt).
- Badges by [Shields.io](https://shields.io). The logo is drawn by hand as SVG for this project
  ([docs/brand](docs/brand/README.md)).

## License

[MIT](LICENSE) © 2026 Nguyễn Minh Trí
