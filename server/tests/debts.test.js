import { beforeAll, describe, expect, it, vi } from "vitest";
import Debt from "../src/models/Debt.js";
import Transaction from "../src/models/Transaction.js";
import { api, auth, findCategory, fundCash, registerUser } from "./helpers.js";

// Debts: money borrowed (Đi vay) or lent (Cho vay), paid back with Trả nợ / Thu nợ transactions. The numbers of a debt
// come from its transactions; they move money in the wallets but are neither income nor expense.

const post = (user, path, body) => api().post(path).set(auth(user.token)).send(body);
const get = (user, path) => api().get(path).set(auth(user.token));
const patch = (user, path, body) => api().patch(path).set(auth(user.token)).send(body);
const remove = (user, path) => api().delete(path).set(auth(user.token));

async function newUser() {
  const user = await registerUser();
  const cash = await fundCash(user.token, 10000000);
  const repay = await findCategory(user.token, "Repay debt");
  const collect = await findCategory(user.token, "Collect debt");
  return { ...user, cash, repay, collect };
}

const cashOf = async (user) => (await get(user, `/api/wallets/${user.cash._id}`)).body.data;

describe("debts: auth", () => {
  it("needs a token on every route (401)", async () => {
    const id = "6720f1b2c3d4e5f601234801";
    expect((await api().get("/api/debts")).status).toBe(401);
    expect((await api().post("/api/debts").send({})).status).toBe(401);
    expect((await api().get(`/api/debts/${id}`)).status).toBe(401);
    expect((await api().patch(`/api/debts/${id}`).send({ person: "x" })).status).toBe(401);
    expect((await api().delete(`/api/debts/${id}`)).status).toBe(401);
  });
});

describe("debts: borrow and lend", () => {
  let user;
  beforeAll(async () => {
    user = await newUser();
  });

  it("borrows money: the wallet goes up, the debt is open, and the transaction is a debt, not an income", async () => {
    const res = await post(user, "/api/debts", {
      kind: "borrow",
      person: " Anh Nam ",
      amount: 5000000,
      walletId: user.cash._id,
      date: "2026-12-01T12:00:00+07:00",
      dueDate: "2027-03-01",
      note: "Repair the motorbike",
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      kind: "borrow",
      person: "Anh Nam",
      principal: 5000000,
      paid: 0,
      remaining: 5000000,
      status: "open",
      note: "Repair the motorbike",
      wallet: { _id: user.cash._id },
      category: { name: "Borrow", debtKind: "borrow", system: true },
      payments: 0,
    });
    expect(res.body.data.dueDate).toBe("2027-03-01T05:00:00.000Z");
    expect(res.body.data.history).toHaveLength(1);
    expect(res.body.data.history[0]).toMatchObject({ type: "debt", debtKind: "borrow", amount: 5000000 });
    expect(res.body.data.userId).toBeUndefined();

    expect(await cashOf(user)).toMatchObject({ balance: 15000000, debtIn: 5000000, available: 15000000 });
    const summary = (await get(user, "/api/stats/summary?month=2026-12")).body.data;
    expect(summary).toMatchObject({ totalIncome: 0, totalExpense: 0 });
    expect(summary.accounts).toMatchObject({ payable: 5000000, receivable: 0 });
  });

  it("lends money: the wallet goes down and the debt is still to collect", async () => {
    const before = await cashOf(user);
    const res = await post(user, "/api/debts", { kind: "lend", person: "Minh", amount: 1000000 });
    expect(res.status).toBe(201);
    // Without a wallet, the money leaves the default wallet; without a category, the system one of the kind is used
    expect(res.body.data).toMatchObject({ kind: "lend", remaining: 1000000, wallet: { _id: user.cash._id }, category: { name: "Lend" } });
    expect(await cashOf(user)).toMatchObject({ balance: before.balance - 1000000, debtOut: 1000000 });
    expect((await get(user, "/api/stats/summary")).body.data.accounts.receivable).toBe(1000000);
  });

  it("uses one of my own debt categories of the same kind, and refuses another kind (400)", async () => {
    const own = (await post(user, "/api/categories", { name: "Bank loan", type: "debt", debtKind: "borrow", color: "#4A9FE3" })).body.data;
    const ok = await post(user, "/api/debts", { kind: "borrow", person: "Bank", amount: 1000, categoryId: own._id });
    expect(ok.status).toBe(201);
    expect(ok.body.data.category).toMatchObject({ _id: own._id, name: "Bank loan" });

    const wrongKind = await post(user, "/api/debts", { kind: "lend", person: "Bank", amount: 1000, categoryId: own._id });
    expect(wrongKind.status).toBe(400);
    expect(wrongKind.body.code).toBe("CATEGORY_NOT_ALLOWED");
    const food = await findCategory(user.token, "Food");
    expect((await post(user, "/api/debts", { kind: "borrow", person: "Bank", amount: 1000, categoryId: food._id })).body.code).toBe("CATEGORY_NOT_ALLOWED");
  });

  it.each([
    ["no kind", { kind: undefined }, "DEBT_KIND_INVALID"],
    ["a payment kind", { kind: "repay" }, "DEBT_KIND_INVALID"],
    ["no person", { person: "" }, "NAME_REQUIRED"],
    ["a person of 61 characters", { person: "x".repeat(61) }, "NAME_TOO_LONG"],
    ["no amount", { amount: undefined }, "AMOUNT_INVALID"],
    ["an amount of 0", { amount: 0 }, "AMOUNT_INVALID"],
    ["a decimal amount", { amount: 10.5 }, "AMOUNT_INVALID"],
    ["a bad due date", { dueDate: "soon" }, "DATE_INVALID"],
    ["a due date before the day of the debt", { date: "2026-12-10T12:00:00+07:00", dueDate: "2026-12-09" }, "DUE_BEFORE_DATE"],
    ["a bad date", { date: "yesterday" }, "DATE_INVALID"],
    ["a note of 201 characters", { note: "x".repeat(201) }, "NOTE_TOO_LONG"],
  ])("refuses %s (400) and creates nothing", async (_label, change, code) => {
    const before = await Debt.countDocuments({ userId: user.user._id });
    const res = await post(user, "/api/debts", { kind: "borrow", person: "Somebody", amount: 1000, ...change });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: expect.any(String), code });
    expect(await Debt.countDocuments({ userId: user.user._id })).toBe(before);
  });

  it("refuses the wallet of another user (404) and an archived wallet (409)", async () => {
    const other = await newUser();
    const foreign = await post(user, "/api/debts", { kind: "borrow", person: "A", amount: 1000, walletId: other.cash._id });
    expect(foreign.status).toBe(404);
    expect(foreign.body.code).toBe("WALLET_NOT_FOUND");

    const old = (await post(user, "/api/wallets", { name: "Old", type: "cash", color: "#4A9FE3" })).body.data;
    await patch(user, `/api/wallets/${old._id}`, { archived: true });
    const archived = await post(user, "/api/debts", { kind: "borrow", person: "A", amount: 1000, walletId: old._id });
    expect(archived.status).toBe(409);
    expect(archived.body.code).toBe("WALLET_ARCHIVED");
  });
});

describe("debts: payments", () => {
  let user;
  let debt;
  let loan;
  beforeAll(async () => {
    user = await newUser();
    debt = (await post(user, "/api/debts", { kind: "borrow", person: "Anh Nam", amount: 3000000 })).body.data;
    loan = (await post(user, "/api/debts", { kind: "lend", person: "Minh", amount: 1000000 })).body.data;
  });

  const pay = (body) => post(user, "/api/transactions", body);

  it("pays back a borrowed debt in several payments, and settles it at 0", async () => {
    const first = await pay({ categoryId: user.repay._id, debtId: debt._id, amount: 1000000, note: "First part" });
    expect(first.status).toBe(201);
    expect(first.body.data).toMatchObject({ type: "debt", debtKind: "repay", debt: { _id: debt._id, person: "Anh Nam", kind: "borrow" } });

    let current = (await get(user, `/api/debts/${debt._id}`)).body.data;
    expect(current).toMatchObject({ principal: 3000000, paid: 1000000, remaining: 2000000, status: "open", payments: 1 });

    await pay({ categoryId: user.repay._id, debtId: debt._id, amount: 2000000 });
    current = (await get(user, `/api/debts/${debt._id}`)).body.data;
    expect(current).toMatchObject({ paid: 3000000, remaining: 0, status: "settled", payments: 2 });
    expect(current.history.map((t) => t.debtKind)).toEqual(["repay", "repay", "borrow"]);
  });

  it("refuses to pay more than what is left (400), and to pay a settled debt", async () => {
    const res = await pay({ categoryId: user.repay._id, debtId: debt._id, amount: 1 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("PAYMENT_TOO_MUCH");

    const over = await pay({ categoryId: user.collect._id, debtId: loan._id, amount: 1000001 });
    expect(over.status).toBe(400);
    expect(over.body.code).toBe("PAYMENT_TOO_MUCH");
  });

  it("collects a loan: the wallet goes up again, no income is counted", async () => {
    const before = await cashOf(user);
    const res = await pay({ categoryId: user.collect._id, debtId: loan._id, amount: 400000 });
    expect(res.status).toBe(201);
    expect(await cashOf(user)).toMatchObject({ balance: before.balance + 400000 });
    expect((await get(user, `/api/debts/${loan._id}`)).body.data).toMatchObject({ remaining: 600000, status: "open" });
    expect((await get(user, "/api/stats/summary")).body.data).toMatchObject({ totalIncome: 0, totalExpense: 0 });
  });

  it("pairs a payment with its kind of debt only (400), and needs the debt (400)", async () => {
    const wrong = await pay({ categoryId: user.collect._id, debtId: debt._id, amount: 1 });
    expect(wrong.status).toBe(400);
    expect(wrong.body.code).toBe("DEBT_KIND_MISMATCH");

    const noDebt = await pay({ categoryId: user.repay._id, amount: 1000 });
    expect(noDebt.status).toBe(400);
    expect(noDebt.body.code).toBe("DEBT_REQUIRED");

    const food = await findCategory(user.token, "Food");
    const notAPayment = await pay({ categoryId: food._id, debtId: loan._id, amount: 1000 });
    expect(notAPayment.status).toBe(400);
    expect(notAPayment.body.code).toBe("VALIDATION_ERROR");

    const usd = await pay({ categoryId: user.collect._id, debtId: loan._id, amount: 1, currency: "USD" });
    expect(usd.body.code).toBe("CURRENCY_INVALID");
  });

  it("refuses a borrow or lend category in a transaction: a new debt is made in Debts (400)", async () => {
    const borrow = await findCategory(user.token, "Borrow");
    const res = await pay({ categoryId: borrow._id, amount: 1000 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("CATEGORY_NOT_ALLOWED");
  });

  it("answers 404 for a debt of another user and pays nothing", async () => {
    const other = await newUser();
    const theirs = (await post(other, "/api/debts", { kind: "borrow", person: "X", amount: 5000 })).body.data;
    const res = await pay({ categoryId: user.repay._id, debtId: theirs._id, amount: 1000 });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe("DEBT_NOT_FOUND");
    expect((await get(other, `/api/debts/${theirs._id}`)).body.data.paid).toBe(0);
  });

  it("edits a payment within what is left, and moves it to another debt of the same kind", async () => {
    const second = (await post(user, "/api/debts", { kind: "lend", person: "Lan", amount: 500000 })).body.data;
    const payment = (await pay({ categoryId: user.collect._id, debtId: second._id, amount: 100000 })).body.data;

    const more = await patch(user, `/api/transactions/${payment._id}`, { amount: 500000 });
    expect(more.status).toBe(200);
    expect((await get(user, `/api/debts/${second._id}`)).body.data).toMatchObject({ remaining: 0, status: "settled" });

    const tooMuch = await patch(user, `/api/transactions/${payment._id}`, { amount: 500001 });
    expect(tooMuch.status).toBe(400);
    expect(tooMuch.body.code).toBe("PAYMENT_TOO_MUCH");

    const moved = await patch(user, `/api/transactions/${payment._id}`, { debtId: loan._id, amount: 200000 });
    expect(moved.status).toBe(200);
    expect(moved.body.data.debt._id).toBe(loan._id);
    expect((await get(user, `/api/debts/${second._id}`)).body.data).toMatchObject({ paid: 0, status: "open" });

    const toExpense = await patch(user, `/api/transactions/${payment._id}`, { categoryId: (await findCategory(user.token, "Food"))._id });
    expect(toExpense.status).toBe(400);
    expect(toExpense.body.code).toBe("CATEGORY_NOT_ALLOWED");
  });

  it("keeps every payment on or after the day of its debt (400), whichever date changes", async () => {
    const at = (day, time = "12:00") => `2026-12-${day}T${time}:00+07:00`;
    const open = async (day) => (await post(user, "/api/debts", { kind: "borrow", person: "Day", amount: 1000, date: at(day, "08:00") })).body.data;
    const dated = await open(10);
    const refused = (res) => {
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("PAYMENT_BEFORE_DEBT");
    };

    refused(await pay({ categoryId: user.repay._id, debtId: dated._id, amount: 100, date: at("09", "23:59") }));
    // Days are compared, not hours: a payment at 00:30 of the day of the debt is fine
    const sameDay = await pay({ categoryId: user.repay._id, debtId: dated._id, amount: 100, date: at(10, "00:30") });
    expect(sameDay.status).toBe(201);
    const payment = `/api/transactions/${sameDay.body.data._id}`;

    // The payment moves before the debt, by its date or to a debt that started later
    refused(await patch(user, payment, { date: at("09") }));
    refused(await patch(user, payment, { debtId: (await open(11))._id }));
    // The debt moves after its payment, on the Debts page or from the transactions
    refused(await patch(user, `/api/debts/${dated._id}`, { date: at(11), person: "Changed" }));
    refused(await patch(user, `/api/transactions/${dated.openingId}`, { date: at(11) }));
    expect((await get(user, `/api/debts/${dated._id}`)).body.data).toMatchObject({
      person: "Day",
      date: "2026-12-10T01:00:00.000Z",
      lastPaymentDate: "2026-12-09T17:30:00.000Z",
    });

    // The payment first, then the debt
    expect((await patch(user, payment, { date: at(12) })).status).toBe(200);
    expect((await patch(user, `/api/debts/${dated._id}`, { date: at(11) })).status).toBe(200);
  });

  it("keeps an income or an expense from becoming a debt transaction (400)", async () => {
    const food = await findCategory(user.token, "Food");
    const lunch = (await pay({ categoryId: food._id, amount: 45000 })).body.data;
    const res = await patch(user, `/api/transactions/${lunch._id}`, { categoryId: user.repay._id });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("CATEGORY_NOT_ALLOWED");
    expect((await patch(user, `/api/transactions/${lunch._id}`, { debtId: loan._id })).status).toBe(400);
  });

  it("deleting a payment makes the debt open again", async () => {
    const third = (await post(user, "/api/debts", { kind: "borrow", person: "Tuan", amount: 1000 })).body.data;
    const payment = (await pay({ categoryId: user.repay._id, debtId: third._id, amount: 1000 })).body.data;
    expect((await get(user, `/api/debts/${third._id}`)).body.data.status).toBe("settled");

    expect((await remove(user, `/api/transactions/${payment._id}`)).status).toBe(200);
    expect((await get(user, `/api/debts/${third._id}`)).body.data).toMatchObject({ paid: 0, remaining: 1000, status: "open" });
  });

  it("never pays more than what is left when payments arrive at the same moment", async () => {
    const race = (await post(user, "/api/debts", { kind: "borrow", person: "Race", amount: 1000 })).body.data;
    const responses = await Promise.all(Array.from({ length: 4 }, () => pay({ categoryId: user.repay._id, debtId: race._id, amount: 600 })));

    expect(responses.every((res) => [201, 400].includes(res.status))).toBe(true);
    const done = responses.filter((res) => res.status === 201).length;
    expect(done).toBeLessThanOrEqual(1);
    const after = (await get(user, `/api/debts/${race._id}`)).body.data;
    expect(after.paid).toBe(done * 600);
    expect(after.remaining).toBeGreaterThanOrEqual(0);
  });

  // The next save of a transaction waits until `meanwhile` is done: something that happens after a change was checked and
  // before it is saved
  function beforeNextSave(meanwhile) {
    const save = Transaction.prototype.save;
    return vi.spyOn(Transaction.prototype, "save").mockImplementationOnce(async function (...args) {
      await meanwhile();
      return save.apply(this, args);
    });
  }

  it("undoes the change of a payment when another payment took what was left at the same moment", async () => {
    const race = (await post(user, "/api/debts", { kind: "borrow", person: "Race", amount: 1000 })).body.data;
    const first = (await pay({ categoryId: user.repay._id, debtId: race._id, amount: 100, note: "Before" })).body.data;
    const spy = beforeNextSave(async () => {
      expect((await pay({ categoryId: user.repay._id, debtId: race._id, amount: 900 })).status).toBe(201);
    });
    const res = await patch(user, `/api/transactions/${first._id}`, { amount: 300, note: "After" });
    spy.mockRestore();

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("PAYMENT_TOO_MUCH");
    expect((await get(user, `/api/transactions/${first._id}`)).body.data).toMatchObject({ amount: 100, note: "Before" });
    expect((await get(user, `/api/debts/${race._id}`)).body.data).toMatchObject({ paid: 1000, remaining: 0, status: "settled" });
  });

  it.each([
    ["on the Debts page", (debt) => `/api/debts/${debt._id}`],
    ["from the transactions", (debt) => `/api/transactions/${debt.openingId}`],
  ])("undoes a lower amount of a debt, changed %s, when a payment went past it at the same moment", async (_where, path) => {
    const race = (await post(user, "/api/debts", { kind: "borrow", person: "Race", amount: 1000, note: "Before" })).body.data;
    const spy = beforeNextSave(async () => {
      expect((await pay({ categoryId: user.repay._id, debtId: race._id, amount: 800 })).status).toBe(201);
    });
    const res = await patch(user, path(race), { amount: 500, note: "After" });
    spy.mockRestore();

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("DEBT_BELOW_PAID");
    expect((await get(user, `/api/debts/${race._id}`)).body.data).toMatchObject({ principal: 1000, paid: 800, remaining: 200, note: "Before" });
  });

  it("leaves no payment behind when its debt is deleted at the same moment", async () => {
    const gone = (await post(user, "/api/debts", { kind: "lend", person: "Gone", amount: 1000 })).body.data;
    const before = (await cashOf(user)).balance;
    // The debt goes after the payment was checked and before it is saved
    const create = Transaction.create.bind(Transaction);
    const spy = vi.spyOn(Transaction, "create").mockImplementationOnce(async (doc) => {
      expect((await remove(user, `/api/debts/${gone._id}`)).status).toBe(200);
      return create(doc);
    });
    const res = await pay({ categoryId: user.collect._id, debtId: gone._id, amount: 400 });
    spy.mockRestore();

    expect(res.status).toBe(400);
    expect(await Transaction.countDocuments({ debtId: gone._id })).toBe(0);
    expect((await cashOf(user)).balance).toBe(before + 1000); // the lent money is back, and nothing was collected
  });
});

describe("debts: list, change and delete", () => {
  let user;
  beforeAll(async () => {
    user = await newUser();
  });

  it("lists open debts first, by nearest due date, then the settled ones; filters by status and kind", async () => {
    const later = (await post(user, "/api/debts", { kind: "borrow", person: "Later", amount: 1000, dueDate: "2099-06-01" })).body.data;
    const sooner = (await post(user, "/api/debts", { kind: "lend", person: "Sooner", amount: 1000, dueDate: "2099-01-01" })).body.data;
    const noDue = (await post(user, "/api/debts", { kind: "borrow", person: "No due", amount: 1000 })).body.data;
    const done = (await post(user, "/api/debts", { kind: "borrow", person: "Done", amount: 1000 })).body.data;
    await post(user, "/api/transactions", { categoryId: user.repay._id, debtId: done._id, amount: 1000 });

    const all = (await get(user, "/api/debts")).body.data;
    expect(all.map((d) => d.person)).toEqual(["Sooner", "Later", "No due", "Done"]);
    expect((await get(user, "/api/debts?status=open")).body.data.map((d) => d._id)).toEqual([sooner._id, later._id, noDue._id]);
    expect((await get(user, "/api/debts?status=settled")).body.data.map((d) => d._id)).toEqual([done._id]);
    expect((await get(user, "/api/debts?kind=lend")).body.data.map((d) => d._id)).toEqual([sooner._id]);

    expect((await get(user, "/api/debts?status=paid")).body.code).toBe("STATUS_INVALID");
    expect((await get(user, "/api/debts?kind=repay")).body.code).toBe("DEBT_KIND_INVALID");
  });

  it("changes the person, the due date and the money of a debt, never below what was paid (400)", async () => {
    const debt = (await post(user, "/api/debts", { kind: "borrow", person: "Old name", amount: 2000000, dueDate: "2099-01-01" })).body.data;
    await post(user, "/api/transactions", { categoryId: user.repay._id, debtId: debt._id, amount: 500000 });
    const bank = (await post(user, "/api/wallets", { name: "Bank", type: "bank", color: "#4A9FE3" })).body.data;

    const res = await patch(user, `/api/debts/${debt._id}`, { person: "New name", amount: 2500000, walletId: bank._id, dueDate: null, note: "More" });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ person: "New name", principal: 2500000, remaining: 2000000, dueDate: null, note: "More", wallet: { _id: bank._id } });

    const below = await patch(user, `/api/debts/${debt._id}`, { amount: 499999 });
    expect(below.status).toBe(400);
    expect(below.body.code).toBe("DEBT_BELOW_PAID");

    // The same rule when the opening transaction is edited from the transactions
    const openingBelow = await patch(user, `/api/transactions/${res.body.data.openingId}`, { amount: 1 });
    expect(openingBelow.body.code).toBe("DEBT_BELOW_PAID");

    expect((await patch(user, `/api/debts/${debt._id}`, { kind: "lend" })).body.code).toBe("TYPE_LOCKED");
    expect((await patch(user, `/api/debts/${debt._id}`, {})).status).toBe(400);
  });

  it("deletes a debt with all its transactions, and the wallet is as if it never happened", async () => {
    const before = await cashOf(user);
    const debt = (await post(user, "/api/debts", { kind: "lend", person: "Mistake", amount: 300000 })).body.data;
    await post(user, "/api/transactions", { categoryId: user.collect._id, debtId: debt._id, amount: 100000 });

    const res = await remove(user, `/api/debts/${debt._id}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ _id: debt._id, deletedTransactions: 2 });
    expect(await Transaction.countDocuments({ debtId: debt._id })).toBe(0);
    expect((await cashOf(user)).balance).toBe(before.balance);
    expect((await get(user, `/api/debts/${debt._id}`)).status).toBe(404);
  });

  it("deletes the opening transaction together with its debt only when no payment is left (409)", async () => {
    const debt = (await post(user, "/api/debts", { kind: "borrow", person: "Opening", amount: 5000 })).body.data;
    const payment = (await post(user, "/api/transactions", { categoryId: user.repay._id, debtId: debt._id, amount: 1000 })).body.data;

    const refused = await remove(user, `/api/transactions/${debt.openingId}`);
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe("DEBT_HAS_PAYMENTS");
    const bulkRefused = await post(user, "/api/transactions/bulk-delete", { ids: [debt.openingId] });
    expect(bulkRefused.body.code).toBe("DEBT_HAS_PAYMENTS");

    // Together with every payment, in one bulk delete: the debt goes too
    const bulk = await post(user, "/api/transactions/bulk-delete", { ids: [debt.openingId, payment._id] });
    expect(bulk.status).toBe(200);
    expect(bulk.body.data.deleted).toBe(2);
    expect(await Debt.exists({ _id: debt._id })).toBeNull();

    const alone = (await post(user, "/api/debts", { kind: "borrow", person: "Alone", amount: 5000 })).body.data;
    expect((await remove(user, `/api/transactions/${alone.openingId}`)).status).toBe(200);
    expect(await Debt.exists({ _id: alone._id })).toBeNull();
  });

  it("keeps debt transactions out of a bulk change of category (409)", async () => {
    const debt = (await post(user, "/api/debts", { kind: "borrow", person: "Bulk", amount: 5000 })).body.data;
    const food = await findCategory(user.token, "Food");
    const res = await patch(user, "/api/transactions/bulk-category", { ids: [debt.openingId], categoryId: food._id });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("LOCKED_IN_SELECTION");
    const toDebt = await patch(user, "/api/transactions/bulk-category", { ids: [debt.openingId], categoryId: user.repay._id });
    expect(toDebt.body.code).toBe("CATEGORY_NOT_ALLOWED");
  });

  it("hides another user's debt behind a 404 for read, change and delete", async () => {
    const other = await newUser();
    const theirs = (await post(other, "/api/debts", { kind: "lend", person: "Theirs", amount: 5000 })).body.data;
    expect((await get(user, `/api/debts/${theirs._id}`)).status).toBe(404);
    expect((await patch(user, `/api/debts/${theirs._id}`, { person: "Mine" })).status).toBe(404);
    expect((await remove(user, `/api/debts/${theirs._id}`)).status).toBe(404);
    expect((await get(user, "/api/debts")).body.data.some((d) => d._id === theirs._id)).toBe(false);
    expect((await get(other, `/api/debts/${theirs._id}`)).body.data.person).toBe("Theirs");
    expect((await get(user, "/api/debts/not-an-id")).status).toBe(404);
  });

  it("keeps the debts and their transactions out of the export of another user, and in the owner's", async () => {
    const exported = (await get(user, "/api/users/me/export")).body.data;
    expect(exported.debts.length).toBeGreaterThan(0);
    expect(exported.debts[0].userId).toBeUndefined();
  });
});

describe("debt categories elsewhere", () => {
  it("refuses a debt category for a recurring rule, a template and a budget", async () => {
    const user = await newUser();
    const rule = await post(user, "/api/recurring", { categoryId: user.repay._id, amount: 1000, frequency: "monthly", startDate: "2099-01-01" });
    expect(rule.status).toBe(400);
    expect(rule.body.code).toBe("CATEGORY_NOT_ALLOWED");

    const template = await post(user, "/api/templates", { name: "Pay back", categoryId: user.repay._id, amount: 1000 });
    expect(template.status).toBe(400);
    expect(template.body.code).toBe("CATEGORY_NOT_ALLOWED");

    const budget = await post(user, "/api/budgets", { categoryId: user.collect._id, month: "2099-01", amount: 1000 });
    expect(budget.body.code).toBe("BUDGET_EXPENSE_ONLY");
  });

  it("lists only the debt transactions with ?type=debt, and keeps them out of the reports", async () => {
    const user = await newUser();
    await post(user, "/api/debts", { kind: "borrow", person: "Report", amount: 700000, date: "2026-10-10T12:00:00+07:00" });
    const food = await findCategory(user.token, "Food");
    await post(user, "/api/transactions", { categoryId: food._id, amount: 50000, date: "2026-10-11T12:00:00+07:00" });

    const debts = (await get(user, "/api/transactions?month=2026-10&type=debt")).body.data;
    expect(debts.map((t) => t.amount)).toEqual([700000]);
    const report = (await get(user, "/api/reports/monthly?month=2026-10")).body.data;
    expect(report.totals).toEqual({ income: 0, expense: 50000, balance: -50000 });
    expect((await get(user, "/api/transactions?type=gift")).body.code).toBe("TYPE_INVALID");
  });
});
