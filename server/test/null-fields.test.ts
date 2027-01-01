/**
 * No answer is lost by one field. Every field the contract allows to be null, or to be missing, is taken out of a full
 * answer, one at a time, and every tool that asks for that answer still answers, with no "null" or "undefined" said.
 * The contract is the released one the server is built on. In review of 2.25 a car park
 * without a name lost the whole find_nearby answer. A name is taken out everywhere, allowed or not, as null and as "": the
 * places without one come with a later release, and an empty one leaves a hole in its line.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { ApiError } from "../src/api/client.js";
import { HANDLERS } from "../src/tools/handlers.js";
import { SessionWatches } from "../src/tools/context.js";
import type { Answer } from "./released.js";
import { atMoment } from "./moment.js";

type Schema = { $ref?: string; type?: string | string[]; enum?: unknown[]; format?: string; properties?: Record<string, Schema>; required?: string[]; items?: Schema; additionalProperties?: Schema | boolean; anyOf?: Schema[]; oneOf?: Schema[]; pattern?: string; minimum?: number };
type Contract = { schemas: Record<string, Schema>; answers: Map<string, Schema> };

type Document = { paths: Record<string, Record<string, { operationId?: string; responses?: Record<string, { content?: Record<string, { schema: Schema }> }> }>>; components?: { schemas?: Record<string, Schema> } };
function contractOf(file: string): Contract {
  const { paths, components } = JSON.parse(readFileSync(new URL(`./fixtures/${file}`, import.meta.url), "utf8")) as Document;
  return { schemas: components?.schemas ?? {}, answers: new Map(Object.values(paths).flatMap((p) => Object.values(p)).flatMap((o) => {
    const schema = Object.entries(o.responses ?? {}).find(([code]) => code.startsWith("2"))?.[1].content?.["application/json"]?.schema;
    return o.operationId === undefined || schema === undefined ? [] : [[o.operationId, schema] as const];
  })) };
}
const CONTRACT = contractOf("api-openapi.json");

type Step = string | number;
/** A field that may be null or missing, by its path in the answer. */
type Gap = { path: Step[]; missing: boolean; empty?: boolean };

/** An answer that holds every field of its schema, one row a list, and the fields that may be taken out of it. */
function full(op: string): { answer: Answer; gaps: Gap[] } {
  const gaps: Gap[] = [];
  const make = (raw: Schema, path: Step[], within: readonly string[]): unknown => {
    const name = raw.$ref?.split("/").pop();
    if (name !== undefined && within.includes(name)) return null;
    const s = name === undefined ? raw : CONTRACT.schemas[name]!;
    const inside = name === undefined ? within : [...within, name];
    const one = (s.anyOf ?? s.oneOf)?.find((x) => x.type !== "null");
    if (one !== undefined) return make(one, path, inside);
    const types = [s.type ?? "object"].flat();
    if (types.includes("null")) gaps.push({ path, missing: false });
    const type = types.find((t) => t !== "null");
    if (s.enum !== undefined) return s.enum.find((v) => v !== null);
    if (type === "array") return s.items === undefined || (s.items.type === "object" && s.items.properties === undefined) ? [] : [make(s.items, [...path, 0], inside)];
    if (type === "object") {
      return Object.fromEntries(Object.entries(s.properties ?? {}).map(([key, value]) => {
        if (!(s.required ?? []).includes(key)) gaps.push({ path: [...path, key], missing: true });
        return [key, make(value, [...path, key], inside)];
      }));
    }
    if (type === "boolean") return true;
    if (type === "integer" || type === "number") return path.at(-1) === "lat" ? 50 : path.at(-1) === "lon" ? 10 : Math.max(s.minimum ?? 1, 1);
    if (s.format === "date-time") return "2026-12-29T12:00:00Z";
    if (s.format === "date" || /asof|date|day$/iu.test(String(path.at(-1)))) return "2026-12-29";
    return "Text";
  };
  const answer = make(CONTRACT.answers.get(op)!, [], []) as Answer;
  return { answer, gaps: gaps.filter((g) => g.path.length > 0) };
}

function without(answer: Answer, gap: Gap): Answer {
  const copy = structuredClone(answer);
  let at = copy as unknown as Record<Step, unknown>;
  for (const step of gap.path.slice(0, -1)) at = at[step] as Record<Step, unknown>;
  if (gap.missing) delete at[gap.path.at(-1)!]; else at[gap.path.at(-1)!] = gap.empty === true ? "" : null;
  return copy;
}

const AT = { lat: 50, lon: 10 };
/** Every tool, and each way of asking it that reads another answer. */
const CALLS: readonly (readonly [tool: string, args: Record<string, unknown>])[] = [
  ["check_autobahn_traffic", { roads: ["A1"] }], ["find_cheapest_fuel", { ...AT, fuel: "e10" }], ["find_fuel_station", AT], ["find_parking", AT], ["find_parking", { road: "A1" }], ["find_parking", { ...AT, kind: "disabled_badge" }],
  ["find_parking", { ...AT, kind: "motorhome" }], ["find_parking", { ...AT, kind: "bicycle" }], ["check_road_status", AT], ["find_roadworks_ahead", { road: "A3" }], ["find_charging_station", AT], ["find_hydrogen_station", AT], ["find_speed_cameras", AT],
  ["find_place", { query: "Text" }], ["find_poi", { name: "Text" }], ["find_address", { query: "Text 1, Text" }], ["describe_location", AT], ["find_sharing", AT], ["get_driving_rules", { topic: "speed" }], ["get_driving_rules", { topic: "lez", ...AT }],
  ["find_nearby", { ...AT, categories: ["fuel", "charging", "parking", "station", "junction"] }], ["find_nearby", { ...AT, categories: ["groceries", "health", "food"] }],
  ["check_transit_disruption", { region: "Text" }], ["check_weather_warnings", AT], ["get_train_departures", { station: "Text" }], ["get_departures", { stop: "Text" }], ["get_departures", AT],
  ["check_station_facilities", { station: "Text" }], ["describe_station", { station: "Text" }], ["watch_situation", { kind: "road", key: "A1" }],
  ["watch_situation", { kind: "charger", key: "Text" }], ["watch_situation", { kind: "station", key: "Text" }], ["get_departures", { stop_id: "1:de:7" }], ["get_train_departures", { eva_no: "8000105" }], ["check_road_status", { place: "Bayern" }],
];

type Change = (op: string, answer: Answer) => void;
const only = (op: string, change: (a: Answer) => void): Change => (asked, answer) => { if (asked === op) change(answer); };
/** No town of the name is held, so the resolver is asked. */
const unheld = only("listPlaces", (a) => { a.data = []; });
/** The branches a full answer does not reach: the answer it reads, what the answers must say for it, and what is said in it alone. */
const BRANCHES: readonly (readonly [tool: string, args: Record<string, unknown>, what: string, reads: string, change: Change, says: RegExp])[] = [
  ["find_nearby", { ...AT, categories: ["groceries"] }, "an everyday place", "listNearby", only("listNearby", (a) => { a.data.needs[0].need = "groceries"; }), /^- groceries \(.*Text/mu],
  ["get_train_departures", { station: "Text" }, "a station without an EVA number", "listStationDepartures", only("listStations", (a) => { a.data[0].eva = null; a.data[0].evaNumbers = []; }), /^Text:\n- /mu],
  ["watch_situation", { kind: "charger", key: "Text" }, "a place of the resolver's", "resolvePlace", (op, a) => { unheld(op, a); only("listChargingOptions", (x) => { x.data[0].place.sourceEnded = false; })(op, a); }, /nearest charging site with live occupancy/u],
  ["find_nearby", { place: "Text" }, "names to choose between", "resolvePlace", (op, a) => { unheld(op, a); only("resolvePlace", (x) => { x.data = null; x.meta.unresolved = "ambiguous"; })(op, a); }, /^1\. Text/mu],
];
const ALL = [...CALLS.map(([tool, args]) => ({ title: `${tool} ${JSON.stringify(args)}`, tool, args, change: (() => undefined) as Change, reads: undefined, says: undefined })), ...BRANCHES.map(([tool, args, what, reads, change, says]) => ({ title: `${tool}: ${what}`, tool, args, change, reads, says }))];

/** The full answer as a branch changes it, with the fields it still holds. */
function changed(op: string, change: Change): ReturnType<typeof full> {
  const { answer, gaps } = full(op);
  change(op, answer);
  const held = ({ path }: Gap): boolean => path.slice(0, -1).reduce<unknown>((at, step) => (at as Record<Step, unknown> | null | undefined)?.[step], answer) != null;
  return { answer, gaps: gaps.filter(held) };
}

it("every tool is asked; stop_watch alone reads no answer", () => {
  expect([...new Set([...CALLS.map(([tool]) => tool), "stop_watch"])].sort()).toEqual(Object.keys(HANDLERS).sort());
});

async function run(tool: string, args: Record<string, unknown>, answerFor: (op: string) => Answer, asked: Set<string>): Promise<CallToolResult> {
  const read = async (op: string) => {
    asked.add(op);
    if (!CONTRACT.answers.has(op)) throw new ApiError("not_offered", op, 404);
    return answerFor(op);
  };
  const client: Record<string, unknown> = { get: read, post: read, config: {}, within: () => client };
  return HANDLERS[tool]!({ ...args, language: "en" }, { tool, language: "en", api: client, refreshWait: { totalMs: 0, pollMs: 1 }, watches: new SessionWatches() } as never);
}

/** The name of a thing of the answer itself, and of a place its meta offers; what else the meta says (credits, sources) is ours and always named. */
function namesIn(value: unknown, path: Step[] = []): Step[][] {
  if (typeof value !== "object" || value === null || (path[0] === "meta" && path.length > 1 && path[1] !== "suggestions")) return [];
  return Object.entries(value).flatMap(([key, v]) => [
    ...(key === "name" && typeof v === "string" ? [[...path, key]] : []), ...namesIn(v, [...path, Array.isArray(value) ? Number(key) : key]),
  ]);
}
/** Where a line has a hole: a list's mark, a colon, a comma or a quote with nothing behind it. */
const HOLE = /^(?:- |\d+\. |• )?(?:\s*[—(,;:]|$)|(?:: |; |, )[—(,;:]|""|\(\)|  \(| ,|\S {2}\S/u;

describe("an answer with a place, a stop or a thing without a name", () => {
  it.each(ALL)("$title", async ({ tool, args, change, reads, says }) => {
    atMoment("2026-12-29T12:00:00Z");
    const answerOf = (op: string): Answer => changed(op, change).answer;
    const asked = new Set<string>();
    const lines = (r: CallToolResult): string[] => (r.content[0] as { text: string }).text.split("\n").filter((l) => l !== "");
    const whole = lines(await run(tool, args, answerOf, asked));
    if (says !== undefined) expect(whole.join("\n")).toMatch(says);
    if (reads !== undefined) expect([...asked]).toContain(reads);
    const before = new Set(whole.filter((l) => HOLE.test(l)));
    const lost: string[] = [];
    for (const op of asked) {
      if (!CONTRACT.answers.has(op)) continue;
      for (const path of namesIn(answerOf(op))) {
        for (const empty of [false, true]) {
          const name = `${op} ${path.join(".")} ${empty ? "empty" : "null"}`;
          try {
            const r = await run(tool, args, (o) => (o === op ? without(answerOf(op), { path, missing: false, empty }) : answerOf(o)), new Set());
            if (r.isError === true) lost.push(`${name}: refused, ${lines(r)[0]!.slice(0, 160)}`);
            lost.push(...lines(r).filter((l) => /\bnull\b|undefined/u.test(l) || (HOLE.test(l) && !before.has(l))).map((l) => `${name}: ${l.slice(0, 160)}`));
          } catch (err) {
            lost.push(`${name}: ${String(err).slice(0, 120)}`);
          }
        }
      }
    }
    expect(lost).toEqual([]);
  }, 60_000);
});

describe("an answer without one of its fields", () => {
  it.each(ALL)("$title", async ({ tool, args, change }) => {
    atMoment("2026-12-29T12:00:00Z");
    const answers = new Map<string, ReturnType<typeof full>>();
    const fullOf = (op: string) => { if (!answers.has(op)) answers.set(op, changed(op, change)); return answers.get(op)!; };
    const asked = new Set<string>();
    const whole = await run(tool, args, (op) => structuredClone(fullOf(op).answer), asked);
    const said = (r: CallToolResult): string => (r.content[0] as { text: string }).text;
    const lost: string[] = [];
    if (whole.isError === true) lost.push(`the full answer: ${said(whole)}`);
    for (const op of asked) {
      if (!CONTRACT.answers.has(op)) continue;
      for (const gap of fullOf(op).gaps) {
        const name = `${op} ${gap.path.join(".")} ${gap.missing ? "missing" : "null"}`;
        try {
          const r = await run(tool, args, (o) => (o === op ? without(fullOf(op).answer, gap) : structuredClone(fullOf(o).answer)), new Set());
          const text = said(r);
          if (r.isError === true) lost.push(`${name}: refused, ${text.slice(0, 160)}`);
          if (/\b(?:null|undefined|NaN|Invalid Date)\b/u.test(text)) lost.push(`${name}: ${text.split("\n").find((l) => /null|undefined|NaN|Invalid/u.test(l))!.slice(0, 160)}`);
        } catch (err) {
          lost.push(`${name}: ${String(err).slice(0, 120)}`);
        }
      }
    }
    expect([...asked].reduce((n, op) => n + (CONTRACT.answers.has(op) ? fullOf(op).gaps.length : 0), 0)).toBeGreaterThan(9);
    expect(lost).toEqual([]);
  }, 60_000);
});
