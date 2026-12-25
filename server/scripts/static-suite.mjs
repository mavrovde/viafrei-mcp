#!/usr/bin/env node
// The static mutants a whole run of the suite has, counted as Stryker counts them: every mutant reached while no test
// runs. static-mutants.mjs loads the sources only and does not see what a test file calls outside a test. On
// 2026-12-25 one `Object.keys(EVENT_NAMES())` at the top of a test file made 409 mutants static, and the gather of the
// 2.18.1 release was the first to say so. This runs the suite once on instrumented sources, on every pull request, and
// holds each file to the gather's own bound (STATIC_MAX, STATIC_CEILING in mutation.mjs).
//
//   node scripts/static-suite.mjs   prints `<count> <file>` per file; exit 1 when one is over, 2 when nothing was counted
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { overStaticBound } from "./static-mutants.mjs";

const server = fileURLToPath(new URL("..", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "static-suite-"));
try {
  const run = spawnSync(process.execPath, [join(server, "node_modules/vitest/vitest.mjs"), "run", "--config", "vitest.static.config.ts", "--reporter=dot"], {
    cwd: server, encoding: "utf8", maxBuffer: 64 << 20, env: { ...process.env, STATIC_SUITE_DIR: dir },
  });
  if (run.status !== 0) {
    console.error(`${run.stdout.slice(-4000)}\n${run.stderr.slice(-2000)}\nthe suite is not green on the instrumented sources: nothing counted`);
    process.exitCode = 2;
  } else {
    const reached = new Set(readdirSync(dir).filter((f) => f.startsWith("reached-")).flatMap((f) => JSON.parse(readFileSync(join(dir, f), "utf8"))));
    const found = JSON.parse(readFileSync(join(dir, "mutants.json"), "utf8")).filter((m) => reached.has(m.id));
    const counts = new Map();
    for (const m of found) counts.set(m.file, (counts.get(m.file) ?? 0) + 1);
    for (const [f, n] of [...counts].sort((a, b) => b[1] - a[1])) console.log(`${n} ${f}`);
    const over = overStaticBound(counts);
    if (over.length > 0) {
      console.error(`over the bound of static mutants: ${over.join("; ")}. Build a module's table in a function, and call it inside a test: at the top of a test file, in a describe or in a beforeAll it runs outside one.`);
      for (const f of over.map((o) => o.split(" ")[0])) console.error(`  ${f}: lines ${[...new Set(found.filter((m) => m.file === f).map((m) => m.line))].slice(0, 12).join(", ")}`);
    }
    process.exitCode = counts.size === 0 ? 2 : over.length > 0 ? 1 : 0;
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
