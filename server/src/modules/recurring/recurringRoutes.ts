import { z } from "zod";
import { deleted } from "../../core/http/answers.ts";
import { get, patch, post, put, remove, type RouteGroup } from "../../core/http/route.ts";
import { RecurringRule, newRule, ruleId, wantedState, wholeRule } from "./recurringSchema.ts";
import * as rules from "./recurringService.ts";

const WRONG = ["DATE_INVALID", "AMOUNT_INVALID", "NOTE_TOO_LONG", "END_BEFORE_START", "CATEGORY_NOT_ALLOWED", "CATEGORY_NOT_FOUND", "WALLET_NOT_FOUND", "WALLET_ARCHIVED"] as const;

export const recurringRoutes: RouteGroup = {
  path: "/recurring",
  tag: "Recurring",
  description:
    "Rules that make a transaction every week or month. What is due is created when the transactions, the budgets, the rules or any numbers of the account are read (at most 60 per rule and request), dated on its day.",
  access: "user",
  changes: ["recurring"],
  routes: [
    get(
      "/",
      {
        summary: "List my recurring rules",
        description:
          "First creates every transaction that is due up to today, so nextRunDate is never in the past for an active rule, unless the rule has more than 60 due dates or has ended. Active rules come first, then the rule that runs soonest.",
        answer: z.array(RecurringRule),
      },
      ({ userId }) => rules.listRules(userId)
    ),
    post(
      "/",
      {
        summary: "Create a recurring rule",
        description: "The first run is startDate. One in the past is allowed: the missed transactions are created the next time the account is read.",
        body: newRule,
        status: 201,
        answer: RecurringRule,
        errors: WRONG,
      },
      ({ userId, body }) => rules.createRule(userId, body)
    ),
    put(
      "/:id",
      {
        summary: "Replace a recurring rule",
        description:
          "Send the whole rule: a missing note becomes empty, a missing endDate removes the end date and a missing walletId means the default wallet. Changing frequency or startDate works out nextRunDate again: the first date of the new schedule after the last transaction the rule created (startDate if it has created none). Transactions already created are never changed.",
        params: ruleId,
        body: wholeRule,
        answer: RecurringRule,
        errors: [...WRONG, "RULE_NOT_FOUND", "VERSION_CONFLICT"],
      },
      ({ userId, params, body }) => rules.updateRule(userId, params.id, body)
    ),
    remove(
      "/:id",
      { summary: "Delete a recurring rule (the transactions it created are kept)", params: ruleId, answer: deleted, errors: ["RULE_NOT_FOUND"] },
      ({ userId, params }) => rules.deleteRule(userId, params.id)
    ),
    patch(
      "/:id/toggle",
      {
        summary: "Turn a recurring rule on or off",
        description:
          "A rule that is off creates nothing. Turning it back on skips the dates that passed while it was off: nextRunDate becomes the first date of the schedule from today on.",
        params: ruleId,
        body: wantedState,
        answer: RecurringRule,
        errors: ["RULE_NOT_FOUND"],
      },
      ({ userId, params, body }) => rules.toggleRule(userId, params.id, body)
    ),
  ],
};
