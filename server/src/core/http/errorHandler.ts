import type { ErrorRequestHandler, RequestHandler } from "express";
import { ApiError, fail } from "../errors.ts";
import { log } from "../log.ts";
import { requestId } from "./requestLog.ts";

export const notFound: RequestHandler = () => {
  throw fail("ROUTE_NOT_FOUND", "Route not found");
};

// What the libraries throw: Express and its body parser, Mongoose, the MongoDB driver
interface Thrown {
  name?: string;
  message?: string;
  type?: string;
  code?: unknown;
  status?: number;
  path?: string;
}

const DUPLICATE_KEY = 11000;
// The database cannot be reached, or it did not answer in time (core/db/connect.ts)
const TOOK_TOO_LONG = 50;
const NO_DATABASE = /^Mongo\w*(ServerSelection|Network|NetworkTimeout|NotConnected|PoolCleared|PoolClosed|Topology|OperationTimeout|WaitQueueTimeout)\w*Error$/;
const isDatabaseGone = ({ name = "", message = "", code }: Thrown) =>
  NO_DATABASE.test(name) || message.includes("buffering timed out") || (name === "MongoServerError" && code === TOOK_TOO_LONG);

interface Problem {
  status: number;
  message: string;
  code: string;
  data?: unknown;
}

function problemOf(error: Thrown): Problem {
  if (error instanceof ApiError) return error;
  // A body that is not JSON, and one that is bigger than its route allows (app.ts)
  if (error.type === "entity.parse.failed") return fail("INVALID_JSON", "Invalid JSON body");
  if (error.type === "entity.too.large") return fail("PAYLOAD_TOO_LARGE", "Request body is too large");
  if (isDatabaseGone(error)) return fail("DATABASE_UNAVAILABLE", "The database is not available right now, please try again");
  if (error.code === DUPLICATE_KEY) return fail("DUPLICATE_VALUE", "Duplicate value");
  // The model refused what its route should have refused. Its message names the model, the paths and the values: useful while
  // developing, internal in production.
  if (error.name === "ValidationError") return fail("VALIDATION_ERROR", process.env.NODE_ENV === "production" ? "Invalid input" : error.message!);
  if (error.name === "CastError") return fail("VALIDATION_ERROR", `Invalid ${error.path}`);
  // Any other refusal of Express, for example 415 for a body in an unsupported charset
  if (error.status && error.status < 500) return { status: error.status, message: error.message!, code: "REQUEST_ERROR" };
  // The real error goes to the log only, never into an answer
  return fail("INTERNAL_ERROR", "Internal server error");
}

const TRY_AGAIN_AFTER_S = 5;

// Express recognises an error handler by its 4 parameters, so the unused last one stays
export const errorHandler: ErrorRequestHandler = (error: Thrown, _req, res, _next) => {
  const { status, message, code, data } = problemOf(error);
  if (code === "INTERNAL_ERROR" || code === "DATABASE_UNAVAILABLE") log.error({ err: error, requestId: requestId() }, message);
  if (code === "DATABASE_UNAVAILABLE") res.set("Retry-After", String(TRY_AGAIN_AFTER_S));
  // A refused request has changed nothing, and its answer is not the one of the ETag
  res.removeHeader("X-Changed");
  res.removeHeader("ETag");
  res.status(status).json({ success: false, message, code, ...(data !== undefined && { data }) });
};
