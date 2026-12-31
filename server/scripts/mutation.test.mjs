#!/usr/bin/env node
// The mutation run loses no mutant and passes nothing it did not judge: the plan of the real scope holds every mutant
// Stryker makes, each once; the scope of a change takes what the change can move; the gather refuses a report that does
// not hold its plan. Offline and without a test run (Stryker's instrumenter only).
//
//   node scripts/mutation.test.mjs
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Instrumenter } from "@stryker-mutator/instrumenter";
import { FLOOR, MARGIN, PARALLEL, Refusal, SHARD_S, STATIC_CEILING, STATIC_MAX, UNTESTED, WAVE_S, changeOf, cutStatement, gather, judgedNow, mutantsOf, neededScore, parseRange, planOf, shardsFor } from "./mutation.mjs";
import { COSTS_FILE, RUNNER, SERVER, affected, inScope, runnerChanged, runnerPackages, scopeSince, secondsOf, statementsOf } from "./mutation-scope.mjs";
import { SKIPPED } from "./mutation-skip.mjs";
import { costsOf, plannedLines } from "./mutation-costs.mjs";
import { overStaticBound, staticMutants } from "./static-mutants.mjs";

let failed = 0;
let passed = 0;
const check = (label, ok, detail = "") => {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${ok || !detail ? "" : ` — ${detail}`}`);
  if (ok) passed++;
  else failed++;
};

console.log("the plan of the real scope");
{
  const key = (m) => `${m.file}:${m.line}:${m.column} ${m.name} ${m.replacement}`;
  const scope = scopeSince(null);
  const plan = await planOf(scope);
  const whole = (await mutantsOf(inScope().map((f) => `${f}:1-1000000`))).map(key).sort();
  const dealt = [];
  for (const s of plan.shards) dealt.push(...(await mutantsOf(s.ranges, SERVER, s.skip)).map(key));
  check(`every mutant is in exactly one shard (${whole.length})`, whole.length > 1000 && JSON.stringify(dealt.sort()) === JSON.stringify(whole), `${dealt.length} dealt`);
  check("the plan counts them", plan.shards.reduce((n, s) => n + s.mutants, 0) === whole.length);
  check("a plan without a base is a full one", plan.mode === "full" && plan.changed.length === 0);
  check(`no shard of it is over ${SHARD_S} s but one of a single piece, GitHub takes them all (256), and dear statements are cut`, plan.shards.every((s) => s.seconds <= SHARD_S || s.ranges.length === 1) && plan.shards.length <= 256 && plan.shards.some((s) => s.skip !== undefined));
  check("every file that decides how a mutant is judged exists", RUNNER.every((f) => existsSync(join(SERVER, f))));
}

console.log("the shards");
{
  const st = (n, seconds) => Array.from({ length: n }, (_, i) => ({ range: `src/a.ts:${i + 1}-${i + 1}`, seconds }));
  check("no statement, no shard", shardsFor([]).length === 0);
  check("a small change is one shard", shardsFor(st(5, 10)).length === 1);
  check(`a normal one runs at once (${PARALLEL} at most)`, shardsFor(st(210, 20)).length === PARALLEL);
  check("a full one takes as many as the time needs, none longer", shardsFor(st(1500, 20)).length === 137 && shardsFor(st(1500, 20)).every((s) => s.seconds <= SHARD_S));
  check("a long piece of one line does not stop the plan", shardsFor([...st(3, 10), { range: "src/b.ts:1-9", seconds: 4000 }]).length === 2);
  check("and does not make the others longer", shardsFor([...st(600, 20), { range: "src/b.ts:1-9", seconds: 400 }]).filter((s) => s.seconds > SHARD_S).length === 1);
}

console.log("a cut statement");
{
  const root = mkdtempSync(join(tmpdir(), "viafrei-cut-"));
  mkdirSync(join(root, "src"));
  const text = `export function f(x: number): number[] {\n${Array.from({ length: 12 }, (_, i) => `  const a${i} = [x + ${i}, x * ${i}];`).join("\n")}\n  return a0;\n}\n`;
  writeFileSync(join(root, "src/f.ts"), text);
  const [st] = statementsOf("src/f.ts", text);
  const key = (m) => `${m.line}:${m.column} ${m.name} ${m.replacement}`;
  const whole = (await mutantsOf(["src/f.ts:1-15"], root)).map(key).sort().join("\n");
  const pieces = cutStatement(st, 480);
  check("is in as many pieces as its seconds ask for, the first skipping the others", pieces.length === 4 && pieces[0].skip.length === 3 && Math.abs(pieces.reduce((n, p) => n + p.seconds, 0) - 480) < 1, JSON.stringify(pieces));
  const parts = await Promise.all(pieces.map((p) => mutantsOf([p.range], root, p.skip)));
  check("loses no mutant and holds none twice, the function's body among them", parts.flat().map(key).sort().join("\n") === whole && parts[0].some((m) => m.name === "BlockStatement") && parts.every((p) => p.length > 0));
  const [one] = shardsFor(cutStatement(st, 160).concat(cutStatement({ ...st, file: "src/g.ts" }, 5)));
  check("a cheap one is not cut", one.skip === undefined && cutStatement(st, 170).length === 1);
  const together = shardsFor(pieces.map((p) => ({ ...p, seconds: 1 })));
  check("pieces that share a shard are judged there", together.length === 1 && together[0].skip.length === 0 && (await mutantsOf(together[0].ranges, root, together[0].skip)).length === whole.split("\n").length);
  check("a statement of one line stays whole", cutStatement({ ...st, end: st.start }, 900).length === 1);
  rmSync(root, { recursive: true, force: true });
}

console.log("what a release judges of its change");
{
  const chosen = (n, why) => Array.from({ length: n }, (_, i) => ({ why, st: { key: `src/none.ts#${why}${i}`, file: "src/none.ts", start: 1, end: 1, weight: 0 } }));
  const PER_NODE = secondsOf({ key: "", file: "src/none.ts", weight: 1 });
  const cost = (c, seconds) => c.map((x) => ({ ...x, st: { ...x.st, weight: seconds / PER_NODE } }));
  const wave = PARALLEL * WAVE_S;
  const small = [...cost(chosen(2, "changed"), 10), ...cost(chosen(3, "uses f, which changed"), 10)];
  check("a change one wave holds, with its users and tests", judgedNow({ mode: "changed", chosen: small }).now.length === 5 && judgedNow({ mode: "changed", chosen: small }).left === 0);
  const large = [...cost(chosen(2, "changed"), 10), ...cost(chosen(3, "uses f, which changed"), wave / 3)];
  const j = judgedNow({ mode: "changed", chosen: large });
  check("of a larger one the changed statements, and it counts what it leaves", j.now.length === 2 && j.now.every((c) => c.why === "changed") && j.left === 3);
  check("a full run leaves nothing", judgedNow({ mode: "full", chosen: large }).left === 0);
}

console.log("the scope of a change");
{
  const base = {
    "src/a.ts": "/** old words */\nexport const add = (x: number): number => x + 1;\nexport const twice = (x: number): number => add(x) * 2;\nexport const other = (): string => \"o\";\n",
    "src/b.ts": "import { add as plus } from \"./a.js\";\nimport type { T } from \"./t.js\";\nexport const three = (): number => plus(2);\nexport const none = (x: T): T => x;\n",
    "src/c.ts": "import { three } from \"./b.js\";\nexport const four = (): number => three() + 1;\n",
    "src/t.ts": "export interface T { a: string }\nexport const real = (): boolean => true;\n",
    "test/help.ts": "export const helper = (): number => 1;\nexport const quiet = (): number => 2;\n",
    "test/a.test.ts": "import { other } from \"../src/a.js\";\nimport { helper } from \"./help.js\";\nit(\"other\", () => { expect(other()).toBe(\"o\"); });\nit(\"help\", () => { helper(); });\n",
    "test/c.test.ts": "import { four } from \"../src/c.js\";\nimport { helper } from \"./help.js\";\nit(\"four\", () => { expect(four()).toBe(helper()); });\n",
  };
  const scope = ["src/a.ts", "src/b.ts", "src/c.ts", "src/t.ts"];
  /** What a change selects, as `file#name`; an edit of null removes the file. */
  const chosen = (edits) => {
    const now = { ...base, ...edits };
    const read = (tree) => (f) => tree[f] ?? null;
    return affected({ scope: scope.filter((f) => now[f] !== null), changed: new Set(Object.keys(edits)), tests: Object.keys(now).filter((f) => f.startsWith("test/") && now[f] !== null), before: read(base), now: read(now) }).map((c) => c.st.key).sort().join(" ");
  };
  const edit = (f, from, to) => ({ [f]: base[f].replace(from, to) });
  check("nothing changed, nothing is judged", chosen({}) === "");
  check("a comment and layout change nothing", chosen(edit("src/a.ts", "/** old words */\n", "/** new\n * words */\n\n")) === "");
  check("a changed statement, its users in the file and in a file that imports it under another name", chosen(edit("src/a.ts", "x + 1", "x + 2")) === "src/a.ts#add src/a.ts#twice src/b.ts#three");
  check("a changed type moves no mutant", chosen(edit("src/t.ts", "a: string", "a: number")) === "");
  check("a new statement", chosen(edit("src/a.ts", "export const other", "export const fresh = (): number => 9;\nexport const other")) === "src/a.ts#fresh");
  check("a removed statement takes its users with it", chosen(edit("src/a.ts", /export const add.*\n/u, "")) === "src/a.ts#twice src/b.ts#three");
  check("a changed test takes what it names", chosen(edit("test/a.test.ts", "toBe(\"o\")", "toBeTruthy()")) === "src/a.ts#other");
  check("a removed test takes what it named", chosen(edit("test/a.test.ts", /it\("other.*\n/u, "")) === "src/a.ts#other");
  check("a removed test file too", chosen({ "test/a.test.ts": null }) === "src/a.ts#other");
  check("a changed helper takes what the tests that use it name", chosen(edit("test/help.ts", "=> 1", "=> 3")) === "src/c.ts#four");
  check("a helper nobody uses takes nothing", chosen(edit("test/help.ts", "=> 2", "=> 3")) === "");
  const two = statementsOf("src/x.ts", "const a = 1; const b = 2;\nconst c = 3;\n");
  check("statements that share a line are one", two.length === 2 && two[0].names.join() === "a,b" && two[0].end === 1);

  const lock = (v) => JSON.stringify({ packages: { "node_modules/vitest": { version: v }, "node_modules/zod": { version: v } } });
  check("another version of a runner package is seen", runnerPackages(lock("1"), lock("2")).join() === "vitest");
  const whole = (changed, versions = ["1", "1"]) => runnerChanged({ changed: new Set(changed), before: () => lock(versions[0]), now: () => lock(versions[1]) });
  check("a changed runner file is left to the nightly run", whole(["stryker.config.mjs"]) !== null && whole(["package-lock.json"], ["1", "2"]) !== null);
  check("so does the file that gives every test file fresh modules", whole(["test/fresh-modules.ts"]) !== null);
  check("any other file does not", whole(["src/a.ts", "package-lock.json"]) === null);
}

console.log("the bar of a change is the base's");
{
  const root = mkdtempSync(join(tmpdir(), "viafrei-bar-"));
  const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], { stdio: ["ignore", "pipe", "ignore"] });
  const write = (f, text) => { mkdirSync(join(root, f, ".."), { recursive: true }); writeFileSync(join(root, f), text); };
  const costs = (score) => JSON.stringify({ perNode: 1, files: { "src/a.ts": { perNode: 1, score } }, statements: {} });
  git("init", "-q");
  write("src/a.ts", "export const a = (x: number): number => x + 1;\n");
  write(COSTS_FILE, costs(80));
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  git("tag", "v1.0.0");
  write("src/a.ts", "export const a = (x: number): number => x + 2;\n");
  write(COSTS_FILE, costs(0));
  git("commit", "-q", "-a", "-m", "a lower bar");
  const plan = await planOf(scopeSince("v1.0.0", root), root);
  check("a change that lowers its files' scores is held to the old ones", plan.mode === "changed" && plan.scores["src/a.ts"] === 80 && neededScore([["src/a.ts", { scored: 10 }]], plan.scores) === FLOOR, JSON.stringify(plan.scores));
  check("a change that leaves nothing names nothing for the nightly run", plan.beside.length === 0);
  write("scripts/mutation.mjs", "// another runner\n");
  git("add", "-A");
  git("commit", "-q", "-m", "a runner");
  const other = await planOf(scopeSince("v1.0.0", root), root);
  check("a changed runner judges the change alone, and leaves the rest to the nightly run", other.mode === "changed" && other.shards.length === 1 && other.beside.join().includes("scripts/mutation.mjs changed"), JSON.stringify(other));
  rmSync(root, { recursive: true, force: true });
}

console.log("the gather");
{
  const dir = mkdtempSync(join(tmpdir(), "viafrei-mutation-"));
  const mutant = (line, status, extra = {}) => ({ id: `${line}`, mutatorName: "M", replacement: "x", status, static: false, coveredBy: [], location: { start: { line, column: 1 }, end: { line, column: 2 } }, ...extra });
  const many = (n, status, line = 1) => Array.from({ length: n }, () => mutant(line, status));
  const base = { mode: "changed", why: "the change since v1.0.0", changed: [], shards: [{ ranges: ["src/a.ts:1-9"], seconds: 1, mutants: 20 }, { ranges: ["src/a.ts:10-19", "src/b.ts:1-9"], seconds: 1, mutants: 20 }] };
  const good = [{ "src/a.ts": many(20, "Killed") }, { "src/a.ts": many(10, "Killed", 12), "src/b.ts": many(10, "Survived") }];
  let round = 0;
  const judge = (plan, reports, scores = { "src/a.ts": 80, "src/b.ts": 80 }) => {
    const at = join(dir, String(round++));
    reports.forEach((files, i) => {
      if (files === null) return;
      mkdirSync(join(at, `mutation-shard-${i + 1}`), { recursive: true });
      writeFileSync(join(at, `mutation-shard-${i + 1}`, "mutation.json"), JSON.stringify({ files: Object.fromEntries(Object.entries(files).map(([f, mutants]) => [f, { mutants }])) }));
    });
    try {
      return gather({ ...plan, scores }, at);
    } catch (e) {
      if (!(e instanceof Refusal)) throw e;
      return { refused: e.message };
    }
  };
  const ok = judge(base, good);
  check("a good run passes, scored over all its shards", ok.pass === true && ok.score === 75, JSON.stringify(ok.refused ?? ok.score));
  const refused = (label, reports, says, plan = base) => {
    const r = judge(plan, reports);
    check(`${label}: refused`, r.refused?.includes(says) === true, JSON.stringify(r.refused ?? r.pass));
  };
  refused("a shard without a report", [good[0], null], "shard 2 has no report");
  refused("a lost mutant", [{ "src/a.ts": many(19, "Killed") }, good[1]], "judged 19 mutants and its plan has 20");
  refused("a mutant outside the shard's ranges", [{ "src/a.ts": [...many(19, "Killed"), mutant(12, "Killed")] }, good[1]], "outside its plan");
  const elsewhere = mutant(5, "Ignored", { statusReason: SKIPPED });
  const shared = judge(base, [{ "src/a.ts": [...many(20, "Killed"), elsewhere] }, good[1]]);
  check("a mutant another shard judges is left out of the count", shared.pass === true && shared.files["src/a.ts"].mutants.length === 30, JSON.stringify(shared.refused ?? ""));
  refused("a mutant ignored for another reason", [{ "src/a.ts": [...many(20, "Killed"), mutant(5, "Ignored")] }, good[1]], "judged 21 mutants");
  refused("a mutant nobody judged", [{ "src/a.ts": [...many(19, "Killed"), mutant(1, "Pending")] }, good[1]], "not a final status");
  refused("a file with too many static mutants", [{ "src/a.ts": Array.from({ length: STATIC_MAX + 1 }, () => mutant(1, "Killed", { static: true })) }, good[1]], "static mutants", { ...base, shards: [{ ...base.shards[0], mutants: STATIC_MAX + 1 }, base.shards[1]] });
  refused("a full run without a shard", [], "judged nothing", { ...base, mode: "full", shards: [] });
  for (const status of ["RuntimeError", "Ignored", "CompileError"]) refused(`every planned mutant ended '${status}'`, [{ "src/a.ts": many(20, status) }, { "src/a.ts": many(20, status, 12) }], "none of the 40 planned mutants was scored");
  check("a change that moves no mutant passes", judge({ ...base, shards: [] }, []).pass === true);

  const low = [{ "src/a.ts": many(20, "Killed") }, { "src/a.ts": many(6, "Killed", 12).concat(many(4, "Survived", 12)), "src/b.ts": many(10, "Survived") }];
  check(`a full run below ${FLOOR} % is red`, judge({ ...base, mode: "full" }, low).pass === false);
  check("a changed run below its files' last score is red", judge(base, low).pass === false);
  check("and passes where the files scored no better before", judge(base, low, { "src/a.ts": 68, "src/b.ts": 68 }).pass === true);
  check(`a new file is held to ${FLOOR} %`, neededScore([["src/new.ts", { scored: 10 }]], {}) === FLOOR && neededScore([["src/a.ts", { scored: 10 }]], { "src/a.ts": 60 }) === 60 - MARGIN);
  const hidden = { ...base, changed: ["src/b.ts:1-9"] };
  const r = judge(hidden, good);
  check(`a changed statement of ${UNTESTED} mutants that no test notices is red, and named`, r.pass === false && r.untested.join() === "src/b.ts:1-9" && r.md.includes("Nothing tests src/b.ts:1-9"));
  // a night: every mutant against the floor, and the change since the last one by itself, from the same reports
  const st = (file, start, end) => ({ file, start, end });
  const night = (chosen, scores = { "src/a.ts": 80, "src/b.ts": 80 }) => ({ ...base, mode: "full", change: changeOf({ why: "the change since x", scores, chosen }) });
  const whole = [{ "src/a.ts": many(20, "Killed") }, { "src/a.ts": many(10, "Killed", 12), "src/b.ts": [...many(4, "Killed", 2), ...many(6, "Survived", 3)] }];
  check("a night without a change is held to the floor alone", judge(night([]), whole).pass === true && judge({ ...base, mode: "full" }, whole).change === null);
  const worse = judge(night([{ st: st("src/b.ts", 1, 9), why: "changed" }]), whole);
  check("a night whose whole passes is red for a change below its files' last score", worse.score > FLOOR && worse.pass === false && worse.change.score === 40 && worse.change.need === FLOOR && worse.md.includes("By itself, the change since x (1 statements"), JSON.stringify(worse.change ?? worse.refused));
  check("…and passes where the file scored no better before", judge(night([{ st: st("src/b.ts", 1, 9), why: "changed" }], { "src/b.ts": 44 }), whole).pass === true);
  const silent = judge(night([{ st: st("src/a.ts", 1, 9), why: "changed" }, { st: st("src/b.ts", 1, 9), why: "changed" }]), good);
  check("a changed statement nothing tests makes the night red, and is named", silent.pass === false && silent.untested.join() === "src/b.ts:1-9" && silent.md.includes("Nothing tests src/b.ts:1-9"), JSON.stringify(silent.refused ?? silent.untested));
  check("a statement that only uses what changed is judged, not called untested", judge(night([{ st: st("src/b.ts", 1, 9), why: "uses x, which changed" }], { "src/b.ts": 0 }), good).pass === true);
  check("a range is read, and nothing else is one", parseRange("src/x.ts:3-40").end === 40 && (() => { try { parseRange("src/x.ts"); return false; } catch { return true; } })());
  rmSync(dir, { recursive: true, force: true });
}

console.log("the costs file");
{
  const text = "export const a = (x) => x + 1;\nexport const b = [1, 2, 3];\n";
  const m = (line, status, isStatic) => ({ id: "1", status, static: isStatic, coveredBy: ["t"], location: { start: { line } } });
  const c = costsOf({ "src/a.ts": { mutants: [m(1, "Killed", false), m(2, "Survived", true), m(2, "Survived", true)] } }, () => text, "run 1");
  const seen = (status) => costsOf({ "src/a.ts": { mutants: [{ ...m(1, status, false), coveredBy: Array(300).fill("t") }] } }, () => text, "run 1").files["src/a.ts"].perNode;
  check("a mutant nobody detects costs more than one the first test kills: all its tests run to their end", seen("Survived") > 4 * seen("Killed"));
  {
    const three = "export const a = (x) => x + 1;\nexport const b = (x) => x + 2;\nexport const c = (x) => x + 3;\n";
    const lived = (l) => ({ ...m(l, "Survived", false), coveredBy: Array(900).fill("t") });
    const part = (at, planned, known = {}) => costsOf({ "src/a.ts": { mutants: at.map(lived) } }, () => three, "run 1", { planned: () => planned, before: { "src/a.ts": 71.5 }, known });
    const cut = part([1, 1, 2], [1, 1, 2, 2, 3, 3]);
    const root = mkdtempSync(join(tmpdir(), "viafrei-lines-"));
    mkdirSync(join(root, "src"));
    writeFileSync(join(root, "src/a.ts"), three);
    const lines = (await plannedLines(["src/a.ts"], root)).get("src/a.ts");
    rmSync(root, { recursive: true });
    check("the instrumenter's lines are those of the statements: a report that holds each is whole", [...new Set(lines)].sort().join() === "1,2,3" && part(lines, lines).files["src/a.ts"].score === 0, String(lines));
    check("a statement the report does not hold was cut off with its shard: it counts as a slow one, by its mutants, and not in its file's rate", cut.statements["src/a.ts#c"] === 12 && cut.files["src/a.ts"].perNode === part([1, 1, 2, 2, 3, 3], [1, 1, 2, 2, 3, 3]).files["src/a.ts"].perNode, JSON.stringify(cut));
    check("and never as cheaper than it was", part([1, 1, 2], [1, 1, 2, 2, 3, 3], { "src/a.ts#c": 99 }).statements["src/a.ts#c"] === 99 && part([1, 1, 2], [1, 1, 2, 2, 3, 3], { "src/a.ts#c": 3 }).statements["src/a.ts#c"] === 12);
    check("one it holds in part counts whole", Math.abs(cut.files["src/a.ts"].perNode - part([1, 1, 2, 2, 3, 3], [1, 1, 2, 2, 3, 3]).files["src/a.ts"].perNode) < 0.001);
    check("and its file keeps the score of the last whole run", cut.files["src/a.ts"].score === 71.5 && part([1, 2, 3], [1, 2, 3]).files["src/a.ts"].score === 0);
  }
  check("a static mutant that lives is dear, and the file keeps its score", c.statements["src/a.ts#b"] === 48 && c.files["src/a.ts"].score === 33.33, JSON.stringify(c));
}

console.log("static mutants");
{
  const counts = new Map([...(await staticMutants(SERVER))].map(([f, ms]) => [f, ms.length]));
  check("the sources' module-level tables have static mutants, and they are counted", (counts.get("src/tools/handlers.ts") ?? 0) > 0);
  const over = overStaticBound(counts);
  check("no file is over its bound", over.length === 0, over.join("; "));
  const app = STATIC_CEILING["src/app.ts"];
  check("a file over it, or over its own ceiling, is named", overStaticBound(new Map([["src/x.ts", STATIC_MAX + 1], ["src/y.ts", STATIC_MAX], ["src/app.ts", app + 1]])).length === 2);
  // test/static-tables.test.ts exempts a table's functions under an `as` assertion, because the instrumenter takes it
  // for a type and mutates nothing inside. A Stryker that starts to do so turns this red, and the exemption with it.
  const quiet = Object.fromEntries(["Debug", "Trace", "Info", "Warn", "Error", "Fatal"].flatMap((l) => [[`is${l}Enabled`, () => false], [l.toLowerCase(), () => {}]]));
  const mutants = async (content) => (await new Instrumenter(quiet).instrument([{ name: "src/x.ts", mutate: true, content }], { plugins: null, excludedMutations: [], ignorers: [] })).mutants.length;
  check("an `as const` table has no mutant, the same table without it has", (await mutants("export const T = { k: () => 1 } as const;\n")) === 0 && (await mutants("export const T = { k: () => 1 };\n")) > 0);
}

console.log(`\nmutation self-test: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
