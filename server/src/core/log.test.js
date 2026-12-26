import { describe, expect, it } from "vitest";
import mongoose from "mongoose";
import pino from "pino";
import { log } from "./log.ts";

// What the log writes of an error. The log of the host is read by more people than the database.
const written = (error) => log[pino.symbols.serializersSym].err(error);

describe("an error in the log", () => {
  it("is known by its kind, its code, its message and the first places in the code", () => {
    const error = Object.assign(new TypeError("fetch failed"), { code: "ECONNREFUSED" });
    expect(written(error)).toMatchObject({ type: "TypeError", code: "ECONNREFUSED", message: "fetch failed" });
    expect(written(error).frames.length).toBeLessThanOrEqual(12);
    expect(written(error).frames[0]).toContain("log.test.js");
  });

  it("never shows the name and the password of a database address", () => {
    const { message } = written(new Error("connect ECONNREFUSED mongodb+srv://minh:s3cret@cluster0.example.net/ledgerling"));
    expect(message).toBe("connect ECONNREFUSED mongodb+srv://…@cluster0.example.net/ledgerling");
  });

  it("never repeats what somebody typed: the message of a database error is left out", async () => {
    const Person = new mongoose.Schema({ age: Number });
    const error = await new (mongoose.connection.model("LogPerson", Person))({ age: "a private note" }).validate().catch((problem) => problem);
    expect(error.message).toContain("a private note");
    expect(JSON.stringify(written(error))).not.toContain("a private note");
  });

  it("is also there for something that is thrown and is no error", () => {
    expect(written("just a text")).toEqual({ type: "string" });
  });
});
