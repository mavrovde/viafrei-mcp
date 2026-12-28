#!/usr/bin/env node
// Mutation testing of the server, StrykerJS over stryker.config.mjs (.github/workflows/mutation.yml). A release judges,
// before it publishes, the mutants its change can have moved (scripts/mutation-scope.mjs); every mutant is
// judged once a night (.github/workflows/mutation-nightly.yml), and no release starts that run or waits for it.
//
// The plan names, for every shard, the line ranges of its statements and how many mutants Stryker makes of them. A dear
// statement is cut by its lines (cutStatement): its first piece is the whole of it without the lines of the others. The
// gather holds the reports to it: every planned mutant has exactly one final verdict, so a shard that skipped, lost or
// never judged one is a refusal and not a pass.
//
//   node scripts/mutation.mjs full [DIR]              the whole scope on this machine, floor 70 % (npm run mutation)
//   node scripts/mutation.mjs plan OUT.json [BASE]    the shards: since the tag BASE, or, without it, of everything (the
//                                                     nightly run); writes mode=, count=, parallel= and shards= (a JSON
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
 * The shards that run at once (mutation.yml's max-parallel). The account has 20 jobs at a time: a release leaves two, for
 * its other check and a pull request, and the nightly run, which may meet another repository's,
 * leaves twelve.
 */
export const PARALLEL = 18;
export const PARALLEL_FULL = 8;
/**
 * What a shard holds at most, in seconds of GitHub's faster runner. The slower one, which a third of the shards of run
 * 51709698086 got, needs twice as long, and a shard about 100 s before its first mutant. A mutant that hangs costs its
 * whole time limit, which no figure here knows: at 240 s one shard of 83 ran into the job's 15 minutes, twice (run
 * 51817235637), and the others took up to 11. A change that WAVE_S holds in one wave is judged with its users and tests,
 * a larger one alone. Two test runners share a machine since 2.22.2, not four (stryker.config.mjs), so a release takes
 * more and smaller shards (WAVE_S was 170); the full run stays, its shards took 2 to 6 minutes.
 */
export const WAVE_S = 110;
export const SHARD_S = 205;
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
  "src/prompts/types.ts": 45, "src/server-card.ts": 45, "src/tools/nearby.ts": 45, "src/tools/fuel.ts": 41,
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
  const longest = (shards) => Math.max(...shards.map((s) => s.seconds));
  // a piece of one line is never cut, so the dearest one may be longer than any budget
  const dearest = Math.max(...statements.map((s) => s.seconds));
  for (const [from, to, budget] of [[1, PARALLEL, WAVE_S], [PARALLEL, statements.length, SHARD_S]]) {
    for (let n = Math.min(from, statements.length); n <= Math.min(to, statements.length); n++) {
      const shards = deal(statements, n);
      if (longest(shards) <= Math.max(budget, dearest)) return shards;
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

function report(plan, { all, rows, need, pass, untested, missed }) {
  const line = (name, r) => `| ${name} | ${pct(r.score)} | ${r.killed} | ${r.timeout} | ${r.survived} | ${r.noCoverage} |`;
  return [
    `## Mutation testing (${plan.mode === "full" ? "every mutant" : plan.why}): ${pct(all.score)}, needed ${need.toFixed(2)} % — ${pass ? "pass" : "FAIL"}`,
    "",
    `${plan.shards.length} shards, ${rows.length} files, ${all.killed + all.timeout} of ${all.scored} scored mutants detected (${all.unscored} not scored: compile or runtime errors, ignored).`,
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
  const untested = full ? [] : untestedOf(plan, files);
  const pass = (all.score ?? 100) >= need && untested.length === 0;
  const missed = names.flatMap((f) => files[f].mutants.filter((m) => UNDETECTED.has(m.status)).map((m) => ({ f, m })));
  return { score: all.score, need, pass, untested, files, md: report(plan, { all, rows, need, pass, untested, missed }) };
}

function stryker(env) {
  const bin = join(SERVER, "node_modules", ".bin", process.platform === "win32" ? "stryker.cmd" : "stryker");
  // CI=1: vitest never writes a missing snapshot, so a mutant that renames a test cannot pass by recording a new one.
  const r = spawnSync(bin, ["run"], { cwd: SERVER, stdio: "inherit", env: { ...process.env, ...env, CI: "1" } });
  return r.status ?? 1;
}

const readPlan = (path) => JSON.parse(readFileSync(resolve(path), "utf8"));

async function planCommand(out, base) {
  if (!out) throw new Refusal("plan OUT.json [BASE]");
  if (base && !/^v\d+\.\d+\.\d+$/u.test(base)) throw new Refusal(`the base is a release tag vX.Y.Z, not '${base}'`);
  const scope = scopeSince(base || null);
  const plan = await planOf(scope);
  writeFileSync(resolve(out), JSON.stringify(plan));
  const mutants = plan.shards.reduce((n, s) => n + s.mutants, 0);
  console.log(`${plan.mode === "full" ? "every mutant" : "the mutants of a change"} (${plan.why}): ${mutants} mutants of ${scope.chosen.length} statements in ${plan.shards.length} shard(s) of ${plan.shards.map((s) => s.seconds).join(", ")} s`);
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
  for (const id of g.untested) console.log(`::error::nothing tests ${id}, which changed: none of its mutants was detected`);
  return g.pass ? 0 : 1;
}

function main([cmd, a, b, c]) {
  if (cmd === "full") return stryker({ MUTATION_REPORT_DIR: a ?? "reports/mutation" });
  if (cmd === "plan") return planCommand(a, b);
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
