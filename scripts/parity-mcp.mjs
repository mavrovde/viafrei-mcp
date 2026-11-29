#!/usr/bin/env node
/**
 * Parity runner: asks two MCP servers the same tool calls and tells, tool by tool and
 * language by language, where their answers differ.
 *
 *   node scripts/parity-mcp.mjs --old '<command>' --new '<command>' --calls <calls.json>
 *        [--langs de,en] [--stub-log <file>] [--out <table.md>] [--jobs 4]
 *        [--budget-s 600] [--call-timeout-s 30] [--serial <tool,tool> --serial-gap-ms N] [--ordered <tool,tool>]
 *
 * Both servers are started over stdio from their commands (run by /bin/sh, with this
 * process's environment), side by side, and every call goes to both at once.
 * `calls.json` is a list of `{ "tool": "<name>", "args": { … }, "kind": "golden"|"error" }`;
 * each call is asked once per language, with `language` set to it.
 *
 * What is compared, per call: isError, the content text, structuredContent, and the
 * `_meta` members attribution, license, purposeNote, conditionNote and shareAlike.
 * Normalised: only `asOf` and `requestId` (left out wherever they stand) and the order
 * of an object's keys. Nothing relative to now is rewritten: a pair that differs in a
 * time, an age or a minute count is a difference, marked `clock?` in the first-diff
 * column so a reader can tell it from a real one.
 *
 * A pair is one of: identical; order only (equal once every array and the text's lines
 * are sorted); numeric only (equal once every number is blanked); differing. A call
 * missing on one side (the tool not listed, a protocol error, a time-out) is differing.
 * The old answer is also judged on its own: empty (an error, or every top-level list
 * empty) and stale (a `stale: true`, a stale freshness, an `answered: false`).
 *
 * Exit: 0 every pair identical; 1 a pair is not identical; 2 the run proves nothing:
 * the provider stub logged a request it does not know (`--stub-log` not empty), a tool
 * has no old answer that is neither empty nor stale (the seed does not reach it), a
 * server does not start, or the budget ran out.
 */
import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const DROPPED = new Set(["asOf", "requestId"]);
// errorCode and errorReason too: a refusal with the wrong code is a wrong fact, never "identical" (mcp #262).
const META_KEYS = ["attribution", "license", "purposeNote", "conditionNote", "shareAlike", "errorCode", "errorReason"];

/** The value with asOf/requestId left out at every depth and object keys sorted. */
export function normalise(v) {
  if (Array.isArray(v)) return v.map(normalise);
  if (v !== null && typeof v === "object") {
    const out = {};
    for (const k of Object.keys(v).sort()) if (!DROPPED.has(k)) out[k] = normalise(v[k]);
    return out;
  }
  return v;
}

const canon = (v) => JSON.stringify(v ?? null);

/** What a tool result is compared on. `null` result = the call did not answer. */
export function viewOf(result) {
  const content = Array.isArray(result?.content) ? result.content : [];
  const meta = result?._meta ?? {};
  const pick = {};
  for (const k of META_KEYS) if (k in meta) pick[k] = meta[k];
  return {
    isError: result?.isError === true,
    text: content.filter((c) => c?.type === "text").map((c) => c.text).join("\n"),
    structuredContent: normalise(result?.structuredContent ?? null),
    meta: normalise(pick),
  };
}

const sortDeep = (v) => {
  if (Array.isArray(v)) return v.map(sortDeep).map(canon).sort().map((s) => JSON.parse(s));
  if (v !== null && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sortDeep(x)]));
  return v;
};
const NUM = /-?\d+(?:[.,]\d+)?/gu;
const blankDeep = (v) => {
  if (typeof v === "number") return "#";
  if (typeof v === "string") return v.replace(NUM, "#");
  if (Array.isArray(v)) return v.map(blankDeep);
  if (v !== null && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blankDeep(x)]));
  return v;
};
const lines = (t) => t.split("\n");

/** The first place two views differ: { path, old, new }. */
export function firstDiff(a, b, path = "") {
  if (canon(a) === canon(b)) return null;
  if (typeof a === "string" && typeof b === "string" && path === "text") {
    const la = lines(a), lb = lines(b);
    for (let i = 0; i < Math.max(la.length, lb.length); i++) if (la[i] !== lb[i]) return { path: `text line ${i + 1}`, old: la[i] ?? "(none)", new: lb[i] ?? "(none)" };
  }
  const bothObj = a !== null && b !== null && typeof a === "object" && typeof b === "object" && Array.isArray(a) === Array.isArray(b);
  if (bothObj) {
    const keys = Array.isArray(a) ? [...Array(Math.max(a.length, b.length)).keys()] : [...new Set([...Object.keys(a), ...Object.keys(b)])];
    for (const k of keys) {
      const sub = Array.isArray(a) ? `${path}[${k}]` : path === "" ? String(k) : `${path}.${k}`;
      if (Array.isArray(a) ? k >= a.length : !(k in a)) return { path: sub, old: "(absent)", new: b[k] };
      if (Array.isArray(b) ? k >= b.length : !(k in b)) return { path: sub, old: a[k], new: "(absent)" };
      const d = firstDiff(a[k], b[k], sub);
      if (d) return d;
    }
  }
  return { path: path || "(answer)", old: a, new: b };
}

const TIMEISH = /\b\d{4}-\d\d-\d\dT\d\d:\d\d|\b\d{1,2}:\d\d\b|\bvor \d+ ?Min|\b\d+ ?min(?:utes?)? ago\b|\b\d+ ?Min\.?\b/iu;
const TIME_PATH = /(?:At|age|Age|Min|_min|minutes|Minutes|since|Since|time|Time|delay|Delay)\]?$/u;
/** A difference that a clock between the two calls of a pair could explain. */
export function clockish(d) {
  if (d === null) return false;
  const s = (v) => (typeof v === "string" ? v : canon(v));
  if (TIME_PATH.test(d.path)) return true;
  return TIMEISH.test(s(d.old)) && TIMEISH.test(s(d.new));
}

const TIME_TOKENS = new RegExp(TIMEISH.source, "giu");
const TIME_KEY = /(?:At|age|Age|Min|_min|minutes|Minutes|since|Since|time|Time|delay|Delay)$/u;
/** The view with every time token blanked, in its text and every value, and every time-named field's value. */
export function unclocked(v, key = "") {
  if (TIME_KEY.test(key) && v !== null && typeof v !== "object") return "⏱";
  if (typeof v === "string") return v.replace(TIME_TOKENS, "⏱");
  if (Array.isArray(v)) return v.map((x) => unclocked(x));
  if (v !== null && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unclocked(x, k)]));
  return v;
}

/** identical | order only | numeric only | differing, and the first diff. */
export function classify(oldView, newView) {
  if (oldView === null || newView === null) return { verdict: "differing", diff: { path: "(call)", old: oldView === null ? "(missing)" : "(answered)", new: newView === null ? "(missing)" : "(answered)" } };
  if (canon(oldView) === canon(newView)) return { verdict: "identical", diff: null };
  const diff = firstDiff(oldView, newView);
  const sorted = (v) => ({ ...v, text: lines(v.text).sort().join("\n"), structuredContent: sortDeep(v.structuredContent), meta: sortDeep(v.meta) });
  if (canon(sorted(oldView)) === canon(sorted(newView))) return { verdict: "order only", diff };
  if (canon(blankDeep(oldView)) === canon(blankDeep(newView))) return { verdict: "numeric only", diff };
  return { verdict: "differing", diff };
}

/**
 * Declared equivalences (owner 2026-11-25, semantic parity): two wordings of the same fact, each with its reason. A
 * pair whose texts become equal once every declared line pair is set aside is class B. Empty until one is declared.
 */
export const EQUIVALENCES = [];

const isSubsetOf = (a, b) => {
  if (a === null || typeof a !== "object") return canon(a) === canon(b);
  if (b === null || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  return Object.keys(a).every((k) => k in b && isSubsetOf(a[k], b[k]));
};
const strip = (text, side, eq) => lines(text).filter((l) => !eq.some((e) => e[side].test(l))).join("\n");

/**
 * The class of a judged pair by meaning (mcp #262): null when identical; D when the old answer is empty or stale (the
 * seed or fixture, not the server, a refusal aside); A when the fact is wrong or missing, which a different isError, errorCode or
 * errorReason always is; B for the same meaning (another order, a clock between the two calls, a declared
 * equivalence, its reason given); C when the new answer says everything the old one does and more.
 */
export function classOf(oldView, newView, verdict, diff, judged, tool, equivalences = EQUIVALENCES) {
  if (verdict === "identical") return null;
  if (oldView === null || newView === null) return { class: "A", reason: "one side did not answer" };
  // A refusal is judged by its code first: an old error answer counts as "empty", yet a wrong code is a wrong fact.
  for (const k of ["errorCode", "errorReason"]) if (canon(oldView.meta[k]) !== canon(newView.meta[k])) return { class: "A", reason: `_meta.${k} differs` };
  if (oldView.isError !== newView.isError) return { class: "A", reason: "isError differs" };
  if (!oldView.isError && (judged.empty || judged.stale)) return { class: "D", reason: judged.stale ? "old answer stale" : "old answer empty" };
  if (verdict === "order only") return { class: "B", reason: "order only" };
  // A clock between the two calls explains a pair only where nothing but its time tokens differs, in the whole view.
  if (canon(unclocked(oldView)) === canon(unclocked(newView))) return { class: "B", reason: "a clock between the two calls" };
  const sameRest = canon(oldView.meta) === canon(newView.meta) && canon(oldView.structuredContent) === canon(newView.structuredContent);
  const eq = equivalences.find((e) => (e.tool === undefined || e.tool === tool) && sameRest && strip(oldView.text, "old", [e]) === strip(newView.text, "new", [e]));
  if (eq !== undefined) return { class: "B", reason: eq.reason };
  const newLines = new Set(lines(newView.text));
  if (lines(oldView.text).every((l) => newLines.has(l)) && canon(oldView.meta) === canon(newView.meta) && isSubsetOf(oldView.structuredContent, newView.structuredContent)) {
    return { class: "C", reason: "new says all of old, and more" };
  }
  return { class: "A", reason: diff === null ? "differs" : `differs at ${diff.path}` };
}

const findDeep = (v, pred) => {
  if (Array.isArray(v)) return v.some((x) => findDeep(x, pred));
  if (v !== null && typeof v === "object") return Object.entries(v).some(([k, x]) => pred(k, x) || findDeep(x, pred));
  return false;
};
/** The old answer on its own: empty, stale, or a usable answer. */
export function judgeOld(view) {
  if (view === null || view.isError) return { empty: true, stale: false };
  const sc = view.structuredContent;
  const lists = sc !== null && typeof sc === "object" && !Array.isArray(sc) ? Object.values(sc).filter(Array.isArray) : [];
  const empty = lists.length > 0 && lists.every((l) => l.length === 0);
  const stale = findDeep(sc, (k, x) => (k === "stale" && x === true) || (k === "freshness" && (x === "stale" || x === "outdated")) || (k === "answered" && x === false));
  return { empty, stale };
}

const short = (v) => {
  const s = typeof v === "string" ? v : canon(v);
  return s.length > 70 ? `${s.slice(0, 67)}...` : s;
};
const cell = (s) => String(s).replaceAll("|", "\\|").replaceAll("\n", " ");

/** The table, from the judged pairs. */
export function tableOf(rows) {
  const by = new Map();
  for (const r of rows) {
    const key = `${r.tool}\u0000${r.lang}`;
    if (!by.has(key)) by.set(key, { tool: r.tool, lang: r.lang, calls: 0, identical: 0, "order only": 0, "numeric only": 0, differing: 0, empty: 0, stale: 0, first: "", A: 0, B: 0, C: 0, D: 0 });
    const t = by.get(key);
    t.calls++;
    t[r.verdict]++;
    if (r.old.empty) t.empty++;
    if (r.old.stale) t.stale++;
    if (r.class) t[r.class.class]++;
    if (t.first === "" && r.verdict !== "identical" && r.diff) t.first = `${clockish(r.diff) ? "clock? " : ""}${r.diff.path}: ${short(r.diff.old)} → ${short(r.diff.new)}`;
  }
  const out = ["| tool | lang | calls | identical | order only | numeric only | differing | empty | stale | first diff | A | B | C | D |", "|-|-|-|-|-|-|-|-|-|-|-|-|-|-|"];
  for (const t of [...by.values()].sort((a, b) => (a.tool === b.tool ? a.lang.localeCompare(b.lang) : a.tool.localeCompare(b.tool)))) {
    out.push(`| ${t.tool} | ${t.lang} | ${t.calls} | ${t.identical} | ${t["order only"]} | ${t["numeric only"]} | ${t.differing} | ${t.empty} | ${t.stale} | ${cell(t.first)} | ${t.A} | ${t.B} | ${t.C} | ${t.D} |`);
  }
  return out.join("\n");
}

/** Tools without a single old answer that is neither empty nor stale. */
export function seedGaps(rows) {
  const ok = new Map();
  for (const r of rows) ok.set(r.tool, (ok.get(r.tool) ?? false) || (!r.old.empty && !r.old.stale));
  return [...ok].filter(([, v]) => !v).map(([k]) => k).sort();
}

/** Unknown requests the provider stub logged: one per non-empty line. */
export function stubUnknown(path) {
  if (path === undefined || !existsSync(path) || statSync(path).size === 0) return [];
  return readFileSync(path, "utf8").split("\n").filter((l) => l.trim() !== "");
}

/**
 * The calls of `serial` tools leave the parallel pool and run one after another, `gapMs` apart
 * (--serial <tool,tool> --serial-gap-ms N): a tool whose two servers share one provider budget
 * (the train board: today's server's on-demand reads and the live ingestor's refreshes draw on
 * the same per-minute DB budget) is asked slower than that budget, so a refusal by the budget
 * is never counted as a difference.
 */
export function schedule(work, serial, ordered = []) {
  const lane = new Set(serial);
  const inOrder = new Set(ordered.filter((t) => !lane.has(t)));
  return {
    parallel: work.filter((c) => !lane.has(c.tool) && !inOrder.has(c.tool)),
    serial: work.filter((c) => lane.has(c.tool)),
    ordered: work.filter((c) => inOrder.has(c.tool)),
  };
}

function parseArgs(argv) {
  const o = { langs: "de,en", jobs: "4", "budget-s": "600", "call-timeout-s": "30", serial: "", "serial-gap-ms": "0", ordered: "" };
  for (let i = 0; i < argv.length; i += 2) {
    const k = argv[i];
    if (!k?.startsWith("--") || argv[i + 1] === undefined) return null;
    o[k.slice(2)] = argv[i + 1];
  }
  return o.old && o.new && o.calls ? o : null;
}

async function connect(label, command) {
  const client = new Client({ name: `parity-${label}`, version: "1" });
  const transport = new StdioClientTransport({ command: "/bin/sh", args: ["-c", command], env: process.env, stderr: "pipe" });
  const err = [];
  transport.stderr?.on("data", (b) => { err.push(String(b)); if (err.length > 50) err.shift(); });
  try {
    await client.connect(transport);
  } catch (e) {
    throw new Error(`${label} server did not start: ${e.message}; stderr: ${err.join("").slice(-800)}`);
  }
  const { tools } = await client.listTools();
  return { client, tools: new Set(tools.map((t) => t.name)), close: () => client.close() };
}

async function ask(side, call, timeoutMs) {
  if (!side.tools.has(call.tool)) return null;
  try {
    return await side.client.callTool({ name: call.tool, arguments: call.args }, undefined, { timeout: timeoutMs });
  } catch {
    return null;
  }
}

async function main(argv) {
  const o = parseArgs(argv);
  if (o === null) {
    console.error("usage: parity-mcp.mjs --old '<command>' --new '<command>' --calls <calls.json> [--langs de,en] [--stub-log <file>] [--out <file>] [--jobs N] [--budget-s N] [--call-timeout-s N] [--serial <tool,tool>] [--serial-gap-ms N] [--ordered <tool,tool>]");
    return 2;
  }
  const calls = JSON.parse(readFileSync(o.calls, "utf8"));
  if (!Array.isArray(calls) || calls.length === 0) { console.error(`parity: ${o.calls} holds no call`); return 2; }
  const langs = o.langs.split(",").map((s) => s.trim()).filter(Boolean);
  const deadline = Date.now() + Number(o["budget-s"]) * 1000;
  const timeoutMs = Number(o["call-timeout-s"]) * 1000;
  // one side that does not start: the other, if it did, is closed too, never left running
  const started = await Promise.allSettled([connect("old", o.old), connect("new", o.new)]);
  const failedSide = started.find((s) => s.status === "rejected");
  if (failedSide !== undefined) {
    await Promise.all(started.filter((s) => s.status === "fulfilled").map((s) => s.value.close()));
    console.error(`parity: ${failedSide.reason.message}`);
    return 2;
  }
  const [oldS, newS] = started.map((s) => s.value);
  const work = langs.flatMap((lang) => calls.map((c) => ({ ...c, lang, args: { ...c.args, language: lang } })));
  const rows = [];
  const list = (v) => v.split(",").map((s) => s.trim()).filter(Boolean);
  const lanes = schedule(work, list(o.serial), list(o.ordered));
  const gapMs = Number(o["serial-gap-ms"]);
  let next = 0, outOfTime = false;
  const pair = async (call) => {
    const [a, b] = await Promise.all([ask(oldS, call, timeoutMs), ask(newS, call, timeoutMs)]);
    const oldView = a === null ? null : viewOf(a), newView = b === null ? null : viewOf(b);
    const judged = classify(oldView, newView), old = judgeOld(oldView);
    rows.push({ tool: call.tool, lang: call.lang, kind: call.kind ?? "golden", ...judged, old, class: classOf(oldView, newView, judged.verdict, judged.diff, old, call.tool), ...(process.env.PARITY_ROWS ? { args: call.args, views: { old: oldView, new: newView } } : {}) });
  };
  const worker = async () => {
    while (next < lanes.parallel.length) {
      if (Date.now() > deadline) { outOfTime = true; return; }
      await pair(lanes.parallel[next++]);
    }
  };
  const serialWorker = async () => {
    for (const [i, call] of lanes.serial.entries()) {
      if (Date.now() > deadline) { outOfTime = true; return; }
      if (i > 0 && gapMs > 0) await new Promise((r) => setTimeout(r, gapMs));
      await pair(call);
    }
  };
  // The calls of `ordered` tools run one after another in the corpus order, with no gap: a tool whose
  // answer depends on the calls before it in the session (watch_situation's id and its "n of 10",
  // stop_watch's target) is asked in the same order on both servers, never in completion order.
  const orderedWorker = async () => {
    for (const call of lanes.ordered) {
      if (Date.now() > deadline) { outOfTime = true; return; }
      await pair(call);
    }
  };
  await Promise.all([serialWorker(), orderedWorker(), ...Array.from({ length: Math.max(1, Number(o.jobs)) }, worker)]);
  await Promise.all([oldS.close(), newS.close()]);
  const table = tableOf(rows);
  console.log(table);
  if (o.out) writeFileSync(o.out, `${table}\n`);
  // every pair with both answers, one JSON line each, for reading a difference (PARITY_ROWS=<file>)
  if (process.env.PARITY_ROWS) writeFileSync(process.env.PARITY_ROWS, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  const unknown = stubUnknown(o["stub-log"]);
  const gaps = seedGaps(rows);
  if (outOfTime) console.error(`parity: the budget of ${o["budget-s"]} s ran out after ${rows.length} of ${work.length} calls`);
  if (unknown.length > 0) console.error(`parity: the provider stub saw ${unknown.length} request(s) it does not know, first: ${unknown[0]}`);
  if (gaps.length > 0) console.error(`parity: no old answer that is neither empty nor stale for: ${gaps.join(", ")} (the seed does not reach them)`);
  if (outOfTime || unknown.length > 0 || gaps.length > 0) return 2;
  const off = rows.filter((r) => r.verdict !== "identical").length;
  const n = (c) => rows.filter((r) => r.class?.class === c).length;
  console.error(`parity: ${rows.length} pairs, ${rows.length - off} identical, ${off} not (A ${n("A")}, B ${n("B")}, C ${n("C")}, D ${n("D")})`);
  return off === 0 ? 0 : 1;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exitCode = await main(process.argv.slice(2));
export { main };
