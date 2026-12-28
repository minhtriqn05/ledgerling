import { isIP } from "node:net";
import type { Request, RequestHandler } from "express";
import { ipKeyGenerator, rateLimit, type Options } from "express-rate-limit";
import { fail } from "../errors.ts";

const WINDOW_MS = 15 * 60 * 1000;

// The visitor's address. On Render, Cloudflare writes it into CF-Connecting-IP; a visitor cannot send that header
// himself (Cloudflare refuses such a request with 403). Without the header (on this computer, in the tests) it is
// req.ip, found with "trust proxy" in app.ts.
function visitorAddress(req: Request): string {
  const fromCloudflare = req.get("CF-Connecting-IP")?.trim();
  return fromCloudflare && isIP(fromCloudflare) ? fromCloudflare : (req.ip ?? "");
}

const limiter = (max: number, options: Partial<Options> = {}): RequestHandler =>
  rateLimit({
    windowMs: WINDOW_MS,
    limit: max,
    // RateLimit-* headers tell the client how many requests are left
    standardHeaders: true,
    legacyHeaders: false,
    // ipKeyGenerator counts a whole IPv6 block (/56) as one visitor, so a new address from the same block is no way around
    keyGenerator: (req) => ipKeyGenerator(visitorAddress(req)),
    handler: (_req, _res, next) => next(fail("RATE_LIMITED", "Too many requests, please try again later")),
    ...options,
  });

// Counts requests per visitor address, in the memory of this server. Everybody on one Wi-Fi has the same address: the numbers
// leave room for a whole class that uses the app at the same moment, and still stop a program.
// The counters start again from 0 when the server restarts, which is fine for a small project.
// Every call makes new counters, so each app made by createApp() has its own.

// The whole API: 3,000 requests / 15 minutes. The health check is free, so a monitor never uses up the limit.
export const apiLimiter = () => limiter(3000, { skip: (req) => req.path === "/health" });

// 20 logins / 15 minutes that were refused, to slow down password guessing. The ones that succeed do not count.
export const loginLimiter = () => limiter(20, { skipSuccessfulRequests: true });

// A recovery code: 5 wrong ones / 15 minutes from one address, and 5 for one account wherever they come from
const RECOVERY_TRIES = 5;
export const recoveryLimiters = (): RequestHandler[] => [
  limiter(RECOVERY_TRIES, { skipSuccessfulRequests: true }),
  limiter(RECOVERY_TRIES, { skipSuccessfulRequests: true, keyGenerator: ({ body }) => String((body as { email?: unknown } | undefined)?.email).trim().toLowerCase().slice(0, 254) }),
];

// 60 new accounts / 15 minutes
export const registerLimiter = () => limiter(60);

// "Try the demo" 200 times / 15 minutes: it has no password to guess
export const demoLimiter = () => limiter(200);
