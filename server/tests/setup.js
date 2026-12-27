import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, expect, inject } from "vitest";
import mongoose from "mongoose";
import { problems } from "../src/core/http/checkAnswers.ts";
import { scans, watchQuestions } from "./explain.js";

// Every test file gets its own empty database on the MongoDB of the run (tests/globalSetup.js), so files never see each
// other's data, also when they run at the same time
beforeAll(async () => {
  // monitorCommands: commandsOf (helpers.js) counts what a request asks the database.
  // journal false: a test database does not have to survive a power cut, and every write is much quicker.
  const options = { dbName: `test-${randomUUID()}`, monitorCommands: true, writeConcern: { w: 1, journal: false } };
  await mongoose.connect(inject("mongoUri"), options);
  // Build the collections and the unique indexes now: a duplicate is refused by the database from the first test, and no
  // transaction has to wait for a collection that is only just being made
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
  watchQuestions();
});

// Every answer the API gives in any test must be the one its documentation describes (core/http/checkAnswers.ts)
afterEach(() => {
  expect(problems.splice(0), "answers that the documentation does not describe").toEqual([]);
});

afterAll(async () => {
  const withoutIndex = await scans();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  expect(withoutIndex, "questions that read a whole collection").toEqual([]);
});
