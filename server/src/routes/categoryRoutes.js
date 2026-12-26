import { Router } from "express";
import { list, create, getOne, update, remove } from "../controllers/categoryController.js";
import {
  validateCreateCategory,
  validateListCategories,
  validateUpdateCategory,
  validateCategoryId,
} from "../middlewares/validateCategory.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

// Every category route needs a valid token
router.use(requireAuth);

/**
 * @openapi
 * /categories:
 *   get:
 *     summary: List my categories (sorted by type, then name)
 *     description: |
 *       Income, expense and debt categories. The hidden savings category (it only labels the savings lines) is never
 *       listed. An account made before the debt categories existed gets the new default categories on the first request
 *       that says its language (saved on the account, or in the X-Language header); its older categories stay.
 *     tags: [Categories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: type
 *         required: false
 *         schema:
 *           type: string
 *           enum: [income, expense, debt]
 *     responses:
 *       200:
 *         description: The categories of the signed-in user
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
 *                     $ref: '#/components/schemas/Category'
 *       400:
 *         description: Type must be income, expense or debt
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Type must be income, expense or debt
 *               code: TYPE_INVALID
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
router.get("/", validateListCategories, list);

/**
 * @openapi
 * /categories:
 *   post:
 *     summary: Create a category
 *     tags: [Categories]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, type, color]
 *             properties:
 *               name:
 *                 type: string
 *                 maxLength: 30
 *                 example: Food
 *               type:
 *                 type: string
 *                 enum: [income, expense, debt]
 *                 example: expense
 *               debtKind:
 *                 type: string
 *                 enum: [lend, borrow, collect, repay]
 *                 description: Required for a debt category, refused for any other - which of the four debt kinds it works as
 *                 example: borrow
 *               color:
 *                 type: string
 *                 pattern: '^#[0-9A-Fa-f]{6}$'
 *                 example: "#FF7043"
 *               icon:
 *                 type: string
 *                 nullable: true
 *                 description: |
 *                   Optional. An icon name from the app's icon set (utensils, coffee, bus, car, receipt, house, banknote...,
 *                   the full list is in server/src/utils/categoryIcons.js) or one emoji (kept for older clients).
 *                   null or "" means no icon; the app then picks one from the name.
 *                 example: utensils
 *     responses:
 *       201:
 *         description: Category created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/Category'
 *       400:
 *         description: Invalid input ("Name is required", "Name must be at most 30 characters", "Type must be income, expense or debt", "A debt category works as one of lend, borrow, collect, repay", "Only a debt category has a debt kind", "Color must be a hex code like #FF7043", "Icon must be a single emoji")
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             examples:
 *               color:
 *                 summary: A bad color
 *                 value: { success: false, message: "Color must be a hex code like #FF7043", code: COLOR_INVALID }
 *               kind:
 *                 summary: A debt category without its kind
 *                 value: { success: false, message: "A debt category works as one of lend, borrow, collect, repay", code: DEBT_KIND_INVALID }
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       409:
 *         description: Category already exists (same name and type for this user, case-insensitive)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Category already exists
 *               code: CATEGORY_EXISTS
 */
router.post("/", validateCreateCategory, create);

/**
 * @openapi
 * /categories/{id}:
 *   get:
 *     summary: Get one of my categories
 *     tags: [Categories]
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
 *         description: The category
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/Category'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: Category not found (the id does not exist, is malformed, or belongs to another user)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Category not found
 *               code: CATEGORY_NOT_FOUND
 */
router.get("/:id", validateCategoryId, getOne);

/**
 * @openapi
 * /categories/{id}:
 *   patch:
 *     summary: Update the name, color and/or icon of a category (type and debt kind cannot be changed)
 *     description: A system debt category (Cho vay, Đi vay, Thu nợ, Trả nợ) can be renamed like any other.
 *     tags: [Categories]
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
 *             description: At least one field
 *             properties:
 *               name:
 *                 type: string
 *                 maxLength: 30
 *                 example: Eating out
 *               color:
 *                 type: string
 *                 pattern: '^#[0-9A-Fa-f]{6}$'
 *                 example: "#E53935"
 *               icon:
 *                 type: string
 *                 nullable: true
 *                 description: An icon name from the app's icon set or one emoji; null or "" removes the icon.
 *                 example: coffee
 *     responses:
 *       200:
 *         description: The updated category
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/Category'
 *       400:
 *         description: Invalid input ("Nothing to update", "Type cannot be changed" - also for a debtKind in the body, "Name is required", "Name must be at most 30 characters", "Color must be a hex code like #FF7043", "Icon must be a single emoji")
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Type cannot be changed
 *               code: TYPE_LOCKED
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: Category not found (the id does not exist, is malformed, or belongs to another user)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Category not found
 *               code: CATEGORY_NOT_FOUND
 *       409:
 *         description: Category already exists (same name and type for this user, case-insensitive)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Category already exists
 *               code: CATEGORY_EXISTS
 */
router.patch("/:id", validateCategoryId, validateUpdateCategory, update);

/**
 * @openapi
 * /categories/{id}:
 *   delete:
 *     summary: Delete a category (409 if transactions still use it, or for a system category)
 *     description: |
 *       The budgets of the category (every month) and its transaction templates are deleted together with it.
 *       The four default debt categories are needed by the debt rules and can never be deleted (409 CATEGORY_LOCKED).
 *     tags: [Categories]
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
 *         description: Deleted together with its budgets, returns the id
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
 *                       example: 6720b1b2c3d4e5f601234568
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         description: Category not found (the id does not exist, is malformed, or belongs to another user)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Category not found
 *               code: CATEGORY_NOT_FOUND
 *       409:
 *         description: The category is still used by at least one transaction (move or delete those transactions first), or it is a system category
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             examples:
 *               inUse:
 *                 summary: Still used
 *                 value: { success: false, message: Category still has transactions, code: CATEGORY_IN_USE }
 *               system:
 *                 summary: A system category
 *                 value: { success: false, message: This category is needed by the app and cannot be deleted, code: CATEGORY_LOCKED }
 */
router.delete("/:id", validateCategoryId, remove);

export default router;
