import mongoose from "mongoose";

// For the scripts that somebody runs by hand (seed, make-admin, migrate): connects to the database of server/.env, does the
// work, and ends the process. An error is said in one line, and the process ends with 1.
export async function withDatabase(work: (database: string) => Promise<void>) {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is not set in .env");
    process.exit(1);
  }
  let exitCode = 0;
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    await work(mongoose.connection.name);
  } catch (error) {
    console.error((error as Error).message);
    exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
  process.exit(exitCode);
}
