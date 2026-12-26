import swaggerJsdoc from "swagger-jsdoc";

// Every error code the API can answer with, by HTTP status (the enum of ErrorResponse.code below).
// tests/apiDocs.test.js checks that it matches the codes in src/, the table in docs/api-plan.md and the client translations.
export const ERROR_CODES_BY_STATUS = {
  400: [
    "VALIDATION_ERROR", "INVALID_JSON", "INVALID_INPUT", "NAME_REQUIRED", "NAME_TOO_LONG", "EMAIL_INVALID",
    "PASSWORD_REQUIRED", "PASSWORD_TOO_SHORT", "PASSWORD_TOO_LONG", "CURRENT_PASSWORD_REQUIRED", "NEW_PASSWORD_TOO_SHORT",
    "PASSWORD_UNCHANGED", "WRONG_PASSWORD", "TYPE_INVALID", "TYPE_LOCKED", "COLOR_INVALID", "ICON_INVALID",
    "CATEGORY_REQUIRED", "AMOUNT_INVALID", "CURRENCY_INVALID", "NOTE_TOO_LONG", "DATE_INVALID", "TAG_INVALID",
    "TOO_MANY_TAGS", "MONTH_INVALID", "BUDGET_EXPENSE_ONLY", "END_BEFORE_START", "TARGET_INVALID", "DEADLINE_IN_PAST",
    "WITHDRAW_TOO_MUCH", "DEPOSIT_IN_USE", "IMPORT_TOO_MANY_ROWS", "IMPORT_TYPE_INVALID", "STATUS_INVALID",
    "INVALID_AVATAR", "INVALID_AVATAR_IMAGE", "WALLET_TYPE_INVALID", "WALLET_BALANCE_INVALID", "TRANSFER_SAME_WALLET",
    "CATEGORY_NOT_ALLOWED", "DEBT_KIND_INVALID", "DEBT_REQUIRED", "DEBT_KIND_MISMATCH", "PAYMENT_TOO_MUCH",
    "PAYMENT_BEFORE_DEBT", "DEBT_BELOW_PAID", "DUE_BEFORE_DATE", "SAVING_TOO_MUCH",
  ],
  401: ["UNAUTHORIZED", "TOKEN_MISSING", "TOKEN_INVALID", "INVALID_CREDENTIALS"],
  403: ["FORBIDDEN", "ACCOUNT_DISABLED", "CANNOT_DISABLE_SELF", "CANNOT_DISABLE_ADMIN", "DEMO_READ_ONLY"],
  404: [
    "NOT_FOUND", "ROUTE_NOT_FOUND", "USER_NOT_FOUND", "CATEGORY_NOT_FOUND", "TRANSACTION_NOT_FOUND", "BUDGET_NOT_FOUND",
    "RULE_NOT_FOUND", "GOAL_NOT_FOUND", "CONTRIBUTION_NOT_FOUND", "TEMPLATE_NOT_FOUND", "NOTIFICATION_NOT_FOUND",
    "WALLET_NOT_FOUND", "TRANSFER_NOT_FOUND", "DEBT_NOT_FOUND",
  ],
  409: [
    "CONFLICT", "EMAIL_TAKEN", "CATEGORY_EXISTS", "CATEGORY_IN_USE", "CATEGORY_HAS_RULES", "CATEGORY_LOCKED",
    "BUDGET_EXISTS", "WALLET_EXISTS", "WALLET_ARCHIVED", "WALLET_IN_USE", "WALLET_DEFAULT_LOCKED", "DEBT_HAS_PAYMENTS",
    "TRANSACTION_LOCKED", "SAVINGS_IN_SELECTION", "LOCKED_IN_SELECTION", "DUPLICATE_VALUE",
  ],
  413: ["PAYLOAD_TOO_LARGE"],
  429: ["RATE_LIMITED"],
  500: ["INTERNAL_ERROR"],
  503: ["DEMO_UNAVAILABLE"],
  // Any other 4xx status, for example 415 for a body in an unsupported charset
  "other 4xx": ["REQUEST_ERROR"],
};
const ERROR_CODES = Object.values(ERROR_CODES_BY_STATUS).flat();

const options = {
  definition: {
    openapi: "3.0.0",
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
        "Success: `{ \"success\": true, \"data\": ... }`. Error: `{ \"success\": false, \"message\": \"...\", \"code\": \"...\" }`.",
        "`message` is English text for people; `code` is a stable identifier such as `EMAIL_TAKEN`, `INVALID_CREDENTIALS`, `CATEGORY_IN_USE` or `VALIDATION_ERROR`, which a client can translate.",
        "Every route can also answer 500 (server error). A body that is not valid JSON gets 400 `Invalid JSON body`.",
        "",
        "**Limits:** in 15 minutes each IP address may send 3,000 requests to `/api` (`/health` is free), 20 to `/auth/login` that are refused, 60 to `/auth/register` and 200 to `/auth/demo` (more gets 429 `RATE_LIMITED`). A JSON body is limited to 100 kB (300 kB for `POST /transactions/import`, 200 kB for `PATCH /users/me/avatar`); a bigger one gets 413 `PAYLOAD_TOO_LARGE`. A body key that starts with a dollar sign or contains a dot, or a query key that starts with a dollar sign or contains `[`, gets 400 `INVALID_INPUT`.",
        "",
        "**Real-time:** a signed-in client can also open a Socket.IO connection on this server (`auth: { token }`). After every successful write it receives `data:changed { resource }`, and `notification:new { id, type }` for a new notification. An optional header `X-Socket-Id` on a write skips that socket; the answer names the same resources in the header `X-Changed`. See `docs/api-plan.md`.",
      ].join("\n"),
    },
    servers: [{ url: "/api" }],
    tags: [
      { name: "Health", description: "Is the server running?" },
      { name: "Auth", description: "Register, log in and read the current user" },
      {
        name: "Categories",
        description:
          "Income, expense and debt categories of the signed-in user. A debt category works as one of four kinds: lend (Cho vay), borrow (Đi vay), collect (Thu nợ) or repay (Trả nợ). The four default debt categories are system categories: they can be renamed, never deleted.",
      },
      {
        name: "Transactions",
        description:
          "Income, expense and debt records of the signed-in user. A debt transaction (type debt) moves money in its wallet but is in no income or expense total. A savings line (an expense with a goal) counts in the expenses but stays in its wallet.",
      },
      {
        name: "Wallets",
        description:
          "Cash, bank and e-wallet accounts of the signed-in user, with three numbers each: balance (the money really there), saved (set aside for savings goals) and available (balance - saved)",
      },
      { name: "Transfers", description: "Money moved between two wallets. Not income or expense: stats, budgets, reports and insights do not see it." },
      {
        name: "Debts",
        description:
          "Money borrowed from someone or lent to someone, with what is still to pay back or to collect. Paid back with POST /transactions (a Trả nợ or Thu nợ category and the debtId), several times if needed; a debt is settled once nothing remains.",
      },
      { name: "Dashboard", description: "Several answers of the other routes with one request, for the first screen and for the forms" },
      { name: "Stats", description: "Numbers for the dashboard charts" },
      { name: "Budgets", description: "Monthly spending limits per expense category of the signed-in user" },
      { name: "Tags", description: "Tags the signed-in user put on transactions" },
      {
        name: "Recurring",
        description:
          "Weekly or monthly rules that create real transactions when they are due. There is no cron job: the requests that show transactions, or numbers made of them, first create what is due up to today (Vietnam time, at most 60 transactions per rule per request). They are GET /auth/me, /dashboard, /transactions, /stats/summary, /stats/daily, /budgets, /wallets, /lookups, /recurring, /reports/monthly, /reports/yearly and /insights.",
      },
      {
        name: "Goals",
        description:
          "Savings goals of the signed-in user (\"Tiết kiệm\" in the app). Money is set aside from a wallet through contributions: a positive amount sets money aside (at most what the wallet has available), a negative amount takes it back (at most what the goal holds in that wallet). Each one is a savings line in the expenses, so the saved amount of a goal and of a wallet never goes below 0.",
      },
      {
        name: "Reports",
        description:
          "Monthly and yearly numbers for the Reports page. Months and days are read in Vietnam time (UTC+7). Like the other read routes, they first create the recurring transactions that are due.",
      },
      { name: "Insights", description: "Tips built from simple rules on the numbers of a month (no AI)" },
      {
        name: "Templates",
        description:
          "Saved category + amount + note combos of the signed-in user. The quick add dialog shows them as chips; a click creates a normal transaction dated today.",
      },
      {
        name: "Notifications",
        description:
          "In-app notifications of the signed-in user: budget at 80% and over 100%, a goal reached, recurring transactions added and a weekly summary. Each event notifies once (dedupeKey), and a type the user turned off in Users > preferences is never created.",
      },
      { name: "Users", description: "The signed-in user's own profile, password, preferences, data export and account deletion" },
      {
        name: "Admin",
        description:
          "Only for accounts with role \"admin\" (a normal user gets 403, no token gets 401): site statistics, the list of accounts and disabling / enabling an account. An admin never sees the transactions of a user, only how many there are. The first admin is made with `npm run make-admin -- <email>` in /server.",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "The token returned by /auth/register or /auth/login",
        },
      },
      // Answers repeated on many routes; route comments point to them with $ref
      responses: {
        Unauthorized: {
          description: "Token missing, invalid or expired",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ErrorResponse" },
              examples: {
                missing: { summary: "No Authorization header", value: { success: false, message: "Not authorized, token missing", code: "TOKEN_MISSING" } },
                invalid: { summary: "Wrong, malformed or expired token", value: { success: false, message: "Not authorized, invalid token", code: "TOKEN_INVALID" } },
              },
            },
          },
        },
        Forbidden: {
          description: "The signed-in user is not an admin",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ErrorResponse" },
              example: { success: false, message: "You do not have permission to do this", code: "FORBIDDEN" },
            },
          },
        },
        DemoReadOnly: {
          description: "The shared demo account cannot do this (code DEMO_READ_ONLY)",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ErrorResponse" },
              example: { success: false, message: "Not available in the demo account", code: "DEMO_READ_ONLY" },
            },
          },
        },
        TooManyRequests: {
          description: "More requests from this IP address than allowed in 15 minutes",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ErrorResponse" },
              example: { success: false, message: "Too many requests, please try again later", code: "RATE_LIMITED" },
            },
          },
        },
        PayloadTooLarge: {
          description: "The JSON body is bigger than the limit (100 kB, or 300 kB for the CSV import)",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ErrorResponse" },
              example: { success: false, message: "Request body is too large", code: "PAYLOAD_TOO_LARGE" },
            },
          },
        },
        ServerError: {
          description: "Unexpected server error",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ErrorResponse" },
              example: { success: false, message: "Internal server error", code: "INTERNAL_ERROR" },
            },
          },
        },
      },
      // Shapes shared by several endpoints; route comments point to them with $ref
      schemas: {
        Avatar: {
          type: "object",
          required: ["type", "value"],
          properties: {
            type: { type: "string", enum: ["preset", "upload"], example: "preset" },
            value: {
              type: "string",
              description: "preset: the id of a ready-made avatar, for example cat, panda, cupcake, cloud or robot (32 in four groups: animals, food, nature, fun). upload: a data URL of a JPEG, PNG or WebP photo, at most 120 kB.",
              example: "panda",
            },
          },
        },
        User: {
          type: "object",
          properties: {
            _id: { type: "string", example: "6720a1b2c3d4e5f601234567" },
            name: { type: "string", example: "Minh Tri" },
            email: { type: "string", example: "tri@example.com" },
            role: { type: "string", enum: ["user", "admin"], description: "Only an admin can open the Admin pages", example: "user" },
            status: { type: "string", enum: ["active", "disabled"], description: "A disabled account cannot log in", example: "active" },
            avatar: { $ref: "#/components/schemas/Avatar", description: "Absent when the user has none: the app shows the first letter of the name" },
            isDemo: { type: "boolean", description: "true for the shared demo account (demo@example.com): the app hides the password, sessions and delete-account settings", example: false },
            preferences: {
              type: "object",
              properties: {
                theme: { type: "string", enum: ["light", "dark", "system"], example: "dark" },
                weekStartsOn: { type: "string", enum: ["monday", "sunday"], example: "monday" },
                language: { type: "string", enum: ["en", "vi", "fr", "de", "es", "zh-CN", "ja", "ko"], description: "Absent until the user picks one", example: "vi" },
                notifications: {
                  type: "object",
                  description: "false = that kind of notification is never created. All true by default.",
                  properties: {
                    budget: { type: "boolean", example: true },
                    goals: { type: "boolean", example: true },
                    recurring: { type: "boolean", example: true },
                    weekly: { type: "boolean", example: true },
                  },
                },
              },
            },
            createdAt: { type: "string", format: "date-time", example: "2026-10-27T03:00:00.000Z" },
            updatedAt: { type: "string", format: "date-time", example: "2026-10-27T03:00:00.000Z" },
          },
        },
        AdminUser: {
          type: "object",
          description: "A user as an admin sees it: no password hash, no preferences, no transactions (only their number)",
          properties: {
            _id: { type: "string", example: "6720a1b2c3d4e5f601234567" },
            name: { type: "string", example: "Minh Tri" },
            email: { type: "string", example: "tri@example.com" },
            avatar: { $ref: "#/components/schemas/Avatar" },
            role: { type: "string", enum: ["user", "admin"], example: "user" },
            status: { type: "string", enum: ["active", "disabled"], example: "active" },
            createdAt: { type: "string", format: "date-time", example: "2026-10-27T03:00:00.000Z" },
            transactionCount: { type: "integer", example: 128 },
          },
        },
        AdminStats: {
          type: "object",
          properties: {
            totalUsers: { type: "integer", example: 42 },
            activeUsers7d: { type: "integer", description: "Users who added a transaction in the last 7 days", example: 17 },
            totalTransactions: { type: "integer", example: 3150 },
            newUsersPerDay: {
              type: "array",
              description: "The last 30 days (Vietnam time), oldest first, today last; a day without sign-ups has count 0",
              items: {
                type: "object",
                properties: {
                  date: { type: "string", example: "2026-10-31" },
                  count: { type: "integer", example: 3 },
                },
              },
            },
            transactionsPerDay: {
              type: "array",
              description: "Same days as newUsersPerDay: transactions created that day",
              items: {
                type: "object",
                properties: {
                  date: { type: "string", example: "2026-10-31" },
                  count: { type: "integer", example: 54 },
                },
              },
            },
          },
        },
        Notification: {
          type: "object",
          properties: {
            _id: { type: "string", example: "6720f1b2c3d4e5f601234701" },
            type: {
              type: "string",
              enum: ["budget_warning", "budget_over", "goal_completed", "recurring_created", "weekly_summary"],
              example: "budget_warning",
            },
            title: { type: "string", description: "English text; the app builds its own text from type + params", example: "Budget warning: Food" },
            message: { type: "string", example: "Food has used 85% of its 2026-10 budget (850,000 VND of 1,000,000 VND)." },
            link: { type: "string", description: "A path inside the app", example: "/budgets?month=2026-10" },
            params: {
              type: "object",
              description: "The numbers and names the text was built from. budget_*: categoryName, month, percent, spent, amount. goal_completed: goalName, targetAmount. recurring_created: count. weekly_summary: total, count, topCategory, from, to.",
              example: { categoryName: "Food", month: "2026-10", percent: 85, spent: 850000, amount: 1000000 },
            },
            read: { type: "boolean", example: false },
            createdAt: { type: "string", format: "date-time", example: "2026-10-31T03:00:00.000Z" },
            updatedAt: { type: "string", format: "date-time", example: "2026-10-31T03:00:00.000Z" },
          },
        },
        Category: {
          type: "object",
          properties: {
            _id: { type: "string", example: "6720b1b2c3d4e5f601234568" },
            name: { type: "string", example: "Food" },
            type: { type: "string", enum: ["income", "expense", "debt"], example: "expense" },
            debtKind: {
              type: "string",
              nullable: true,
              enum: ["lend", "borrow", "collect", "repay"],
              description: "How a debt category moves money: lend and repay take money out of the wallet, borrow and collect bring it in. null for income and expense.",
              example: null,
            },
            system: {
              type: "boolean",
              description: "A default the debt rules need (Cho vay, Đi vay, Thu nợ, Trả nợ): it can be renamed but not deleted",
              example: false,
            },
            color: { type: "string", example: "#FF7043" },
            icon: {
              type: "string",
              nullable: true,
              description: "An icon name such as utensils, an emoji on older categories, or null when none was chosen",
              example: "utensils",
            },
            createdAt: { type: "string", format: "date-time", example: "2026-10-27T03:05:00.000Z" },
            updatedAt: { type: "string", format: "date-time", example: "2026-10-27T03:05:00.000Z" },
          },
        },
        Wallet: {
          type: "object",
          properties: {
            _id: { type: "string", example: "6720f1b2c3d4e5f601234601" },
            name: { type: "string", example: "Vietcombank" },
            type: { type: "string", enum: ["cash", "bank", "ewallet"], example: "bank" },
            color: { type: "string", example: "#4A9FE3" },
            initialBalance: { type: "number", example: 5000000 },
            archived: { type: "boolean", example: false },
            isDefault: { type: "boolean", description: "The Cash wallet every user has. It cannot be deleted or archived.", example: false },
            income: { type: "number", description: "All income in this wallet (VND)", example: 18000000 },
            expense: { type: "number", description: "All expenses in this wallet (VND), without the savings lines", example: 7500000 },
            debtIn: { type: "number", description: "Money borrowed (Đi vay) and debts collected (Thu nợ) in this wallet", example: 5000000 },
            debtOut: { type: "number", description: "Money lent (Cho vay) and debts paid back (Trả nợ) from this wallet", example: 2000000 },
            transfersIn: { type: "number", example: 0 },
            transfersOut: { type: "number", example: 3000000 },
            balance: {
              type: "number",
              description: "The money really in the wallet: initialBalance + income - expense + debtIn - debtOut + transfersIn - transfersOut. Setting money aside does not change it.",
              example: 15500000,
            },
            saved: { type: "number", description: "The money of this wallet set aside for savings goals", example: 2000000 },
            available: { type: "number", description: "balance - saved: what can still be spent or set aside", example: 13500000 },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        WalletSummary: {
          type: "object",
          properties: {
            _id: { type: "string", example: "6720f1b2c3d4e5f601234601" },
            name: { type: "string", example: "Cash" },
            type: { type: "string", enum: ["cash", "bank", "ewallet"], example: "cash" },
            color: { type: "string", example: "#3DB383" },
            archived: { type: "boolean", example: false },
          },
        },
        Transfer: {
          type: "object",
          properties: {
            _id: { type: "string", example: "6720f1b2c3d4e5f601234700" },
            from: { $ref: "#/components/schemas/WalletSummary" },
            to: { $ref: "#/components/schemas/WalletSummary" },
            amount: { type: "number", example: 300000 },
            note: { type: "string", example: "ATM withdrawal" },
            date: { type: "string", format: "date-time", example: "2026-10-27T05:30:00.000Z" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        Transaction: {
          type: "object",
          properties: {
            _id: { type: "string", example: "6720c1b2c3d4e5f601234569" },
            wallet: { $ref: "#/components/schemas/WalletSummary" },
            category: {
              type: "object",
              properties: {
                _id: { type: "string", example: "6720b1b2c3d4e5f601234568" },
                name: { type: "string", example: "Food" },
                color: { type: "string", example: "#FF7043" },
                icon: { type: "string", nullable: true, example: "🍜" },
              },
            },
            type: {
              type: "string",
              enum: ["income", "expense", "debt"],
              description: "Copied from the category. A debt transaction is in no income or expense total.",
              example: "expense",
            },
            debtKind: {
              type: "string",
              enum: ["lend", "borrow", "collect", "repay"],
              description: "Only on a debt transaction, copied from its category",
              example: "repay",
            },
            debt: {
              type: "object",
              description: "Only on a debt transaction: the debt it opens or pays back",
              properties: {
                _id: { type: "string", example: "6720f1b2c3d4e5f601234801" },
                person: { type: "string", example: "Anh Nam" },
                kind: { type: "string", enum: ["borrow", "lend"], example: "borrow" },
                dueDate: { type: "string", format: "date-time", nullable: true },
              },
            },
            goal: {
              type: "object",
              description: "Only on a savings line, made by POST /goals/{id}/contributions: the goal it set money aside for (amount > 0) or took money back from (amount < 0). It cannot be edited here, only deleted.",
              properties: {
                _id: { type: "string", example: "6720f1b2c3d4e5f601234601" },
                name: { type: "string", example: "Macbook" },
                color: { type: "string", example: "#4A9FE3" },
              },
            },
            amount: { type: "number", description: "Greater than 0; negative only on a savings line that takes money back", example: 45000 },
            currency: { type: "string", example: "VND" },
            note: { type: "string", example: "Lunch" },
            tags: {
              type: "array",
              maxItems: 5,
              description: "Lower case, 1-20 letters, digits or hyphens each",
              items: { type: "string" },
              example: ["work", "team-lunch"],
            },
            recurringRuleId: {
              type: "string",
              description: "Only on transactions created by a recurring rule. Stays after the rule is deleted. Cannot be set by the client.",
              example: "6720e1b2c3d4e5f601234590",
            },
            date: { type: "string", format: "date-time", example: "2026-10-27T05:30:00.000Z" },
            createdAt: { type: "string", format: "date-time", example: "2026-10-27T05:31:00.000Z" },
            updatedAt: { type: "string", format: "date-time", example: "2026-10-27T05:31:00.000Z" },
          },
        },
        Budget: {
          type: "object",
          properties: {
            _id: { type: "string", example: "6720d1b2c3d4e5f601234581" },
            category: {
              type: "object",
              properties: {
                _id: { type: "string", example: "6720b1b2c3d4e5f601234568" },
                name: { type: "string", example: "Food" },
                color: { type: "string", example: "#F07D62" },
                icon: { type: "string", nullable: true, example: "🍜" },
              },
            },
            month: { type: "string", example: "2026-10" },
            amount: { type: "number", description: "Spending limit in VND", example: 5000000 },
            spent: { type: "number", description: "VND expense of the category in the month", example: 4250000 },
            remaining: { type: "number", description: "amount - spent, negative when over budget", example: 750000 },
            percent: { type: "number", description: "spent / amount in %, rounded to 1 decimal", example: 85 },
            status: {
              type: "string",
              enum: ["ok", "warning", "over"],
              description: "ok below 80%, warning from 80% up to 100% (the limit itself included), over above 100%",
              example: "warning",
            },
            createdAt: { type: "string", format: "date-time", example: "2026-10-01T02:01:00.000Z" },
            updatedAt: { type: "string", format: "date-time", example: "2026-10-01T02:01:00.000Z" },
          },
        },
        RecurringRule: {
          type: "object",
          properties: {
            _id: { type: "string", example: "6720e1b2c3d4e5f601234590" },
            category: {
              type: "object",
              properties: {
                _id: { type: "string", example: "6720b1b2c3d4e5f601234571" },
                name: { type: "string", example: "Bills" },
                color: { type: "string", example: "#F19A52" },
                icon: { type: "string", nullable: true, example: "🧾" },
                type: { type: "string", enum: ["income", "expense"], example: "expense" },
              },
            },
            amount: { type: "number", description: "In VND", example: 3500000 },
            note: { type: "string", example: "Rent" },
            frequency: { type: "string", enum: ["weekly", "monthly"], example: "monthly" },
            startDate: { type: "string", format: "date-time", description: "Noon Vietnam time of the start day", example: "2026-08-31T05:00:00.000Z" },
            nextRunDate: { type: "string", format: "date-time", description: "The next date to create a transaction for", example: "2026-11-30T05:00:00.000Z" },
            endDate: { type: "string", format: "date-time", nullable: true, description: "The last day that can run; null means no end", example: null },
            active: { type: "boolean", example: true },
            ended: { type: "boolean", description: "true when nextRunDate is after endDate: the rule will not run again", example: false },
            createdAt: { type: "string", format: "date-time", example: "2026-10-01T02:01:00.000Z" },
            updatedAt: { type: "string", format: "date-time", example: "2026-10-01T02:01:00.000Z" },
          },
        },
        RecurringRuleInput: {
          type: "object",
          required: ["categoryId", "amount", "frequency", "startDate"],
          properties: {
            categoryId: { type: "string", description: "Id of one of your categories", example: "6720b1b2c3d4e5f601234571" },
            amount: { type: "integer", minimum: 1, maximum: 999999999999, description: "In whole VND, 1 to 999,999,999,999", example: 3500000 },
            note: { type: "string", maxLength: 200, example: "Rent" },
            frequency: { type: "string", enum: ["weekly", "monthly"], example: "monthly" },
            startDate: {
              type: "string",
              format: "date",
              description: "First run, a day in Vietnam time. A monthly rule on day 29-31 runs on the last day of a shorter month.",
              example: "2026-08-31",
            },
            endDate: {
              type: "string",
              format: "date",
              nullable: true,
              description: "Optional last day that can run, must be after startDate",
              example: "2027-08-31",
            },
          },
        },
        Template: {
          type: "object",
          properties: {
            _id: { type: "string", example: "6720b1b2c3d4e5f601234700" },
            name: { type: "string", example: "Morning coffee" },
            category: {
              type: "object",
              properties: {
                _id: { type: "string", example: "6720b1b2c3d4e5f601234568" },
                name: { type: "string", example: "Food" },
                color: { type: "string", example: "#F07D62" },
                icon: { type: "string", nullable: true, example: "🍜" },
                type: { type: "string", enum: ["income", "expense"], example: "expense" },
              },
            },
            amount: { type: "number", description: "In VND", example: 35000 },
            note: { type: "string", example: "Coffee" },
            createdAt: { type: "string", format: "date-time", example: "2026-10-31T02:00:00.000Z" },
            updatedAt: { type: "string", format: "date-time", example: "2026-10-31T02:00:00.000Z" },
          },
        },
        TemplateInput: {
          type: "object",
          required: ["name", "categoryId", "amount"],
          properties: {
            name: { type: "string", minLength: 1, maxLength: 40, example: "Morning coffee" },
            categoryId: { type: "string", description: "Id of one of your categories", example: "6720b1b2c3d4e5f601234568" },
            amount: { type: "integer", minimum: 1, maximum: 999999999999, description: "In whole VND, 1 to 999,999,999,999", example: 35000 },
            note: { type: "string", maxLength: 200, example: "Coffee" },
          },
        },
        Contribution: {
          type: "object",
          description: "One entry of the history of a goal: a savings line (its _id is the id of that transaction)",
          properties: {
            _id: { type: "string", example: "6720f1b2c3d4e5f601234611" },
            amount: { type: "number", description: "In VND. Positive = money set aside, negative = money taken back", example: 500000 },
            note: { type: "string", description: "The user's own note (the savings line has it after \"Tiết kiệm <amount> cho <goal>\")", example: "October bonus" },
            date: { type: "string", format: "date-time", description: "Noon Vietnam time of the day", example: "2026-10-30T05:00:00.000Z" },
            wallet: { $ref: "#/components/schemas/WalletSummary" },
          },
        },
        Goal: {
          type: "object",
          properties: {
            _id: { type: "string", example: "6720f1b2c3d4e5f601234601" },
            name: { type: "string", example: "New laptop" },
            targetAmount: { type: "number", description: "In VND", example: 20000000 },
            savedAmount: { type: "number", description: "In VND, the sum of its savings lines, never below 0", example: 5000000 },
            deadline: { type: "string", format: "date-time", nullable: true, description: "Noon Vietnam time of the last day; null means no deadline", example: "2027-03-31T05:00:00.000Z" },
            color: { type: "string", example: "#4A9FE3" },
            progress: { type: "number", description: "savedAmount / targetAmount in %, 1 decimal rounded down, at most 100", example: 25 },
            remaining: { type: "number", description: "targetAmount - savedAmount, never below 0", example: 15000000 },
            completed: { type: "boolean", description: "true when savedAmount >= targetAmount", example: false },
            wallets: {
              type: "array",
              description: "The wallets that hold the money of this goal, the most first: what can be taken back from each",
              items: {
                type: "object",
                properties: {
                  wallet: { $ref: "#/components/schemas/WalletSummary" },
                  saved: { type: "number", example: 5000000 },
                },
              },
            },
            contributions: {
              type: "array",
              description: "Newest first. Left out of GET /goals (the list).",
              items: { $ref: "#/components/schemas/Contribution" },
            },
            createdAt: { type: "string", format: "date-time", example: "2026-10-30T02:01:00.000Z" },
            updatedAt: { type: "string", format: "date-time", example: "2026-10-30T02:01:00.000Z" },
          },
        },
        GoalInput: {
          type: "object",
          required: ["name", "targetAmount", "color"],
          properties: {
            name: { type: "string", minLength: 1, maxLength: 60, example: "New laptop" },
            targetAmount: { type: "integer", description: "In VND, a whole number greater than 0", example: 20000000 },
            deadline: {
              type: "string",
              format: "date",
              nullable: true,
              description: "Optional last day, in Vietnam time. Must be after today when the goal is created.",
              example: "2027-03-31",
            },
            color: { type: "string", description: "Hex code", example: "#4A9FE3" },
          },
        },
        ContributionInput: {
          type: "object",
          required: ["amount"],
          properties: {
            amount: {
              type: "integer",
              description: "In VND, a whole number other than 0. Positive sets money aside (at most the money available in the wallet), negative takes it back (at most what the goal holds in that wallet).",
              example: 500000,
            },
            walletId: { type: "string", description: "The wallet the money is set aside from or goes back to. Defaults to the default wallet.", example: "6720f1b2c3d4e5f601234601" },
            note: { type: "string", maxLength: 200, description: "Added to the note of the savings line, after \"Tiết kiệm <amount> cho <goal>\"", example: "October bonus" },
            date: { type: "string", format: "date", description: "A day in Vietnam time. Defaults to today.", example: "2026-10-30" },
          },
        },
        Debt: {
          type: "object",
          properties: {
            _id: { type: "string", example: "6720f1b2c3d4e5f601234801" },
            kind: { type: "string", enum: ["borrow", "lend"], description: "borrow = I owe the person (Đi vay), lend = the person owes me (Cho vay)", example: "borrow" },
            person: { type: "string", example: "Anh Nam" },
            dueDate: { type: "string", format: "date-time", nullable: true, description: "Noon Vietnam time of the last day; null means no due date", example: "2027-03-01T05:00:00.000Z" },
            principal: { type: "number", description: "The amount borrowed or lent (the opening transaction)", example: 5000000 },
            paid: { type: "number", description: "Paid back (or collected) so far", example: 2000000 },
            remaining: { type: "number", description: "principal - paid, never below 0", example: 3000000 },
            status: { type: "string", enum: ["open", "settled"], description: "settled once nothing remains", example: "open" },
            date: { type: "string", format: "date-time", description: "The day of the debt (its opening transaction)", example: "2026-12-01T05:00:00.000Z" },
            wallet: { $ref: "#/components/schemas/WalletSummary" },
            category: { type: "object", description: "The category of the opening transaction (Đi vay / Cho vay or one of mine of that kind)" },
            note: { type: "string", example: "Sửa xe" },
            openingId: { type: "string", description: "The id of the opening transaction", example: "6720f1b2c3d4e5f601234802" },
            payments: { type: "integer", description: "How many payments it has", example: 1 },
            lastPaymentDate: { type: "string", format: "date-time", nullable: true },
            history: {
              type: "array",
              description: "Only in GET /debts/{id} (and the answers of POST and PATCH): every transaction of the debt, newest first",
              items: { $ref: "#/components/schemas/Transaction" },
            },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        DebtInput: {
          type: "object",
          required: ["kind", "person", "amount"],
          properties: {
            kind: { type: "string", enum: ["borrow", "lend"], example: "borrow" },
            person: { type: "string", minLength: 1, maxLength: 60, description: "Who lent me the money, or who I lent it to", example: "Anh Nam" },
            amount: { type: "integer", minimum: 1, maximum: 999999999999, description: "In whole VND", example: 5000000 },
            walletId: { type: "string", description: "The wallet the money comes into (borrow) or leaves (lend). Defaults to the default wallet." },
            categoryId: { type: "string", description: "Optional: one of my debt categories of this kind. Defaults to Đi vay / Cho vay." },
            date: { type: "string", format: "date-time", description: "ISO 8601. Defaults to now.", example: "2026-12-01T12:00:00+07:00" },
            dueDate: { type: "string", format: "date", nullable: true, description: "Optional last day to pay it back, on or after the day of the debt", example: "2027-03-01" },
            note: { type: "string", maxLength: 200, example: "Sửa xe" },
          },
        },
        // Sent next to `data` by paginated list endpoints (data stays an array: one page)
        PaginationMeta: {
          type: "object",
          properties: {
            page: { type: "integer", example: 1 },
            limit: { type: "integer", example: 20 },
            total: { type: "integer", description: "Items matching the filters, on all pages", example: 47 },
            totalPages: { type: "integer", description: "Math.ceil(total / limit), 0 when nothing matches", example: 3 },
          },
        },
        MonthTotals: {
          type: "object",
          description: "The numbers of a whole month in VND, the same as in GET /stats/summary",
          properties: {
            month: { type: "string", example: "2026-10" },
            totalIncome: { type: "integer", example: 21500000 },
            totalExpense: { type: "integer", description: "actualExpense + savingExpense", example: 13600000 },
            actualExpense: { type: "integer", example: 11600000 },
            savingExpense: { type: "integer", example: 2000000 },
            balance: { type: "integer", description: "totalIncome - totalExpense", example: 7900000 },
          },
        },
        UnreadMeta: {
          type: "object",
          properties: {
            unreadNotifications: { type: "integer", description: "The number on the bell", example: 2 },
          },
        },
        AuthResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            data: {
              type: "object",
              properties: {
                token: { type: "string", example: "eyJhbGciOiJIUzI1NiIs..." },
                user: { $ref: "#/components/schemas/User" },
              },
            },
            meta: {
              allOf: [
                { $ref: "#/components/schemas/UnreadMeta" },
                {
                  type: "object",
                  properties: {
                    hasTransactions: {
                      type: "boolean",
                      description: "false only for an account without a single transaction: its Dashboard shows the first steps",
                      example: true,
                    },
                  },
                },
              ],
            },
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            message: { type: "string", description: "English text for people", example: "Email is invalid" },
            code: {
              type: "string",
              description:
                "Stable identifier the client translates. Every code the API can send is listed here; docs/api-plan.md groups them by status. NOT_FOUND, UNAUTHORIZED, CONFLICT and REQUEST_ERROR are only the defaults for an error that names no code of its own.",
              enum: ERROR_CODES,
              example: "EMAIL_INVALID",
            },
          },
        },
      },
    },
  },
  // Swagger comments live next to the routes
  apis: ["./src/routes/*.js"],
};

const spec = swaggerJsdoc(options);

// Every route can fail with a 500, so add it here instead of repeating it in every comment
for (const pathItem of Object.values(spec.paths)) {
  for (const operation of Object.values(pathItem)) {
    operation.responses["500"] = { $ref: "#/components/responses/ServerError" };
  }
}

export default spec;
