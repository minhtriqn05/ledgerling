import { beforeAll, describe, expect, it } from "vitest";
import { api, auth, findCategory, registerUser } from "../../../tests/helpers.js";

let owner; // { token, user }
let other; // a second user, to check that one user cannot see another's data

beforeAll(async () => {
  owner = await registerUser();
  other = await registerUser();
});

const names = (list) => list.map((c) => `${c.type}:${c.name}`).sort();

describe("default categories", () => {
  it("creates 9 expense, 6 income and 4 debt categories at sign-up, in English when no language is named", async () => {
    const res = await api().get("/api/categories").set(auth(owner.token));

    expect(res.status).toBe(200);
    expect(names(res.body.data)).toEqual(
      [
        "expense:Food",
        "expense:Clothing",
        "expense:Weddings & funerals",
        "expense:Health",
        "expense:Home",
        "expense:Entertainment",
        "expense:Self-improvement",
        "expense:Bank",
        "expense:Other",
        "income:Salary",
        "income:Bonus",
        "income:Gifts",
        "income:Interest",
        "income:Savings interest",
        "income:Other Income",
        "debt:Lend",
        "debt:Borrow",
        "debt:Collect debt",
        "debt:Repay debt",
      ].sort()
    );
    expect(res.body.data[0].userId).toBeUndefined();
  });

  it("names them in Vietnamese for an account made in Vietnamese", async () => {
    const vietnamese = await registerUser({ language: "vi" });
    const res = await api().get("/api/categories").set(auth(vietnamese.token));
    expect(names(res.body.data)).toEqual(
      [
        "expense:Ăn uống",
        "expense:Trang phục",
        "expense:Hiếu hỉ",
        "expense:Sức khoẻ",
        "expense:Nhà cửa",
        "expense:Hưởng thụ",
        "expense:Phát triển bản thân",
        "expense:Ngân hàng",
        "expense:Khác",
        "income:Lương",
        "income:Thưởng",
        "income:Được tặng",
        "income:Tiền lãi",
        "income:Lãi tiết kiệm",
        "income:Khác",
        "debt:Cho vay",
        "debt:Đi vay",
        "debt:Thu nợ",
        "debt:Trả nợ",
      ].sort()
    );
  });

  it("takes the language of the app (X-Language) when the body names none, and refuses an unknown one (400)", async () => {
    const email = `header-${Date.now()}@example.com`;
    const res = await api()
      .post("/api/auth/register")
      .set("X-Language", "vi")
      .send({ name: "Header", email, password: "secret123" });
    expect(res.status).toBe(201);
    const list = await api().get("/api/categories").set(auth(res.body.data.token));
    expect(list.body.data.map((c) => c.name)).toContain("Ăn uống");

    const unknown = await api()
      .post("/api/auth/register")
      .send({ name: "Unknown", email: `unknown-${Date.now()}@example.com`, password: "secret123", language: "xx" });
    expect(unknown.status).toBe(400);
    expect(unknown.body.code).toBe("VALIDATION_ERROR");
  });

  it("makes the four debt categories system categories, each with its debt kind", async () => {
    const res = await api().get("/api/categories").set(auth(owner.token));
    const debt = res.body.data.filter((c) => c.type === "debt").map((c) => [c.debtKind, c.name, c.system]);
    expect(debt.sort()).toEqual([
      ["borrow", "Borrow", true],
      ["collect", "Collect debt", true],
      ["lend", "Lend", true],
      ["repay", "Repay debt", true],
    ]);
    expect(res.body.data.filter((c) => c.type !== "debt").every((c) => c.system === false && c.debtKind === null)).toBe(true);
  });

  it("filters by type, the debt group included", async () => {
    const income = await api().get("/api/categories?type=income").set(auth(owner.token));
    expect(income.status).toBe(200);
    expect(income.body.data).toHaveLength(6);
    expect(income.body.data.every((c) => c.type === "income")).toBe(true);

    const debt = await api().get("/api/categories?type=debt").set(auth(owner.token));
    expect(debt.body.data).toHaveLength(4);
  });

  it("refuses an unknown type filter (400), and the hidden savings type", async () => {
    for (const type of ["gift", "saving"]) {
      const res = await api().get(`/api/categories?type=${type}`).set(auth(owner.token));
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("TYPE_INVALID");
    }
  });
});

describe("debt categories", () => {
  it("creates one that works as one of the four kinds", async () => {
    const res = await api()
      .post("/api/categories")
      .set(auth(owner.token))
      .send({ name: "Bank loan", type: "debt", debtKind: "borrow", color: "#4A9FE3", system: true });
    expect(res.status).toBe(201);
    // system is never read from the body
    expect(res.body.data).toMatchObject({ name: "Bank loan", type: "debt", debtKind: "borrow", system: false });
  });

  it("needs a debt kind, and only a debt category has one (400)", async () => {
    const send = (body) => api().post("/api/categories").set(auth(owner.token)).send({ color: "#4A9FE3", ...body });
    for (const body of [
      { name: "No kind", type: "debt" },
      { name: "Bad kind", type: "debt", debtKind: "gift" },
      { name: "Expense kind", type: "expense", debtKind: "lend" },
    ]) {
      const res = await send(body);
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("DEBT_KIND_INVALID");
    }
    // A savings category is made by the app only
    expect((await send({ name: "Savings 2", type: "saving" })).body.code).toBe("TYPE_INVALID");
  });

  it("renames a system category but never deletes it (409), and locks the kind (400)", async () => {
    const borrow = await findCategory(owner.token, "Borrow");
    const renamed = await api().patch(`/api/categories/${borrow._id}`).set(auth(owner.token)).send({ name: "Borrowed money" });
    expect(renamed.status).toBe(200);
    expect(renamed.body.data).toMatchObject({ name: "Borrowed money", system: true, debtKind: "borrow" });

    const kind = await api().patch(`/api/categories/${borrow._id}`).set(auth(owner.token)).send({ debtKind: "lend" });
    expect(kind.status).toBe(400);
    expect(kind.body.code).toBe("TYPE_LOCKED");

    const deleted = await api().delete(`/api/categories/${borrow._id}`).set(auth(owner.token));
    expect(deleted.status).toBe(409);
    expect(deleted.body.code).toBe("CATEGORY_LOCKED");
    expect((await api().get(`/api/categories/${borrow._id}`).set(auth(owner.token))).status).toBe(200);
  });

  it("deletes a debt category of the user's own that has no transactions", async () => {
    const created = await api()
      .post("/api/categories")
      .set(auth(owner.token))
      .send({ name: "Family loan", type: "debt", debtKind: "lend", color: "#F19A52" });
    const removed = await api().delete(`/api/categories/${created.body.data._id}`).set(auth(owner.token));
    expect(removed.status).toBe(200);
  });
});

describe("categories CRUD", () => {
  it("needs a token (401)", async () => {
    const res = await api().get("/api/categories");
    expect(res.status).toBe(401);
  });

  it("creates, reads, updates and deletes a category", async () => {
    const created = await api()
      .post("/api/categories")
      .set(auth(owner.token))
      .send({ name: " Coffee ", type: "expense", color: "#AA5500" });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ name: "Coffee", type: "expense", color: "#AA5500" });
    const id = created.body.data._id;

    const read = await api().get(`/api/categories/${id}`).set(auth(owner.token));
    expect(read.status).toBe(200);
    expect(read.body.data.name).toBe("Coffee");

    const updated = await api()
      .patch(`/api/categories/${id}`)
      .set(auth(owner.token))
      .send({ name: "Cafe", color: "#112233" });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ name: "Cafe", color: "#112233", type: "expense" });

    const removed = await api().delete(`/api/categories/${id}`).set(auth(owner.token));
    expect(removed.status).toBe(200);
    expect(removed.body.data._id).toBe(id);

    const gone = await api().get(`/api/categories/${id}`).set(auth(owner.token));
    expect(gone.status).toBe(404);
  });

  it("refuses a duplicate name of the same type (409), ignoring case", async () => {
    const res = await api()
      .post("/api/categories")
      .set(auth(owner.token))
      .send({ name: "food", type: "expense", color: "#123456" });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ success: false, message: "Category already exists", code: expect.any(String) });
  });

  it("allows the same name with the other type", async () => {
    const res = await api()
      .post("/api/categories")
      .set(auth(owner.token))
      .send({ name: "Food", type: "income", color: "#123456" });
    expect(res.status).toBe(201);
  });

  it("refuses renaming to a name that is already used (409)", async () => {
    const transport = await findCategory(owner.token, "Health");
    const res = await api()
      .patch(`/api/categories/${transport._id}`)
      .set(auth(owner.token))
      .send({ name: "Home" });
    expect(res.status).toBe(409);
  });

  it.each(["red", "#12345", "#GGGGGG", ""])("refuses an invalid color %j (400)", async (color) => {
    const res = await api()
      .post("/api/categories")
      .set(auth(owner.token))
      .send({ name: `Color ${color}`, type: "expense", color });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Color must be a hex code like #FF7043");
  });

  it("refuses changing the type (400)", async () => {
    const food = await findCategory(owner.token, "Food");
    const res = await api()
      .patch(`/api/categories/${food._id}`)
      .set(auth(owner.token))
      .send({ type: "income" });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Type cannot be changed");
  });

  it("ignores a userId sent in the body", async () => {
    const res = await api()
      .post("/api/categories")
      .set(auth(owner.token))
      .send({ name: "Sneaky", type: "expense", color: "#123456", userId: other.user._id });
    expect(res.status).toBe(201);

    const otherList = await api().get("/api/categories").set(auth(other.token));
    expect(otherList.body.data.some((c) => c.name === "Sneaky")).toBe(false);
  });

  it("answers 404 for a malformed id", async () => {
    const res = await api().get("/api/categories/123").set(auth(owner.token));
    expect(res.status).toBe(404);
  });
});

describe("another user's category", () => {
  it("is hidden behind a 404 for read, update and delete", async () => {
    const food = await findCategory(owner.token, "Food");
    const path = `/api/categories/${food._id}`;

    expect((await api().get(path).set(auth(other.token))).status).toBe(404);
    expect(
      (await api().patch(path).set(auth(other.token)).send({ name: "Mine now" })).status
    ).toBe(404);
    expect((await api().delete(path).set(auth(other.token))).status).toBe(404);

    // Still there for its owner
    expect((await api().get(path).set(auth(owner.token))).body.data.name).toBe("Food");
  });
});
