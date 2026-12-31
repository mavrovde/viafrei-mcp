#!/usr/bin/env node
// What the mutants of every statement cost and what every file scored, from the report of one FULL run:
// scripts/mutation-costs.json, by which scripts/mutation.mjs deals the shards and holds a changed file to its old score.
//
//   node scripts/mutation-costs.mjs REPORT.json RUN_ID > scripts/mutation-costs.json
//
// REPORT.json is the full run's merged report (the artefact mutation-report, mutation.json), made on THIS tree. The gate
// of a full run writes the next file into the same artefact; commit it with the next change. An old file only deals the
// shards less evenly: a new statement costs what its file's others do, a new file the average.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mutantsOf } from "./mutation.mjs";
import { COSTS_FILE, SERVER, inScope, scoresAt, statementsOf } from "./mutation-scope.mjs";

/**
 * Seconds of a shard per mutant, beside about 150 s a shard needs before its first one: a fixed part and one for each test
 * that covers it, fitted by least squares to the 179 shards run 52750438366 finished (median error 15 %). A mutant nobody
 * detects runs every test that covers it to the end, nine times the cost of one the first test kills; a static mutant
 * runs the suite up to the first test that fails; one no test covers runs nothing.
 */
const COST = { mutant: 0.57, killedTest: 0.0022, survivedTest: 0.019, staticKilled: 2.9, staticAlive: 24 };
/**
 * Seconds per mutant of a statement the report does not hold: its shard ran into the job's time limit (15 minutes), so
 * the statement is one that costs more than was thought, or it lay beside one. The slowest shard so far spent 5.7 s on
 * each (131 mutants, 750 s). Too much only costs a shard more; the average again would run into the limit every night.
 */
const CUT_OFF = 6;
/** A statement within this many seconds of its file's average has no line of its own. */
const NEAR = 3;

export const cost = (m) => {
  if (m.static === true) return m.status === "Killed" ? COST.staticKilled : COST.staticAlive;
  return m.status === "NoCoverage" ? 0 : COST.mutant + (m.status === "Survived" ? COST.survivedTest : COST.killedTest) * (m.coveredBy ?? []).length;
};
const DETECTED = new Set(["Killed", "Timeout"]);
const SCORED = new Set(["Killed", "Timeout", "Survived", "NoCoverage"]);
const round = (x, digits) => Number(x.toFixed(digits));

/** The line of every mutant there is, by file, counted from 1 as the report and the statements count them (the instrumenter counts from 0). */
export async function plannedLines(files, root = SERVER) {
  const lines = new Map();
  for (const m of await mutantsOf(files.map((f) => `${f}:1-1000000`), root)) lines.set(m.file, [...(lines.get(m.file) ?? []), m.line + 1]);
  return lines;
}

/**
 * The costs file's content from a report's files and the sources as they were judged. `planned(file)`, where given, holds
 * the line of every mutant there is: a statement the report has only in part (a shard that was cut off) counts for as
 * many as it has, one it does not have at all for CUT_OFF seconds a mutant, or for what it cost
 * before (`known`) if that is more, and the file keeps the score `before` gives it, or none.
 */
export function costsOf(files, read, run, { planned = null, before = {}, known: old = {} } = {}) {
  const statements = {};
  const out = {};
  let seconds = 0;
  let nodes = 0;
  for (const [file, { mutants }] of Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const sts = statementsOf(file, read(file)).map((st) => ({ ...st, seconds: 0, judged: 0, unknown: false }));
    for (const m of mutants) {
      const line = m.location.start.line;
      const st = sts.find((s) => s.start <= line && line <= s.end);
      if (st === undefined) throw new Error(`mutant ${m.id} at ${file}:${line} lies in no statement: the report is of another tree`);
      st.seconds += cost(m);
      st.judged++;
    }
    let whole = true;
    for (const st of planned === null ? [] : sts) {
      const all = planned(file).filter((line) => st.start <= line && line <= st.end).length;
      if (st.judged >= all) continue;
      whole = false;
      if (st.judged === 0) Object.assign(st, { unknown: true, seconds: Math.max(all * CUT_OFF, old[st.key] ?? 0) });
      else st.seconds *= all / st.judged;
    }
    const known = sts.filter((st) => !st.unknown);
    const scored = mutants.filter((m) => SCORED.has(m.status));
    const own = known.reduce((n, s) => n + s.seconds, 0);
    const weight = known.reduce((n, s) => n + s.weight, 0);
    const perNode = weight === 0 ? 0 : own / weight;
    seconds += own;
    nodes += weight;
    out[file] = { perNode: round(perNode, 4), score: !whole ? (before[file] ?? null) : scored.length === 0 ? null : round((100 * scored.filter((m) => DETECTED.has(m.status)).length) / scored.length, 2) };
    for (const s of sts) if (s.unknown || Math.abs(s.seconds - s.weight * perNode) > NEAR) statements[s.key] = round((statements[s.key] ?? 0) + s.seconds, 1);
  }
  return { _about: "Seconds of the mutants of a statement, per syntax node of a file, and each file's score, from one full run (scripts/mutation-costs.mjs).", measuredIn: run, perNode: round(nodes === 0 ? 0 : seconds / nodes, 4), files: out, statements };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [report, run] = process.argv.slice(2);
  if (!report || !run) {
    console.error("usage: node scripts/mutation-costs.mjs REPORT.json RUN_ID");
    process.exit(2);
  }
  const { files } = JSON.parse(readFileSync(report, "utf8"));
  const scope = new Set(inScope());
  const known = Object.fromEntries(Object.entries(files).filter(([f]) => scope.has(f)));
  const lines = await plannedLines([...scope]);
  const last = existsSync(join(SERVER, COSTS_FILE)) ? readFileSync(join(SERVER, COSTS_FILE), "utf8") : null;
  const costs = costsOf(known, (f) => readFileSync(join(SERVER, f), "utf8"), `mutation.yml run ${run}`, { planned: (f) => lines.get(f) ?? [], before: scoresAt(last), known: last === null ? {} : JSON.parse(last).statements });
  process.stdout.write(`${JSON.stringify(costs, null, 1)}\n`);
}
