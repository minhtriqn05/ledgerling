import { describe, expect, it } from "vitest";
import { looseRegex } from "./regex.ts";

const finds = (words, text) => new RegExp(looseRegex(words), "iu").test(text);

describe("looseRegex", () => {
  it.each([
    ["ca phe", "Cà phê sáng"],
    ["Đà Lạt", "di da lat"],
    ["da lat", "ĐÀ LẠT"],
    ["muong", "Mương"],
    ["ca phe", "Cà phê".normalize("NFD")],
    ["(large", "Coffee (large)"],
  ])("%s finds %s", (words, text) => expect(finds(words, text)).toBe(true));

  it("does not find another word, and no pattern", () => {
    expect(finds("ca phe", "cà chua")).toBe(false);
    expect(finds("a.b", "aXb")).toBe(false);
  });
});
