// Mutation testing of the server (StrykerJS, vitest runner): scripts/mutation.mjs drives every run and sets the
// variables read below; a bare `npx stryker run` is the full run with the floor.
// @ts-check
import { FLOOR, inScope } from "./scripts/mutation-files.mjs";

const env = process.env;
const reportDir = env.MUTATION_REPORT_DIR ?? "reports/mutation";
// A shard has no floor of its own: the gather scores the shards together.
const floor = env.MUTATION_BREAK === "none" ? null : FLOOR;

/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: "vitest",
  // Worker threads (Stryker's default) on vitest.stryker.config.ts: the suite
  // without --expose-gc, which a worker thread refuses, and in one shared module graph.
  vitest: { configFile: "vitest.stryker.config.ts" },
  // A shard's line ranges (newline-separated), else the whole scope: every source
  // file of the server; tests live under test/, and the generated operation
  // table (scripts/gen-operations.mjs) is pinned by check:operations, not by tests.
  mutate: env.MUTATION_FILES ? env.MUTATION_FILES.split("\n").filter(Boolean) : inScope(),
  // vitest strips types without checking them, so no file needs Stryker's
  // `// @ts-nocheck` header; left on, it rewrites the generated operation table
  // and the test that pins it to the contract fails the dry run.
  disableTypeChecks: false,
  checkers: [],
  coverageAnalysis: "perTest",
  // Memory (2.22.1 and 2.22.2 lost their machines to it, 16 GB each): a test runner's process holds 4 GB after its first
  // mutants and 7 GB after a dozen that run the whole suite, more than half of it outside the heap. Four at once, Stryker's
  // own choice on four processors, filled the machine and its swap; two at once, renewed after 15, still reached 15.4 GB
  // (runs 52330119492 and 52334813571, the step's machine lines). So two run at once, each with 2 GB of heap, and a new
  // one takes over after five mutants.
  concurrency: 2,
  testRunnerNodeArgs: ["--max-old-space-size=2048"],
  maxTestRunnerReuse: 5,
  // The lines of a cut statement another shard judges (scripts/mutation-skip.mjs).
  plugins: ["@stryker-mutator/*", "./scripts/mutation-skip.mjs"],
  ignorers: ["skip-lines"],
  thresholds: { high: 85, low: FLOOR, break: floor },
  reporters: ["clear-text", "progress", "html", "json"],
  htmlReporter: { fileName: `${reportDir}/mutation.html` },
  jsonReporter: { fileName: `${reportDir}/mutation.json` },
  // In place, not in a sandbox copy of server/: test/catalogue.test.ts reads the
  // repository's catalogue.json one level above server/, which a sandbox under
  // server/.stryker-tmp would not have. Stryker restores every file when the run
  // ends (also on Ctrl-C); a run killed hard leaves mutants behind: `git status`.
  inPlace: true,
  tempDirName: ".stryker-tmp",
  cleanTempDir: "always",
  timeoutMS: 10000,
  // The limit of a mutant is measured in the first run, when nothing else runs; the mutants run three at a time. With
  // the default (1.5) a quarter of the static mutants, which run the whole suite, reached it and counted as detected
  // although no test fails on them. An endless loop is stopped by Stryker's hit counter long before.
  timeoutFactor: 4,
};
