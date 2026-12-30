import { defineConfig } from "vitest/config";
import base from "./vitest.config";

// Stryker's vitest (stryker.config.mjs): the suite of vitest.config.ts on worker
// threads, without its --expose-gc, a V8 flag a worker thread refuses
// (ERR_WORKER_INVALID_EXEC_ARGV). Threads cost each mutant less than forks.
// MUTATION_NO_GC declares the one case that needs a real collection (the
// session-cap gc case) off here; the main suite keeps the flag and runs it.
// 5 s per test and hook, not 20: a mutant that leaves a request unanswered fails
// its test inside Stryker's timeout instead of costing the wait and a restarted worker.
// SOURCES_INSTRUMENTED says that a source on the disk is Stryker's instrumented code, which it writes in place: the
// cases that read the sources (test/source-text.ts, the only file that may) are left out here. The main suite runs them.
// isolate: false: the files of ONE mutant's run share one worker thread, so the libraries are loaded once, not once per
// test file (the whole suite: 21 s for 44). Every mutant's run still starts a fresh
// worker, and test/fresh-modules.ts reads our own modules anew for every file.
// Spread, not mergeConfig: mergeConfig concatenates arrays and keeps the flag.
export default defineConfig({ ...base, test: { ...base.test, execArgv: [], isolate: false, setupFiles: ["test/fresh-modules.ts", "test/suite-clock.ts"], testTimeout: 5_000, hookTimeout: 5_000, env: { ...base.test?.env, MUTATION_NO_GC: "1", SOURCES_INSTRUMENTED: "1" } } });
