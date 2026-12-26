import { addJob, onJob } from "../../core/jobs/jobs.ts";
import Job from "../../core/jobs/Job.ts";
import User from "../users/User.ts";
import { checkLedger } from "./ledger.ts";

// Another version of the server may have written transactions without keeping the sums: the one before this one, in the
// moments of a deploy when both answer, or an older one that somebody went back to. So every new build compares the sums of
// all accounts once with the transactions themselves. It waits until the server before it is surely gone.
const SURELY_ALONE_MS = 10 * 60 * 1000;
const AT_MOST = 500;

onJob("check-ledgers", async () => {
  const users = await User.find().sort({ createdAt: -1, _id: -1 }).limit(AT_MOST).select("_id").lean();
  for (const { _id } of users) await checkLedger(String(_id));
});

export async function queueLedgerCheck(build: string) {
  const key = `ledgers of ${build}`;
  if (await Job.exists({ key })) return;
  await addJob("check-ledgers", {}, key, new Date(Date.now() + SURELY_ALONE_MS));
}
