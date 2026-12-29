import { afterEach, describe, expect, it, vi } from "vitest";
import { SUITE_NOW } from "./suite-clock.js";

const sinceStart = () => Date.now() - Date.parse(SUITE_NOW);

describe("the suite's clock", () => {
  afterEach(() => { vi.useRealTimers(); });
  it("starts every file at the same moment, whatever the day, and goes on from there", async () => {
    const first = sinceStart();
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(600_000);
    await new Promise((r) => setTimeout(r, 15));
    expect(sinceStart()).toBeGreaterThan(first);
    expect(new Date().toISOString().slice(0, 10)).toBe(SUITE_NOW.slice(0, 10));
  });
  it("a test's own moment holds, and giving it back returns to the suite's clock", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-05-06T07:08:09Z"));
    expect(new Date().toISOString()).toBe("2027-05-06T07:08:09.000Z");
    vi.useRealTimers();
    expect(sinceStart()).toBeGreaterThanOrEqual(0);
    expect(sinceStart()).toBeLessThan(600_000);
  });
  it("only the present is moved: a date that is given stays that date", () => {
    expect(new Date("2026-11-19T10:23:00Z").getTime()).toBe(Date.UTC(2026, 10, 19, 10, 23));
    expect(new Date(2026, 0, 2).getMonth()).toBe(0);
    expect(new Date()).toBeInstanceOf(Date);
  });
});
