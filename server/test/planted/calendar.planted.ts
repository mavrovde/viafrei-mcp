import { expect, it } from "vitest";

// Reads the calendar, as no test of the suite may: test/suite-clock.test.ts expects it red on a later day.
it("this year is 2026", () => {
  expect(new Date().getFullYear()).toBe(2026);
});
