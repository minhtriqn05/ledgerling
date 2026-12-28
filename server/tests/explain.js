import mongoose from "mongoose";
import { requestId } from "../src/core/http/requestLog.ts";

// Every question to the database finds its documents through an index. Without one it reads the whole collection, that of all
// users together: with a hundred documents nobody notices, with a hundred thousand the free database is busy for a second.
// So whatever a request asks in any test, once per shape, is explained by MongoDB after the last test of the file
// (setup.js), and none of it may be a scan.

// What a command looks for: { q } in the lists of an update and a delete, the whole command for the others
const EXPLAINED = new Set(["find", "aggregate", "count", "distinct", "update", "delete", "findAndModify"]);
// What belongs to the connection or to the transaction, not to the question
const NOT_THE_QUESTION = new Set(["lsid", "$db", "$clusterTime", "txnNumber", "autocommit", "startTransaction", "readConcern", "writeConcern", "$readPreference", "maxTimeMS"]);

// Only an admin asks this, a page at a time, and it is about all accounts
const ON_PURPOSE = new Set([
  'aggregate adminlogs [{"$match":{}},{"$group":{"_id":"?","n":{"$sum":"?"}}}]',
  'aggregate users [{"$match":{"seenOn":"?"}},{"$group":{"_id":"?","n":{"$sum":"?"}}}]',
  'aggregate users [{"$match":{}},{"$group":{"_id":"?","n":{"$sum":"?"}}}]',
  'aggregate users [{"$match":{"$or":[{"name":"?"},{"email":"?"}]}},{"$group":{"_id":"?","n":{"$sum":"?"}}}]',
]);

const isPlain = (value) => value !== null && typeof value === "object" && [Object.prototype, null].includes(Object.getPrototypeOf(value));
// The same question about other values is the same question
function shapeOf(value) {
  if (Array.isArray(value)) return [...new Map(value.map(shapeOf).map((shape) => [JSON.stringify(shape), shape])).values()];
  if (isPlain(value)) return Object.fromEntries(Object.entries(value).map(([name, part]) => [name, shapeOf(part)]));
  return typeof value === "boolean" || String(value).startsWith("$") ? value : "?";
}

const asked = new Map();
export function watchQuestions() {
  mongoose.connection.getClient().on("commandStarted", ({ commandName, command }) => {
    if (!EXPLAINED.has(commandName) || !requestId()) return;
    const question = Object.fromEntries(Object.entries(command).filter(([name]) => !NOT_THE_QUESTION.has(name)));
    const looksFor = question.pipeline ?? question.filter ?? question.query ?? (question.updates ?? question.deletes)?.map(({ q }) => q) ?? {};
    const name = `${commandName} ${command[commandName]} ${JSON.stringify(shapeOf(looksFor))}${question.sort ? ` sorted by ${JSON.stringify(Object.fromEntries(question.sort))}` : ""}`;
    if (!asked.has(name)) asked.set(name, question);
  });
}

function stagesOf(plan, found = []) {
  if (Array.isArray(plan)) plan.forEach((part) => stagesOf(part, found));
  else if (plan !== null && typeof plan === "object") {
    if (typeof plan.stage === "string") found.push(plan.stage);
    for (const [name, part] of Object.entries(plan)) if (name !== "rejectedPlans") stagesOf(part, found);
  }
  return found;
}

export async function explain(question) {
  // Each update and delete of a list is a question of its own, and MongoDB explains one at a time
  const [list] = ["updates", "deletes"].filter((name) => question[name]);
  const single = list ? { ...question, [list]: question[list].slice(0, 1) } : question;
  // A plan cuts long patterns short, also in the middle of a letter: no reason to refuse the answer
  return stagesOf(await mongoose.connection.db.command({ explain: single, verbosity: "queryPlanner" }, { enableUtf8Validation: false }));
}

export async function scans() {
  const found = [];
  for (const [name, question] of asked) if (!ON_PURPOSE.has(name) && (await explain(question)).includes("COLLSCAN")) found.push(name);
  asked.clear();
  return found;
}
