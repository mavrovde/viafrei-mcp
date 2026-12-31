#!/usr/bin/env node
// Mutation testing of the server, StrykerJS over stryker.config.mjs (.github/workflows/mutation.yml). Every mutant is
// judged once a night (.github/workflows/mutation-nightly.yml); no pull request, release or tag runs any. By hand the
// mutants a change can have moved are judged alone (plan with a BASE, scripts/mutation-scope.mjs).
//
// The plan names, for every shard, the line ranges of its statements and how many mutants Stryker makes of them. A dear
// statement is cut by its lines (cutStatement): its first piece is the whole of it without the lines of the others. The
// gather holds the reports to it: every planned mutant has exactly one final verdict, so a shard that skipped, lost or
// never judged one is a refusal and not a pass.
//
//   node scripts/mutation.mjs full [DIR]              the whole scope on this machine, floor 70 % (npm run mutation)
//   node scripts/mutation.mjs plan OUT.json [BASE] [SINCE]
//                                                     the shards: since the tag BASE, or, without it, of everything (the
//                                                     nightly run), whose gather then judges what changed since the commit
//                                                     SINCE once more by itself, from the same reports, as a changed run; writes mode=, count=, parallel= and shards= (a JSON
//                                                     list) to $GITHUB_OUTPUT
//   node scripts/mutation.mjs shard K PLAN.json DIR   judge shard K; DIR gets mutation.json
//   node scripts/mutation.mjs gather PLAN.json DIR OUT.md
//                                                     score DIR's shard directories as one run: exit 1 when the score is
//                                                     too low, exit 2 when they do not hold the plan exactly
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Instrumenter } from "@stryker-mutator/instrumenter";
import { FLOOR, SERVER, inScope } from "./mutation-files.mjs";
import { scopeSince, secondsOf } from "./mutation-scope.mjs";
import { SKIPPED, skipLines } from "./mutation-skip.mjs";

/** How far a changed run may lie below what its files scored in the last full run: a part of a file is not its average. */
export const MARGIN = 5;
/** A changed statement with this many scored mutants and not one detected fails a changed run: nothing tests it. */
export const UNTESTED = 10;
/**
 * The shards a change by hand is dealt to at once, and those of a night (mutation.yml's max-parallel). The account has 20
 * jobs at a time, and no other repository's night runs beside this one: 16 leave room for the suite on later days and a
 * pull request, and end the night's 200 shards in about 70 minutes.
 */
export const PARALLEL = 18;
export const PARALLEL_FULL = 16;
/**
 * What a shard holds at most, in seconds of mutants as mutation-costs.mjs counts them. A shard needs about 150 s more
 * before its first mutant, and GitHub's slower runner up to 1.7 times as long, so 220 ends within about 10 of the job's
 * 15 minutes, which leaves room for a mutant that hangs. Until 2.24.2 the figure was 110 of an estimate that did not know
 * what an undetected mutant costs: a shard called 107 s took 10 minutes, and on two slower machines more than 15.
 * A change that WAVE_S holds in one wave is judged with its users and tests, a larger one alone.
 */
export const WAVE_S = 240;
export const SHARD_S = 220;
/** A statement is cut into pieces of about this many seconds. */
export const PIECE_S = 120;
/**
 * The static mutants a file may carry (Stryker's `static`: hit outside any test, so each runs the whole suite). Over
 * the bound the gather refuses the run and names the file: build its table in a function. static-mutants.mjs counts
 * them without a test run on every pull request, static-suite.mjs those a test file causes, by one run of the suite. STATIC_CEILING holds the files over it today, each at its count: lower
 * a ceiling when a file sheds static mutants, never raise one to pass.
 */
export const STATIC_MAX = 40;
export const STATIC_CEILING = Object.freeze({
  "src/app.ts": 385, "src/tools/handlers.ts": 73, "src/client-ip.ts": 92, "src/usage-names.ts": 83, "src/prompts/travel.ts": 70,
  "src/prompts/types.ts": 45, "src/server-card.ts": 45, "src/tools/nearby.ts": 45,
});

export class Refusal extends Error {}

/** The line range of a statement, Stryker's `file:start-end`. */
export const rangeOf = (st) => `${st.file}:${st.start}-${st.end}`;

/** The statements dealt over n shards: the dearest first, each to the shard with the least to do. */
export function deal(statements, n) {
  const shards = Array.from({ length: n }, () => ({ seconds: 0, ranges: [] }));
  for (const st of [...statements].sort((a, b) => b.seconds - a.seconds)) {
    const best = shards.reduce((x, s) => (s.seconds < x.seconds ? s : x));
    best.seconds += st.seconds;
    best.ranges.push(st.range);
    if (st.skip !== undefined) (best.skip ??= []).push(...st.skip);
  }
  // a piece that came to the shard of its statement's first one is judged there
  for (const s of shards) if (s.skip !== undefined) s.skip = s.skip.filter((r) => !s.ranges.includes(r)).sort();
  return shards;
}

/**
 * A statement as the pieces it is dealt in: itself, or, where its mutants take much longer than PIECE_S, runs of its
 * lines of about that weight. A piece holds the mutants that lie within its lines; the first is the whole statement and
 * skips the lines of the others, so it also holds every mutant that spans two pieces (a function's whole body) and none
 * is lost or judged twice.
 */
export function cutStatement(st, seconds) {
  const n = Math.min(Math.round(seconds / PIECE_S), st.end - st.start + 1);
  if (n < 2) return [{ range: rangeOf(st), seconds }];
  const weights = Array.from({ length: st.end - st.start + 1 }, (_, i) => st.lines?.[st.start + i] ?? 0);
  const all = weights.reduce((a, b) => a + b, 0);
  const pieces = [{ start: st.start, weight: 0 }];
  for (const [i, w] of weights.entries()) {
    const piece = pieces.at(-1);
    if (piece.weight > 0 && w > 0 && piece.weight + w / 2 > all / n) pieces.push({ start: st.start + i, weight: w });
    else piece.weight += w;
  }
  const cost = (p) => (seconds * p.weight) / all;
  const rest = pieces.slice(1).map((p, i) => ({ range: `${st.file}:${p.start}-${(pieces[i + 2]?.start ?? st.end + 1) - 1}`, seconds: cost(p) }));
  return [{ range: rangeOf(st), seconds: cost(pieces[0]), ...(rest.length === 0 ? {} : { skip: rest.map((p) => p.range) }) }, ...rest];
}

/** The fewest shards that hold their budget: up to PARALLEL of WAVE_S, else as many as SHARD_S needs. */
export function shardsFor(statements) {
  if (statements.length === 0) return [];
  // a piece of one line is never cut, so a shard of one piece may be longer than any budget, and it alone
  const holds = (shards, budget) => shards.every((s) => s.seconds <= budget || s.ranges.length === 1);
  for (const [from, to, budget] of [[1, PARALLEL, WAVE_S], [PARALLEL, statements.length, SHARD_S]]) {
    for (let n = Math.min(from, statements.length); n <= Math.min(to, statements.length); n++) {
      const shards = deal(statements, n);
      if (holds(shards, budget)) return shards;
    }
  }
  return deal(statements, statements.length);
}

const quiet = { isDebugEnabled: () => false, isTraceEnabled: () => false, isInfoEnabled: () => false, debug() {}, trace() {}, info() {}, warn() {}, error() {}, fatal() {} };

/** The mutants Stryker makes of line ranges without those of `skip`, each with its file and line: its own instrumenter, no test is run. */
export async function mutantsOf(ranges, root = SERVER, skip = []) {
  const byFile = new Map();
  for (const { file, start, end } of ranges.map(parseRange)) {
    const lines = { start: { line: start - 1, column: 0 }, end: { line: end - 1, column: Number.MAX_SAFE_INTEGER } };
    byFile.set(file, [...(byFile.get(file) ?? []), lines]);
  }
  const input = [...byFile].map(([name, mutate]) => ({ name, mutate, content: readFileSync(join(root, name), "utf8") }));
  const { mutants } = await new Instrumenter(quiet).instrument(input, { plugins: null, excludedMutations: [], ignorers: [skipLines(skip)] });
  return mutants.filter((m) => m.ignoreReason !== SKIPPED && m.status !== "Ignored").map((m) => ({ file: m.fileName, line: m.location.start.line, column: m.location.start.column, name: m.mutatorName, replacement: m.replacement }));
}

/** The file and the lines of a range. */
export function parseRange(id) {
  const m = /^(.+):(\d+)-(\d+)$/.exec(id);
  if (!m) throw new Refusal(`'${id}' is not a range (file:start-end)`);
  return { file: m[1], start: Number(m[2]), end: Number(m[3]) };
}

/** What a run judges now, and how many statements it leaves to the nightly run: of a change larger than one wave the changed ones alone. */
export function judgedNow({ mode, chosen }) {
  const seconds = chosen.reduce((n, { st }) => n + secondsOf(st), 0);
  if (mode === "full" || seconds <= PARALLEL * WAVE_S) return { now: chosen, left: 0 };
  const now = chosen.filter((c) => c.why === "changed");
  return { now, left: chosen.length - now.length };
}

/**
 * The plan of a run: its shards, each with its ranges, the lines of them it skips and its number of mutants; the ranges
 * that changed; the scores its files had at the base; and what only the nightly run judges, if there is something.
 */
export async function planOf({ mode, why, chosen, scores = {}, runner = null }, root = SERVER) {
  const { now, left } = judgedNow({ mode, chosen });
  const shards = [];
  for (const s of shardsFor(now.flatMap(({ st }) => cutStatement(st, secondsOf(st))))) {
    const skip = s.skip ?? [];
    shards.push({ ranges: s.ranges.sort(), ...(skip.length === 0 ? {} : { skip }), seconds: Math.round(s.seconds), mutants: (await mutantsOf(s.ranges, root, skip)).length });
  }
  const beside = [runner, left === 0 ? null : `${left} statements that use what changed or whose tests changed are not judged here`].filter((x) => x !== null);
  return { mode, why, shards, scores, changed: now.filter((c) => c.why === "changed").map((c) => rangeOf(c.st)), beside };
}

const DETECTED = new Set(["Killed", "Timeout"]);
const UNDETECTED = new Set(["Survived", "NoCoverage"]);
/** Not scored: Stryker leaves them out of the score too. */
const UNSCORED = new Set(["CompileError", "RuntimeError", "Ignored"]);

/** One shard's report, held to its plan: the files with their mutants. */
function shardReport(k, shard, dir) {
  const path = join(dir, `mutation-shard-${k}`, "mutation.json");
  if (!existsSync(path)) throw new Refusal(`shard ${k} has no report`);
  const ranges = shard.ranges.map(parseRange);
  const { files = {} } = JSON.parse(readFileSync(path, "utf8"));
  let judged = 0;
  for (const [f, { mutants = [] }] of Object.entries(files)) {
    const own = ranges.filter((r) => r.file === f);
    files[f].mutants = mutants.filter((m) => m.statusReason !== SKIPPED);
    for (const m of files[f].mutants) {
      const line = m.location?.start?.line;
      if (!own.some((r) => line >= r.start && line <= r.end)) throw new Refusal(`shard ${k} reports ${f} mutant ${m.id} at line ${line}, outside its plan`);
      if (!DETECTED.has(m.status) && !UNDETECTED.has(m.status) && !UNSCORED.has(m.status)) throw new Refusal(`${f} mutant ${m.id} ended '${m.status}', not a final status`);
    }
    judged += files[f].mutants.length;
  }
  if (judged !== shard.mutants) throw new Refusal(`shard ${k} judged ${judged} mutants and its plan has ${shard.mutants}`);
  return files;
}

const COLUMN = { Killed: "killed", Timeout: "timeout", Survived: "survived", NoCoverage: "noCoverage" };

function tally(mutants) {
  const row = { killed: 0, timeout: 0, survived: 0, noCoverage: 0, unscored: 0 };
  for (const m of mutants) row[COLUMN[m.status] ?? "unscored"]++;
  const scored = mutants.length - row.unscored;
  return { ...row, scored, score: scored === 0 ? null : (100 * (row.killed + row.timeout)) / scored };
}

/** What a changed run must score: what its files scored in the last full run less MARGIN, FLOOR at most. */
export function neededScore(rows, scores) {
  const all = rows.reduce((n, [, r]) => n + r.scored, 0);
  if (all === 0) return 0;
  return Math.min(FLOOR, rows.reduce((n, [f, r]) => n + r.scored * (scores[f] ?? FLOOR + MARGIN), 0) / all - MARGIN);
}

/** The changed ranges with UNTESTED scored mutants or more and none detected. */
function untestedOf(plan, files) {
  return plan.changed.filter((id) => {
    const r = parseRange(id);
    const row = tally((files[r.file]?.mutants ?? []).filter((m) => m.location.start.line >= r.start && m.location.start.line <= r.end));
    return row.scored >= UNTESTED && row.score === 0;
  });
}

const pct = (s) => (s === null ? "–" : `${s.toFixed(2)} %`);

function missedLine({ f, m }) {
  const r = String(m.replacement ?? "").replace(/\s+/g, " ").replace(/`/g, "'");
  const how = m.status === "NoCoverage" ? "(no coverage)" : "(survived)";
  return `- ${f}:${m.location.start.line}:${m.location.start.column} ${m.mutatorName} ${how}: \`${r.length > 80 ? `${r.slice(0, 77)}...` : r}\``;
}

function report(plan, { all, rows, need, pass, untested, missed, change }) {
  const line = (name, r) => `| ${name} | ${pct(r.score)} | ${r.killed} | ${r.timeout} | ${r.survived} | ${r.noCoverage} |`;
  return [
    `## Mutation testing (${plan.mode === "full" ? "every mutant" : plan.why}): ${pct(all.score)}, needed ${need.toFixed(2)} % — ${pass ? "pass" : "FAIL"}`,
    "",
    `${plan.shards.length} shards, ${rows.length} files, ${all.killed + all.timeout} of ${all.scored} scored mutants detected (${all.unscored} not scored: compile or runtime errors, ignored).`,
    ...(change === null ? [] : [`\nBy itself, ${plan.change.why} (${plan.change.changed.length} statements, ${plan.change.judged.length} with those that use them or whose tests changed): ${pct(change.score)}, needed ${change.need.toFixed(2)} % — ${change.pass ? "pass" : "FAIL"}.${plan.change.runner === null ? "" : ` ${plan.change.runner}.`}`]),
    ...(plan.beside ?? []).map((x) => `\nLeft to the nightly run of every mutant: ${x}.`),
    ...untested.map((id) => `\nNothing tests ${id}, which changed: none of its mutants was detected.`),
    "",
    "| File | Score | Killed | Timeout | Survived | No coverage |",
    "|---|---:|---:|---:|---:|---:|",
    ...rows.map(([f, r]) => line(f, r)),
    line("**all**", all),
    "",
    `### Not detected (${missed.length})`,
    "",
    ...missed.map(missedLine),
    "",
  ].join("\n");
}

/** Every file of the shards' reports with all its mutants; a file over its static bound is a refusal. */
function filesOf(plan, dir) {
  const files = {};
  for (const [i, shard] of plan.shards.entries()) {
    for (const [f, entry] of Object.entries(shardReport(i + 1, shard, dir))) {
      files[f] = files[f] === undefined ? entry : { ...files[f], mutants: [...files[f].mutants, ...entry.mutants] };
    }
  }
  for (const [f, { mutants }] of Object.entries(files)) {
    const n = mutants.filter((m) => m.static === true).length;
    const max = STATIC_CEILING[f] ?? STATIC_MAX;
    if (n > max) throw new Refusal(`${f} has ${n} static mutants, over its bound of ${max}: a module-level table (or a call outside a test) makes Stryker run the whole suite for each; build it in a function (STATIC_MAX, scripts/mutation.mjs)`);
  }
  return files;
}

/**
 * What a full run holds a change to beside its floor: the statements that changed since the last night that passed, and
 * those a changed run would judge with them, with the scores their files had then. No mutant is judged twice for it.
 */
export function changeOf({ why, scores = {}, runner = null, chosen }) {
  return { why, scores, runner, changed: chosen.filter((c) => c.why === "changed").map((c) => rangeOf(c.st)), judged: chosen.map((c) => rangeOf(c.st)) };
}

/** The change of a full run's plan, scored from the reports of that run by the rules of a changed run. */
function judgeChange(change, files) {
  const own = new Map();
  for (const { file, start, end } of change.judged.map(parseRange)) {
    const there = (files[file]?.mutants ?? []).filter((m) => m.location.start.line >= start && m.location.start.line <= end);
    own.set(file, [...(own.get(file) ?? []), ...there]);
  }
  const rows = [...own].map(([f, mutants]) => [f, tally(mutants)]);
  const { score } = tally([...own.values()].flat());
  const need = neededScore(rows, change.scores);
  const untested = untestedOf(change, files);
  return { score, need, untested, pass: (score ?? 100) >= need && untested.length === 0 };
}

/** Scores the shard directories under `dir` as the one run `plan` asked for. */
export function gather(plan, dir) {
  if (!Array.isArray(plan.shards) || (plan.mode !== "full" && plan.mode !== "changed") || typeof plan.scores !== "object") throw new Refusal("the plan is not a plan");
  const full = plan.mode === "full";
  if (full && plan.shards.length === 0) throw new Refusal("a full run without a shard judged nothing");
  const files = filesOf(plan, dir);
  const names = Object.keys(files).sort();
  const rows = names.map((f) => [f, tally(files[f].mutants)]);
  const all = tally(names.flatMap((f) => files[f].mutants));
  // Every mutant that ended in an error judged no test: only a plan without a mutant may have no score.
  const planned = plan.shards.reduce((n, s) => n + s.mutants, 0);
  if (all.score === null && (full || planned > 0)) throw new Refusal(`none of the ${planned} planned mutants was scored: each ended in an error or was ignored`);
  const need = full ? FLOOR : neededScore(rows, plan.scores);
  const change = full && plan.change !== undefined ? judgeChange(plan.change, files) : null;
  const untested = full ? (change?.untested ?? []) : untestedOf(plan, files);
  const pass = (all.score ?? 100) >= need && untested.length === 0 && (change?.pass ?? true);
  const missed = names.flatMap((f) => files[f].mutants.filter((m) => UNDETECTED.has(m.status)).map((m) => ({ f, m })));
  return { score: all.score, need, pass, untested, change, files, md: report(plan, { all, rows, need, pass, untested, missed, change }) };
}

function stryker(env) {
  const bin = join(SERVER, "node_modules", ".bin", process.platform === "win32" ? "stryker.cmd" : "stryker");
  // CI=1: vitest never writes a missing snapshot, so a mutant that renames a test cannot pass by recording a new one.
  const r = spawnSync(bin, ["run"], { cwd: SERVER, stdio: "inherit", env: { ...process.env, ...env, CI: "1" } });
  return r.status ?? 1;
}

const readPlan = (path) => JSON.parse(readFileSync(resolve(path), "utf8"));

async function planCommand(out, base, since) {
  if (!out) throw new Refusal("plan OUT.json [BASE] [SINCE]");
  if (base && !/^v\d+\.\d+\.\d+$/u.test(base)) throw new Refusal(`the base is a release tag vX.Y.Z, not '${base}'`);
  if (since && (base || !/^[0-9a-f]{40}$/u.test(since))) throw new Refusal(`a full run is told a commit of 40 hex digits to count from, not '${since}'`);
  const scope = scopeSince(base || null);
  const plan = { ...(await planOf(scope)), ...(since ? { change: changeOf(scopeSince(since)) } : {}) };
  writeFileSync(resolve(out), JSON.stringify(plan));
  const mutants = plan.shards.reduce((n, s) => n + s.mutants, 0);
  console.log(`${plan.mode === "full" ? "every mutant" : "the mutants of a change"} (${plan.why}): ${mutants} mutants of ${scope.chosen.length} statements in ${plan.shards.length} shard(s) of ${plan.shards.map((s) => s.seconds).join(", ")} s`);
  if (plan.change !== undefined) console.log(`held to more than the floor: ${plan.change.why}, ${plan.change.changed.length} statements changed, ${plan.change.judged.length} judged with them`);
  for (const x of plan.beside) console.log(`left to the nightly run of every mutant: ${x}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `mode=${plan.mode}\ncount=${plan.shards.length}\nparallel=${plan.mode === "full" ? PARALLEL_FULL : PARALLEL}\nshards=${JSON.stringify(plan.shards.map((_, i) => i + 1))}\n`);
  return 0;
}

function shardCommand(k, planFile, out) {
  if (!planFile || !out) throw new Refusal("shard K PLAN.json DIR");
  const shard = readPlan(planFile).shards[Number(k) - 1];
  if (shard === undefined) throw new Refusal(`the plan has no shard '${k}'`);
  const dir = resolve(out);
  mkdirSync(dir, { recursive: true });
  console.log(`mutation shard ${k}: ${shard.mutants} mutants of ${shard.ranges.length} statements, about ${shard.seconds} s`);
  if (shard.mutants === 0) {
    writeFileSync(join(dir, "mutation.json"), JSON.stringify({ files: {} }));
    return 0;
  }
  return stryker({ MUTATION_FILES: shard.ranges.join("\n"), MUTATION_SKIP: (shard.skip ?? []).join("\n"), MUTATION_REPORT_DIR: relative(SERVER, dir), MUTATION_BREAK: "none" });
}

function gatherCommand(planFile, dir, out) {
  if (!planFile || !dir || !out) throw new Refusal("gather PLAN.json DIR OUT.md");
  const g = gather(readPlan(planFile), resolve(dir));
  writeFileSync(resolve(out), g.md);
  writeFileSync(join(resolve(dir), "mutation.json"), JSON.stringify({ schemaVersion: "2", thresholds: { high: 85, low: FLOOR }, files: g.files }));
  console.log(g.md.split("\n")[0]);
  if (g.change !== null) console.log(g.md.split("\n").find((l) => l.startsWith("By itself, ")));
  for (const id of g.untested) console.log(`::error::nothing tests ${id}, which changed: none of its mutants was detected`);
  return g.pass ? 0 : 1;
}

function main([cmd, a, b, c]) {
  if (cmd === "full") return stryker({ MUTATION_REPORT_DIR: a ?? "reports/mutation" });
  if (cmd === "plan") return planCommand(a, b, c);
  if (cmd === "shard") return shardCommand(a, b, c);
  if (cmd === "gather") return gatherCommand(a, b, c);
  throw new Refusal(`unknown command '${cmd ?? ""}': full, plan, shard or gather`);
}

export { FLOOR, inScope };

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    console.error(`::error::mutation: ${e.message}`);
    process.exitCode = 2;
  }
}
