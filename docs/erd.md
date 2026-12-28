# Ledgerling – ERD

GitHub draws the diagram below. `npm run docs:sync` takes the entities, the fields and their types from the Mongoose
schemas; the words in quotes are written by hand.

<!-- facts:erd -->

```mermaid
erDiagram
    USER ||--o{ CATEGORY : owns
    USER ||--o{ TRANSACTION : records
    CATEGORY ||--o{ TRANSACTION : classifies
    USER ||--o{ BUDGET : sets
    CATEGORY ||--o{ BUDGET : limits
    USER ||--o{ RECURRING_RULE : schedules
    CATEGORY ||--o{ RECURRING_RULE : classifies
    WALLET |o--o{ RECURRING_RULE : "pays or receives"
    RECURRING_RULE |o--o{ TRANSACTION : creates
    USER ||--o{ GOAL : saves
    USER ||--o{ TRANSACTION_TEMPLATE : saves
    CATEGORY ||--o{ TRANSACTION_TEMPLATE : prefills
    GOAL ||--o{ CONTRIBUTION : holds
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ PUSH_DEVICE : "is told on"
    USER ||--o{ WALLET : holds
    USER ||--o{ TRANSFER : makes
    WALLET |o--o{ TRANSACTION : "keeps (none = default wallet)"
    WALLET ||--o{ TRANSFER : "sends"
    WALLET ||--o{ TRANSFER : "receives"
    USER ||--o{ DEBT : owes
    DEBT |o--o{ TRANSACTION : "is opened and paid back by"
    GOAL |o--o{ TRANSACTION : "savings lines"
    WALLET |o--o{ CONTRIBUTION : "sets aside (none = default wallet)"
    USER ||--o| ACCOUNT_STATE : "counts its writes in"
    USER ||--o{ LEDGER_MONTH : "is added up in"
    USER ||--o{ EVENT : "causes"
    USER ||--o{ KEPT_ANSWER : "got"
    USER ||--o{ ADMIN_LOG : "as an admin, causes"
    USER ||--o| RESET_LINK : "gets a new password with"
    USER |o--o{ USER : "makes an admin of"
    USER ||--o{ PUSH_DEVICE : "is told on"

    ACCOUNT_STATE {
        ObjectId _id PK "the id of the user"
        number seq "how many writes there were: the version of everything the user sees"
        number ledger "with which formula the ledger months were made, 0 = not yet"
    }

    ADMIN_LOG {
        ObjectId _id PK
        ObjectId adminId FK "who did it"
        string action "disabled | enabled | signedOut | linkMade | deleted | madeAdmin | madeUser | opened | closed | announced | demoRefreshed"
        string admin "the name of the admin at that moment"
        string person "the name of the account, or the title of a message"
        date createdAt
    }

    BUDGET {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId categoryId FK "expense categories only"
        string month "YYYY-MM, Vietnam time"
        number amount "whole VND, 1 to 999,999,999,999"
        date createdAt
        date updatedAt
        number version
    }

    CATEGORY {
        ObjectId _id PK
        ObjectId userId FK
        string name "unique per user and type"
        string type "income | expense | debt | saving (the one hidden savings category)"
        string debtKind "lend | borrow | collect | repay for a debt category, else null; locked"
        boolean system "the 4 default debt categories and the savings one: never deleted"
        string color "hex, e.g. #FF7043"
        string icon "optional, icon name or one emoji, null = none"
        date createdAt
        date updatedAt
        number version
    }

    DEBT {
        ObjectId _id PK
        ObjectId userId FK
        string kind "borrow | lend, locked"
        string person "1-60 characters"
        date dueDate "optional, noon Vietnam time, not before the day of the debt"
        date createdAt
        date updatedAt
        number version
    }

    EVENT {
        ObjectId _id PK
        ObjectId userId FK
        number seq "the number of the write that caused it"
        string type "changed, spent, reached, notified, repeated"
        object data "what changed: kinds of data or ids, no amounts"
        date at "deleted after 14 days"
        boolean done "false while something still has to be done for it"
        number tries "at most 5"
    }

    GOAL {
        ObjectId _id PK
        ObjectId userId FK
        string name "1-60 characters"
        number targetAmount "whole VND, 1 to 999,999,999,999"
        number savedAmount "default 0, never below 0"
        date deadline "optional, noon Vietnam time"
        string color "hex, e.g. #4A9FE3"
        string scene "beach | bay | blossom | tea | snow | lavender | city | autumn | aurora | pines | balloons | terraces | hillside | farmhouse"
        date createdAt
        date updatedAt
        number version
    }

    CONTRIBUTION {
        ObjectId _id PK
        number amount "whole VND, not 0: positive = deposit, negative = withdrawal"
        string note "up to 200 characters"
        date date "noon Vietnam time"
        ObjectId walletId FK "the wallet the money is set aside in; none = the default wallet (older goals)"
    }

    JOB {
        ObjectId _id PK
        string type "what has to be done"
        object data
        string state "waiting | running | done | failed"
        date runAt "not before this time"
        date leasedUntil "taken until then; after it another server may take it"
        number tries
        string error "why the last try failed"
        string key "the same work waits only once"
        date doneAt "deleted 7 days later"
    }

    KEPT_ANSWER {
        ObjectId _id PK
        ObjectId userId FK
        string key "the Idempotency-Key of the request, unique per user"
        string asked "a hash of the address and the body"
        number status
        string answer
        date at "deleted after 24 hours"
    }

    LEDGER_MONTH {
        ObjectId _id PK
        ObjectId userId FK
        string month "YYYY-MM, Vietnam time"
        string currency "ISO code"
        number count "transactions of the month"
        object totals "income, expense and saving"
        object_array wallets "per wallet: income, expense, debts and transfers, in and out"
        object_array categories "per category: income, expense and on how many days there was an expense"
        object_array days "per day: income, expense and saving"
        object_array tags "per tag: expense and how often"
    }

    MIGRATION {
        string _id PK "the name of its file"
        date appliedAt
        string result "what it changed, in words"
    }

    NOTIFICATION {
        ObjectId _id PK
        ObjectId userId FK
        string type "budget_warning, budget_over, goal_completed, recurring_created, weekly_summary, entry_reminder, recurring_due, debt_due, monthly_summary, password_reset, announcement"
        string title "English text, up to 100 characters"
        string message "English text, up to 300 characters"
        string link "path inside the app"
        object params "numbers and names the text was built from"
        boolean read "default false"
        string dedupeKey "unique per user"
        date createdAt
        date updatedAt
        number version
    }

    PUSH_DEVICE {
        ObjectId _id PK
        ObjectId userId FK
        string endpoint UK "unique: the address of the device at its push service"
        object keys "p256dh, auth"
        string name "Chrome · Android"
        string language "en | vi | fr | de | es | zh-CN | ja | ko"
        number session "the tokenVersion it signed in with"
        date seenAt "when the app was last opened on it"
        date testedAt
    }

    PUSH_KEY {
        string _id PK
        string publicKey
        string privateKey
    }

    RECURRING_RULE {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId categoryId FK
        ObjectId walletId FK "optional, none = the default wallet"
        number amount "whole VND, 1 to 999,999,999,999"
        string note
        string frequency "weekly | monthly"
        date startDate "noon Vietnam time"
        date nextRunDate "noon Vietnam time"
        date endDate "optional, last day that can run"
        boolean active "default true"
        date createdAt
        date updatedAt
        number version
    }

    RESET_LINK {
        ObjectId _id PK
        ObjectId userId FK
        string tokenHash UK "SHA-256; the token itself is only in the link"
        date expiresAt "30 minutes later; deleted then"
    }

    SITE {
        string _id PK "always 'site': one document, or none before the first change"
        boolean registrationOpen "default true"
    }

    TRANSACTION {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId categoryId FK
        ObjectId walletId FK "set on every new transaction; older ones have none and count in the default wallet"
        string type "income | expense | debt, copied from category (expense for a savings line)"
        number amount "whole VND, 1 to 999,999,999,999; negative only on a savings line that takes money back"
        string currency "ISO code, default VND"
        string note
        date date "a real day of the years 1970-2100"
        string_array tags "up to 5, lowercase, each 1-20 of a-z 0-9 -"
        ObjectId recurringRuleId FK "optional, only on transactions created by a rule"
        string debtKind "only on a debt transaction, copied from its category"
        ObjectId debtId FK "only on a debt transaction: the debt it opens or pays back"
        ObjectId goalId FK "only on a savings line, which has the _id of its contribution"
        string clientId "optional, a UUID from the app, unique per user"
        date createdAt
        date updatedAt
        number version
    }

    TRANSACTION_TEMPLATE {
        ObjectId _id PK
        ObjectId userId FK
        string name "1-40 characters"
        ObjectId categoryId FK
        number amount "whole VND, 1 to 999,999,999,999"
        string note "up to 200 characters"
        date createdAt
        date updatedAt
        number version
    }

    TRANSFER {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId fromWalletId FK
        ObjectId toWalletId FK
        number amount "whole VND, 1 to 999,999,999,999"
        string note "up to 200 characters"
        date date
        date createdAt
        date updatedAt
        number version
    }

    USER {
        ObjectId _id PK
        string name
        string email UK "unique, lowercase"
        string passwordHash
        string recoveryHash "bcrypt, of the recovery code; none until one is made"
        object avatar "optional { type: preset | upload, value }: a preset id or a small data URL; none = the first letter of the name"
        number tokenVersion "default 0, stored in the JWT as tv; +1 logs out every device"
        string role "user | admin, default user"
        ObjectId adminBy FK "the owner who gave the role; an admin without it is an owner"
        string status "active | disabled, default active"
        number dataVersion "default 0; how far the account was upgraded, a new account starts up to date"
        string seenOn "YYYY-MM-DD, Vietnam time: the last day the account was used"
        date lastBackupAt "when the owner last took a copy home"
        object preferences "theme, daylight, weekStartsOn, language, notifications { entries, recurring, debts, budget, goals, weekly, monthly, quiet, entryHour }"
        date createdAt
        date updatedAt
    }

    WALLET {
        ObjectId _id PK
        ObjectId userId FK
        string name "1-30 characters, unique per user, ignores case"
        string type "cash | bank | ewallet"
        string color "hex, e.g. #4A9FE3"
        number initialBalance "whole VND, 0 to 999,999,999,999, default 0"
        boolean archived "default false"
        boolean isDefault "the Cash wallet, one per user; only the server sets it"
        date createdAt
        date updatedAt
        number version
    }
```

<!-- /facts -->

## Relationships

- One User has many Categories (`Category.userId`).
- One User has many Transactions (`Transaction.userId`).
- One Category has many Transactions (`Transaction.categoryId`).
- A Category cannot be deleted while it still has Transactions or Recurring Rules (API returns 409).
- One User has many Recurring Rules (`RecurringRule.userId`); one Category has many Recurring Rules (`RecurringRule.categoryId`).
- One Wallet has many Recurring Rules (`RecurringRule.walletId`). A rule without one uses the default wallet; archiving or deleting a wallet takes it off its rules.
- One Recurring Rule creates many Transactions (`Transaction.recurringRuleId`). Deleting a rule keeps its transactions, so the id can point to a rule that no longer exists.
- A rule never creates two transactions for the same date: partial unique index on `(recurringRuleId, date)`, only for transactions that have a `recurringRuleId`.
- Indexes on RecurringRule: `(userId, active, nextRunDate)` to find due rules and `(userId, categoryId)` for the check before a category is deleted.
- Category name is unique per user and type: compound unique index on `(userId, type, name)`.
- One User has many Budgets (`Budget.userId`); one Category has many Budgets (`Budget.categoryId`), one per month.
- A Budget is unique per user + category + month: compound unique index on `(userId, categoryId, month)` (API returns 409).
- `spent`, `remaining`, `percent` and `status` of a budget are not stored: they are computed from the month's VND expense transactions.
- Deleting a Category also deletes its Budgets (after the 409 check for transactions).
- Tags are stored inside the Transaction (no separate collection). `GET /api/tags` counts them with an aggregation.
- Indexes on Transaction: `(userId, date -1)` for the list and `(userId, tags)` for the tag filter and the tag list.
- One User has many Goals (`Goal.userId`). The contributions are stored inside the Goal as an array of subdocuments (no separate collection), so a goal and its history are always read and changed together.
- `Goal.savedAmount` is the sum of the contributions. It changes together with them, and never goes below 0.
- `progress`, `remaining` and `completed` of a goal are not stored: they are computed from `savedAmount` and `targetAmount`.
- Index on Goal: `(userId)` for the list.
- `Category.icon` is optional: an icon name from the app's icon set (`utensils`, `bus`, ...; list in `server/src/modules/categories/categoryIcons.ts`, max 30 characters) or one emoji saved by an older version. `null` = none chosen, and the client then guesses an icon from the name (nothing is written back). Default categories are created with an icon name; stored emoji are never rewritten, the client shows them as the matching line icon.
- One User has many Transaction Templates (`TransactionTemplate.userId`); one Category has many Templates (`TransactionTemplate.categoryId`). A template has no `type`: the type of a transaction made from it comes from the category.
- Deleting a Category also deletes its Templates (after the 409 checks for transactions and recurring rules).
- One User has many Notifications (`Notification.userId`). A notification is unique per user + event: compound unique index on `(userId, dedupeKey)`, so the same event (a budget level, a goal, a week) can never notify twice even when two requests race.
- Indexes on Notification: `(userId, createdAt -1)` for the list, and `(userId, read, createdAt -1)` for the unread ones and their count.
- `Notification.params` is an extra field next to the ones in the data model: it keeps the numbers and names, so the app can write the text in the user's language.
- `User.preferences.notifications` has one boolean per kind (`entries`, `recurring`, `debts`, `budget`, `goals`, `weekly`, `monthly`), `quiet` for the nights and `entryHour`. A user without the field counts as all on, but for `monthly`. A kind that is off is not created at all.
- `User.tokenVersion` (Number, default 0) is copied into every JWT as `tv`. `requireAuth` compares the two on each request, so raising it (new password, "log out of all devices") makes every older token invalid. It is never sent to the client.
- `User.preferences.theme` (`light` | `dark` | `system`, default `system`), `daylight` (`hour` | `dawn` | `noon` | `dusk`, default `hour`: the light over the scenes of the app), `weekStartsOn` (`monday` | `sunday`, default `monday`) and `language` (one of the 8 app languages, no default: until it is chosen each device keeps its own).
- `User.avatar` (optional) is `{ type, value }`: `preset` + the id of one of the 32 ready-made avatars (`server/src/modules/users/avatars.ts`, drawings in `client/src/assets/avatars`), or `upload` + a data URL of a 256x256 WebP made in the browser (at most 120 kB). A new account gets a random preset; the demo account has the fixed preset `panda`. No separate collection: a photo is small enough to live in the user document.
- `User.role` (`user` | `admin`, default `user`) and `User.status` (`active` | `disabled`, default `active`). `server/src/scripts/make-admin.ts` makes an owner (an admin without `adminBy`), whom no admin can change; the owner gives the role to others through the API, and they get the owner's id in `adminBy`. `requireAuth` reads both from the database, remembers them for at most a minute, and forgets them at once when the API changes the account. Disabling an account (`PATCH /admin/users/:id/status`) also raises `tokenVersion`, so its tokens stop working; a disabled user cannot log in (403).
- One User has many Wallets (`Wallet.userId`). The name is unique per user, ignoring case: compound unique index with a collation on `(userId, name)`. One default wallet per user: partial unique index on `(userId, isDefault)`, only for `isDefault: true`, so two requests at the same time can never make two.
- `balance` of a wallet is not stored: it is `initialBalance + income − expense + debtIn − debtOut + transfersIn − transfersOut`, worked out on every read from the sums of all months (`LedgerMonth`; the savings lines are not in `expense`). `saved` (the contributions of the goals in this wallet) and `available` (`balance − saved`) are added up the same way.
- `Transaction.walletId` is not "required" in the schema: a transaction saved before wallets existed has none and must still save when it is edited. The service sets it on every new transaction (the chosen wallet, or the default one). Without it a transaction counts in the default wallet (`walletId: null` in the sums, `$in: [id, null]` in the filter). Nothing is migrated.
- A wallet with transactions or transfers cannot be deleted (409), because the balances would change: it can be archived. The default wallet can be neither.
- One User has many Transfers (`Transfer.userId`). A transfer is a separate collection and not a transaction, so stats, budgets, reports and insights can never count it.
- Indexes: on Transaction `(userId, walletId, date -1)` for the wallet filter; on Transfer `(userId, date -1)` for the history, `(userId, fromWalletId)` and `(userId, toWalletId)` for the balances and the check before a wallet is deleted.
- Deleting a User deletes every document with that `userId`: Category, Transaction, Budget, RecurringRule, Goal, TransactionTemplate, Notification, Wallet, Transfer, Debt, LedgerMonth, Event, KeptAnswer, PushDevice and ResetLink, and the AccountState with the user's id.
- One User has one Account State. Its `seq` counts the writes of the user; every write raises it first, inside its MongoDB transaction.
- One User has many Ledger Months, one per month and currency. They are made from the Transactions and the Transfers and can be made again at any time.
- Events, Kept Answers and Jobs delete themselves after 14 days, a day and 7 days after they are done.
- `version` counts the changes of a document. An edit names the one it saw, and a newer one refuses it (409 `VERSION_CONFLICT`).
- `Category.type` has two more values: `debt` (Cho vay, Đi vay, Thu nợ, Trả nợ and the user's own debt categories) and `saving` (one hidden category per user that only labels the savings lines; never listed, never chosen by hand). A debt category has a `debtKind` (`lend`, `borrow`, `collect`, `repay`) that says which way its money goes; like `type`, it is copied into each transaction and cannot change. The four default debt categories and the savings one are `system`: they cannot be deleted (409 `CATEGORY_LOCKED`), the debt ones can be renamed. One system category per kind: partial unique index on `(userId, type, debtKind)`, only for `system: true`.
- The default categories are named in the language the account was made in (`defaultCategories.ts`). `User.dataVersion` says whether an older account was brought up to date: on its first request that says its language `requireAuth` adds the default categories it does not have yet, and keeps every older one with its transactions.
- One User has many Debts (`Debt.userId`). The money of a debt is in Transactions of `type: debt`: one that opens it (`debtKind` borrow or lend, with the amount, the wallet, the day and the note) and the payments that pay it back (repay or collect), all with `debtId`. `principal`, `paid`, `remaining` and `status` are not stored: they are added up from these transactions on every read, like a wallet balance. Deleting a Debt deletes its transactions; the opening transaction alone can only be deleted together with every payment of its debt (409 `DEBT_HAS_PAYMENTS`).
- A debt transaction moves money in its wallet (`debtIn`: borrow, collect; `debtOut`: lend, repay) but is neither income nor expense, so no total, budget, report or insight counts it.
- Each Contribution of a Goal names the Wallet the money is set aside in (`walletId`; one made before this has none and counts in the default wallet) and has a savings line: a Transaction of type `expense` with `goalId`, in the savings category, with the same `_id`. The line counts in the expenses of its month (the savings part) but not in the wallet balance; the contributions give the `saved` and `available` numbers of each wallet. The rules are checked on the Goal with one atomic update (a withdrawal at most what the goal holds in that wallet), so the line is created and deleted together with its contribution. A withdrawal that takes back older money (without `walletId`, never counted as an expense) has a smaller line, or none.
- Indexes on Transaction for these: `(userId, debtId)` only when `debtId` is set, `(userId, goalId)` only when `goalId` is set.
- `clientId` is the name (a UUID) the app gives a new transaction before it is sent, so a device that sends it again days later does not save it twice: `(userId, clientId)` is unique, only when `clientId` is set.
- Every amount is a whole number of VND (the API refuses decimals and more than 12 digits, `AMOUNT_INVALID`), so sums stay exact.

## Indexes

Every list and every check of the API reads through one of these (`server/src/core/db/indexes.test.js` checks the main
queries with `explain()`). Mongoose builds them when the server connects; one that cannot be built is named in the log
(`logIndexErrors` in `server/src/core/db/connect.ts`) and the server keeps running.

| Collection | Index | Used by |
|------------|-------|---------|
| users | `email` unique | register, login |
| users | `(createdAt -1, _id -1)` | the account list of the Admin page, newest first |
| categories | `(userId, type, name)` unique, ignoring case | the name check of a new category |
| categories | `userId` | the list |
| categories | `(userId, type, debtKind)` unique, only when `system` is true | one system category of each kind |
| transactions | `(userId, date -1, createdAt -1, _id -1)` | the list and its next page, the month filter, stats, reports, insights |
| transactions | `(userId, categoryId, date -1)` | the category filter, budgets, the check before a category is deleted |
| transactions | `(userId, walletId, date -1)` | the wallet filter and the balances |
| transactions | `(userId, tags)` | the tag filter and the tag list |
| transactions | `userId`, `categoryId` | counting and deleting the transactions of a user or a category |
| transactions | `createdAt` | the Admin statistics (transactions per day) |
| transactions | `(recurringRuleId, date)` unique, only when `recurringRuleId` is set | one transaction per rule and date |
| transactions | `(userId, debtId)`, only when `debtId` is set | the amounts of each debt |
| transactions | `(userId, goalId)`, only when `goalId` is set | the savings lines of a goal |
| transactions | `(userId, clientId)` unique, only when `clientId` is set | a transaction that is sent again is saved once |
| budgets | `(userId, categoryId, month)` unique | one budget per category and month |
| pushdevices | `endpoint` unique; `(userId, seenAt -1)` | one user per device; the devices of a user, the one used last first |
| budgets | `(userId, month)` | the budgets of a month |
| budgets | `userId` | deleting the budgets of a user |
| recurringrules | `(userId, active, nextRunDate)` | the rules that are due |
| recurringrules | `(active, nextRunDate)` | the reminders: the rules of everybody that are due tomorrow |
| recurringrules | `(userId, categoryId)` | the check before a category is deleted |
| goals | `userId` | the list |
| transactiontemplates | `userId`, `categoryId` | the list, deleting the templates of a category |
| notifications | `(userId, dedupeKey)` unique | one notification per event |
| notifications | `(userId, read, createdAt -1)` | the unread filter and count |
| notifications | `(userId, createdAt -1)` | the list |
| wallets | `(userId, name)` unique, ignoring case | the name check |
| wallets | `userId` | the list |
| wallets | `(userId, isDefault)` unique, only when `isDefault` is true | one default wallet per user |
| transfers | `(userId, date -1)` | the history |
| transfers | `(userId, fromWalletId)` and `(userId, toWalletId)` | the balances, the check before a wallet is deleted |
| debts | `(userId, createdAt -1)` | the list |
| debts | `dueDate` | the reminders: the debts of everybody that are due |
| ledgermonths | `(userId, month, currency)` unique | the sums of a month, of a year and of all time |
| events | `(userId, seq)` | what a device has missed |
| events | `at`, only when `done` is false | what a stopped server left to do |
| events | `at`, deletes after 14 days | old events |
| keptanswers | `(userId, key)` unique | the answer to a repeated request |
| keptanswers | `at`, deletes after a day | old answers |
| adminlogs | `createdAt`, deletes after a year | old entries |
| resetlinks | `userId` unique | one link for each account |
| resetlinks | `tokenHash` unique | who a link belongs to |
| resetlinks | `expiresAt`, deletes at that moment | links that are over |
| jobs | `(state, runAt)` | the next job |
| jobs | `key` unique, only when `state` is `waiting` | the same job not twice |
| jobs | `doneAt`, deletes after 7 days | old jobs |
