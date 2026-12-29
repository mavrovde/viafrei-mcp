#!/usr/bin/env node
// The unit tests as if on a later day: `node scripts/shifted-clock.mjs 400 [vitest arguments]`. The suite's clock
// (test/suite-clock.ts) starts every test file so many days after its fixed moment, so a test that holds only on that
// day or in that year fails here and not on New Year's Day. test/suite-clock.test.ts proves it with a planted one.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const [days = "", ...args] = process.argv.slice(2);
if (!/^\d{1,4}$/u.test(days) || Number(days) === 0) {
  console.error("usage: node scripts/shifted-clock.mjs DAYS [vitest arguments]");
  process.exit(2);
}
const { status } = spawnSync("npx", ["--no-install", "vitest", "run", ...args], {
  cwd: fileURLToPath(new URL("..", import.meta.url)), stdio: "inherit", env: { ...process.env, SHIFTED_CLOCK_DAYS: days },
});
process.exit(status ?? 1);
