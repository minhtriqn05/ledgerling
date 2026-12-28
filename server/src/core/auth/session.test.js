import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import User from "../../modules/users/User.ts";
import { api, auth, registerUser } from "../../../tests/helpers.js";
import { todayInVietnam } from "../time/month.ts";

// A session lasts 90 days and starts again with every day the app is used

const DAY = 24 * 60 * 60;
const now = () => Math.floor(Date.now() / 1000);
const me = (token) => api().get("/api/auth/me").set(auth(token));
const lifeOf = (token) => {
  const { iat, exp } = jwt.decode(token);
  return exp - iat;
};
// A token as this server made it some days ago
const tokenFrom = (days, { user }, more = {}) =>
  jwt.sign({ sub: user._id, tv: 0, iat: now() - days * DAY, ...more }, process.env.JWT_SECRET, { expiresIn: 90 * DAY });

let user;
beforeAll(async () => {
  user = await registerUser();
});
afterEach(() => vi.unstubAllEnvs());

describe("a session", () => {
  it("lasts 90 days, whatever the settings of the server still say", async () => {
    vi.stubEnv("JWT_EXPIRES_IN", "7d");
    expect(lifeOf((await registerUser()).token)).toBe(90 * DAY);
  });

  it("goes on by itself: a token older than a day is exchanged on the way", async () => {
    expect((await me(user.token)).headers["x-new-token"]).toBeUndefined();

    const res = await me(tokenFrom(2, user));
    expect(res.status).toBe(200);
    const token = res.headers["x-new-token"];
    expect(lifeOf(token)).toBe(90 * DAY);
    expect(jwt.decode(token).iat).toBeGreaterThan(now() - 60);
    expect((await me(token)).status).toBe(200);
    // The app can read it, although the API has another address
    expect(res.headers["access-control-expose-headers"]).toContain("X-New-Token");
  });

  it("is over after 90 days without the app", async () => {
    const res = await me(tokenFrom(91, user));
    expect(res.status).toBe(401);
    expect(res.headers["x-new-token"]).toBeUndefined();
  });

  it("accepts a token from before, made for seven days", async () => {
    const old = jwt.sign({ sub: user.user._id, tv: 0, iat: now() - 3 * DAY }, process.env.JWT_SECRET, { expiresIn: "7d" });
    const res = await me(old);
    expect(res.status).toBe(200);
    expect(lifeOf(res.headers["x-new-token"])).toBe(90 * DAY);
  });

  it("does not go on after the password was changed on another device", async () => {
    const person = await registerUser();
    const other = tokenFrom(2, person);
    await api().patch("/api/users/me/password").set(auth(person.token)).send({ currentPassword: person.password, newPassword: "another-secret" }).expect(200);
    const res = await me(other);
    expect(res.status).toBe(401);
    expect(res.headers["x-new-token"]).toBeUndefined();
  });

  it("writes down the last day, once a day", async () => {
    const person = await registerUser();
    await me(person.token);
    expect((await User.findById(person.user._id).lean()).seenOn).toBe(todayInVietnam());
  });
});
