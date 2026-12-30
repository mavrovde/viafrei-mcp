import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Instrumenter } from "@stryker-mutator/instrumenter";
import { defineConfig } from "vitest/config";
import { inScope } from "./scripts/mutation-files.mjs";
import stryker from "./vitest.stryker.config";

// The suite as Stryker's first run has it (vitest.stryker.config.ts), its sources instrumented in memory and not in
// place: scripts/static-suite.mjs runs it and reads which mutants were reached outside a test. STATIC_SUITE_DIR is
// where it leaves the mutants and test/static-suite-setup.ts what was reached.
const quiet = { isDebugEnabled: () => false, isTraceEnabled: () => false, isInfoEnabled: () => false, debug() {}, trace() {}, info() {}, warn() {}, error() {}, fatal() {} };
const dir = process.env["STATIC_SUITE_DIR"];
if (dir === undefined) throw new Error("STATIC_SUITE_DIR is not set: run scripts/static-suite.mjs");
const root = import.meta.dirname;
const input = inScope(root).map((name: string) => ({ name, mutate: true, content: readFileSync(join(root, name), "utf8") }));
const { files, mutants } = await new Instrumenter(quiet as never).instrument(input, { plugins: null, excludedMutations: [], ignorers: [] });
const instrumented = new Map(files.map((f) => [join(root, f.name), f.content]));
mkdirSync(dir, { recursive: true });
// The same code as files: static-suite-setup.ts hands them to a test that reads a source, as the disk does in Stryker's run.
for (const f of files) {
  mkdirSync(dirname(join(dir, "sources", f.name)), { recursive: true });
  writeFileSync(join(dir, "sources", f.name), f.content);
}
writeFileSync(join(dir, "mutants.json"), JSON.stringify(mutants.map((m) => ({ id: m.id, file: m.fileName, line: m.location.start.line, mutator: m.mutatorName }))));

export default defineConfig({
  ...stryker,
  plugins: [{ name: "instrumented-sources", enforce: "pre", transform: (_code: string, id: string) => instrumented.get(id.split("?")[0]!) }],
  test: { ...stryker.test, setupFiles: ["test/fresh-modules.ts", "test/suite-clock.ts", "test/static-suite-setup.ts"], testTimeout: 20_000, hookTimeout: 20_000 },
});
