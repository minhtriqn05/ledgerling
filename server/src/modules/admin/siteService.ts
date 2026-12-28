import { fail } from "../../core/errors.ts";
import { addJob, onJob } from "../../core/jobs/jobs.ts";
import { dayStart, todayInVietnam } from "../../core/time/month.ts";
import { DEMO_EMAIL } from "../demo/demoAccount.ts";
import { refreshDemo } from "../demo/demoSeed.ts";
import { notify } from "../notifications/notify.ts";
import User from "../users/User.ts";
import AdminLog from "./AdminLog.ts";
import { writeDown } from "./adminLogService.ts";
import { USER_FIELDS, isOwner, type Shown } from "./adminUsers.ts";
import Site from "./Site.ts";
import { storage } from "./storage.ts";

// What an admin does for everybody at once: let new people in or not, a message to all, and the demo as it was at first.

const ANNOUNCEMENTS_A_DAY = 3;
const sentToday = () => AdminLog.countDocuments({ action: "announced", createdAt: { $gte: dayStart(todayInVietnam()) } });

// Everybody who can still open the app. The demo belongs to nobody.
const people = { status: { $ne: "disabled" as const }, email: { $ne: DEMO_EMAIL } };

const isRegistrationOpen = async () => (await Site.findById("site").lean())?.registrationOpen ?? true;

// Asked before an account is made
export async function letIn() {
  if (!(await isRegistrationOpen())) throw fail("REGISTRATION_CLOSED", "New accounts are not accepted at the moment");
  if ((await storage()).full) throw fail("STORAGE_FULL", "There is no room for new accounts at the moment");
}

export async function getSite(adminId: string) {
  const admin = await User.findById(adminId).select(USER_FIELDS).lean<Shown>();
  return {
    isOwner: isOwner(admin!),
    registrationOpen: await isRegistrationOpen(),
    storage: await storage(),
    people: await User.countDocuments(people),
    announcementsLeft: Math.max(0, ANNOUNCEMENTS_A_DAY - (await sentToday())),
  };
}

export async function openRegistration(adminId: string, registrationOpen: boolean) {
  if ((await isRegistrationOpen()) !== registrationOpen) {
    await Site.updateOne({ _id: "site" }, { $set: { registrationOpen } }, { upsert: true });
    await writeDown(adminId, registrationOpen ? "opened" : "closed");
  }
  return getSite(adminId);
}

export async function announce(adminId: string, { title, text }: { title: string; text: string }) {
  const sent = await sentToday();
  if (sent >= ANNOUNCEMENTS_A_DAY) throw fail("ANNOUNCEMENT_LIMIT", `At most ${ANNOUNCEMENTS_A_DAY} messages a day`);
  await writeDown(adminId, "announced", title);
  const key = `announcement:${todayInVietnam()}:${sent + 1}`;
  await addJob("announce", { title, text, key }, key);
  return getSite(adminId);
}

// One after the other, behind the backs of the people who use the app. Started again after a stop, dedupeKey leaves out who has it.
onJob("announce", async ({ title, text, key }) => {
  for await (const { _id } of User.find(people).select("_id").lean().cursor()) {
    await notify(String(_id), { type: "announcement", title, message: text, dedupeKey: key });
  }
});

export async function renewDemo(adminId: string) {
  await writeDown(adminId, "demoRefreshed");
  await addJob("refresh-demo", {}, "refresh-demo");
  return getSite(adminId);
}
onJob("refresh-demo", refreshDemo);
