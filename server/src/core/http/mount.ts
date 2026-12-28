import { Router, type Request, type RequestHandler, type Response } from "express";
import type { z } from "zod";
import { blockDemo } from "../auth/blockDemo.ts";
import { requireAuth } from "../auth/requireAuth.ts";
import { requireAdmin } from "../auth/requireAdmin.ts";
import { OnlyLooked, change } from "../db/change.ts";
import { ApiError, readProblem } from "../errors.ts";
import { say } from "../events/events.ts";
import { checkAnswer, checkError } from "./checkAnswers.ts";
import { etagFor, sendUnchanged } from "./etag.ts";
import { findAnswer, keepAnswer, keyOf, sendAgain } from "./idempotency.ts";
import type { KeptAnswerDoc } from "./KeptAnswer.ts";
import { Reply, accessOf, type Asked, type Route, type RouteGroup } from "./route.ts";
import { shared } from "./shared.ts";

// Answers the routes that are written down as data (route.ts): who may ask, what is checked, and what is sent back.

type Question = Asked<never, never, never>;
interface Answer {
  data: unknown;
  meta?: unknown;
}

// What a schema makes of a value: the cleaned one, or the first thing that is wrong with it
function checked(schema: z.ZodType | undefined, value: unknown) {
  if (!schema) return undefined;
  const result = schema.safeParse(value);
  if (!result.success) throw readProblem(result.error.issues[0]!.message);
  return result.data;
}

// A body that is no object (a list, a text) has none of the fields a route asks for
const fieldsOf = (body: unknown) => (body !== null && typeof body === "object" && !Array.isArray(body) ? body : {});

function read(route: Route, req: Request, res: Response) {
  return {
    params: checked(route.params, req.params),
    query: checked(route.query, req.query),
    body: checked(route.body, fieldsOf(req.body)),
    user: req.user,
    userId: req.user?.id,
    req,
    res,
  } as Question;
}

async function answerOf(route: Route, asked: Question): Promise<Answer> {
  const result = await route.handle(asked);
  return result instanceof Reply ? { data: result.data, meta: result.meta } : { data: result };
}

const statusOf = (route: Route) => route.status ?? 200;
const envelope = ({ data, meta }: Answer) => ({ success: true, data, ...(meta !== undefined && { meta }) });

// A question of a signed-in user. Nothing new since the client asked the last time: 304. Several devices of one account that
// ask the same thing at the same moment (a whole class looks at the demo): it is worked out once.
async function askedAgain(route: Route, asked: Question): Promise<Answer | null> {
  const { user, req, res } = asked;
  const etag = await etagFor(user);
  if (sendUnchanged(etag, req, res)) return null;
  if (route.file) return answerOf(route, asked);
  return shared(`${user.id} ${etag} ${req.originalUrl}`, () => answerOf(route, asked));
}

// A write of a signed-in user is one change (core/db/change.ts): everything is saved, or nothing. The other devices are told
// what it changed, and under an Idempotency-Key the answer is remembered with it.
function write(group: RouteGroup, route: Route, asked: Question): Promise<Answer | KeptAnswerDoc> {
  const { userId, req, res } = asked;
  const key = route.isSecret ? null : keyOf(req);
  return change(route.whose?.(asked) ?? userId, async () => {
    const kept = key && (await findAnswer(userId, key, req));
    if (kept) return kept;
    const answer = await answerOf(route, asked);
    const resources = route.changes ?? group.changes ?? [];
    if (resources.length > 0) {
      say("changed", { resources: [...resources], except: req.get("X-Socket-Id") });
      res.set("X-Changed", resources.join(","));
    }
    if (key) await keepAnswer(userId, key, req, statusOf(route), envelope(answer));
    return answer;
  }).catch((error: unknown) => {
    if (error instanceof OnlyLooked) return { data: error.answer };
    throw error;
  });
}

function work(group: RouteGroup, route: Route, asked: Question): Promise<Answer | KeptAnswerDoc | null> {
  const access = accessOf(group, route);
  if (access === "public") return answerOf(route, asked);
  if (route.method !== "get") return write(group, route, asked);
  // What an admin sees is the data of everybody, so no single number tells whether it changed
  return access === "admin" ? answerOf(route, asked) : askedAgain(route, asked);
}

function handler(group: RouteGroup, route: Route, check: boolean): RequestHandler {
  return async (req, res) => {
    // Somebody's money: no cache on the way keeps it, nor the one of the browser (etag.ts)
    if (accessOf(group, route) !== "public") res.set("Cache-Control", "no-store");
    try {
      const answer = await work(group, route, read(route, req, res));
      if (answer === null || res.headersSent) return; // a 304, or a file that the controller has sent
      if ("asked" in answer) return sendAgain(res, answer);
      if (check) checkAnswer(group, route, answer);
      res.status(statusOf(route)).json(envelope(answer));
    } catch (error) {
      if (check && error instanceof ApiError) checkError(group, route, error.code);
      throw error;
    }
  };
}

const guardsOf = (group: RouteGroup, route: Route): RequestHandler[] => [
  ...(accessOf(group, route) === "public" ? [] : [requireAuth]),
  ...(accessOf(group, route) === "admin" ? [requireAdmin] : []),
  ...(route.notForDemo ? [blockDemo] : []),
];

// checkAnswers: in the tests, every answer is compared with its documentation
export function mount(groups: readonly RouteGroup[], { checkAnswers = false } = {}): Router {
  const router = Router();
  for (const group of groups) {
    const own = Router();
    for (const route of group.routes) own[route.method](route.path, ...guardsOf(group, route), handler(group, route, checkAnswers));
    router.use(group.path, own);
  }
  return router;
}
