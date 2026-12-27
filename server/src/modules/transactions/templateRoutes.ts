import { z } from "zod";
import { deleted } from "../../core/http/answers.ts";
import { get, patch, post, remove, type RouteGroup } from "../../core/http/route.ts";
import { Template, newTemplate, templateChanges, templateId } from "./templateSchema.ts";
import * as templates from "./templateService.ts";

const WRONG = ["NAME_REQUIRED", "NAME_TOO_LONG", "VALIDATION_ERROR", "AMOUNT_INVALID", "NOTE_TOO_LONG", "CATEGORY_NOT_ALLOWED", "CATEGORY_NOT_FOUND"] as const;

export const templateRoutes: RouteGroup = {
  path: "/templates",
  tag: "Templates",
  description: "Transactions that are made often, saved to be added with one click",
  access: "user",
  changes: ["templates"],
  routes: [
    get(
      "/",
      {
        summary: "List my transaction templates (oldest first)",
        description: "A template is a saved category + amount + note. The quick add dialog shows them as chips; a click saves a transaction dated today.",
        answer: z.array(Template),
      },
      ({ userId }) => templates.listTemplates(userId)
    ),
    post(
      "/",
      {
        summary: "Create a transaction template",
        description: "The category is an income or expense one: a debt category is refused (400 CATEGORY_NOT_ALLOWED).",
        body: newTemplate,
        status: 201,
        answer: Template,
        errors: WRONG,
      },
      ({ userId, body }) => templates.createTemplate(userId, body)
    ),
    get(
      "/:id",
      { summary: "Get one of my templates", params: templateId, answer: Template, errors: ["TEMPLATE_NOT_FOUND"] },
      ({ userId, params }) => templates.getTemplate(userId, params.id)
    ),
    patch(
      "/:id",
      {
        summary: "Update a template (any of name, categoryId, amount, note)",
        params: templateId,
        body: templateChanges,
        answer: Template,
        errors: [...WRONG, "TEMPLATE_NOT_FOUND", "VERSION_CONFLICT"],
      },
      ({ userId, params, body }) => templates.updateTemplate(userId, params.id, body)
    ),
    remove(
      "/:id",
      { summary: "Delete a template (transactions saved from it are kept)", params: templateId, answer: deleted, errors: ["TEMPLATE_NOT_FOUND"] },
      ({ userId, params }) => templates.deleteTemplate(userId, params.id)
    ),
  ],
};
