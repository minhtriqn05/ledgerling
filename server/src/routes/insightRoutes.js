import { Router } from "express";
import { insights } from "../controllers/reportController.js";
import { validateMonthQuery } from "../middlewares/validateReports.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

router.use(requireAuth);

/**
 * @openapi
 * /insights:
 *   get:
 *     summary: Up to 6 tips about a month, built from simple rules (no AI)
 *     description: |
 *       First creates the transactions of my recurring rules that are due up to today (see the Recurring tag).
 *       The rules, in English sentences:
 *       - `category-up` (warning) / `category-down` (success): the category whose spending changed the most in money from
 *         the same days of last month, when it changed by 20% or more (those days must be above 0).
 *       - `budget-forecast` (warning, current month only, VND only): at the pace of spending so far a budget will be
 *         passed. What recurring rules paid and the largest other expense count once, like a rent; only the rest goes on
 *         (rest / days passed * days in the month). It needs expenses on 3 days or more. The amount is rounded up to
 *         10,000 (from 10,000,000 on to 100,000). A budget that is used up already is always there. At most 2 budgets.
 *       - `no-spend-days`: finished days without an expense (success from 5 days, otherwise info).
 *       - `savings-rate`: (income - spent) / income, where money set aside for savings goals is not spent. 20% or more is
 *         success, 0-19% info, below 0 or no income warning.
 *       - `largest-expense` (info): the biggest single expense, linked to its day.
 *
 *       The list is sorted warning, success, info and has at most 6 items. A month without transactions returns an empty list.
 *     tags: [Insights]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: month
 *         required: false
 *         description: Month as YYYY-MM in Vietnam time. Defaults to the current month.
 *         schema:
 *           type: string
 *           pattern: '^\d{4}-(0[1-9]|1[0-2])$'
 *           example: "2026-10"
 *       - in: query
 *         name: currency
 *         required: false
 *         description: Only transactions in this currency are used (ISO 4217 code in upper case)
 *         schema:
 *           type: string
 *           pattern: '^[A-Z]{3}$'
 *           default: VND
 *     responses:
 *       200:
 *         description: |
 *           Each insight has a `type`, a `severity` (info, warning or success), an English `message`, a `link`
 *           to the page of the app that shows the details, and a `code` with its `params` (the raw numbers and names
 *           of the sentence), so a client can write the sentence in another language.
 *           Example request: GET /api/insights?month=2026-10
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
 *                     month: { type: string, example: "2026-10" }
 *                     currency: { type: string, example: VND }
 *                     insights:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           type:
 *                             type: string
 *                             enum: [category-up, category-down, budget-forecast, no-spend-days, savings-rate, largest-expense]
 *                             example: savings-rate
 *                           severity: { type: string, enum: [info, warning, success], example: success }
 *                           message: { type: string, example: "Great! In October 2026 you kept 94% of your income, savings included." }
 *                           code:
 *                             type: string
 *                             enum: [CATEGORY_UP, CATEGORY_DOWN, BUDGET_OVER, BUDGET_FORECAST, NO_SPEND_NONE, NO_SPEND_DAYS, SAVINGS_NO_INCOME, SAVINGS_NEGATIVE, SAVINGS_GOOD, SAVINGS_LOW, LARGEST_EXPENSE]
 *                             example: SAVINGS_GOOD
 *                           params:
 *                             type: object
 *                             description: The values of the sentence; amounts are VND numbers, month is YYYY-MM, day is YYYY-MM-DD
 *                             example: { rate: 94, month: "2026-10", target: 20 }
 *                           link: { type: string, example: "/reports?tab=monthly&month=2026-10" }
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
router.get("/", validateMonthQuery, insights);

export default router;
