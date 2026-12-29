import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SUITE_NOW, SUITE_START } from "./suite-clock.js";

const DAY = 86_400_000;
const sinceStart = () => Date.now() - SUITE_START;

describe("the suite's clock", () => {
  afterEach(() => { vi.useRealTimers(); });
  it("starts every file at the same moment, so many days later as the run is shifted, and goes on from there", async () => {
    expect(SUITE_START - Date.parse(SUITE_NOW)).toBe(Number(process.env["SHIFTED_CLOCK_DAYS"] ?? 0) * DAY);
    const first = sinceStart();
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(600_000);
    await new Promise((r) => setTimeout(r, 15));
    expect(sinceStart()).toBeGreaterThan(first);
    expect(Math.abs(new Date().getTime() - Date.now())).toBeLessThan(1_000);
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

describe("a planted test that reads the calendar", () => {
  const server = fileURLToPath(new URL("..", import.meta.url));
  const planted = ["--config", "test/planted/vitest.config.ts"];
  // Its own vitest: nothing of this one's environment, the shift of the run among it.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(?:VITEST|SHIFTED_CLOCK_DAYS|NODE_OPTIONS|TEST$)/u.test(k)));
  const run = (command: string, args: string[]) => {
    const r = spawnSync(command, args, { cwd: server, env: { ...env, NO_COLOR: "1" }, encoding: "utf8" });
    return { status: r.status, out: `${r.stdout}${r.stderr}` };
  };
  it("is green in the plain run and red in the shifted one, for the year it reads", () => {
    const plain = run("npx", ["--no-install", "vitest", "run", ...planted]);
    expect(plain.out).toMatch(/Tests +1 passed/u);
    expect(plain.status).toBe(0);
    const shifted = run(process.execPath, ["scripts/shifted-clock.mjs", "400", ...planted]);
    expect(shifted.out).toContain("expected 2028 to be 2026");
    expect(shifted.out).toMatch(/Tests +1 failed/u);
    expect(shifted.status).toBe(1);
  }, 60_000);
});
