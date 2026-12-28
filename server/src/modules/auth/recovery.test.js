import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../app.ts";
import { plainCode } from "../../core/auth/recoveryCode.ts";
import { seedDemo } from "../demo/demoSeed.ts";
import Notification from "../notifications/Notification.ts";
import User from "../users/User.ts";
import { api, auth, registerUser } from "../../../tests/helpers.js";
import { makeResetLink } from "./recoveryService.ts";
import ResetLink from "./ResetLink.ts";

// A forgotten password: with the code that was shown once, or with a link from an admin

// An unknown email must take as long as a known one (loginTiming.test.js says why)
const counter = vi.hoisted(() => ({ compares: 0 }));
vi.mock("bcryptjs", async (importOriginal) => {
  const bcrypt = (await importOriginal()).default;
  const compare = (...args) => {
    counter.compares += 1;
    return bcrypt.compare(...args);
  };
  return { default: { ...bcrypt, compare } };
});

const CODE = /^([2-9A-HJKMNP-Z]{4}-){3}[2-9A-HJKMNP-Z]{4}$/;
const NEW = "another-secret";
const reset = (email, code, newPassword = NEW) => api().post("/api/auth/reset-password").send({ email, code, newPassword });
const useLink = (token, newPassword = NEW) => api().post("/api/auth/reset-with-link").send({ token, newPassword });
const login = (email, password) => api().post("/api/auth/login").send({ email, password });
const me = (token) => api().get("/api/auth/me").set(auth(token));
const renew = (user, password = user.password) => api().post("/api/users/me/recovery-code").set(auth(user.token)).send({ password });

let user;
beforeEach(async () => {
  user = await registerUser();
});

describe("the recovery code", () => {
  it("comes once, with the new account, and only its hash is kept", async () => {
    expect(user.recoveryCode).toMatch(CODE);
    const { recoveryHash } = await User.findById(user.user._id).lean();
    expect(recoveryHash).toMatch(/^\$2[aby]\$/);

    const again = await login(user.email, user.password);
    expect(again.body.data.recoveryCode).toBeUndefined();
    expect(again.body.data.user.hasRecoveryCode).toBe(true);
  });

  it("sets a new password, signs in, and logs out every other device", async () => {
    const res = await reset(user.email, user.recoveryCode);
    expect(res.status).toBe(200);
    expect(res.body.data.user._id).toBe(user.user._id);
    expect(res.body.meta).toEqual({ unreadNotifications: 0, hasTransactions: false });

    expect((await me(res.body.data.token)).status).toBe(200);
    expect((await me(user.token)).status).toBe(401);
    expect((await login(user.email, user.password)).status).toBe(401);
    expect((await login(user.email, NEW)).status).toBe(200);
  });

  it("works once: the answer holds the next one", async () => {
    const { recoveryCode: next } = (await reset(user.email, user.recoveryCode)).body.data;
    expect(next).toMatch(CODE);
    expect(next).not.toBe(user.recoveryCode);
    expect((await reset(user.email, user.recoveryCode, "third-secret")).body.code).toBe("RECOVERY_FAILED");
    expect((await reset(user.email, next, "third-secret")).status).toBe(200);
  });

  it("is used by one of two requests that arrive together", async () => {
    const answers = await Promise.all([reset(user.email, user.recoveryCode, "first-secret"), reset(user.email, user.recoveryCode, "second-secret")]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 400]);
  });

  it.each([
    ["in small letters", (code) => code.toLowerCase()],
    ["without dashes", (code) => plainCode(code)],
    ["with spaces", (code) => ` ${code.replaceAll("-", " ")} `],
  ])("can be typed %s", async (_how, typed) => {
    expect((await reset(user.email.toUpperCase(), typed(user.recoveryCode))).status).toBe(200);
  });

  it("answers the same to a wrong code, an unknown email and an account without a code, with the same work", async () => {
    const old = await registerUser();
    await User.updateOne({ _id: old.user._id }, { $unset: { recoveryHash: "" } });
    counter.compares = 0;
    const answers = [];
    for (const [email, code] of [[user.email, "2222-2222-2222-2222"], ["nobody-here@example.com", user.recoveryCode], [old.email, old.recoveryCode], [user.email, ""]]) {
      answers.push(await reset(email, code));
      expect(counter.compares).toBe(answers.length);
    }
    for (const res of answers) {
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ success: false, message: "The email or the recovery code is wrong", code: "RECOVERY_FAILED" });
    }
    expect((await login(user.email, user.password)).status).toBe(200);
  });

  it("does not take a password that is too short, and stays as it was", async () => {
    expect((await reset(user.email, user.recoveryCode, "short")).body.code).toBe("PASSWORD_TOO_SHORT");
    expect((await reset(user.email, user.recoveryCode)).status).toBe(200);
  });

  it("does not open a disabled account", async () => {
    await User.updateOne({ _id: user.user._id }, { status: "disabled" });
    expect((await reset(user.email, user.recoveryCode)).body.code).toBe("ACCOUNT_DISABLED");
  });

  it("is made again in Settings with the password, and the one before stops working", async () => {
    expect((await renew(user, "not-it")).body.code).toBe("WRONG_PASSWORD");
    const { recoveryCode } = (await renew(user)).body.data;
    expect(recoveryCode).toMatch(CODE);
    expect((await reset(user.email, user.recoveryCode)).status).toBe(400);
    expect((await reset(user.email, recoveryCode)).status).toBe(200);
  });

  it("needs somebody who is signed in, and nobody can make one for the demo account", async () => {
    expect((await api().post("/api/users/me/recovery-code").send({ password: "x" })).status).toBe(401);
    await seedDemo({ password: "demo-secret" });
    const demo = (await api().post("/api/auth/demo")).body.data;
    expect((await renew({ token: demo.token, password: "demo-secret" })).body.code).toBe("DEMO_READ_ONLY");
    expect((await User.findById(demo.user._id).lean()).recoveryHash).toBeUndefined();
  });
});

describe("wrong codes are counted", () => {
  const FROM = "203.0.113.";
  const attempt = (app, email, code, ip) => request(app).post("/api/auth/reset-password").set("CF-Connecting-IP", ip).send({ email, code, newPassword: NEW });

  it("five from one address in 15 minutes, for whatever email", async () => {
    const app = createApp({ rateLimit: true });
    for (let i = 0; i < 5; i += 1) expect((await attempt(app, `nobody${i}@example.com`, "x", `${FROM}1`)).status).toBe(400);
    const res = await attempt(app, user.email, user.recoveryCode, `${FROM}1`);
    expect(res.status).toBe(429);
    expect(res.body.code).toBe("RATE_LIMITED");
    expect((await attempt(app, user.email, user.recoveryCode, `${FROM}2`)).status).toBe(200);
  });

  it("five for one email, from wherever they come", async () => {
    const app = createApp({ rateLimit: true });
    for (let i = 0; i < 5; i += 1) expect((await attempt(app, i % 2 ? user.email : user.email.toUpperCase(), "x", `${FROM}${10 + i}`)).status).toBe(400);
    expect((await attempt(app, user.email, user.recoveryCode, `${FROM}20`)).status).toBe(429);
  });
});

describe("the link of an admin", () => {
  const linkFor = async (person) => (await makeResetLink(person.user._id)).token;

  it("sets a new password once, and the owner of the account reads about it", async () => {
    const token = await linkFor(user);
    expect(JSON.stringify(await ResetLink.find().lean())).not.toContain(token);

    const res = await useLink(token);
    expect(res.status).toBe(200);
    expect(res.body.data.recoveryCode).toMatch(CODE);
    expect(res.body.meta.unreadNotifications).toBe(1);
    expect((await me(res.body.data.token)).status).toBe(200);
    expect((await me(user.token)).status).toBe(401);
    expect(await Notification.countDocuments({ userId: user.user._id, type: "password_reset" })).toBe(1);

    expect((await useLink(token, "third-secret")).body).toMatchObject({ success: false, code: "RESET_LINK_INVALID" });
    expect((await login(user.email, NEW)).status).toBe(200);
  });

  it("is over after 30 minutes, and a new one takes the place of the one before", async () => {
    const first = await linkFor(user);
    const second = await linkFor(user);
    expect((await useLink(first)).body.code).toBe("RESET_LINK_INVALID");

    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 31 * 60 * 1000 });
    try {
      expect((await useLink(second)).body.code).toBe("RESET_LINK_INVALID");
    } finally {
      vi.useRealTimers();
    }
    expect((await login(user.email, user.password)).status).toBe(200);
  });

  it.each(["", "made-up", null, { $gt: "" }])("is not guessed with %j", async (token) => {
    await linkFor(user);
    expect((await useLink(token)).status).toBe(400);
    expect((await login(user.email, user.password)).status).toBe(200);
  });
});
