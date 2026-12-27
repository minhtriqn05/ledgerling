import AccountState from "../db/AccountState.ts";
import { onCommit, ownChange } from "../db/change.ts";
import { log } from "../log.ts";
import Event, { type EventDoc } from "./Event.ts";

// What a write means for the other parts of the app: a budget that is nearly used up, a goal that is reached, another
// device that shows old numbers. The service only says what happened; who wants to know listens.

export interface Events {
  // These kinds of data changed: the devices of the user load them again
  changed: { resources: string[]; except?: string };
  // An expense was added or changed: its budget may have passed a limit
  spent: { categoryId: string; month: string };
  // A goal got the last money it needed
  reached: { goalId: string; contributionId: string };
  // The app wrote a notification
  notified: { id: string; type: string };
  // The recurring rules made transactions
  repeated: { transactionIds: string[] };
}
export type EventType = keyof Events;
// seq: the number of the write that said it (core/db/AccountState.ts)
type Handler<Type extends EventType> = (userId: string, data: Events[Type], seq: number) => Promise<void> | void;

const handlers = new Map<string, Handler<never>[]>();
export function when<Type extends EventType>(type: Type, handler: Handler<Type>) {
  handlers.set(type, [...(handlers.get(type) ?? []), handler as Handler<never>]);
}

export function say<Type extends EventType>(type: Type, data: Events[Type]) {
  ownChange().events.push({ type, data: data as unknown as Record<string, unknown> });
}

// A handler that fails never takes the write back that it only follows. It is tried again a few times, so a handler may see
// the same event twice.
const MOST_TRIES = 5;
const A_MOMENT_MS = 60 * 1000;
let alarm: NodeJS.Timeout | undefined;

async function handle({ _id, userId, seq, type, data, tries }: EventDoc) {
  try {
    for (const handler of handlers.get(type) ?? []) await handler(String(userId), data as never, seq);
    await Event.updateOne({ _id }, { done: true });
  } catch (error) {
    log.error({ err: error, event: type }, "An event could not be handled");
    const isOver = tries + 1 >= MOST_TRIES;
    await Event.updateOne({ _id }, { tries: tries + 1, done: isOver });
    if (!isOver) alarm ??= setTimeout(() => void handleLeftOver(), 2 * A_MOMENT_MS).unref();
  }
}

const fresh = new WeakMap<object, EventDoc[]>();
onCommit({
  async before(change) {
    const { userId, seq, events } = change;
    if (events.length === 0) return;
    // Nobody has to remember that the devices were told: one that missed it asks again (realtime.ts)
    const documents = events.map((event) => ({ ...event, userId, seq, done: event.type === "changed" }));
    fresh.set(change, (await Event.insertMany(documents)) as unknown as EventDoc[]);
  },
  async after(change) {
    for (const event of fresh.get(change) ?? []) {
      if (event.type !== "changed") await handle(event);
      else for (const handler of handlers.get("changed") ?? []) await handler(change.userId, event.data as never, change.seq);
    }
  },
});

// What failed, and at the start of the server what the one before it could not finish. An event of this very moment is left
// alone: somebody is at it.
export async function handleLeftOver() {
  alarm = undefined;
  const open = await Event.find({ done: false, at: { $lt: new Date(Date.now() - A_MOMENT_MS) } }).sort({ at: 1 }).limit(500).lean<EventDoc[]>();
  for (const event of open) await handle(event);
}

// What a device has missed, for the moment it connects. since: the number of the last write it knows of. Without one it has
// only just loaded its first numbers, so what has changed in the last moments is said again.
const JUST_NOW_MS = 10 * 1000;
export const EVERYTHING = "everything";

export async function missedBy(userId: string, since?: number): Promise<{ resources: string[]; seq: number }> {
  const state = await AccountState.findById(userId).select("seq").lean();
  const seq = state?.seq ?? 0;
  if (since === seq) return { resources: [], seq };

  const known = since === undefined ? { at: { $gte: new Date(Date.now() - JUST_NOW_MS) } } : { seq: { $gt: since } };
  const events = await Event.find({ userId, ...known }).sort({ seq: 1 }).select("seq type data").lean<EventDoc[]>();
  // The events do not reach back that far (Event.ts), or the number is from another database
  const isGap = since !== undefined && (since > seq || (events[0]?.seq ?? Infinity) > since + 1);
  if (isGap) return { resources: [EVERYTHING], seq };
  const changed = events.filter(({ type }) => type === "changed").flatMap(({ data }) => (data as unknown as Events["changed"]).resources);
  return { resources: [...new Set(changed)], seq };
}
