import { z } from "zod";
import { say } from "../../core/errors.ts";
import { MAX_AMOUNT, color, dayOrNone, id, name, note, seenVersion, wholeAmount } from "../../core/fields.ts";
import { document } from "../../core/http/answers.ts";
import { idParam, withId } from "../../core/http/params.ts";
import { todayInVietnam } from "../../core/time/month.ts";
import { WalletSummary } from "../wallets/walletSchema.ts";
import { GOAL_SCENES } from "./goalScenes.ts";

const fields = {
  name: name(60).meta({ example: "New laptop" }),
  targetAmount: wholeAmount(1, say("TARGET_INVALID", "Target amount must be a whole number greater than 0")).meta({ description: "In VND", example: 20000000 }),
  deadline: dayOrNone("Deadline").meta({ description: "The last day, in Vietnam time. null or left out: no deadline.", example: "2027-03-31" }),
  color,
  scene: z
    .enum(GOAL_SCENES, say("SCENE_INVALID", "Scene must be one of the landscapes of the app"))
    .nullish()
    .meta({ description: "The landscape on its card. Left out: it stays as it is (a new goal has none). null: the app picks one.", example: "beach" }),
};

// userId and savedAmount are never read from a request: the saved amount changes only through the contributions
export const newGoal = z.object({
  ...fields,
  deadline: fields.deadline
    .refine((deadline) => !deadline || deadline > todayInVietnam(), say("DEADLINE_IN_PAST", "Deadline must be after today"))
    .optional(),
});

// Replaces the whole goal. Its deadline may have passed: such a goal can still be renamed.
export const wholeGoal = z.object({ ...fields, deadline: fields.deadline.optional(), version: seenVersion });

export const goalId = withId("GOAL_NOT_FOUND", "Goal not found");
export const contributionId = goalId.extend({ contributionId: idParam("CONTRIBUTION_NOT_FOUND", "Contribution not found") });

const NOT_ZERO = say("AMOUNT_INVALID", "Amount must be a whole number other than 0");
export const newContribution = z.object({
  amount: wholeAmount(-MAX_AMOUNT, NOT_ZERO)
    .refine((amount) => amount !== 0, NOT_ZERO)
    .meta({
      description:
        "In VND. Positive sets money aside (at most the money available in the wallet), negative takes it back (at most what the goal holds in that wallet).",
      example: 500000,
    }),
  note: note.nullish().meta({ description: 'Added to the note of the savings line, after "Tiết kiệm <amount> cho <goal>"', example: "October bonus" }),
  date: dayOrNone("Date").optional().meta({ description: "A day in Vietnam time. Left out: today.", example: "2026-10-30" }),
  walletId: id("Wallet")
    .nullish()
    .meta({ description: "The wallet the money is set aside from or goes back to. Left out: the default wallet.", example: "6720f1b2c3d4e5f601234601" }),
});

const Contribution = z
  .strictObject({
    _id: z.string().meta({ example: "6720f1b2c3d4e5f601234611" }),
    amount: z.number().meta({ description: "In VND. Positive = money set aside, negative = money taken back", example: 500000 }),
    note: z.string().meta({ description: "The user's own note", example: "October bonus" }),
    date: z.iso.datetime().meta({ description: "Noon Vietnam time of the day", example: "2026-10-30T05:00:00.000Z" }),
    wallet: WalletSummary,
  })
  .meta({ id: "Contribution", description: "One entry of the history of a goal: a savings line (its _id is the id of that transaction)" });

export const Goal = document({
  name: z.string().meta({ example: "New laptop" }),
  targetAmount: z.number().meta({ description: "In VND", example: 20000000 }),
  savedAmount: z.number().meta({ description: "In VND, the sum of its contributions, never below 0", example: 5000000 }),
  deadline: z.iso.datetime().nullable().meta({ description: "Noon Vietnam time of the last day; null means no deadline", example: "2027-03-31T05:00:00.000Z" }),
  color: z.string().meta({ example: "#4A9FE3" }),
  scene: z.enum(GOAL_SCENES).nullable().meta({ description: "The landscape on its card; null when nobody has chosen one", example: "beach" }),
  progress: z.number().meta({ description: "savedAmount / targetAmount in %, 1 decimal rounded down, at most 100", example: 25 }),
  remaining: z.number().meta({ description: "targetAmount - savedAmount, never below 0", example: 15000000 }),
  completed: z.boolean().meta({ description: "true when savedAmount >= targetAmount", example: false }),
  wallets: z
    .array(z.strictObject({ wallet: WalletSummary, saved: z.number().meta({ example: 5000000 }) }))
    .meta({ description: "The wallets that hold the money of this goal, the most first: what can be taken back from each" }),
  contributions: z.array(Contribution).optional().meta({ description: "Newest first. Left out of GET /goals (the list)." }),
}).meta({ id: "Goal" });

// What a savings line shows of its goal, instead of just its id
export const GoalSummary = z.strictObject({
  _id: z.string().meta({ example: "6720f1b2c3d4e5f601234601" }),
  name: z.string().meta({ example: "Macbook" }),
  color: z.string().meta({ example: "#4A9FE3" }),
});
