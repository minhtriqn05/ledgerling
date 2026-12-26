// Fills the demo account (demo@example.com) with sample data.
//   cd server && npm run seed
// It connects to the database in server/.env (MONGODB_URI), so run it yourself on your own machine:
// that is the only way the demo account is made, and the landing page's "Try the demo" button needs it.
// Only the documents of the demo user are deleted and made again, so running it twice is safe.
// The password of the account is DEMO_PASSWORD in .env.
import "dotenv/config";
import { withDatabase } from "./core/db/withDatabase.ts";
import { seedDemo } from "./modules/demo/demoSeed.ts";

const password = process.env.DEMO_PASSWORD ?? "";
if (password.length < 6) {
  console.error("DEMO_PASSWORD is not set in .env (at least 6 characters)");
  process.exit(1);
}

await withDatabase(async (database) => {
  console.info(`Seeding the demo account in the database "${database}"...`);
  console.info("Done:", await seedDemo({ password }));
});
