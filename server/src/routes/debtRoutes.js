import { Router } from "express";
import { list, getOne, create, update, remove } from "../controllers/debtController.js";
import { validateCreateDebt, validateDebtId, validateListDebts, validateUpdateDebt } from "../middlewares/validateDebt.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

// Every debt route needs a valid token
router.use(requireAuth);

/**
 * @openapi
 * /debts:
 *   get:
 *     summary: List my debts (money I borrowed and money I lent) with what is left of each
 *     description: |
 *       Open debts first (the nearest due date first, debts without one after them, then the newest), settled debts last.
 *       principal, paid, remaining and status are worked out from the transactions of each debt. "Still to pay" on the
 *       dashboard is the remaining of the open borrow debts, "still to collect" the remaining of the open lend debts.
 *     tags: [Debts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         required: false
 *         schema:
 *           type: string
 *           enum: [open, settled]
 *       - in: query
 *         name: kind
 *         required: false
 *         schema:
 *           type: string
 *           enum: [borrow, lend]
 *     responses:
 *       200:
 *         description: The debts of the signed-in user
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Debt'
 *       400:
 *         description: Invalid query ("Status must be open or settled", "Kind must be borrow or lend")
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Status must be open or settled
 *               code: STATUS_INVALID
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
router.get("/", validateListDebts, list);

/**
 * @openapi
 * /debts:
 *   post:
 *     summary: Borrow money from someone or lend money to someone (a new debt)
 *     description: |
 *       Creates the debt and its first transaction (type debt): money comes into the wallet for borrow (Đi vay) and leaves
 *       it for lend (Cho vay). The transaction is in the history of the transactions, but in no income or expense total.
 *       Without categoryId the debt gets the system category of its kind; a categoryId must be one of my debt categories
 *       of that kind. It is paid back with POST /transactions, with a Trả nợ (repay) or Thu nợ (collect) category and the
 *       debtId.
 *     tags: [Debts]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/DebtInput'
 *           example:
 *             kind: borrow
 *             person: Anh Nam
 *             amount: 5000000
 *             walletId: 6720f1b2c3d4e5f601234601
 *             date: "2026-12-01T12:00:00+07:00"
 *             dueDate: "2027-03-01"
 *             note: Sửa xe
 *     responses:
 *       201:
 *         description: The new debt, with its history
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/Debt'
 *       400:
 *         description: Invalid input ("Kind must be borrow or lend", "Name is required", "Amount must be greater than 0", "Due date must be a date in YYYY-MM-DD format", "The due date cannot be before the day of the debt", "This category cannot be used for this kind of debt")
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: The due date cannot be before the day of the debt
 *               code: DUE_BEFORE_DATE
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: The wallet or the category is not one of mine
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Wallet not found
 *               code: WALLET_NOT_FOUND
 *       409:
 *         description: The wallet is archived
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Wallet is archived
 *               code: WALLET_ARCHIVED
 */
router.post("/", validateCreateDebt, create);

/**
 * @openapi
 * /debts/{id}:
 *   get:
 *     summary: Get one debt with its history (the opening transaction and every payment, newest first)
 *     tags: [Debts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: The debt
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/Debt'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: Debt not found (the id does not exist, is malformed, or belongs to another user)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Debt not found
 *               code: DEBT_NOT_FOUND
 */
router.get("/:id", validateDebtId, getOne);

/**
 * @openapi
 * /debts/{id}:
 *   patch:
 *     summary: Change a debt (who, how much, which wallet, when, due date, note)
 *     description: |
 *       Send at least one field. person and dueDate (null removes it) are the debt's own; amount, walletId, date, note and
 *       categoryId change its opening transaction. The amount cannot be less than what was already paid back. The kind
 *       cannot change.
 *     tags: [Debts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               person:
 *                 type: string
 *                 maxLength: 60
 *               amount:
 *                 type: integer
 *               walletId:
 *                 type: string
 *               categoryId:
 *                 type: string
 *               date:
 *                 type: string
 *                 format: date-time
 *               dueDate:
 *                 type: string
 *                 format: date
 *                 nullable: true
 *               note:
 *                 type: string
 *                 maxLength: 200
 *           example:
 *             amount: 6000000
 *             dueDate: "2027-04-01"
 *     responses:
 *       200:
 *         description: The updated debt
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/Debt'
 *       400:
 *         description: Invalid input ("Nothing to update", "Type cannot be changed", "The amount cannot be less than what was already paid", "The due date cannot be before the day of the debt", "A payment cannot be dated before the day of its debt", the messages of POST /debts)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: The amount cannot be less than what was already paid
 *               code: DEBT_BELOW_PAID
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: Debt not found (the id does not exist, is malformed, or belongs to another user), or the wallet or category is not mine
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Debt not found
 *               code: DEBT_NOT_FOUND
 *       409:
 *         description: The new wallet is archived
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Wallet is archived
 *               code: WALLET_ARCHIVED
 */
router.patch("/:id", validateDebtId, validateUpdateDebt, update);

/**
 * @openapi
 * /debts/{id}:
 *   delete:
 *     summary: Delete a debt and every transaction of it (a debt entered by mistake)
 *     description: The wallets are worked out again without its transactions, as if the debt never happened.
 *     tags: [Debts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Deleted, returns the id and how many transactions went with it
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
 *                     _id:
 *                       type: string
 *                     deletedTransactions:
 *                       type: integer
 *             example:
 *               success: true
 *               data:
 *                 _id: 6720f1b2c3d4e5f601234801
 *                 deletedTransactions: 3
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: Debt not found (the id does not exist, is malformed, or belongs to another user)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Debt not found
 *               code: DEBT_NOT_FOUND
 */
router.delete("/:id", validateDebtId, remove);

export default router;
