import { beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import Notification from "../../modules/notifications/Notification.ts";
import Transaction from "../../modules/transactions/Transaction.ts";
import User from "../../modules/users/User.ts";
import Transfer from "../../modules/wallets/Transfer.ts";
import { api, auth, findCategory, registerUser } from "../../../tests/helpers.js";

// A long list one page behind the other: ?after= for the first one, then meta.next of the answer before. It has to show the
// same documents in the same order as the pages with numbers, each one once.

let user;
let food;
const get = (path, token = user.token) => api().get(`/api${path}`).set(auth(token));

// Walks through the whole list and returns the ids of every page
async function walk(path, { limit = 7, token = user.token, between = () => {} } = {}) {
  const pages = [];
  let next = "";
  while (next !== null) {
    const { body } = await get(`${path}${path.includes("?") ? "&" : "?"}limit=${limit}&after=${next}`, token).expect(200);
    expect(Object.keys(body.meta).sort().filter((name) => name !== "unreadNotifications")).toEqual(["limit", "next"]);
    pages.push(body.data.map(({ _id }) => _id));
    next = body.meta.next;
    await between(pages.length);
  }
  return pages;
}
const idsOf = async (path, token = user.token) => (await get(`${path}${path.includes("?") ? "&" : "?"}limit=50`, token).expect(200)).body.data.map(({ _id }) => _id);

beforeAll(async () => {
  user = await registerUser();
  food = await findCategory(user.token, "Food");
  const userId = user.user._id;
  // 31 transactions on 4 different moments, saved at 3 different moments: only their ids tell many of them apart
  const at = (hour) => new Date(Date.UTC(2026, 9, 10, hour));
  await Transaction.insertMany(
    Array.from({ length: 31 }, (_, i) => ({ userId, categoryId: food._id, type: "expense", amount: 1000 * ((i % 5) + 1), note: `Meal ${i}`, date: at(i % 4), createdAt: at(i % 3), updatedAt: at(0) })),
    { timestamps: false }
  );
});

describe("GET /api/transactions?after=", () => {
  it.each(["-date", "date", "-amount", "amount"])("shows every transaction once, in the order of %s", async (sort) => {
    const path = `/transactions?month=2026-10&sort=${sort}`;
    const pages = await walk(path);
    expect(pages.map((page) => page.length)).toEqual([7, 7, 7, 7, 3]);
    expect(pages.flat()).toEqual(await idsOf(path));
  });

  it("ends without an empty page when the last one is just full", async () => {
    expect((await walk("/transactions?month=2026-10&q=Meal 1", { limit: 11 })).map((page) => page.length)).toEqual([11]);
  });

  it("keeps its place when something is added at the start of the list", async () => {
    const path = "/transactions?from=2026-10-01&to=2026-10-31";
    const before = await idsOf(path);
    const pages = await walk(path, {
      between: async (count) => {
        if (count !== 2) return;
        await api().post("/api/transactions").set(auth(user.token)).send({ categoryId: food._id, amount: 9000, date: "2026-10-31T09:00:00+07:00" }).expect(201);
      },
    });
    expect(pages.flat()).toEqual(before);
    // With numbers, the last one of page 2 comes again as the first one of page 3
    const third = (await get(`${path}&limit=7&page=3`).expect(200)).body.data.map(({ _id }) => _id);
    expect(third[0]).toBe(pages[1].at(-1));
  });

  it("still sends the totals of the month when they are asked for", async () => {
    const { body } = await get("/transactions?month=2026-10&totals=true&after=&limit=5").expect(200);
    expect(body.meta).toMatchObject({ limit: 5, totals: { month: "2026-10", totalIncome: 0 } });
  });

  it("never leaves the user who asks: a place out of the list of somebody else only shows what is one's own", async () => {
    const other = await registerUser();
    const { body } = await get("/transactions?month=2026-10&after=&limit=5").expect(200);
    expect((await get(`/transactions?month=2026-10&after=${body.meta.next}`, other.token).expect(200)).body.data).toEqual([]);
  });

  const forged = (...parts) => Buffer.from(JSON.stringify(parts)).toString("base64url");
  it.each([
    ["no place at all", "nonsense"],
    ["another sort", forged("-amount,-date,-_id", 1000, "2026-10-10T03:00:00.000Z", String(new mongoose.Types.ObjectId()))],
    ["an operator instead of a value", forged("-date,-createdAt,-_id", { $ne: null }, "2026-10-10T03:00:00.000Z", String(new mongoose.Types.ObjectId()))],
    ["a list instead of a value", forged("-date,-createdAt,-_id", ["2026-10-10T03:00:00.000Z"], "2026-10-10T03:00:00.000Z", "x")],
    ["a value too few", forged("-date,-createdAt,-_id", "2026-10-10T03:00:00.000Z")],
    ["a day that is none", forged("-date,-createdAt,-_id", "yesterday", "2026-10-10T03:00:00.000Z", String(new mongoose.Types.ObjectId()))],
    ["an id that is none", forged("-date,-createdAt,-_id", "2026-10-10T03:00:00.000Z", "2026-10-10T03:00:00.000Z", "x")],
    ["a text without an end", "A".repeat(301)],
  ])("refuses %s", async (_name, after) => {
    const { body } = await get(`/transactions?month=2026-10&after=${after}`).expect(400);
    expect(body.code).toBe("VALIDATION_ERROR");
  });

  it("reads a page far down in the list without sorting and without passing over the ones before it", async () => {
    const userId = new mongoose.Types.ObjectId();
    await Transaction.insertMany(
      Array.from({ length: 400 }, (_, i) => ({ userId, categoryId: food._id, type: "expense", amount: 1000, date: new Date(Date.UTC(2025, 0, 1, i)) }))
    );
    const place = { date: new Date(Date.UTC(2025, 0, 1, 40)), createdAt: new Date(), _id: new mongoose.Types.ObjectId() };
    const { executionStats } = await Transaction.find({ userId, date: { $gte: new Date(0) } })
      .sort({ date: -1, createdAt: -1, _id: -1 })
      .and([{ date: { $lte: place.date }, $or: [{ date: { $lt: place.date } }, { date: place.date, createdAt: { $lt: place.createdAt } }] }])
      .limit(21)
      .explain("executionStats");
    expect(JSON.stringify(executionStats)).not.toContain('"SORT"');
    expect(executionStats.totalDocsExamined).toBeLessThanOrEqual(22);
  });
});

describe("the other long lists", () => {
  it("GET /api/wallets/transfers, GET /api/notifications and GET /api/admin/users go on behind a place too", async () => {
    const userId = user.user._id;
    const wallet = (name) => api().post("/api/wallets").set(auth(user.token)).send({ name, type: "bank", color: "#4A9FE3" }).expect(201);
    const [from, to] = [(await wallet("One")).body.data._id, (await wallet("Two")).body.data._id];
    const date = new Date(Date.UTC(2026, 9, 1));
    await Transfer.insertMany(Array.from({ length: 9 }, () => ({ userId, fromWalletId: from, toWalletId: to, amount: 1000, date })));
    await Notification.insertMany(
      Array.from({ length: 9 }, (_, i) => ({ userId, type: "weekly_summary", title: "A week", message: "A week", link: "/", dedupeKey: `week-${i}` }))
    );
    await User.updateOne({ _id: userId }, { role: "admin" });
    const admin = (await api().post("/api/auth/login").send({ email: user.email, password: user.password }).expect(200)).body.data;

    for (const [path, count] of [["/transfers", 9], ["/notifications", 9], ["/admin/users", await User.countDocuments()]]) {
      const pages = await walk(path, { limit: 4, token: admin.token });
      expect(pages.flat(), path).toHaveLength(count);
      expect(pages.flat(), path).toEqual(await idsOf(path, admin.token));
    }
  });
});
