// Gives an existing account the admin role.
//   cd server && npm run make-admin -- tri@example.com
// It connects to the database in server/.env (MONGODB_URI), so run it yourself on your own machine:
// it is the only way to create an admin, because no API route can change a role.
import "dotenv/config";
import { withDatabase } from "../core/db/withDatabase.ts";
import User from "../modules/users/User.ts";

const email = (process.argv[2] ?? "").trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run make-admin -- <email>");
  process.exit(1);
}

await withDatabase(async (database) => {
  const user = await User.findOneAndUpdate({ email }, { $set: { role: "admin" } }, { returnDocument: "after" });
  if (!user) throw new Error(`No account with the email ${email} (database: ${database}). Register it first.`);
  console.info(`${user.email} is now an admin (database: ${database}). Log in again to see the Admin page.`);
});
