import compression from "compression";
import cors from "cors";
import express, { type Express, type RequestHandler } from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { API, API_INFO } from "./api.ts";
import { blockDemo } from "./core/auth/blockDemo.ts";
import { requireAuth } from "./core/auth/requireAuth.ts";
import { errorHandler, notFound } from "./core/http/errorHandler.ts";
import { apiLimiter, demoLimiter, loginLimiter, recoveryLimiters, registerLimiter } from "./core/http/limits.ts";
import { mount } from "./core/http/mount.ts";
import { describeApi } from "./core/http/openapi.ts";
import { rejectOperators } from "./core/http/rejectOperators.ts";
import { requestLog } from "./core/http/requestLog.ts";
import { allowedOrigins } from "./core/origins.ts";
import { AVATAR_BODY_LIMIT } from "./modules/users/avatars.ts";
import { BACKUP_BODY_LIMIT } from "./modules/users/backup/backupSchema.ts";

// /api/v1 is the name of this API. /api is the same one, for everything that knew it before it had a number.
const ROOTS = ["/api/v1", "/api"];
const under = (path: string) => ROOTS.map((root) => root + path);

// The routes that may send more than the others: a CSV import of 500 rows with long notes, a profile photo (a data URL of up to
// about 130 kB), and a copy of everything somebody has
const BODIES: Record<string, RequestHandler> = {
  "/transactions/import": express.json({ limit: "300kb" }),
  "/users/me/avatar": express.json({ limit: AVATAR_BODY_LIMIT }),
  "/users/me/import": express.json({ limit: BACKUP_BODY_LIMIT }),
};
const usualBody = express.json({ limit: "100kb" });
const readBody: RequestHandler = (req, res, next) => (BODIES[req.path] ?? usualBody)(req, res, next);

// The headers of an answer that the browser app reads: the name of a CSV export, what a write changed, whether an answer is a
// new one, whether the answer to a repeated request is the first one, and a token in the place of an old one
const FOR_THE_APP = ["Content-Disposition", "X-Changed", "X-New-Token", "ETag", "Idempotent-Replayed", "X-Request-Id", "Retry-After"];

// Rate limits are on, except in the tests (they send hundreds of requests from one address) and when RATE_LIMIT_OFF=true (the
// end-to-end API, same reason). tests/security.test.js turns them on with createApp({ rateLimit: true }).
const isLimited = () => process.env.NODE_ENV !== "test" && process.env.RATE_LIMIT_OFF !== "true";

// Makes a new Express app. A test can make its own, with its own rate limit counters.
export function createApp({ rateLimit = isLimited(), checkAnswers = false } = {}): Express {
  const app = express();

  // Render puts Cloudflare and its own proxies in front of the server. Measured on the live API (F-001, F-040): with 1 or
  // 2 trusted hops req.ip still changes from one connection to the next for one visitor, so X-Forwarded-For arrives as
  // "visitor, cloudflare-edge, render-proxy" and the visitor is the third address from the right.
  // An address a visitor writes into the header himself stays further left, so it is never used.
  // The rate limits read CF-Connecting-IP first (core/http/limits.ts); req.ip is the fallback.
  app.set("trust proxy", 3);
  // Query strings stay flat: ?a[b]=c is not turned into an object
  app.set("query parser", "simple");
  // Express would work out an ETag from the whole answer. The routes have a cheaper one (core/http/etag.ts).
  app.set("etag", false);

  app.use(requestLog);
  // Security headers on every route (also /api-docs). The API is read by the app on another address (Vercel), so its answers
  // must be allowed to be used by other origins.
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  // Smaller JSON answers (and CSV exports)
  app.use(compression());
  // A browser asks before nearly every request of the app whether it may send it (the preflight). With maxAge it remembers
  // the yes for up to two hours instead of five seconds.
  app.use(cors({ origin: allowedOrigins(), exposedHeaders: FOR_THE_APP, maxAge: 2 * 60 * 60 }));

  // The bare address of the server opens the interactive docs instead of a 404
  app.get("/", (_req, res) => res.redirect(302, "/api-docs/"));
  // persistAuthorization: the pasted token is still there after a reload
  const docs = swaggerUi.setup(describeApi(API, API_INFO), { swaggerOptions: { persistAuthorization: true } });
  app.use("/api-docs", swaggerUi.serve, docs);

  // Before the body is read, so a flood of big requests is also counted
  if (rateLimit) {
    app.use(ROOTS, apiLimiter());
    app.use(under("/auth/login"), loginLimiter());
    app.use(under("/auth/register"), registerLimiter());
    app.use(under("/auth/demo"), demoLimiter());
    app.use(under("/auth/reset-with-link"), loginLimiter());
  }
  // Nobody else can make this small server read 25 MB
  app.use(under("/users/me/import"), requireAuth, blockDemo);
  app.use(ROOTS, readBody, rejectOperators);
  // It counts the tries for one email, which stands in the body
  if (rateLimit) app.use(under("/auth/reset-password"), recoveryLimiters());
  app.use(ROOTS, mount(API, { checkAnswers }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
