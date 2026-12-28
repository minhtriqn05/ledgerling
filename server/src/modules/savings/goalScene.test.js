import { beforeAll, describe, expect, it } from "vitest";
import Goal from "./Goal.ts";
import { GOAL_SCENES } from "./goalScenes.ts";
import { GOAL_SCENES as CLIENT_SCENES } from "../../../../client/src/utils/goalScenes.ts";
import { api, auth, registerUser } from "../../../tests/helpers.js";

const LAPTOP = { name: "New laptop", targetAmount: 1000000, color: "#4A9FE3" };

describe("the landscape of a goal", () => {
  let token;
  const post = (body) => api().post("/api/goals").set(auth(token)).send(body);
  const put = (id, body) => api().put(`/api/goals/${id}`).set(auth(token)).send(body);

  beforeAll(async () => {
    ({ token } = await registerUser());
  });

  it("is one of those the app has a picture of", () => {
    expect(GOAL_SCENES).toEqual(CLIENT_SCENES);
  });

  it("is kept, and is null for a goal nobody has chosen one for", async () => {
    expect((await post({ ...LAPTOP, scene: "tea" })).body.data.scene).toBe("tea");
    expect((await post(LAPTOP)).body.data.scene).toBeNull();
  });

  it("refuses a landscape that does not exist (400)", async () => {
    const res = await post({ ...LAPTOP, scene: "moon" });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("SCENE_INVALID");
  });

  it("stays when an older version of the app replaces the goal without naming it, and goes with null", async () => {
    const { _id } = (await post({ ...LAPTOP, scene: "bay" })).body.data;
    expect((await put(_id, { ...LAPTOP, name: "Laptop" })).body.data).toMatchObject({ name: "Laptop", scene: "bay" });
    expect((await put(_id, { ...LAPTOP, scene: "snow" })).body.data.scene).toBe("snow");
    expect((await put(_id, { ...LAPTOP, scene: null })).body.data.scene).toBeNull();
  });

  it("is null for a goal that was saved before there were any", async () => {
    const { _id } = (await post({ ...LAPTOP, scene: "bay" })).body.data;
    await Goal.collection.updateOne({ name: LAPTOP.name, scene: "bay" }, { $unset: { scene: "" } });
    expect((await api().get(`/api/goals/${_id}`).set(auth(token))).body.data.scene).toBeNull();
  });
});
