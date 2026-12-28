// Makes an existing account the owner of the site: an admin whom no other admin can lock, delete or take the role from. The owner can
// give the role to others in the app.
//   cd server && npm run make-admin -- tri@example.com
// It connects to the database in server/.env (MONGODB_URI), so run it yourself on your own machine:
// it is the only way to make an owner.
import "dotenv/config";
import { withDatabase } from "../core/db/withDatabase.ts";
import User from "../modules/users/User.ts";

const email = (process.argv[2] ?? "").trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run make-admin -- <email>");
  process.exit(1);
}

await withDatabase(async (database) => {
  const user = await User.findOneAndUpdate({ email }, { $set: { role: "admin" }, $unset: { adminBy: "" } }, { returnDocument: "after" });
  if (!user) throw new Error(`No account with the email ${email} (database: ${database}). Register it first.`);
  console.info(`${user.email} is now the owner of the site (database: ${database}). Log in again to see the Admin page.`);
});
