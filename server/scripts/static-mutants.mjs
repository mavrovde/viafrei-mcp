#!/usr/bin/env node
// The static mutants of every source, counted without a test run: Stryker's own instrumenter is run over the scope,
// the instrumented modules are loaded, and Stryker's own coverage names the mutants that loading them reaches. The
// gather of the release run refuses a file over its bound (STATIC_MAX, STATIC_CEILING in mutation.mjs), after 40
// minutes; this counts the same in seconds, on every pull request (mutation.test.mjs).
// Checked on the 2.14.1 run (51344813303): 44 of its 52 files with static mutants count the same, handlers.ts's 109
// among them. Its limit: what a test file calls outside a test (a hook, a describe) is static to Stryker too and is
// not seen here (validate.ts: 40 there, none here): static-suite.mjs counts those, by one run of the suite.
//
//   node scripts/static-mutants.mjs [server directory]   prints `<count> <file>` per file, exit 1 when one is over
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { registerHooks } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Instrumenter } from "@stryker-mutator/instrumenter";
import ts from "typescript";
import { STATIC_CEILING, STATIC_MAX, inScope } from "./mutation.mjs";

const quiet = { isDebugEnabled: () => false, isTraceEnabled: () => false, isInfoEnabled: () => false, debug() {}, trace() {}, info() {}, warn() {}, error() {}, fatal() {} };
/** The entry points: each starts a server when it is loaded, so no test loads one and none of its mutants is static. */
const ENTRIES = new Set(["src/http.ts", "src/stdio.ts"]);

/** The static mutants by file, as `line:column mutator`; it loads the sources, so it is run once per process. */
export async function staticMutants(server) {
  const root = realpathSync(server);
  const scope = inScope(root);
  const input = scope.map((name) => ({ name, mutate: true, content: readFileSync(join(root, name), "utf8") }));
  const { files, mutants } = await new Instrumenter(quiet).instrument(input, { plugins: null, excludedMutations: [], ignorers: [] });
  const instrumented = new Map(files.map((f) => [pathToFileURL(join(root, f.name)).href, f.content]));
  registerHooks({
    // `./x.js` names x.ts, as TypeScript's own resolution has it.
    resolve(specifier, context, next) {
      const own = context.parentURL?.startsWith(pathToFileURL(join(root, "src")).href) && /^\.\.?\/.*\.js$/u.test(specifier);
      const url = own ? new URL(specifier.replace(/\.js$/u, ".ts"), context.parentURL) : undefined;
      return url !== undefined && existsSync(fileURLToPath(url)) ? { url: url.href, shortCircuit: true } : next(specifier, context);
    },
    load(url, context, next) {
      if (!url.startsWith(pathToFileURL(join(root, "src")).href) || !url.endsWith(".ts")) return next(url, context);
      const source = instrumented.get(url) ?? readFileSync(fileURLToPath(url), "utf8");
      return { format: "module", shortCircuit: true, source: ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 } }).outputText };
    },
  });
  for (const f of scope) if (!ENTRIES.has(f)) await import(pathToFileURL(join(root, f)).href);
  const reached = globalThis.__stryker__?.mutantCoverage?.static ?? {};
  const out = new Map();
  for (const m of mutants) if (reached[m.id] > 0) out.set(m.fileName, [...(out.get(m.fileName) ?? []), `${m.location.start.line}:${m.location.start.column} ${m.mutatorName}`]);
  return out;
}

/** The files over their bound, as `file count > bound`. */
export const overStaticBound = (counts) =>
  [...counts].filter(([f, n]) => n > (STATIC_CEILING[f] ?? STATIC_MAX)).map(([f, n]) => `${f} ${n} > ${STATIC_CEILING[f] ?? STATIC_MAX}`);

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const found = await staticMutants(resolve(process.argv[2] ?? fileURLToPath(new URL("..", import.meta.url))));
  const counts = new Map([...found].map(([f, ms]) => [f, ms.length]));
  for (const [f, n] of [...counts].sort((a, b) => b[1] - a[1])) console.log(`${n} ${f}`);
  if (process.env.STATIC_DETAIL) for (const m of found.get(process.env.STATIC_DETAIL) ?? []) console.log(`  ${m}`);
  const over = overStaticBound(counts);
  if (over.length > 0) console.error(`over the bound of static mutants: ${over.join("; ")}`);
  process.exit(counts.size === 0 ? 2 : over.length > 0 ? 1 : 0);
}
