import { beforeAll, describe, expect, it } from "vitest";
import { api, auth, findCategory, fundCash, registerUser } from "../../../tests/helpers.js";

let user;
let food;
let salary;

const post = (body) => api().post("/api/transactions").set(auth(user.token)).send(body);
const daysOf = async (query) => (await api().get(`/api/transactions?days=true&${query}`).set(auth(user.token))).body.meta.days;

beforeAll(async () => {
  user = await registerUser();
  await fundCash(user.token);
  food = await findCategory(user.token, "Food");
  salary = await findCategory(user.token, "Salary");
  await post({ categoryId: food._id, amount: 35000, date: "2026-10-05T08:00:00+07:00", note: "coffee" });
  await post({ categoryId: food._id, amount: 45000, date: "2026-10-05T12:00:00+07:00", note: "lunch" });
  await post({ categoryId: salary._id, amount: 500000, date: "2026-10-05T23:30:00+07:00", note: "bonus" });
  await post({ categoryId: food._id, amount: 20000, date: "2026-10-06T00:30:00+07:00", note: "coffee" });
  await post({ categoryId: food._id, amount: 10, currency: "USD", date: "2026-10-06T09:00:00+07:00", note: "abroad" });
});

describe("GET /api/transactions?days=true", () => {
  it("adds up each day in Vietnam time, newest first, without other currencies", async () => {
    expect(await daysOf("month=2026-10")).toEqual([
      { day: "2026-10-06", net: -20000, spent: 20000 },
      { day: "2026-10-05", net: 420000, spent: 80000 },
    ]);
  });

  it("says the whole sum of a day that is cut in two by the pages", async () => {
    // The page starts in the middle of the 5th
    expect(await daysOf("month=2026-10&limit=2&page=2")).toEqual([{ day: "2026-10-05", net: 420000, spent: 80000 }]);
  });

  it("follows the filters", async () => {
    expect(await daysOf("month=2026-10&q=coffee")).toEqual([
      { day: "2026-10-06", net: -20000, spent: 20000 },
      { day: "2026-10-05", net: -35000, spent: 35000 },
    ]);
    expect(await daysOf(`from=2026-10-05&to=2026-10-05&categoryId=${food._id}`)).toEqual([{ day: "2026-10-05", net: -80000, spent: 80000 }]);
  });

  it("is empty for a month without transactions, and is not there unless it is asked for", async () => {
    expect(await daysOf("month=2026-01")).toEqual([]);
    const res = await api().get("/api/transactions?month=2026-10").set(auth(user.token));
    expect(res.body.meta).not.toHaveProperty("days");
  });
});
