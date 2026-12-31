/**
 * What a question costs the process, for every tool at its largest answers (large-api.ts): memory outside the JavaScript
 * heap, which no limit of the heap bounds, is what a formatter for every date and number costs (src/formatters.ts).
 *
 * Two bounds: a question asked again makes no formatter, exactly; and the process grows by no more than GROWTH_MIB over
 * ROUNDS further questions, whatever it is that grows.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { formattersKept, MOST_KEPT } from "../src/formatters.js";
import { LANGUAGES, TOOL_RESULT_CHARS } from "../src/presentation.js";
import { fitting } from "../src/tools/handlers.js";
import { connect, textOf } from "./harness.js";
import { largeApi } from "./large-api.js";
import { TOOL_CASES } from "./tool-cases.js";

const MIB = 1024 * 1024;
/** How often each question is asked again, and what the process may grow by in all of them. */
const ROUNDS = 5, GROWTH_MIB = 60;

const AT = { lat: 50.8, lon: 6.48 };
/** The questions that read or list the most, beside one of every tool. */
const LARGEST: readonly { tool: string; args: Record<string, unknown> }[] = [
  { tool: "check_autobahn_traffic", args: { roads: ["A4"], ...AT, radius_km: 12, limit: 30 } },
  { tool: "check_autobahn_traffic", args: { roads: ["A1", "A3", "A4", "A7", "A9"], limit: 30 } },
  { tool: "check_autobahn_traffic", args: { land: "nordrhein-westfalen", limit: 30 } },
  { tool: "check_autobahn_traffic", args: { ...AT, radius_km: 50, limit: 30 } },
  { tool: "check_road_status", args: { road: "A4", horizon_days: 14, limit: 11 } },
  { tool: "check_road_status", args: { ...AT, limit: 11 } },
  { tool: "find_roadworks_ahead", args: { road: "A4", limit: 20 } },
  { tool: "find_parking", args: { road: "A4", limit: 10 } },
  { tool: "find_speed_cameras", args: { ...AT, limit: 50 } },
  { tool: "get_departures", args: AT },
  { tool: "find_nearby", args: { ...AT, categories: ["fuel", "charging", "parking", "station", "junction"] } },
];
const QUESTIONS = [...TOOL_CASES.map(({ tool, args }) => ({ tool, args })), ...LARGEST];

/** The formatters made while a test runs, by the global constructors themselves. */
let made = 0;
const KINDS = ["DateTimeFormat", "NumberFormat", "PluralRules", "RelativeTimeFormat", "DisplayNames", "Collator", "ListFormat", "Segmenter"] as const;
const real = Object.fromEntries(KINDS.map((k) => [k, Intl[k]]));
beforeAll(() => { for (const k of KINDS) Object.assign(Intl, { [k]: new Proxy(real[k] as object, { construct: (t, args, target) => { made += 1; return Reflect.construct(t as new () => object, args, target) as object; } }) }); });
afterAll(() => { Object.assign(Intl, real); });

describe("what a question costs", () => {
  it.each(QUESTIONS)("$tool $args", async ({ tool, args }) => {
    const { client, close } = await connect({ fetch: largeApi, refreshWait: { totalMs: 0, pollMs: 1 } });
    try {
      const ask = async () => client.callTool({ name: tool, arguments: { ...args, language: "ru" } });
      const first = await ask();
      expect(first.isError ?? false, textOf(first)).toBe(false);
      expect(textOf(first)).not.toMatch(/undefined|null|NaN/u);
      await ask();
      globalThis.gc?.();
      const [before, kept] = [process.memoryUsage().rss, made];
      for (let i = 0; i < ROUNDS; i++) await ask();
      expect(made - kept, "formatters made by a question asked again").toBe(0);
      // A mutation run shares one process between the files and has no collection to ask for.
      if (globalThis.gc !== undefined) expect((process.memoryUsage().rss - before) / MIB).toBeLessThan(GROWTH_MIB);
    } finally {
      await close();
    }
  });
  it("in every language the formatters of all tools stay a short list", async () => {
    const { client, close } = await connect({ fetch: largeApi, refreshWait: { totalMs: 0, pollMs: 1 } });
    try {
      for (const language of LANGUAGES) for (const { tool, args } of QUESTIONS) await client.callTool({ name: tool, arguments: { ...args, language } });
    } finally {
      await close();
    }
    expect(formattersKept()).toBeLessThan(MOST_KEPT / 2);
  }, 60_000);
});

describe("the entries an answer holds, counted from their lengths", () => {
  const listing = (entries: string[], after: (n: number) => string[] = () => []) => ({ head: "head", entries, after });
  const textFor = (l: ReturnType<typeof listing>, n: number): string => [l.head, ...l.entries.slice(0, n), ...l.after(n)].join("\n");
  it("the most that stand whole, to the character", () => {
    // Many short entries too: a length counted wrongly by one adds up over them.
    for (const [size, count] of [[4, 2_000], [90, 100], [91, 100], [799, 100], [800, 100], [801, 100], [1_999, 100]] as const) {
      const l = listing(Array.from({ length: count }, (_, i) => "x".repeat(size + (i % 3))), (n) => (n === count ? [] : ["one more line", "y".repeat(n % 100)]));
      const n = fitting(l);
      expect(textFor(l, n).length).toBeLessThanOrEqual(TOOL_RESULT_CHARS);
      expect(textFor(l, n + 1).length).toBeGreaterThan(TOOL_RESULT_CHARS);
    }
    const exact = listing(["a".repeat(TOOL_RESULT_CHARS - "head\n\nb".length), "b"]);
    expect(textFor(exact, 2)).toHaveLength(TOOL_RESULT_CHARS);
    expect(fitting(exact)).toBe(2);
    expect(fitting(listing([exact.entries[0]!, "bb"]))).toBe(1);
  });
  it("all of a short list, none of an empty one, and one that is too long by itself", () => {
    expect(fitting(listing(["a", "b"]))).toBe(2);
    expect(fitting(listing([]))).toBe(0);
    expect(fitting(listing(["x".repeat(9_000), "b"]))).toBe(1);
  });
});
