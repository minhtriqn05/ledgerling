import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { api, auth, findCategory, registerUser } from "../../../tests/helpers.js";
import { API } from "../../api.ts";
import { seedDemo } from "../demo/demoSeed.ts";
import ResetLink from "../auth/ResetLink.ts";
import User from "../users/User.ts";

// What an admin can do with the account of somebody else, and what no admin can: anything to the owner of the site

const NOBODY = "000000000000000000000000";
const login = (email, password) => api().post("/api/auth/login").send({ email, password });
const me = (token) => api().get("/api/auth/me").set(auth(token));
const as = (admin) => {
  const send = (method, path, body = {}) => api()[method](`/api/admin${path}`).set(auth(admin.token)).send(body);
  const { password } = admin;
  return {
    status: (id, status) => send("patch", `/users/${id}/status`, { status }),
    logout: (id) => send("post", `/users/${id}/logout`),
    link: (id, body = { password }) => send("post", `/users/${id}/reset-link`, body),
    role: (id, role, body = { password }) => send("patch", `/users/${id}/role`, { role, ...body }),
    remove: (id, body = { password }) => send("delete", `/users/${id}`, body),
    log: async () => (await api().get("/api/admin/log").set(auth(admin.token))).body.data,
    send,
  };
};

// npm run make-admin makes an owner; an owner makes the others
async function registerOwner() {
  const owner = await registerUser({ name: "The Owner" });
  await User.updateOne({ _id: owner.user._id }, { $set: { role: "admin" }, $unset: { adminBy: "" } });
  return owner;
}
async function registerAdmin() {
  const admin = await registerUser({ name: "An Admin" });
  expect((await as(owner).role(admin.user._id, "admin")).status).toBe(200);
  return admin;
}

let owner;
let admin;
let user;
let demo;
beforeAll(async () => {
  owner = await registerOwner();
  admin = await registerAdmin();
  await seedDemo({ password: "demo-secret" });
  demo = (await api().post("/api/auth/demo")).body.data;
});
beforeEach(async () => {
  user = await registerUser({ name: "Thu Mai" });
});

describe("who may ask", () => {
  const routes = API.find(({ path }) => path === "/admin").routes.map(({ method, path }) => [method, path.replace(":id", NOBODY)]);

  it.each(routes)("%s /admin%s refuses a user, the demo account and a stranger", async (method, path) => {
    for (const { token } of [user, demo]) expect((await as({ token }).send(method, path)).body.code).toBe("FORBIDDEN");
    expect((await api()[method](`/api/admin${path}`)).status).toBe(401);
  });
});

describe("the owner", () => {
  it("is untouchable for every other admin, and for itself", async () => {
    const before = await User.findById(owner.user._id).lean();
    const { status, logout, link, role, remove } = as(admin);
    const id = owner.user._id;
    expect((await status(id, "disabled")).body.code).toBe("CANNOT_DISABLE_ADMIN");
    expect((await logout(id)).body.code).toBe("ADMIN_PROTECTED");
    expect((await link(id)).body.code).toBe("ADMIN_PROTECTED");
    expect((await remove(id)).body.code).toBe("ADMIN_PROTECTED");
    expect((await role(id, "user")).body.code).toBe("OWNER_ONLY");

    const own = as(owner);
    expect((await own.status(id, "disabled")).body.code).toBe("CANNOT_DISABLE_SELF");
    for (const res of [await own.logout(id), await own.link(id), await own.role(id, "user"), await own.remove(id)]) expect(res.body.code).toBe("CANNOT_CHANGE_SELF");
    expect(await User.findById(id).lean()).toEqual(before);
  });

  it("is also safe from a second owner", async () => {
    const second = await registerOwner();
    const { status, logout, link, role, remove } = as(second);
    const id = owner.user._id;
    for (const res of [await status(id, "disabled"), await logout(id), await link(id), await role(id, "user"), await remove(id)]) expect(res.status).toBe(403);
    expect((await me(owner.token)).body.data.role).toBe("admin");
  });

  it("gives the role and takes it, which applies to the very next request", async () => {
    const { role } = as(owner);
    const given = await role(user.user._id, "admin");
    expect(given.body.data).toMatchObject({ role: "admin", isOwner: false });
    expect((await as(user).send("get", "/users")).status).toBe(200);

    expect((await role(user.user._id, "user")).body.data).toMatchObject({ role: "user", isOwner: false });
    expect((await as(user).send("get", "/users")).status).toBe(403);
    expect((await User.findById(user.user._id).lean()).adminBy).toBeUndefined();
  });

  it("is the only one who can: another admin can neither give the role nor touch another admin", async () => {
    const colleague = await registerAdmin();
    const { status, logout, link, role, remove } = as(admin);
    expect((await role(user.user._id, "admin")).body.code).toBe("OWNER_ONLY");
    const id = colleague.user._id;
    for (const res of [await status(id, "disabled"), await logout(id), await link(id), await role(id, "user"), await remove(id)]) expect(res.status).toBe(403);
    expect((await me(colleague.token)).status).toBe(200);
    // The owner can
    expect((await as(owner).status(id, "disabled")).status).toBe(200);
    expect((await me(colleague.token)).status).toBe(401);
  });

  it("is shown as such in the list", async () => {
    const list = (await as(admin).send("get", "/users?limit=50")).body.data;
    expect(list.find(({ _id }) => _id === owner.user._id)).toMatchObject({ role: "admin", isOwner: true });
    expect(list.find(({ _id }) => _id === admin.user._id)).toMatchObject({ role: "admin", isOwner: false });
  });
});

describe("what needs the password of the admin", () => {
  it("does nothing without it, or with a wrong one", async () => {
    const { link, role, remove } = as(owner);
    const id = user.user._id;
    for (const [body, code] of [[{}, "PASSWORD_REQUIRED"], [{ password: "not-it" }, "WRONG_PASSWORD"], [{ password: user.password + "x" }, "WRONG_PASSWORD"]]) {
      for (const res of [await link(id, body), await role(id, "admin", body), await remove(id, body)]) {
        expect(res.status).toBe(400);
        expect(res.body.code).toBe(code);
      }
    }
    expect((await me(user.token)).body.data.role).toBe("user");
    expect(await ResetLink.countDocuments({ userId: id })).toBe(0);
  });
});

describe("a link for a new password", () => {
  it("lets the user in with a password only the user knows", async () => {
    const res = await as(admin).link(user.user._id);
    expect(res.status).toBe(200);
    const { token, expiresAt } = res.body.data;
    const minutes = (new Date(expiresAt) - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(29);
    expect(minutes).toBeLessThanOrEqual(30);
    // Making it changes nothing yet
    expect((await me(user.token)).status).toBe(200);

    const used = await api().post("/api/auth/reset-with-link").send({ token, newPassword: "another-secret" });
    expect(used.status).toBe(200);
    expect((await me(user.token)).status).toBe(401);
    expect((await login(user.email, "another-secret")).status).toBe(200);
  });
});

describe("log somebody out", () => {
  it("ends every session of the user, and the password stays", async () => {
    const phone = (await login(user.email, user.password)).body.data.token;
    expect((await as(admin).logout(user.user._id)).status).toBe(200);
    for (const token of [user.token, phone]) expect((await me(token)).status).toBe(401);
    expect((await login(user.email, user.password)).status).toBe(200);
  });
});

describe("delete an account", () => {
  it("leaves nothing of it in any collection, and nothing of anybody else is gone", async () => {
    const keeper = await registerUser();
    for (const { token } of [user, keeper]) {
      const food = await findCategory(token, "Food");
      await api().post("/api/transactions").set(auth(token)).send({ categoryId: food._id, amount: 45000 }).expect(201);
    }
    await as(admin).link(user.user._id);

    const id = user.user._id;
    const res = await as(admin).remove(id);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ deleted: true });
    for (const model of Object.values(mongoose.models)) {
      if (model.schema.path("userId")) expect(await model.countDocuments({ userId: id }), model.modelName).toBe(0);
    }
    expect(await User.countDocuments({ _id: id })).toBe(0);
    expect((await me(user.token)).status).toBe(401);
    expect((await as(admin).remove(id)).body.code).toBe("USER_NOT_FOUND");
    expect((await api().get("/api/transactions").set(auth(keeper.token))).body.data).toHaveLength(1);
  });
});

describe("the demo account", () => {
  it("can only be looked at", async () => {
    const { status, logout, link, role, remove } = as(owner);
    const id = demo.user._id;
    for (const res of [await status(id, "disabled"), await logout(id), await link(id), await role(id, "admin"), await remove(id)]) expect(res.body.code).toBe("DEMO_READ_ONLY");
    expect((await me(demo.token)).status).toBe(200);
  });
});

describe("an account that is not there", () => {
  it.each([NOBODY, "not-an-id"])("answers 404 for %s", async (id) => {
    const { status, logout, link, role, remove } = as(owner);
    for (const res of [await status(id, "disabled"), await logout(id), await link(id), await role(id, "admin"), await remove(id)]) {
      expect(res.status).toBe(404);
      expect(res.body.code).toBe("USER_NOT_FOUND");
    }
  });
});

describe("the log", () => {
  it("says who did what to whom, the newest first, and keeps the name of somebody who is gone", async () => {
    const { status, logout, link, remove, log } = as(admin);
    const id = user.user._id;
    await status(id, "disabled");
    await status(id, "disabled"); // nothing changes, so nothing is written
    await status(id, "active");
    await logout(id);
    await link(id);
    await remove(id);
    const entries = (await log()).slice(0, 5);
    expect(entries.map(({ action }) => action)).toEqual(["deleted", "linkMade", "signedOut", "enabled", "disabled"]);
    for (const entry of entries) expect(entry).toEqual({ _id: expect.any(String), admin: "An Admin", person: "Thu Mai", action: entry.action, createdAt: expect.any(String) });
  });

  it("does not hold what was refused", async () => {
    const before = await as(owner).log();
    await as(admin).remove(owner.user._id);
    await as(admin).link(user.user._id, { password: "not-it" });
    expect(await as(owner).log()).toEqual(before);
  });

  it("has no route that changes or deletes it", () => {
    const routes = API.flatMap(({ path, routes: own }) => own.map((route) => `${route.method} ${path}${route.path}`)).filter((route) => route.includes("/log") && !route.includes("/login") && !route.includes("/logout"));
    expect(routes).toEqual(["get /admin/log"]);
  });
});
