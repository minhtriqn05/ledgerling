import mongoose from "mongoose";
import { beforeAll, describe, expect, it } from "vitest";
import { API } from "../src/api.ts";
import { currentMonth, shiftMonth } from "../src/core/time/month.ts";
import { seedDemo } from "../src/modules/demo/demoSeed.ts";
import User from "../src/modules/users/User.ts";
import { explain } from "./explain.js";
import { api, auth, registerUser } from "./helpers.js";

// Asks every GET route everything it can be asked, on an account with four months of data. What that asks the database is
// explained after the last test, like in every other file (explain.js): nothing may read a whole collection.

const MONTH = currentMonth();
let token;
let admin;
const ask = (path, who = token) => api().get(`/api${path}`).set(auth(who));
const first = async (path) => (await ask(path)).body.data[0]._id;

beforeAll(async () => {
  await seedDemo({ password: "demo-secret" });
  token = (await api().post("/api/auth/login").send({ email: "demo@example.com", password: "demo-secret" })).body.data.token;
  const boss = await registerUser();
  await User.updateOne({ _id: boss.user._id }, { role: "admin" });
  admin = boss.token;
}, 60_000);

// The addresses of a route, when its own path is not enough: with an id, and with everything that changes its question
const ADDRESSES = {
  "/transactions": async () => {
    const [wallet, category] = [await first("/wallets"), (await ask("/categories")).body.data.find(({ type }) => type === "expense")._id];
    const month = `month=${MONTH}`;
    return [
      "", `?${month}`, "?page=2&limit=100", `?categoryId=${category}&${month}`, `?categoryId=${category}`, `?walletId=${wallet}`, `?walletId=${wallet}&${month}`,
      "?tag=home", "?type=debt", "?type=income", `?type=expense&${month}&sort=-amount`, "?sort=date", `?q=cà phê&${month}`, "?from=2026-01-01&to=2026-02-01",
    ];
  },
  "/transactions/export": () => ["", `?month=${MONTH}`],
  "/transactions/:id": async () => [`/${await first("/transactions")}`],
  "/debts/:id": async () => [`/${await first("/debts")}`],
  "/goals/:id": async () => [`/${await first("/goals")}`],
  "/budgets": () => [`?month=${MONTH}`, `?month=${shiftMonth(MONTH, -1)}`],
  "/dashboard": () => [`?month=${MONTH}`, `?month=${shiftMonth(MONTH, -1)}`],
  "/lookups": () => ["?lists=categories,wallets,tags,templates"],
  "/transfers": async () => ["", `?walletId=${await first("/wallets")}`],
  "/notifications": () => ["", "?page=2", "?unread=true"],
  "/admin/users": () => ["", "?q=demo", "?page=2"],
};
const nameOf = (group, route) => `${group.path}${route.path}`.replace("//", "/").replace(/(.)\/$/, "$1");
const NAMES = API.flatMap((group) => group.routes.filter(({ method }) => method === "get").map((route) => nameOf(group, route)));

describe("every GET route", () => {
  it.each(NAMES)("%s", async (name) => {
    const endings = (await ADDRESSES[name]?.()) ?? [""];
    for (const ending of endings) {
      const address = `${name.replace("/:id", "")}${ending}`;
      const { status, body } = await ask(address, name.startsWith("/admin") ? admin : token);
      expect([status, body.message], address).toEqual([200, undefined]);
    }
  });
});

it("a question without an index would be noticed", async () => {
  expect(await explain({ find: "transactions", filter: { note: "x" } })).toContain("COLLSCAN");
  expect(await explain({ find: "transactions", filter: { userId: new mongoose.Types.ObjectId() } })).not.toContain("COLLSCAN");
});
