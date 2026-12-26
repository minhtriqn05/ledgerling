import { Router } from "express";
import { lookups } from "../controllers/dashboardController.js";
import { validateLookups } from "../middlewares/validateLookups.js";
import { requireAuth } from "../middlewares/requireAuth.js";

const router = Router();

router.use(requireAuth);

/**
 * @openapi
 * /lookups:
 *   get:
 *     summary: Several of my lists that fill the choices of a form, with one request
 *     description: |
 *       Each list is exactly the `data` of its own route (GET /categories, /wallets, /templates, /tags). Only the lists that
 *       were asked for are in the answer.
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: lists
 *         required: true
 *         description: One or more of categories, wallets, templates and tags, with a comma between them
 *         schema:
 *           type: string
 *           example: categories,wallets
 *     responses:
 *       200:
 *         description: The lists by name
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     categories: { type: array, items: { $ref: '#/components/schemas/Category' } }
 *                     wallets: { type: array, items: { type: object } }
 *                     templates: { type: array, items: { type: object } }
 *                     tags: { type: array, items: { type: object } }
 *             example:
 *               success: true
 *               data:
 *                 categories: [{ _id: 6720b1b2c3d4e5f601234568, name: Food, type: expense, color: "#F07D62", icon: utensils }]
 *                 tags: [{ tag: work, count: 12 }]
 *       400:
 *         description: No list, or one that does not exist ("Lists must be one or more of categories, wallets, templates, tags")
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Lists must be one or more of categories, wallets, templates, tags
 *               code: VALIDATION_ERROR
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
router.get("/", validateLookups, lookups);

export default router;
