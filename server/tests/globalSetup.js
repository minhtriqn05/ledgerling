import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";

// Asks the database to end by itself. Ended from outside with the files of every test open, it needed more than 20 seconds on a
// busy Windows machine, and a run whose tests had all passed was red.
async function shutDown(uri) {
  const client = await new mongoose.mongo.MongoClient(uri).connect();
  // The answer is a closed connection
  await client.db("admin").command({ shutdown: 1, force: true }).catch(() => {});
  await client.close();
}

// One MongoDB in memory for the whole run, started before the first test file and stopped after the last one.
// tests/setup.js gives every file a database of its own on it, so the files can run at the same time.
// It is a replica set of one, because only a replica set has transactions. Atlas always is one.
export default async function startDatabase(project) {
  // It has a minute to start: on a busy machine the usual 10 seconds were not enough, and a run was red without one failed test
  const database = await MongoMemoryReplSet.create({
    // Nothing is deleted because of its age. MongoDB goes by the real clock, and many tests by a day of their own: once a minute it
    // took away what a test had only just written.
    replSet: { count: 1, args: ["--setParameter", "ttlMonitorEnabled=false"] },
    instanceOpts: [{ launchTimeout: 60_000 }],
  });
  project.provide("mongoUri", database.getUri());
  return async () => {
    await shutDown(database.getUri());
    await database.stop();
  };
}
