import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import swaggerUi from "swagger-ui-express";
import swaggerSpec from "./config/swagger.js";
import { allowedOrigins } from "./config/origins.js";
import routes from "./routes/index.js";
import { notFound, errorHandler } from "./middlewares/errorHandler.js";
import { apiLimiter, demoLimiter, loginLimiter, registerLimiter } from "./middlewares/rateLimit.js";
import { rejectOperators } from "./middlewares/sanitizeInput.js";
import { AVATAR_BODY_LIMIT } from "./utils/avatars.js";

// The one route that may send more than 100 kB: a CSV import of 500 rows with long notes
const IMPORT_PATH = "/api/transactions/import";
// ...and the one that carries a profile photo (a data URL of up to about 130 kB)
const AVATAR_PATH = "/api/users/me/avatar";
const defaultJson = express.json({ limit: "100kb" });
const importJson = express.json({ limit: "300kb" });
const avatarJson = express.json({ limit: AVATAR_BODY_LIMIT });

// Only these two routes get a bigger limit; every other route keeps 100 kB
function jsonParserFor(path) {
  if (path === IMPORT_PATH) return importJson;
  if (path === AVATAR_PATH) return avatarJson;
  return defaultJson;
}

// Rate limits are on, except in the tests (they send hundreds of requests from one address) and when
// RATE_LIMIT_OFF=true (the end-to-end API, same reason). tests/security.test.js turns them on with createApp({ rateLimit: true }).
function rateLimitWanted() {
  return process.env.NODE_ENV !== "test" && process.env.RATE_LIMIT_OFF !== "true";
}

// Makes a new Express app. server.js uses the default export; a test can make its own, with its own rate limit counters.
export function createApp({ rateLimit = rateLimitWanted() } = {}) {
  const app = express();

  // Render puts Cloudflare and its own proxies in front of the server. Measured on the live API (F-001, F-040): with 1 or
  // 2 trusted hops req.ip still changes from one connection to the next for one visitor, so X-Forwarded-For arrives as
  // "visitor, cloudflare-edge, render-proxy" and the visitor is the third address from the right.
  // An address a visitor writes into the header himself stays further left, so it is never used.
  // The rate limits read CF-Connecting-IP first (middlewares/rateLimit.js); req.ip is the fallback.
  app.set("trust proxy", 3);
  // Query strings stay flat: ?a[b]=c is not turned into an object
  app.set("query parser", "simple");

  // Security headers on every route (also /api-docs). The API is read by the app on another address (Vercel),
  // so its answers must be allowed to be used by other origins.
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  // Smaller JSON answers (and CSV exports)
  app.use(compression());
  // The headers the browser app reads: the file name of a CSV export, and what a write changed (middlewares/liveChanges.js).
  // A browser asks before nearly every request of the app whether it may send it (the preflight). With maxAge it remembers
  // the yes for up to two hours instead of five seconds.
  app.use(cors({ origin: allowedOrigins(), exposedHeaders: ["Content-Disposition", "X-Changed"], maxAge: 2 * 60 * 60 }));

  // The bare address of the server opens the interactive docs instead of a 404
  app.get("/", (req, res) => res.redirect(302, "/api-docs/"));

  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
      // Keep the pasted token after a page reload
      swaggerOptions: { persistAuthorization: true },
    })
  );

  // Before the body is read, so a flood of big requests is also counted
  if (rateLimit) {
    app.use("/api", apiLimiter());
    app.use("/api/auth/login", loginLimiter());
    app.use("/api/auth/register", registerLimiter());
    app.use("/api/auth/demo", demoLimiter());
  }
  app.use((req, res, next) => jsonParserFor(req.path)(req, res, next));
  app.use("/api", rejectOperators);
  app.use("/api", routes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export default createApp();
