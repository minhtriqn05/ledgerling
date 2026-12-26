import pino from "pino";

// One line of JSON per event, for the log of the host. Nothing private is ever written: no token, no note, no amount. A
// request is known by its route ("/transactions/:id"), never by its address or its body.

// The message of a database error can repeat what somebody typed, so only its kind and its place in the code are kept
const QUIET = new Set(["ValidationError", "CastError", "StrictModeError", "MongoServerError"]);
// "mongodb+srv://name:password@host" → "mongodb+srv://…@host"
const withoutLogin = (text: string) => text.replace(/\/\/[^/\s@]+@/g, "//…@");
function readError(error: unknown) {
  if (!(error instanceof Error)) return { type: typeof error };
  const { name, message, stack = "" } = error;
  const frames = stack.split("\n").filter((line) => line.trimStart().startsWith("at ")).slice(0, 12);
  return { type: name, code: (error as { code?: unknown }).code, ...(!QUIET.has(name) && { message: withoutLogin(message) }), frames };
}

export const log = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: undefined,
  timestamp: pino.stdTimeFunctions.isoTime,
  serializers: { err: readError },
});
