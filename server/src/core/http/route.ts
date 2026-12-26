import type { Request, Response } from "express";
import type { z } from "zod";
import type { ErrorCode } from "../errors.ts";
import type { Language } from "../languages.ts";

// One address of the API, written down as data. The server answers from it (mount.ts) and the documentation is written from it
// (openapi.ts), so the two cannot disagree: what a schema refuses is refused, and what it allows is documented.

export interface SignedIn {
  id: string;
  role: "user" | "admin";
  isDemo: boolean;
  language: Language;
}

// requireAuth writes down who asks
declare module "express-serve-static-core" {
  interface Request {
    user?: SignedIn;
  }
}

// What a controller gets: the checked values, and who asks
export interface Asked<Body = unknown, Params = unknown, Query = unknown> {
  body: Body;
  params: Params;
  query: Query;
  user: SignedIn;
  userId: string;
  req: Request;
  res: Response;
}

type Schema = z.ZodType;
type Out<S> = S extends Schema ? z.output<S> : undefined;

export type Access = "public" | "user" | "admin";

export interface RouteText {
  summary: string;
  description?: string;
  status?: 200 | 201 | 202;
  // The shape of `data` in the answer, and of `meta` beside it
  answer?: Schema;
  meta?: Schema;
  // Something else than JSON, like text/csv
  file?: string;
  errors?: readonly ErrorCode[];
  // The shared demo account may not do this (it costs room, leaves the app, or would shut other visitors out)
  notForDemo?: boolean;
  // The answer holds a secret, so it is not kept for a request that is sent again (idempotency.ts)
  isSecret?: boolean;
  // Who may ask, when it is not what the group says
  access?: Access;
  // What a write of this route changes, when it is not what the group says
  changes?: readonly string[];
}

export interface Route extends RouteText {
  method: "get" | "post" | "put" | "patch" | "delete";
  path: string;
  params?: Schema;
  query?: Schema;
  body?: Schema;
  handle: (asked: Asked<never, never, never>) => unknown;
  // Whose data a write changes, when it is not that of the user who asks: an admin changes the account of somebody else
  whose?: (asked: Asked<never, never, never>) => string;
}

const build =
  (method: Route["method"]) =>
  <B extends Schema | undefined = undefined, P extends Schema | undefined = undefined, Q extends Schema | undefined = undefined>(
    path: string,
    text: RouteText & { body?: B; params?: P; query?: Q; whose?: (asked: Asked<Out<B>, Out<P>, Out<Q>>) => string },
    handle: (asked: Asked<Out<B>, Out<P>, Out<Q>>) => unknown
  ): Route => ({ method, path, ...text, handle }) as Route;

export const get = build("get");
export const post = build("post");
export const put = build("put");
export const patch = build("patch");
export const remove = build("delete");

// The routes of one feature
export interface RouteGroup {
  path: string;
  tag: string;
  description: string;
  access: Access;
  // What a write of this group changes, for the other devices of the user (docs/api-plan.md, "Real-time")
  changes?: readonly string[];
  routes: readonly Route[];
}

export const accessOf = (group: RouteGroup, route: Route): Access => route.access ?? group.access;

// An answer with more than its data
export class Reply {
  readonly data: unknown;
  readonly meta: unknown;
  constructor(data: unknown, meta?: unknown) {
    this.data = data;
    this.meta = meta;
  }
}
export const reply = (data: unknown, meta?: unknown) => new Reply(data, meta);
