# Database

MongoDB Atlas with Mongoose 9. <!-- facts:collections -->22<!-- /facts --> collections; every document except a user carries the `userId` of its owner, and
every query of the API filters by the `userId` taken from the token. The complete ER diagram with every field is
[erd.md](erd.md) (a test compares it with the schemas); this page explains the model and the choices behind it.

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
    WALLET |o--o{ RECURRING_RULE : "pays or receives"
    CATEGORY ||--o{ TRANSACTION_TEMPLATE : prefills
    WALLET |o--o{ TRANSACTION : "keeps (none = default wallet)"
    WALLET ||--o{ TRANSFER : "from / to"
    RECURRING_RULE |o--o{ TRANSACTION : creates
    DEBT |o--o{ TRANSACTION : "opened and paid back by"
    GOAL |o--o{ TRANSACTION : "savings lines"
    GOAL ||--o{ CONTRIBUTION : "embedded array"
    WALLET |o--o{ CONTRIBUTION : "sets money aside (none = default wallet)"
```

## Models

Every model has `_id`, `createdAt` and `updatedAt` (Mongoose `timestamps`). Amounts are always **whole VND from 1 to
999,999,999,999** unless said otherwise, so sums stay exact without decimals.

### User (`users`)

| Field | Type | Rules |
|-------|------|-------|
| `name` | String | 1–50 characters |
| `email` | String | unique, lowercase, at most 254 characters |
| `passwordHash` | String | bcrypt hash; never sent to the client |
| `role` | `"user"` \| `"admin"` | default `user`; only `npm run make-admin` sets `admin` |
| `status` | `"active"` \| `"disabled"` | default `active`; a disabled user cannot log in |
| `tokenVersion` | Number | default 0; copied into each JWT as `tv`, raising it logs out every device |
| `dataVersion` | Number | default 0; how far the account was brought up to date, a new account starts at the current version; never sent to the client |
| `preferences` | Object | `theme` (`light` \| `dark` \| `system`), `daylight` (`hour` \| `dawn` \| `noon` \| `dusk`), `weekStartsOn` (`monday` \| `sunday`), `language` (one of <!-- facts:languages -->8<!-- /facts -->), `notifications { entries, recurring, debts, budget, goals, weekly, monthly, quiet, entryHour }` |
| `avatar` | Object, optional | `{ type: "preset", value: <id of 32 drawings> }` or `{ type: "upload", value: <256×256 WebP data URL, ≤ 120 kB> }` |

### Category (`categories`)

| Field | Type | Rules |
|-------|------|-------|
| `userId` | ObjectId → User | required |
| `name` | String | 1–30 characters, unique per user and type, ignoring case |
| `type` | `"income"` \| `"expense"` \| `"debt"` \| `"saving"` | cannot change after creation; `saving` is one hidden category per user that only labels the savings lines |
| `debtKind` | `"borrow"` \| `"repay"` \| `"lend"` \| `"collect"` | only on a debt category (else `null`): how it moves money; cannot change after creation |
| `system` | Boolean | default false; true for the four default debt categories and the savings one, which cannot be deleted |
| `color` | String | hex `#RRGGBB` |
| `icon` | String, optional | an icon name of the app's set (`utensils`, `bus` ...) or one emoji; `null` = guessed from the name |

A new account gets 20 default categories with icons, named in the language of the app at sign-up
(`server/src/modules/categories/defaultCategories.ts`): 9 for expenses, 6 for income, 4 for debts and the hidden savings one. An
account made before them keeps all its categories and gets the missing ones once.

### Transaction (`transactions`)

| Field | Type | Rules |
|-------|------|-------|
| `userId` | ObjectId → User | required |
| `categoryId` | ObjectId → Category | one of the user's categories |
| `walletId` | ObjectId → Wallet | set on every new transaction; older ones have none and count in the default wallet |
| `type` | `"income"` \| `"expense"` \| `"debt"` | copied from the category (`expense` on a savings line), never sent by the client |
| `amount` | Number | whole VND; below 0 only on a savings line that takes money back |
| `currency` | String | ISO 4217, default `VND` |
| `note` | String | up to 200 characters |
| `tags` | [String] | up to 5, lowercase, each 1–20 of `a-z 0-9 -` |
| `recurringRuleId` | ObjectId → RecurringRule, optional | only on transactions made by a rule |
| `debtKind` | String, optional | only on a debt transaction: copied from its category |
| `debtId` | ObjectId → Debt, optional | only on a debt transaction: the debt it opens or pays back |
| `goalId` | ObjectId → Goal, optional | only on a savings line: the goal its money is set aside for |
| `date` | Date | a real day of the years 1970–2100 |

### Wallet (`wallets`) and Transfer (`transfers`)

| Wallet field | Type | Rules |
|--------------|------|-------|
| `userId` | ObjectId → User | required |
| `name` | String | 1–30 characters, unique per user, ignoring case |
| `type` | `"cash"` \| `"bank"` \| `"ewallet"` | |
| `color` | String | hex |
| `initialBalance` | Number | whole VND from 0, default 0 |
| `archived` | Boolean | default false |
| `isDefault` | Boolean | the Cash wallet; one per user, set only by the server |

What a wallet holds is not stored. The API works out three numbers on each read: `balance` (the money really there),
`saved` (the part set aside for savings goals) and `available` (`balance − saved`).

| Transfer field | Type | Rules |
|----------------|------|-------|
| `userId` | ObjectId → User | required |
| `fromWalletId`, `toWalletId` | ObjectId → Wallet | two different wallets of the user |
| `amount` | Number | whole VND |
| `note` | String | up to 200 characters |
| `date` | Date | |

### Budget (`budgets`)

| Field | Type | Rules |
|-------|------|-------|
| `userId` | ObjectId → User | required |
| `categoryId` | ObjectId → Category | an **expense** category of the user |
| `month` | String | `YYYY-MM` in Vietnam time; cannot change |
| `amount` | Number | the limit, whole VND |

`spent`, `remaining`, `percent` and `status` are not stored: they are computed from the month's expenses on each read.
`status` is `ok` below 80% of the limit, `warning` from 80% to 100% and `over` above 100%.

### RecurringRule (`recurringrules`)

| Field | Type | Rules |
|-------|------|-------|
| `userId`, `categoryId` | ObjectId | the user and one of their income or expense categories |
| `walletId` | ObjectId → Wallet, optional | the wallet of its transactions; none = the default wallet |
| `amount`, `note` | Number, String | copied into each transaction |
| `frequency` | `"weekly"` \| `"monthly"` | |
| `startDate`, `nextRunDate` | Date | noon Vietnam time, so a day never slips across midnight |
| `endDate` | Date, optional | the last day that can run |
| `active` | Boolean | default true |

### Goal (`goals`) with embedded contributions

| Field | Type | Rules |
|-------|------|-------|
| `userId` | ObjectId → User | required |
| `name` | String | 1–60 characters |
| `targetAmount` | Number | whole VND |
| `savedAmount` | Number | default 0, never below 0 |
| `deadline` | Date, optional | noon Vietnam time |
| `color` | String | hex |
| `contributions` | [{ `walletId`, `amount`, `note`, `date` }] | `amount` > 0 is a deposit, < 0 a withdrawal; `walletId` is the wallet that keeps the money, older ones have none and count in the default wallet |

Each contribution also makes a **savings line**: a transaction of type `expense` with the same `_id`, the `goalId` and
the hidden savings category. It counts in the expenses of its month but not in the wallet balance, because the money is
still there. A contribution without a `walletId` was made before savings lines existed and has none. Its money was never
an expense, so the line of a withdrawal only has the part that takes back counted money (`savingLines.ts`).

### Debt (`debts`)

| Field | Type | Rules |
|-------|------|-------|
| `userId` | ObjectId → User | required |
| `kind` | `"borrow"` \| `"lend"` | who owes: the user (`borrow`) or the other person (`lend`); cannot change after creation |
| `person` | String | 1–60 characters |
| `dueDate` | Date, optional | noon Vietnam time, not before the day of the debt |

The money of a debt is in its transactions: the one that opens it, with the amount, the wallet, the date and the note,
and the payments that pay it back. What is paid, what is left and the status (`open` or `settled`) are not stored: they
are worked out from these transactions on each read.

### TransactionTemplate (`transactiontemplates`)

`userId`, `categoryId` (an income or expense category), `name` (1–40 characters), `amount`, `note` (up to 200). It has
no `type`: a transaction made from it takes the type of the category.

### Notification (`notifications`)

| Field | Type | Rules |
|-------|------|-------|
| `userId` | ObjectId → User | required |
| `type` | String | `budget_warning`, `budget_over`, `goal_completed`, `recurring_created`, `weekly_summary`, `entry_reminder`, `recurring_due`, `debt_due`, `monthly_summary`, `password_reset`, `announcement` |
| `title`, `message` | String | English text (up to 100 / 300 characters) |
| `link` | String | a path inside the app |
| `params` | Object | the numbers and names the text was built from, so the client can write it in the user's language |
| `read` | Boolean | default false |
| `dedupeKey` | String | unique per user: one notification per event |

### What the server keeps for itself

No route shows these documents.

| Collection | One document per | What it holds |
|------------|------------------|---------------|
| `accountstates` | user (same `_id`) | `seq`: how many writes there were; `ledger`: with which formula the sums were made |
| `ledgermonths` | user, month and currency | the sums of the month: totals, wallets, categories, days and tags. Made from the transactions, and made again by every write that touches the month |
| `events` | thing a write did | `seq`, `type`, `data`, and whether it is `done`; deleted after two weeks |
| `keptanswers` | `Idempotency-Key` of a user | the answer the request got; deleted after a day |
| `pushdevices` | device of a user | where its messages are handed in, its keys, name and language, the `tokenVersion` it signed in with; at most 10 for each user |
| `pushkeys` | database | the pair of keys of the push messages, the private one sealed with a key made from `JWT_SECRET` |
| `resetlinks` | user | the hash of a link for a new password, made by an admin; works once, for 30 minutes |
| `adminlogs` | thing an admin did | who, what, to whom, when; deleted after a year |
| `sites` | site | one document: whether new people can register |
| `jobs` | piece of work | `state`, `runAt`, `tries`, `error`; deleted a week after it is done |
| `migrations` | migration | when it was applied to this database, and what it said |

## Indexes

Every list and every check of the API reads through one of these; `server/src/core/db/indexes.test.js` runs the main queries
with `explain()` and fails on a collection scan. Mongoose builds them on connect; one that cannot be built is logged by
name and the server keeps running.

| Collection | Index | Used by |
|------------|-------|---------|
| users | `email` unique | register, login |
| users | `(createdAt -1, _id -1)` | the account list of the Admin page |
| categories | `(userId, type, name)` unique, case-insensitive collation | the name check |
| categories | `(userId, type, debtKind)` unique, partial (only when `system` is `true`) | one system category of each kind per user |
| transactions | `(userId, date -1, createdAt -1, _id -1)` | the list and its next page, month filters, stats, reports, insights |
| transactions | `(userId, categoryId, date -1)` | the category filter, budgets, the check before a category is deleted |
| transactions | `(userId, walletId, date -1)` | the wallet filter and the balances |
| transactions | `(userId, tags)` | the tag filter and the tag list |
| transactions | `(recurringRuleId, date)` unique, partial (only when `recurringRuleId` exists) | one transaction per rule and day |
| transactions | `(userId, debtId)`, partial (only when `debtId` exists) | the amounts of each debt |
| transactions | `(userId, goalId)`, partial (only when `goalId` exists) | the savings lines of a goal |
| transactions | `createdAt` | Admin statistics |
| budgets | `(userId, categoryId, month)` unique | one budget per category and month |
| budgets | `(userId, month)` | the budgets of a month |
| recurringrules | `(userId, active, nextRunDate)` | the rules that are due |
| recurringrules | `(active, nextRunDate)` | the reminders: the rules of everybody that are due tomorrow |
| recurringrules | `(userId, categoryId)` | the check before a category is deleted |
| goals | `userId` | the list |
| transactiontemplates | `(userId, createdAt)` | the list, deleting with a category |
| debts | `(userId, createdAt -1)` | the list |
| debts | `dueDate`, only when there is one | the reminders: the debts of everybody that are due |
| pushdevices | `endpoint` unique; `(userId, seenAt -1)` | one user per device; the devices of a user, the one used last first |
| notifications | `(userId, dedupeKey)` unique | one notification per event, even when two requests race |
| notifications | `(userId, read, createdAt -1)`, `(userId, createdAt -1)` | the unread count and the list |
| wallets | `(userId, name)` unique, case-insensitive | the name check |
| wallets | `(userId, isDefault)` unique, partial (only when `true`) | one default wallet per user |
| transfers | `(userId, date -1)`, `(userId, fromWalletId)`, `(userId, toWalletId)` | the history and the check before a wallet is deleted |
| ledgermonths | `(userId, month, currency)` unique | the sums of a month, of a year and of all time |
| events | `(userId, seq)` | what a device has missed |
| events | `at`, partial (only when `done` is `false`), and `at` with an end after 14 days | what is left to do, deleting old ones |
| keptanswers | `(userId, key)` unique, and `at` with an end after a day | the answer to a repeated request |
| adminlogs | `createdAt` with an end after a year | deleting old ones |
| resetlinks | `userId` unique, `tokenHash` unique, `expiresAt` with an end at that moment | one link for each account, finding it, deleting it |
| jobs | `(state, runAt)`, `key` unique while it waits, and `doneAt` with an end after 7 days | the next job, the same one not twice |

The full list, with the single-field indexes, is in [erd.md](erd.md#indexes).

## Design decisions

- **References, not embedding, for transactions.** A user can have thousands of transactions, and every list is
  filtered, sorted and paged. A separate collection with compound indexes on `userId` keeps those queries fast and keeps
  each user document small.
- **Embedding for goal contributions.** A goal and its history are always read and changed together, and a goal has a
  few dozen contributions at most.
- **A savings line for each contribution.** The expenses of a month are read from the transactions, so money set aside
  is written there too, with the `_id` of its contribution. The wallets read the contributions and the expense totals
  read the lines, so nothing is counted twice. Both are saved in one MongoDB transaction. The lines
  can always be worked out from the contributions, and every change of a goal ends with matching them again.
- **One truth, and sums that can be thrown away.** The transactions and the transfers are the history. The sums of a month are
  kept (`ledgermonths`) so that a page never adds up thousands of rows, but they are always made again as a whole from the
  history, in the same MongoDB transaction as the write. Without them everything comes back exactly the same. Wallet balances
  (`initialBalance + income − expense + debt in − debt out + transfers in − transfers out`, without the savings lines), the amounts
  of a debt, budget progress and goal progress are worked out from there on every read.
- **One writer per user.** Every write first raises `seq` in the user's `accountstates`, so two writes of one user never overlap,
  and every document a person can edit has a `version`, so an edit never overwrites a newer one from another device.
- **`type` copied onto each transaction.** Stats and reports group by `type` without a `$lookup` to categories, and a
  category's type cannot change, so the copy can never go stale. The same goes for `debtKind`.
- **Debt transactions have a type of their own.** Borrowed money changes a wallet but was not earned, and lent money was
  not spent. With the type `debt` they are in the list and in the wallets, and no total of income or expense, no budget
  and no report counts them.
- **Transfers are not transactions.** Moving money between your own wallets is neither income nor expense, so it lives
  in its own collection and can never be counted by stats, budgets, reports or insights.
- **Vietnam time.** A "month" runs from the 1st at 00:00 +07:00 to the 1st of the next month at 00:00 +07:00. Dates
  that are only a day (rules, deadlines) are stored at noon Vietnam time, so no time zone can move them to another day.
- **Unique indexes as the last guard.** Duplicate names, budgets, notifications, default wallets, system categories and
  recurring transactions are checked in the service first (for a friendly 409), and refused by an index when two
  requests race.
- **Older accounts are upgraded by the API.** `dataVersion` says which defaults an account has. When a new version of
  the app needs more, `requireAuth` adds them on the first request that says the user's language; nothing that is there
  is changed or deleted (see [architecture.md](architecture.md#accounts-made-by-an-older-version)).
- **Deletes.** Deleting a category is refused (409) while transactions or recurring rules use it, and always for a
  system category; it also deletes its budgets and templates. A wallet with history cannot be deleted, only archived.
  Deleting a goal deletes its savings lines, and deleting a debt deletes its transactions. Deleting an account deletes
  every document with its `userId` in all the other collections.
- **404 for someone else's data.** Asking for an id that belongs to another user answers the same 404 as an id that does
  not exist, so ids reveal nothing.
