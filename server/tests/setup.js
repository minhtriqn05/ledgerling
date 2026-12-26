import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, inject } from "vitest";
import mongoose from "mongoose";

// Every test file gets its own empty database on the MongoDB of the run (tests/globalSetup.js), so files never see each
// other's data, also when they run at the same time
beforeAll(async () => {
  // monitorCommands: commandsOf (helpers.js) counts what a request asks the database
  await mongoose.connect(inject("mongoUri"), { dbName: `test-${randomUUID()}`, monitorCommands: true });
  // Build the unique indexes now, so a duplicate is refused by the database from the first test
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
