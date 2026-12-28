import mongoose from "mongoose";
import { closeSocket } from "./events/realtime.ts";
import { stopReminders } from "../modules/reminders/reminders.ts";
import { stopJobs } from "./jobs/jobs.ts";

// Nobody new is let in, who is being served gets their answer, a job that is running is finished, and only then the
// connection to the database ends.
export async function stopWell() {
  // Closes the HTTP server too, which waits for the requests on their way
  await Promise.all([stopJobs(), stopReminders(), closeSocket()]);
  await mongoose.disconnect();
}
