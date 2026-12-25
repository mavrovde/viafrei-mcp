import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach } from "vitest";

// What Stryker's own setup file does in its first run: a mutant reached while no test runs (a module or a test file
// loading, a describe, a beforeAll) is static. Only scripts/static-suite.mjs runs it (vitest.static.config.ts).
type Coverage = { readonly static: Record<string, number> };
const ns = ((globalThis as Record<string, unknown>)["__stryker__"] ??= {}) as { currentTestId?: string | undefined; mutantCoverage?: Coverage };
beforeEach(({ task }) => { ns.currentTestId = task.id; });
afterEach(() => { ns.currentTestId = undefined; });
afterAll(() => { writeFileSync(join(process.env["STATIC_SUITE_DIR"]!, `reached-${randomUUID()}.json`), JSON.stringify(Object.keys(ns.mutantCoverage?.static ?? {}))); });
