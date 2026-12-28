import { expect, it } from "vitest";
import { afterTheNight, atHour, hourOf } from "./night.ts";

const at = (time) => new Date(`2026-12-27T${time}:00+07:00`);

it("counts the hours of the day in Vietnam", () => {
  expect([hourOf(at("00:00")), hourOf(at("06:59")), hourOf(at("23:30"))]).toEqual([0, 6, 23]);
  expect(atHour("2026-12-27", 7)).toEqual(at("07:00"));
});

it("lets what comes between 22:00 and 7:00 wait until 7:00", () => {
  expect(afterTheNight(at("21:59"))).toEqual(at("21:59"));
  expect(afterTheNight(at("22:00"))).toEqual(new Date("2026-12-28T07:00:00+07:00"));
  expect(afterTheNight(at("03:00"))).toEqual(at("07:00"));
  expect(afterTheNight(at("07:00"))).toEqual(at("07:00"));
});
