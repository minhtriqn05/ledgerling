import { z } from "zod";
import { deleted } from "../../core/http/answers.ts";
import { get, post, put, remove, type RouteGroup } from "../../core/http/route.ts";
import { addContribution, removeContribution } from "./contributionService.ts";
import { Goal, contributionId, goalId, newContribution, newGoal, wholeGoal } from "./goalSchema.ts";
import * as goals from "./goalService.ts";

const WRONG = ["NAME_REQUIRED", "NAME_TOO_LONG", "TARGET_INVALID", "DATE_INVALID", "COLOR_INVALID", "SCENE_INVALID"] as const;

export const goalRoutes: RouteGroup = {
  path: "/goals",
  tag: "Goals",
  description: "Savings goals and the money set aside for them (the Savings page of the app)",
  access: "user",
  // Money set aside is also a line among the expenses
  changes: ["goals", "transactions"],
  routes: [
    get(
      "/",
      {
        summary: "List my savings goals",
        description:
          "Goals still to reach come first, the nearest deadline first (goals without a deadline after them). Completed goals come last. The list does not include the contribution history: use GET /goals/{id} for it.",
        answer: z.array(Goal),
      },
      ({ userId }) => goals.listGoals(userId)
    ),
    post(
      "/",
      {
        summary: "Create a savings goal",
        description: "A new goal starts with savedAmount 0. Money is added with POST /goals/{id}/contributions.",
        body: newGoal,
        status: 201,
        answer: Goal,
        errors: [...WRONG, "DEADLINE_IN_PAST"],
      },
      ({ userId, body }) => goals.createGoal(userId, body)
    ),
    get(
      "/:id",
      {
        summary: "Get one goal with its contribution history",
        description: "The contributions are sorted newest first.",
        params: goalId,
        answer: Goal,
        errors: ["GOAL_NOT_FOUND"],
      },
      ({ userId, params }) => goals.getGoal(userId, params.id)
    ),
    put(
      "/:id",
      {
        summary: "Replace a goal",
        description:
          "Send name, targetAmount and color; a missing deadline removes the deadline. savedAmount and the contribution history are not changed. Unlike when a goal is created, the deadline may be in the past.",
        params: goalId,
        body: wholeGoal,
        answer: Goal,
        errors: [...WRONG, "GOAL_NOT_FOUND", "VERSION_CONFLICT"],
      },
      ({ userId, params, body }) => goals.updateGoal(userId, params.id, body)
    ),
    remove(
      "/:id",
      {
        summary: "Delete a goal, its history and its savings lines (the money is available again in its wallets)",
        params: goalId,
        answer: deleted,
        errors: ["GOAL_NOT_FOUND"],
      },
      ({ userId, params }) => goals.deleteGoal(userId, params.id)
    ),
    post(
      "/:id/contributions",
      {
        summary: "Set money aside for a goal from a wallet, or take it back",
        description:
          'A positive amount sets money aside from the wallet (walletId, the default wallet when left out): the money stays in the wallet, whose balance does not change, but it is no longer available there, and a deposit cannot be more than what is available. A negative amount takes money back to that wallet, at most what the goal holds there. Each one is also a savings line in the expenses (same _id) with the note "Tiết kiệm 2.000.000đ cho <goal>" in the user\'s language, followed by the note sent here; a withdrawal is a negative line. The date is a day in Vietnam time; a missing date means today.',
        params: goalId,
        body: newContribution,
        status: 201,
        answer: Goal,
        errors: ["AMOUNT_INVALID", "NOTE_TOO_LONG", "DATE_INVALID", "SAVING_TOO_MUCH", "WITHDRAW_TOO_MUCH", "GOAL_NOT_FOUND", "WALLET_NOT_FOUND", "WALLET_ARCHIVED"],
      },
      ({ userId, params, body, user }) => addContribution(userId, params.id, body, user.language)
    ),
    remove(
      "/:id/contributions/:contributionId",
      {
        summary: "Delete a contribution entered by mistake",
        description:
          "Takes the contribution back, with its savings line: deleting a deposit lowers savedAmount, deleting a withdrawal raises it. A deposit cannot be deleted if the money was already withdrawn from its wallet, because the goal would go below 0 there; a withdrawal cannot be deleted when its wallet no longer has the money available.",
        params: contributionId,
        answer: Goal,
        errors: ["DEPOSIT_IN_USE", "SAVING_TOO_MUCH", "GOAL_NOT_FOUND", "CONTRIBUTION_NOT_FOUND"],
      },
      ({ userId, params, user }) => removeContribution(userId, params.id, params.contributionId, user.language)
    ),
  ],
};
