import { MongoMemoryServer } from "mongodb-memory-server";

// One MongoDB in memory for the whole run, started before the first test file and stopped after the last one.
// tests/setup.js gives every file a database of its own on it, so the files can run at the same time.
export default async function startDatabase(project) {
  const mongod = await MongoMemoryServer.create();
  project.provide("mongoUri", mongod.getUri());
  return () => mongod.stop();
}
