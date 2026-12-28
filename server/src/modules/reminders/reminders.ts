import { log } from "../../core/log.ts";
import { vietnamDay } from "../../core/time/month.ts";
import { MORNING, NIGHT, hourOf } from "../../core/time/night.ts";
import { ENTRY_HOURS } from "../notifications/switches.ts";
import { remindOfDebts } from "./debtReminders.ts";
import { remindToWrite } from "./entryReminders.ts";
import { sumUpTheMonth } from "./monthlySummary.ts";
import { remindOfRules, runAllDueRules } from "./ruleReminders.ts";

// What the app says by itself when its hour has come. The free server sleeps while nobody uses it, so nothing can run at an exact
// minute: Vercel wakes the server four times a day (client/api/wake.js), and then, and every ten minutes while it is awake, it
// looks for what is due. The dedupeKey of a notification makes sure that looking again never says anything twice.

const EVERY_MS = 10 * 60 * 1000;
// Somebody wakes the server up three hours late: what it should have said is no news any more, and it is left out
const LATE_HOURS = 3;
// The evening before a bill is due
const EVE = 20;

interface Hour {
  hour: number;
  run: (today: string) => Promise<unknown>;
}
const HOURS: Hour[] = [
  { hour: MORNING, run: runAllDueRules },
  { hour: MORNING, run: remindOfDebts },
  { hour: MORNING, run: sumUpTheMonth },
  { hour: EVE, run: remindOfRules },
  ...ENTRY_HOURS.map((hour) => ({ hour, run: (today: string) => remindToWrite(today, hour) })),
];

// What cannot be done must not keep the others from their turn
export async function remind(now = new Date()): Promise<void> {
  const today = vietnamDay(now);
  const hour = hourOf(now);
  for (const one of HOURS) {
    const isTime = hour >= one.hour && hour < Math.min(one.hour + LATE_HOURS, NIGHT);
    if (isTime) await one.run(today).catch((error: unknown) => log.error({ err: error }, "A reminder could not be made"));
  }
}

let timer: NodeJS.Timeout | undefined;
let looking = Promise.resolve();

export function startReminders() {
  const look = () => {
    looking = looking.then(() => remind());
  };
  look();
  timer = setInterval(look, EVERY_MS).unref();
}

// Nothing new is started. The promise is done when the one that is running is.
export function stopReminders(): Promise<void> {
  clearInterval(timer);
  return looking;
}
