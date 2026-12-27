import mongoose from "mongoose";
import { countCommands } from "../http/requestLog.ts";
import { log } from "../log.ts";

// An index that cannot be built (for example a unique index over duplicates that are in the database already) does not stop
// the server; the log names it
export function logIndexErrors(models = Object.values(mongoose.models)) {
  for (const model of models) {
    model.on("index", (error?: Error) => {
      if (error) log.error({ model: model.modelName, reason: error.message }, "An index could not be built");
    });
  }
}

// How long the database may work on one question. It stops by itself then, and the request is told that the database is not
// available (core/http/errorHandler.ts).
export const LONGEST_QUESTION_MS = 10 * 1000;
mongoose.set("maxTimeMS", LONGEST_QUESTION_MS);

const LIMITS = {
  serverSelectionTimeoutMS: 10 * 1000,
  // A connection that has gone silent, without an answer and without an end
  socketTimeoutMS: 15 * 1000,
  // The free database allows 500 connections, and one server never needs many
  maxPoolSize: 20,
};

export async function connectDatabase(uri: string) {
  mongoose.connection.on("disconnected", () => log.warn("MongoDB disconnected"));
  mongoose.connection.on("reconnected", () => log.info("MongoDB is back"));
  mongoose.connection.on("error", (error: Error) => log.error({ err: error }, "MongoDB error"));
  // The models exist already: server.ts imports the app first
  logIndexErrors();

  // monitorCommands: the log says how many commands a request needed
  await mongoose.connect(uri, { ...LIMITS, monitorCommands: true });
  countCommands(mongoose.connection.getClient());
  // The collections and their indexes are there before the first request: making one in the middle of a transaction would
  // stop every other one. A problem is in the log already (logIndexErrors).
  await Promise.allSettled(Object.values(mongoose.models).map((model) => model.init()));
  log.info({ database: mongoose.connection.name }, "MongoDB connected");
}
