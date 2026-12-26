import { Router } from "express";
import { daily, summary } from "../controllers/statsController.js";
import { validateStatsSummary } from "../middlewares/validateStats.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

// Every stats route needs a valid token
router.use(requireAuth);

/**
 * @openapi
 * /stats/summary:
 *   get:
 *     summary: Dashboard numbers of a month (totals, expense per category, last 6 months)
 *     description: First creates the transactions of my recurring rules that are due up to today (see the Recurring tag).
 *     tags: [Stats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: month
 *         required: false
 *         description: |
 *           Month as YYYY-MM in Vietnam time (UTC+7). Defaults to the current month.
 *           "2026-10" covers 2026-10-01T00:00+07:00 (inclusive) to 2026-11-01T00:00+07:00 (exclusive).
 *         schema:
 *           type: string
 *           pattern: '^\d{4}-(0[1-9]|1[0-2])$'
 *           example: "2026-10"
 *       - in: query
 *         name: currency
 *         required: false
 *         description: Only transactions in this currency are summed (ISO 4217 code in upper case)
 *         schema:
 *           type: string
 *           pattern: '^[A-Z]{3}$'
 *           default: VND
 *           example: VND
 *     responses:
 *       200:
 *         description: |
 *           The numbers of the signed-in user, computed with MongoDB aggregation. balance = totalIncome - totalExpense of the month.
 *           totalExpense = actualExpense (really spent) + savingExpense (money set aside for savings goals, lowered by
 *           money taken back). Debt transactions (borrow, lend, repay, collect) are neither income nor expense.
 *           expenseByCategory: largest total first; a category whose month adds up to 0 or less is left out. The savings
 *           lines are in the category of type saving.
 *           byMonth: always 6 months, oldest first, ending with the chosen month; a month without transactions has 0.
 *           accounts: the money now, whatever the month. balance, saved and available of all the wallets together
 *           (available = balance - saved), payable = still to pay back on open borrow debts, receivable = still to
 *           collect on open lend debts.
 *           hasTransactions: false only for an account without a single transaction, of any kind and in any month.
 *           Every transaction counts in its month in Vietnam time.
 *           Example request - October 2026 in VND:
 *           GET /api/stats/summary?month=2026-10
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     month:
 *                       type: string
 *                       example: "2026-10"
 *                     currency:
 *                       type: string
 *                       example: VND
 *                     totalIncome:
 *                       type: number
 *                       example: 21500000
 *                     totalExpense:
 *                       type: number
 *                       example: 13600000
 *                     actualExpense:
 *                       type: number
 *                       description: What was really spent (the expenses without the savings lines)
 *                       example: 11600000
 *                     savingExpense:
 *                       type: number
 *                       description: The savings part of totalExpense (set aside minus taken back in the month)
 *                       example: 2000000
 *                     balance:
 *                       type: number
 *                       example: 7900000
 *                     expenseByCategory:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           categoryId:
 *                             type: string
 *                             example: 6720b1b2c3d4e5f601234568
 *                           name:
 *                             type: string
 *                             example: Food
 *                           color:
 *                             type: string
 *                             example: "#F07D62"
 *                           icon:
 *                             type: string
 *                             nullable: true
 *                             description: The emoji of the category, or null
 *                             example: "🍜"
 *                           type:
 *                             type: string
 *                             enum: [expense, saving]
 *                             example: expense
 *                           total:
 *                             type: number
 *                             example: 4800000
 *                     byMonth:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           month:
 *                             type: string
 *                             example: "2026-10"
 *                           income:
 *                             type: number
 *                             example: 21500000
 *                           expense:
 *                             type: number
 *                             example: 13600000
 *                           saving:
 *                             type: number
 *                             description: The savings part of expense
 *                             example: 2000000
 *                     accounts:
 *                       type: object
 *                       properties:
 *                         balance:
 *                           type: number
 *                           example: 12200000
 *                         saved:
 *                           type: number
 *                           example: 2000000
 *                         available:
 *                           type: number
 *                           example: 10200000
 *                         payable:
 *                           type: number
 *                           example: 3000000
 *                         receivable:
 *                           type: number
 *                           example: 600000
 *                     hasTransactions:
 *                       type: boolean
 *                       example: true
 *             example:
 *               success: true
 *               data:
 *                 month: "2026-10"
 *                 currency: VND
 *                 totalIncome: 21500000
 *                 totalExpense: 13600000
 *                 actualExpense: 11600000
 *                 savingExpense: 2000000
 *                 balance: 7900000
 *                 expenseByCategory:
 *                   - { categoryId: 6720b1b2c3d4e5f601234568, name: Food, color: "#F07D62", icon: utensils, type: expense, total: 4800000 }
 *                   - { categoryId: 6720b1b2c3d4e5f601234571, name: Home, color: "#5D7FD8", icon: house, type: expense, total: 3200000 }
 *                   - { categoryId: 6720b1b2c3d4e5f601234572, name: Clothing, color: "#7D8CE8", icon: shirt, type: expense, total: 2300000 }
 *                   - { categoryId: 6720b1b2c3d4e5f601234573, name: Savings, color: "#3DB383", icon: piggy-bank, type: saving, total: 2000000 }
 *                   - { categoryId: 6720b1b2c3d4e5f601234574, name: Entertainment, color: "#22ADA3", icon: clapperboard, type: expense, total: 1300000 }
 *                 byMonth:
 *                   - { month: "2026-05", income: 18500000, expense: 12100000, saving: 1000000 }
 *                   - { month: "2026-06", income: 18500000, expense: 14800000, saving: 1000000 }
 *                   - { month: "2026-07", income: 21000000, expense: 13200000, saving: 1500000 }
 *                   - { month: "2026-08", income: 18500000, expense: 16400000, saving: 0 }
 *                   - { month: "2026-09", income: 19200000, expense: 11900000, saving: 2000000 }
 *                   - { month: "2026-10", income: 21500000, expense: 13600000, saving: 2000000 }
 *                 accounts: { balance: 12200000, saved: 2000000, available: 10200000, payable: 3000000, receivable: 600000 }
 *                 hasTransactions: true
 *       400:
 *         description: Invalid query ("Month must be in YYYY-MM format", "Currency must be a 3-letter ISO code" - also for lower case like usd)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Currency must be a 3-letter ISO code
 *               code: CURRENCY_INVALID
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
router.get("/summary", validateStatsSummary, summary);

/**
 * @openapi
 * /stats/daily:
 *   get:
 *     summary: The expense of every day of a month, split into what was spent and what was set aside (the daily chart)
 *     description: |
 *       First creates the transactions of my recurring rules that are due up to today. Every day of the month is there,
 *       the 1st first, a day without expenses with 0. actual = really spent, saving = set aside for savings goals that day
 *       (negative when more was taken back than set aside). The transactions of one day are GET /transactions?from=&to=.
 *     tags: [Stats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: month
 *         required: false
 *         description: Month as YYYY-MM in Vietnam time (UTC+7). Defaults to the current month.
 *         schema:
 *           type: string
 *           pattern: '^\d{4}-(0[1-9]|1[0-2])$'
 *           example: "2026-12"
 *       - in: query
 *         name: currency
 *         required: false
 *         description: Only transactions in this currency are summed (ISO 4217 code in upper case)
 *         schema:
 *           type: string
 *           pattern: '^[A-Z]{3}$'
 *           default: VND
 *           example: VND
 *     responses:
 *       200:
 *         description: The days of the month
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     month:
 *                       type: string
 *                       example: "2026-12"
 *                     currency:
 *                       type: string
 *                       example: VND
 *                     days:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           date:
 *                             type: string
 *                             example: "2026-12-24"
 *                           actual:
 *                             type: number
 *                             example: 200000
 *                           saving:
 *                             type: number
 *                             example: 2000000
 *             example:
 *               success: true
 *               data:
 *                 month: "2026-12"
 *                 currency: VND
 *                 days:
 *                   - { date: "2026-12-01", actual: 0, saving: 0 }
 *                   - { date: "2026-12-02", actual: 185000, saving: 0 }
 *                   - { date: "2026-12-03", actual: 200000, saving: 2000000 }
 *       400:
 *         description: Invalid query ("Month must be in YYYY-MM format", "Currency must be a 3-letter ISO code")
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Month must be in YYYY-MM format
 *               code: MONTH_INVALID
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
router.get("/daily", validateStatsSummary, daily);

export default router;
