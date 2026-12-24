// Which mutants a release judges before it publishes, and what they cost (scripts/mutation.mjs reads both).
//
// The unit is a top-level STATEMENT of a source file. Since the last published release, a statement is judged again when
//   - it changed, or is new (comments and layout do not count);
//   - it uses, by name, something a changed or removed statement of its own file or of a file it imports declares: the
//     direct users, one step;
//   - a statement of a test file that changed, was removed, or uses a changed name of a test helper names it: a weaker
//     test may let its mutants live.
// Every statement is judged when the runner changed (RUNNER, another version of a package of RUNNER_PACKAGES in the
// lockfile) and without a base: a first release, a X.Y.0 release's own full run and a run by hand.
//
// NOT seen, and left to the full run every X.Y.0 release starts, which the next release waits for
// (scripts/full-run-green.sh): a user of a user, a changed test that reaches a source only through the whole server,
// another version of any other package, and catalogue.json.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

export const SERVER = resolve(fileURLToPath(new URL("..", import.meta.url)));
/** Generated files: pinned by their generator's --check, not mutated. */
export const GENERATED = ["src/api/operations.ts", "src/content/home-page.ts", "src/content/road-gap-towns.ts", "src/content/parking-gap-towns.ts"];
/** The files that decide how a mutant is judged, relative to server/. */
export const RUNNER = ["stryker.config.mjs", "vitest.stryker.config.ts", "vitest.config.ts", "test/fresh-modules.ts", "scripts/mutation.mjs", "scripts/mutation-scope.mjs"];
/** The packages that make, run or judge a mutant. */
export const RUNNER_PACKAGES = ["@stryker-mutator/core", "@stryker-mutator/instrumenter", "@stryker-mutator/vitest-runner", "vitest", "typescript", "msw"];
/** What a statement's mutants cost and what a file scored, from the last full run (scripts/mutation-costs.mjs). */
const COSTS = JSON.parse(readFileSync(join(SERVER, "scripts/mutation-costs.json"), "utf8"));

/** Every in-scope file, relative to server/, sorted. */
export function inScope(root = SERVER) {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name.endsWith(".ts") && !name.endsWith(".test.ts")) out.push(relative(root, p).split("\\").join("/"));
    }
  };
  walk(join(root, "src"));
  return out.filter((f) => !GENERATED.includes(f)).sort();
}

const parse = (file, text) => ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
const printer = ts.createPrinter({ removeComments: true });

/** The weight of one statement: its syntax nodes, type annotations and type-only declarations left out. */
function weightOf(node) {
  if (ts.isTypeNode(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isImportDeclaration(node)) return 0;
  let w = 1;
  ts.forEachChild(node, (c) => { w += weightOf(c); });
  return w;
}

/** The names a statement declares. */
function declared(node) {
  if (ts.isVariableStatement(node)) return node.declarationList.declarations.flatMap((d) => (ts.isIdentifier(d.name) ? [d.name.text] : d.name.elements.flatMap((e) => (e.name !== undefined && ts.isIdentifier(e.name) ? [e.name.text] : []))));
  return node.name !== undefined && ts.isIdentifier(node.name) ? [node.name.text] : [];
}

/** Every identifier a statement holds, those of its types left out: a type does nothing when the program runs. */
function identifiers(node, out = new Set()) {
  if (ts.isTypeNode(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) return out;
  if (ts.isIdentifier(node)) out.add(node.text);
  ts.forEachChild(node, (c) => { identifiers(c, out); });
  return out;
}

/** The file a relative import names, relative to server/. */
const imported = (file, specifier) => (specifier.startsWith(".") ? posix.join(posix.dirname(file), specifier).replace(/\.js$/u, ".ts") : null);

/** The names a file takes from its own sources: local name → { file, name }, name `*` for a whole module. */
export function importsOf(file, text) {
  const out = new Map();
  for (const st of parse(file, text).statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue;
    const from = imported(file, st.moduleSpecifier.text);
    const bindings = st.importClause?.namedBindings;
    if (from === null || bindings === undefined || st.importClause.isTypeOnly) continue;
    if (ts.isNamespaceImport(bindings)) out.set(bindings.name.text, { file: from, name: "*" });
    else for (const e of bindings.elements) if (!e.isTypeOnly) out.set(e.name.text, { file: from, name: (e.propertyName ?? e.name).text });
  }
  return out;
}

/**
 * The statements of a file, in order: its lines, its weight, the names it declares, the names in it, its text without
 * comments and layout, and its key (`file#name`, the first name it declares; without a name, its place). Statements
 * that share a line are one, for a run is given lines.
 */
export function statementsOf(file, text) {
  const src = parse(file, text);
  const lineOf = (pos) => src.getLineAndCharacterOfPosition(pos).line + 1;
  const out = [];
  for (const [i, st] of src.statements.entries()) {
    const names = declared(st);
    const one = {
      file, key: `${file}#${names[0] ?? `(${i})`}`, start: lineOf(st.getStart(src)), end: lineOf(st.getEnd()), weight: weightOf(st),
      isImport: ts.isImportDeclaration(st), names, uses: identifiers(st), text: printer.printNode(ts.EmitHint.Unspecified, st, src),
    };
    const last = out.at(-1);
    if (last === undefined || one.start > last.end) out.push(one);
    else Object.assign(last, { end: Math.max(last.end, one.end), weight: last.weight + one.weight, isImport: last.isImport && one.isImport, names: [...last.names, ...names], uses: new Set([...last.uses, ...one.uses]), text: `${last.text}\n${one.text}` });
  }
  return out;
}

/** The seconds a statement's mutants take: measured (scripts/mutation-costs.mjs), else its file's rate, else the average. */
export const secondsOf = (st, costs = COSTS) => costs.statements[st.key] ?? st.weight * (costs.files[st.file]?.perNode ?? costs.perNode);

/** The costs file, relative to server/. */
export const COSTS_FILE = "scripts/mutation-costs.json";

/**
 * The scores the last full run gave the files, as the BASE of the change holds them: read from the change itself, a
 * change could lower the bar it is held to. Nothing without a costs file at the base; its files are held to the floor.
 */
export const scoresAt = (text) => (text === null ? {} : Object.fromEntries(Object.entries(JSON.parse(text).files).map(([f, { score }]) => [f, score])));

/** The statements of a file that are new, removed or not the same any more, as they were and as they are. */
function moved(file, before, now) {
  const old = before === null ? [] : statementsOf(file, before);
  const cur = now === null ? [] : statementsOf(file, now);
  const oldTexts = new Set(old.map((s) => s.text));
  const curTexts = new Set(cur.map((s) => s.text));
  return [...old.filter((s) => !curTexts.has(s.text)), ...cur.filter((s) => !oldTexts.has(s.text))];
}

/**
 * What the changed tests name in the sources, as `file#name` → the test file: by the statements of `tests` that moved
 * or use a moved name of a file of `names` (a helper), read with the imports of the file before and now.
 */
function testedNames({ tests, changed, names, before, now }) {
  const wanted = new Map();
  for (const t of tests) {
    const text = now(t);
    const old = changed.has(t) ? before(t) : null;
    const taken = new Map([...(old === null ? [] : importsOf(t, old)), ...(text === null ? [] : importsOf(t, text))]);
    const helped = [...taken].filter(([, from]) => names.get(from.file)?.has(from.name)).map(([local]) => local);
    const own = changed.has(t) ? moved(t, old, text) : [];
    if (helped.length > 0 && text !== null) own.push(...statementsOf(t, text).filter((st) => helped.some((n) => st.uses.has(n))));
    for (const [local, from] of taken) {
      if (from.file.startsWith("src/") && own.some((st) => !st.isImport && st.uses.has(local))) wanted.set(`${from.file}#${from.name}`, t);
    }
  }
  return wanted;
}

/**
 * The statements to judge, each with the reason. `before` and `now` read a file of server/ at the base and now (null
 * when there is none), `changed` holds every path under server/ that differs, `tests` every file under test/ now.
 */
export function affected({ scope, changed, tests, before, now }) {
  const names = new Map();
  for (const f of changed) if (/^(?:src|test)\/.*\.ts$/u.test(f)) names.set(f, new Set(moved(f, before(f), now(f)).filter((st) => st.weight > 0).flatMap((st) => st.names)));
  const wanted = testedNames({ tests: new Set([...tests, ...[...changed].filter((f) => /^test\/.*\.ts$/u.test(f))]), changed, names, before, now });
  const out = [];
  for (const file of scope) {
    const text = now(file);
    const old = new Set(changed.has(file) ? statementsOf(file, before(file) ?? "").map((s) => s.text) : []);
    const taken = importsOf(file, text);
    const used = new Map([...(names.get(file) ?? [])].map((n) => [n, file]));
    for (const [local, from] of taken) {
      const there = names.get(from.file);
      if (there !== undefined && (from.name === "*" ? there.size > 0 : there.has(from.name))) used.set(local, from.file);
    }
    for (const st of statementsOf(file, text)) {
      if (st.weight === 0) continue;
      const use = [...used.keys()].find((n) => st.uses.has(n));
      const test = [...st.names, "*"].map((n) => wanted.get(`${file}#${n}`)).find((t) => t !== undefined);
      if (changed.has(file) && !old.has(st.text)) out.push({ st, why: "changed" });
      else if (use !== undefined) out.push({ st, why: `uses ${use}, which changed` });
      else if (test !== undefined) out.push({ st, why: `${test} changed` });
    }
  }
  return out;
}

/** The packages of RUNNER_PACKAGES whose locked version differs between two lockfile texts. */
export function runnerPackages(before, now) {
  const version = (lock, name) => JSON.parse(lock).packages?.[`node_modules/${name}`]?.version;
  return RUNNER_PACKAGES.filter((n) => version(before, n) !== version(now, n));
}

/** Why every mutant is judged, or null when the change alone decides. */
export function wholeBecause({ changed, before, now }) {
  const runner = RUNNER.filter((f) => changed.has(f));
  if (changed.has("package-lock.json")) runner.push(...runnerPackages(before("package-lock.json") ?? "{}", now("package-lock.json") ?? "{}"));
  return runner.length > 0 ? `${runner.join(", ")} changed` : null;
}

/** The statements a run judges: the change since `base` (a tag of this repository), or all of them. */
export function scopeSince(base, root = SERVER) {
  const now = (f) => (existsSync(join(root, f)) ? readFileSync(join(root, f), "utf8") : null);
  const scope = inScope(root);
  const all = (why) => ({ mode: "full", why, chosen: scope.flatMap((f) => statementsOf(f, now(f))).filter((st) => st.weight > 0).map((st) => ({ st, why })) });
  if (base === null) return all("no base");
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
  const changed = new Set(git("diff", "--name-only", "--no-renames", "--relative", base, "HEAD", "--", ".").split("\n").filter(Boolean));
  const there = new Set(git("ls-tree", "-r", "--name-only", base, "--", ".").split("\n"));
  const before = (f) => (there.has(f) ? git("show", `${base}:./${f}`) : null);
  const tests = git("ls-files", "--", "test").split("\n").filter((f) => f.endsWith(".ts"));
  const whole = wholeBecause({ changed, before, now });
  return whole === null ? { mode: "changed", why: `the change since ${base}`, scores: scoresAt(before(COSTS_FILE)), chosen: affected({ scope, changed, tests, before, now }) } : all(whole);
}
