import { APP_URL } from "./links.ts";

// The variables the server cannot work without (see .env.example). server.ts stops at start-up when one is missing,
// with a message that names it, instead of failing later on every request. PORT has a default.
// Returns the problems as text, [] when everything is fine. `env` is process.env, a test passes its own.
export function envProblems(env: Record<string, string | undefined>): string[] {
  const problems: string[] = [];
  if (!env.MONGODB_URI) problems.push("MONGODB_URI is not set");
  if (!env.JWT_SECRET) problems.push("JWT_SECRET is not set");
  if (!env.CLIENT_URL?.trim()) problems.push(`CLIENT_URL is not set (the address of the web app, e.g. ${APP_URL})`);
  return problems;
}
