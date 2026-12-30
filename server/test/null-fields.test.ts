/**
 * No answer is lost by one field. Every field the contract allows to be null, or to be missing, is taken out of a full
 * answer, one at a time, and every tool that asks for that answer still answers, with no "null" or "undefined" said.
 * The coming release's contract where it is held (next-contract.ts), else the pinned one. In review of 2.25 a car
 * park without a name lost the whole find_nearby answer.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { ApiError } from "../src/api/client.js";
import { HANDLERS } from "../src/tools/handlers.js";
import { SessionWatches } from "../src/tools/context.js";
import { LATER, NEXT, type Answer } from "./next-contract.js";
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
const RELEASED = contractOf("api-openapi.json"), PROPOSED = contractOf("api-proposed.json");
const comingOf = (d: typeof NEXT): Contract => ({ schemas: d.components.schemas as Record<string, Schema>, answers: new Map(Object.entries(d.answers).map(([op, a]) => [op, a.schema as Schema])) });
let COMING = comingOf(NEXT);
// A proposed schema the released contract holds too names only the fields it adds.
const joined = Object.fromEntries(Object.entries(PROPOSED.schemas).map(([name, s]) => [name, { ...s, ...RELEASED.schemas[name], properties: { ...s.properties, ...RELEASED.schemas[name]?.properties } }]));
const PINNED: Contract = { schemas: { ...COMING.schemas, ...RELEASED.schemas, ...joined }, answers: new Map([...RELEASED.answers, ...PROPOSED.answers]) };

type Step = string | number;
/** A field that may be null or missing, by its path in the answer. */
type Gap = { path: Step[]; missing: boolean };

/** An answer that holds every field of its schema, one row a list, and the fields that may be taken out of it. */
function full(op: string): { answer: Answer; gaps: Gap[] } {
  const contract = COMING.answers.has(op) ? COMING : PINNED;
  const gaps: Gap[] = [];
  const make = (raw: Schema, path: Step[], within: readonly string[]): unknown => {
    const name = raw.$ref?.split("/").pop();
    if (name !== undefined && within.includes(name)) return null;
    const s = name === undefined ? raw : contract.schemas[name]!;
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
  const answer = make(contract.answers.get(op)!, [], []) as Answer;
  return { answer, gaps: gaps.filter((g) => g.path.length > 0) };
}

function without(answer: Answer, gap: Gap): Answer {
  const copy = structuredClone(answer);
  let at = copy as unknown as Record<Step, unknown>;
  for (const step of gap.path.slice(0, -1)) at = at[step] as Record<Step, unknown>;
  if (gap.missing) delete at[gap.path.at(-1)!]; else at[gap.path.at(-1)!] = null;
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
];

async function run(tool: string, args: Record<string, unknown>, answerFor: (op: string) => Answer, asked: Set<string>): Promise<CallToolResult> {
  const read = async (op: string) => {
    asked.add(op);
    if (!COMING.answers.has(op) && !PINNED.answers.has(op)) throw new ApiError("not_offered", op, 404);
    return answerFor(op);
  };
  const client: Record<string, unknown> = { get: read, post: read, config: {}, takes: async () => true, offers: async () => true, within: () => client };
  return HANDLERS[tool]!({ ...args, language: "en" }, { tool, language: "en", api: client, refreshWait: { totalMs: 0, pollMs: 1 }, watches: new SessionWatches() } as never);
}

describe.each([["the coming release", NEXT], ["the release after it", LATER]] as const)("an answer without one of its fields: %s", (_, document) => {
  beforeAll(() => { COMING = comingOf(document); });
  it.each(CALLS)("%s %j", async (tool, args) => {
    atMoment("2026-12-29T12:00:00Z");
    const answers = new Map<string, ReturnType<typeof full>>();
    const fullOf = (op: string) => { if (!answers.has(op)) answers.set(op, full(op)); return answers.get(op)!; };
    const asked = new Set<string>();
    const whole = await run(tool, args, (op) => structuredClone(fullOf(op).answer), asked);
    const said = (r: CallToolResult): string => (r.content[0] as { text: string }).text;
    const lost: string[] = [];
    if (whole.isError === true) lost.push(`the full answer: ${said(whole)}`);
    for (const op of asked) {
      if (!COMING.answers.has(op) && !PINNED.answers.has(op)) continue;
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
    expect([...asked].reduce((n, op) => n + (COMING.answers.has(op) || PINNED.answers.has(op) ? fullOf(op).gaps.length : 0), 0)).toBeGreaterThan(9);
    expect(lost).toEqual([]);
  }, 60_000);
});
