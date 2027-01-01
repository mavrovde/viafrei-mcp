/**
 * The driving rules in the reader's language: the API's reviewed translations of a rule, its title, the note on its legal
 * basis and its open doubt, beside the German law reference as published; what has no translation is said as the API gives
 * it; and an API before these translations, which refuses the language, is asked as before.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { HttpResponse } from "msw";
import { LANGUAGES, type Language } from "../src/presentation.js";
import type * as T from "../src/api/types.js";
import { lezGreenPlaque, plaqueExempt, zoneDetail } from "../src/tools/location.js";
import { calls, exampleOf, handlerFor, mockServer, problem, takeRefused } from "./api-mock.js";
import { connect, textOf } from "./harness.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => { mockServer.resetHandlers(); calls.length = 0; });
afterAll(() => mockServer.close());

const FURTHER = LANGUAGES.filter((l) => l !== "de" && l !== "en");
type Structured = { facts: Record<string, unknown>[]; toVerify: unknown[] };
async function ask(args: Record<string, unknown>): Promise<{ lines: string[]; data: Structured }> {
  const { client, close } = await connect();
  try {
    const r = await client.callTool({ name: "get_driving_rules", arguments: args });
    expect(r.isError ?? false, textOf(r)).toBe(false);
    return { lines: textOf(r).split("\n"), data: r.structuredContent as Structured };
  } finally {
    await close();
  }
}

const done = (language: string, text: string): T.MessageTranslation => ({ state: "done", language, text, machine: false });
const none = (language: string): T.MessageTranslation => ({ state: "none", language, text: null, machine: false });
/** The contract's example, its first rule translated whole and its second not held in the language. */
function translatedRules(language: string): { data: T.DrivingRulesData; meta: Record<string, unknown> } {
  const answer = exampleOf<{ data: T.DrivingRulesData; meta: Record<string, unknown> }>("getDrivingRules");
  const base = answer.data.rules[0]!;
  const first = { ...base, id: "a.first", text: "Original.", legalBasis: "§ 316 StGB", basisNote: "the note", unconfirmed: "the doubt" };
  const whole = { textTranslation: done(language, `${language} text.`), basisNoteTranslation: done(language, `${language} note`), unconfirmedTranslation: done(language, `${language} doubt`) };
  const held = { textTranslation: none(language), basisNoteTranslation: none(language), unconfirmedTranslation: none(language) };
  answer.data = { ...answer.data, title: "Title", titleTranslation: done(language, `${language} title`), rules: [{ ...first, ...whole }, { ...first, id: "a.second", ...held }] };
  return answer;
}

describe("the driving rules in the reader's language", () => {
  it.each(FURTHER)("the rule, its title, note and doubt as the API translates them, the law reference as published (%s)", async (language) => {
    mockServer.use(handlerFor("getDrivingRules", () => HttpResponse.json(translatedRules(language))));
    const { lines, data } = await ask({ topic: "alcohol", language });
    expect(calls.map((c) => c.url.searchParams.get("lang"))).toEqual([language]);
    expect(lines[0]).toContain(`${language} title`);
    expect(lines[1]).toMatch(new RegExp(`^• ${language} text\\. \\(§ 316 StGB; ${language} note; .+: ${language} doubt — .+\\)$`, "u"));
    // No words of it in this language: the API's own.
    expect(lines[2]).toMatch(/^• Original\. \(§ 316 StGB; the note; .+: the doubt — .+\)$/u);
    expect(data.facts[0]).toMatchObject({ text: `${language} text.`, textOriginal: "Original.", sourceName: "§ 316 StGB", sourceNote: `${language} note`, toVerify: `${language} doubt` });
    expect(data.facts[1]).not.toHaveProperty("textOriginal");
    expect(data.toVerify).toEqual([{ key: "a.first", note: `${language} doubt` }, { key: "a.second", note: "the doubt" }]);
    expect((await ask({ language })).lines[1]).toContain(`${language} title (topic="`);
  });
  it.each(["de", "en"] as const)("German and English are the API's own texts, whatever else it sends (%s)", async (language) => {
    mockServer.use(handlerFor("getDrivingRules", () => HttpResponse.json(translatedRules("ru"))));
    expect((await ask({ topic: "alcohol", language })).lines.slice(0, 2)).toEqual([expect.stringContaining("Title"), expect.stringMatching(/^• Original\. \(§ 316 StGB; the note; /u)]);
  });
  it("an API that does not hold the rules in the language refuses it: asked again as of the other reads; any other refusal stands", async () => {
    const refuse = (parameter: string) => problem(400, "invalid-parameter", "not one of the allowed values", [parameter]);
    mockServer.use(handlerFor("getDrivingRules", (url) => (url.searchParams.get("lang") === "tr" ? refuse("query.lang") : HttpResponse.json(exampleOf("getDrivingRules")))));
    expect((await ask({ topic: "speed", language: "tr" })).lines.length).toBeGreaterThan(2);
    expect(calls.map((c) => c.url.searchParams.get("lang"))).toEqual(["tr", "de"]);
    calls.length = 0;
    mockServer.use(handlerFor("getDrivingRules", () => refuse("query.topic")));
    const { client, close } = await connect();
    expect((await client.callTool({ name: "get_driving_rules", arguments: { topic: "speed", language: "tr" } })).isError).toBe(true);
    await close();
    expect(calls).toHaveLength(1);
    takeRefused();
  });
});

describe("no sentence of this server says that a plaque is needed without who needs none", () => {
  const plaque = (from: "curated_entry" | "national_fact"): T.LowEmissionZone => ({ verdict: "inside", zone: "Umweltzone Köln", distanceM: null, plaque: { from, entry: null, plakette: "green", covered: true } });
  it.each(LANGUAGES)("%s", async (language: Language) => {
    const exempt = plaqueExempt(language);
    for (const word of ["E-Kennzeichen", "E-Plakette"]) expect(language === "en" ? "E-Kennzeichen E-Plakette" : exempt).toContain(word);
    expect(lezGreenPlaque(language)).toContain(exempt);
    for (const from of ["curated_entry", "national_fact"] as const) expect(zoneDetail(plaque(from), language).join(" "), from).toContain(exempt);
    for (const zoneCity of [{ name: "Köln", zone: null, plakette: "green", covered: true }, { name: "Düsseldorf", zone: "Zone.", plakette: null, covered: false }]) {
      const answer = exampleOf<{ data: T.DrivingRulesData }>("getDrivingRules");
      mockServer.use(handlerFor("getDrivingRules", () => HttpResponse.json({ ...answer, data: { ...answer.data, zoneCity } })));
      expect((await ask({ topic: "lez", city: zoneCity.name, language })).lines[0], zoneCity.name).toContain(exempt);
      expect((await ask({ city: zoneCity.name, language })).lines[1], zoneCity.name).toContain(exempt);
    }
  });
});
