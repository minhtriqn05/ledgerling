import { describe, expect, it } from "vitest";
import User from "../users/User.ts";
import { hashPassword } from "../../core/auth/passwords.ts";
import { api, auth, findCategory, registerUser } from "../../../tests/helpers.js";

describe("POST /api/auth/register", () => {
  it("creates an account (201) and returns a token without the password hash", async () => {
    const res = await api()
      .post("/api/auth/register")
      .send({ name: "  Minh Tri ", email: "  Tri@Example.COM ", password: "secret123" });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.data.token).toBe("string");
    expect(res.body.data.user).toMatchObject({ name: "Minh Tri", email: "tri@example.com" });
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.meta).toEqual({ unreadNotifications: 0, hasTransactions: false });
  });

  it("refuses an email that is already registered (409), whatever its case", async () => {
    const { email } = await registerUser();
    const res = await api()
      .post("/api/auth/register")
      .send({ name: "Someone", email: email.toUpperCase(), password: "secret123" });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ success: false, message: "Email is already registered", code: expect.any(String) });
  });

  it.each([
    [{ email: "a@example.com", password: "secret123" }, "Name is required"],
    [{ name: "A", email: "not-an-email", password: "secret123" }, "Email is invalid"],
    [{ name: "A", email: "a@example.com", password: "1234567" }, "Password must be at least 8 characters"],
  ])("refuses invalid input (400): %o", async (body, message) => {
    const res = await api().post("/api/auth/register").send(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message, code: expect.any(String) });
  });
});

describe("POST /api/auth/login", () => {
  it("logs in with the right password (200)", async () => {
    const { email, password } = await registerUser();
    const res = await api().post("/api/auth/login").send({ email, password });

    expect(res.status).toBe(200);
    expect(typeof res.body.data.token).toBe("string");
    expect(res.body.data.user.email).toBe(email);
  });

  it("says whether the account has a transaction", async () => {
    const { email, password, token } = await registerUser();
    const other = await registerUser();
    async function eatOut(person) {
      const food = await findCategory(person, "Food");
      await api().post("/api/transactions").set(auth(person)).send({ categoryId: food._id, amount: 50000 }).expect(201);
    }
    const logIn = async () => (await api().post("/api/auth/login").send({ email, password })).body.meta;

    await eatOut(other.token);
    expect(await logIn()).toEqual({ unreadNotifications: 0, hasTransactions: false });
    await eatOut(token);
    expect(await logIn()).toEqual({ unreadNotifications: 0, hasTransactions: true });
  });

  it("still lets an old account in whose password is shorter than a new one may be", async () => {
    await User.create({ name: "Old", email: "old@example.com", passwordHash: await hashPassword("123456") });
    const res = await api().post("/api/auth/login").send({ email: "old@example.com", password: "123456" });
    expect(res.status).toBe(200);
  });

  it("refuses a wrong password (401)", async () => {
    const { email } = await registerUser();
    const res = await api().post("/api/auth/login").send({ email, password: "wrong-password" });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: "Invalid email or password", code: expect.any(String) });
  });

  it("gives the same 401 for an unknown email", async () => {
    const res = await api()
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "secret123" });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Invalid email or password");
  });
});

describe("GET /api/auth/me", () => {
  it("returns the signed-in user with a valid token (200)", async () => {
    const { token, user } = await registerUser({ name: "Me Myself" });
    const res = await api().get("/api/auth/me").set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ _id: user._id, name: "Me Myself" });
    expect(res.body.data.passwordHash).toBeUndefined();
  });

  it("refuses a request without a token (401)", async () => {
    const res = await api().get("/api/auth/me");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, message: "Not authorized, token missing", code: expect.any(String) });
  });

  it("refuses an invalid token (401)", async () => {
    const res = await api().get("/api/auth/me").set(auth("not.a.real.token"));
    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Not authorized, invalid token");
  });
});

describe("GET /api/health", () => {
  it("answers 200 without a token, with the time this server started as its version", async () => {
    const res = await api().get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { version: expect.any(String) } });
    expect(Number.isNaN(Date.parse(res.body.data.version))).toBe(false);
  });

  it("gives the commit Render deployed as the version when Render names it", async () => {
    const previous = process.env.RENDER_GIT_COMMIT;
    process.env.RENDER_GIT_COMMIT = "1ca2479a1b2c3d4e5f60718293a4b5c6d7e8f901";
    try {
      const res = await api().get("/api/health");
      expect(res.body.data.version).toBe("1ca2479a1b2c3d4e5f60718293a4b5c6d7e8f901");
    } finally {
      if (previous === undefined) delete process.env.RENDER_GIT_COMMIT;
      else process.env.RENDER_GIT_COMMIT = previous;
    }
  });
});
