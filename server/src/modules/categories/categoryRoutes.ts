import { z } from "zod";
import { deleted } from "../../core/http/answers.ts";
import { get, patch, post, remove, type RouteGroup } from "../../core/http/route.ts";
import { Category, categoryChanges, categoryId, newCategory, whichCategories } from "./categorySchema.ts";
import * as categories from "./categoryService.ts";

export const categoryRoutes: RouteGroup = {
  path: "/categories",
  tag: "Categories",
  description: "What income, expenses and debts are sorted into",
  access: "user",
  changes: ["categories"],
  routes: [
    get(
      "/",
      {
        summary: "List my categories (sorted by type, then name)",
        description:
          "Income, expense and debt categories. The hidden savings category (it only labels the savings lines) is never listed. An account made before the debt categories existed gets the new default categories on the first request that says its language (saved on the account, or in the X-Language header); its older categories stay.",
        query: whichCategories,
        answer: z.array(Category),
        errors: ["TYPE_INVALID"],
      },
      ({ userId, query }) => categories.listCategories(userId, query)
    ),
    post(
      "/",
      {
        summary: "Create a category",
        body: newCategory,
        status: 201,
        answer: Category,
        errors: ["NAME_REQUIRED", "NAME_TOO_LONG", "TYPE_INVALID", "COLOR_INVALID", "DEBT_KIND_INVALID", "ICON_INVALID", "CATEGORY_EXISTS"],
      },
      ({ userId, body }) => categories.createCategory(userId, body)
    ),
    get(
      "/:id",
      { summary: "Get one of my categories", params: categoryId, answer: Category, errors: ["CATEGORY_NOT_FOUND"] },
      ({ userId, params }) => categories.getCategory(userId, params.id)
    ),
    patch(
      "/:id",
      {
        summary: "Update the name, color and/or icon of a category (type and debt kind cannot be changed)",
        description: "A system debt category (Cho vay, Đi vay, Thu nợ, Trả nợ) can be renamed like any other.",
        params: categoryId,
        body: categoryChanges,
        answer: Category,
        errors: ["TYPE_LOCKED", "NAME_REQUIRED", "NAME_TOO_LONG", "COLOR_INVALID", "ICON_INVALID", "CATEGORY_NOT_FOUND", "CATEGORY_EXISTS", "VERSION_CONFLICT"],
      },
      ({ userId, params, body }) => categories.updateCategory(userId, params.id, body)
    ),
    remove(
      "/:id",
      {
        summary: "Delete a category (409 if transactions still use it, or for a system category)",
        description:
          "The budgets of the category (every month) and its transaction templates are deleted together with it. The four default debt categories are needed by the debt rules and can never be deleted (409 CATEGORY_LOCKED).",
        params: categoryId,
        answer: deleted,
        errors: ["CATEGORY_NOT_FOUND", "CATEGORY_IN_USE", "CATEGORY_HAS_RULES", "CATEGORY_LOCKED"],
      },
      ({ userId, params }) => categories.deleteCategory(userId, params.id)
    ),
  ],
};
