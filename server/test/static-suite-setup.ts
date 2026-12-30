import fs, { existsSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach } from "vitest";

// What Stryker's own setup file does in its first run: a mutant reached while no test runs (a module or a test file
// loading, a describe, a beforeAll) is static. Only scripts/static-suite.mjs runs it (vitest.static.config.ts).
type Coverage = { readonly static: Record<string, number> };
const ns = ((globalThis as Record<string, unknown>)["__stryker__"] ??= {}) as { currentTestId?: string | undefined; mutantCoverage?: Coverage };
beforeEach(({ task }) => { ns.currentTestId = task.id; });
afterEach(() => { ns.currentTestId = undefined; });
afterAll(() => { writeFileSync(join(process.env["STATIC_SUITE_DIR"]!, `reached-${randomUUID()}.json`), JSON.stringify(Object.keys(ns.mutantCoverage?.static ?? {}))); });

// Stryker writes the instrumented code over the sources; this run keeps it in memory. So that a test that reads a source
// is as red here, on the pull request, as in Stryker's first run at the release, a read of one gets the instrumented file.
const once = globalThis as { sourcesRedirected?: true };
if (once.sourcesRedirected === undefined) {
  once.sourcesRedirected = true;
  const server = join(import.meta.dirname, "..");
  const instrumented = (path: unknown): unknown => {
    if (typeof path !== "string" && !(path instanceof URL)) return path;
    const own = join(process.env["STATIC_SUITE_DIR"]!, "sources", relative(server, path instanceof URL ? fileURLToPath(path) : join(path)));
    return /\/src\/.+\.ts$/u.test(own) && existsSync(own) ? own : path;
  };
  const redirect = (holder: object, names: readonly string[]): void => {
    const f = holder as Record<string, (path: unknown, ...rest: unknown[]) => unknown>;
    for (const n of names) {
      const read = f[n]!;
      f[n] = (path, ...rest) => read(instrumented(path), ...rest);
    }
  };
  redirect(fs, ["readFileSync", "readFile", "createReadStream", "openSync", "open"]);
  redirect(fs.promises, ["readFile", "open"]);
  syncBuiltinESMExports();
}
