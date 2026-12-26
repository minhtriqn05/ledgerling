// Brings the data of a database up to date with the app.
//   cd server && npm run migrate              shows what would change, writes nothing
//   cd server && npm run migrate -- --apply   does it
// It connects to the database in server/.env (MONGODB_URI), so run it yourself on your own machine. It remembers what this
// database has had, so running it again only does what is new.
import "dotenv/config";
import { withDatabase } from "../core/db/withDatabase.ts";
import { runMigrations } from "../migrations/run.ts";
// Every model has to be known: an index that no model asks for is removed
import "../api.ts";

await withDatabase(async (database) => {
  console.info(`Database "${database}"`);
  await runMigrations(process.argv.includes("--apply"), console.info);
});
