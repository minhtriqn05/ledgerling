import { AsyncLocalStorage } from "node:async_hooks";
import mongoose from "mongoose";
import AccountState from "./AccountState.ts";

// Every command inside connection.transaction() takes part in it by itself, without handing a session around
mongoose.set("transactionAsyncLocalStorage", true);

// Every write of a user happens here, as one MongoDB transaction: all of it is saved, or nothing. The HTTP layer opens it
// for each request that writes (core/http/mount.ts), so a service only has to do its work; what the server does on its own
// (recurring rules that are due, the demo data) opens one itself.

// What a write leaves behind for the end of its transaction, and for the moment after it
export interface Change {
  userId: string;
  // How many writes of this user there have been, this one included
  seq: number;
  // The months whose sums have to be made again, like "2026-10"
  months: Set<string>;
  // What the other parts of the app hear of once everything is saved
  events: { type: string; data: Record<string, unknown> }[];
  // Small tasks for the same moment (onceSaved)
  tasks: (() => void)[];
}

const current = new AsyncLocalStorage<Change>();

// The write that is going on, if any
export const currentChange = () => current.getStore();

// Does something as soon as the write that is going on is saved, or at once when there is none. For what the server keeps in
// its memory: forgotten any earlier, another request would read the old data and keep it again.
export function onceSaved(task: () => void) {
  const change = current.getStore();
  if (change) change.tasks.push(task);
  else task();
}

// The same for a function that only makes sense inside of one
export function ownChange(): Change {
  const change = current.getStore();
  if (!change) throw new Error("This belongs into a change() of the user");
  return change;
}

// What happens at the end of every transaction, before it is committed: the ledger and the events add themselves here
// (server.ts puts them together), so this file knows nothing of them
type Step = (change: Change) => Promise<void>;
const beforeCommit: Step[] = [];
const afterCommit: Step[] = [];
export const onCommit = ({ before, after }: { before?: Step; after?: Step }) => {
  if (before) beforeCommit.push(before);
  if (after) afterCommit.push(after);
};

// The writes of one user wait for each other here. MongoDB would refuse the second one and it would have to start again; the
// $inc below stays the real lock, for a server that runs twice.
const waiting = new Map<string, Promise<unknown>>();
function inTurn<T>(userId: string, task: () => Promise<T>): Promise<T> {
  const turn = (waiting.get(userId) ?? Promise.resolve()).then(task, task);
  const done = turn.catch(() => undefined).finally(() => waiting.get(userId) === done && waiting.delete(userId));
  waiting.set(userId, done);
  return turn;
}

// Thrown at the end of a change that was only a look at what would happen: nothing of it is saved, and the answer is what it says
export class OnlyLooked extends Error {
  readonly answer: unknown;
  constructor(answer: unknown) {
    super("Nothing was saved");
    this.answer = answer;
  }
}

export async function change<T>(userId: string, work: (change: Change) => Promise<T>): Promise<T> {
  // A service that is called by another one takes part in its change
  const outer = current.getStore();
  if (outer) return work(outer);

  const { answer, own } = await inTurn(userId, () => mongoose.connection.transaction(() => attempt(userId, work)));
  for (const task of own.tasks) task();
  // Out of the turn: what happens now may write something of the same user, like a notification
  for (const step of afterCommit) await step(own);
  return answer;
}

// MongoDB may ask for another try, so everything starts from nothing here
async function attempt<T>(userId: string, work: (change: Change) => Promise<T>) {
  const state = await AccountState.findByIdAndUpdate(userId, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
  const own: Change = { userId, seq: state!.seq, months: new Set(), events: [], tasks: [] };
  return current.run(own, async () => {
    const answer = await work(own);
    for (const step of beforeCommit) await step(own);
    return { answer, own };
  });
}

// Reads that do not need each other: at the same time, but one after the other inside a change, because a MongoDB session
// takes one command at a time
export async function together<const Tasks extends readonly (() => unknown)[]>(
  ...tasks: Tasks
): Promise<{ -readonly [Key in keyof Tasks]: Awaited<ReturnType<Tasks[Key]>> }> {
  type Results = { -readonly [Key in keyof Tasks]: Awaited<ReturnType<Tasks[Key]>> };
  if (!currentChange()) return (await Promise.all(tasks.map((task) => task()))) as Results;
  const results: unknown[] = [];
  for (const task of tasks) results.push(await task());
  return results as Results;
}
