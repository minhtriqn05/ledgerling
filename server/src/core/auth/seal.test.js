import { afterEach, expect, it, vi } from "vitest";
import { seal, unseal } from "./seal.ts";

afterEach(() => vi.unstubAllEnvs());

it("gives the secret back, and shows nothing of it in between", () => {
  const sealed = seal("a private key", "test");
  expect(sealed).not.toContain("private");
  expect(seal("a private key", "test")).not.toBe(sealed);
  expect(unseal(sealed, "test")).toBe("a private key");
});

it("opens nothing with another JWT_SECRET, for another purpose, or after somebody changed it", () => {
  const sealed = seal("a private key", "test");
  expect(unseal(sealed, "something else")).toBeNull();
  expect(unseal(`${sealed.slice(0, -2)}xx`, "test")).toBeNull();
  expect(unseal("", "test")).toBeNull();
  vi.stubEnv("JWT_SECRET", "another one");
  expect(unseal(sealed, "test")).toBeNull();
});
