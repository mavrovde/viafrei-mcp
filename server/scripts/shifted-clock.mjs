#!/usr/bin/env node
// The unit tests as if on a later day: `node scripts/shifted-clock.mjs 400 [vitest arguments]`. Every process of the run
// starts with its clock so many days ahead, so a test that reads the calendar fails here and not on New Year's Day.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const [days = "", ...args] = process.argv.slice(2);
if (!/^\d{1,4}$/u.test(days) || Number(days) === 0) {
  console.error("usage: node scripts/shifted-clock.mjs DAYS [vitest arguments]");
  process.exit(2);
}
const { status } = spawnSync("npx", ["--no-install", "vitest", "run", ...args], {
  cwd: join(here, ".."), stdio: "inherit",
  env: { ...process.env, SHIFTED_CLOCK_DAYS: days, NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --import=${pathToFileURL(join(here, "shifted-date.mjs")).href}`.trim() },
});
process.exit(status ?? 1);
