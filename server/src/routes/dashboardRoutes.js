import { Router } from "express";
import { dashboard } from "../controllers/dashboardController.js";
import { validateMonthQuery } from "../middlewares/validateReports.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

router.use(requireAuth);

/**
 * @openapi
 * /dashboard:
 *   get:
 *     summary: Everything the dashboard shows of a month, with one request
 *     description: |
 *       Each part is exactly the `data` of its own route: `summary` of GET /stats/summary, `daily` of GET /stats/daily,
 *       `insights` of GET /insights, `budgets` of GET /budgets, `wallets` of GET /wallets, `goals` of GET /goals and `debts`
 *       of GET /debts. `recent` is the 5 newest transactions of the month (GET /transactions). All in VND.
 *       First creates the transactions of my recurring rules that are due up to today.
 *     tags: [Dashboard]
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
 *     responses:
 *       200:
 *         description: The month, and the wallets, goals and debts as they are now
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     month: { type: string, example: "2026-12" }
 *                     summary: { type: object }
 *                     daily: { type: object }
 *                     insights: { type: object }
 *                     budgets: { type: array, items: { type: object } }
 *                     recent: { type: array, items: { type: object } }
 *                     wallets: { type: array, items: { type: object } }
 *                     goals: { type: array, items: { type: object } }
 *                     debts: { type: array, items: { type: object } }
 *             example:
 *               success: true
 *               data:
 *                 month: "2026-12"
 *                 summary: { month: "2026-12", currency: VND, totalIncome: 0, totalExpense: 0, actualExpense: 0, savingExpense: 0, balance: 0, expenseByCategory: [], byMonth: [], accounts: { balance: 0, saved: 0, available: 0, payable: 0, receivable: 0 }, hasTransactions: false }
 *                 daily: { month: "2026-12", currency: VND, days: [] }
 *                 insights: { month: "2026-12", currency: VND, insights: [] }
 *                 budgets: []
 *                 recent: []
 *                 wallets: []
 *                 goals: []
 *                 debts: []
 *       400:
 *         description: Invalid query ("Month must be in YYYY-MM format")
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
router.get("/", validateMonthQuery, dashboard);

export default router;
