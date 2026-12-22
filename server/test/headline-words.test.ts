/**
 * A road entry's headline as the next API release sends it: empty where neither the publisher nor ViaFrei words one,
 * ViaFrei's own word for a message (headlineBy "viafrei") with its translation, or the publisher's, as today. No
 * line is empty or ends in a bare colon, no word of ViaFrei's is quoted as the publisher's.
 */
import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { HttpResponse } from "msw";
import { exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import type * as T from "../src/api/types.js";
import type { Language } from "../src/presentation.js";
import { autobahnLine, closureWhere, headlineWords, jamPlace, roadworksLine, situationLine } from "../src/tools/handlers.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "bypass" }));
afterEach(() => mockServer.resetHandlers());
afterAll(() => mockServer.close());

const sit = (o: Partial<T.RoadSituation> = {}): T.RoadSituation => ({
  id: "m1", kind: "roadworks", severity: "lane_closed", road: "A7", direction: null, directionText: null,
  validity: { from: null, until: null }, headline: "", headlineBy: null, description: null, delayMin: null, lengthM: null, subtitle: null, ...o,
});
const ours = (language: Language, text: string, o: Partial<T.RoadSituation> = {}): T.RoadSituation =>
  sit({ headline: "Verkehrsmaßnahme", headlineBy: "viafrei", ...(language === "de" ? {} : { headlineTranslation: { language, text } }), ...o });

/** Per language: the kind roadworks and the kind closure in our words, and the API's word for one message. */
const CASES: readonly [Language, string, string, string][] = [
  ["de", "Baustelle", "Sperrung", "Verkehrsmaßnahme"],
  ["en", "Roadworks (Baustelle)", "Closure (Sperrung)", "Traffic measure"],
  ["ru", "Дорожные работы (Baustelle)", "Перекрытие (Sperrung)", "Мера по организации движения"],
  ["bg", "Ремонт (Baustelle)", "Затваряне (Sperrung)", "Мярка за движението"],
  ["uk", "Дорожні роботи (Baustelle)", "Перекриття (Sperrung)", "Захід з організації руху"],
  ["ro", "Lucrări (Baustelle)", "Închidere (Sperrung)", "Măsură de trafic"],
  ["tr", "Yol çalışması (Baustelle)", "Kapanma (Sperrung)", "Trafik önlemi"],
];

describe.each(CASES)("the headline in %s", (language, works, closure, word) => {
  it("an empty one is the kind in our words, in both lines", () => {
    for (const headline of ["", "  "]) {
      expect(situationLine(sit({ headline }), language)).toMatch(new RegExp(`^- A7: ${works.replace(/[()]/gu, "\\$&")} · \\S`, "u"));
      expect(roadworksLine(sit({ headline }), language)).toMatch(new RegExp(`^- A7: ${works.replace(/[()]/gu, "\\$&")} · \\S`, "u"));
    }
    expect(roadworksLine(sit({ kind: "closure" }), language)).toContain(`- A7: ${closure} · `);
  });
  it("one ViaFrei worded is said in the answer's language", () => {
    expect(headlineWords(ours(language, word), language)).toBe(word);
    expect(situationLine(ours(language, word), language)).toContain(`- A7: ${word} · `);
  });
  it("one ViaFrei worded with no word in this language, or an empty one, is the kind in our words", () => {
    expect(headlineWords(sit({ headline: "Verkehrsmaßnahme", headlineBy: "viafrei", headlineTranslation: { language: "fr", text: "Mesure" } }), language === "de" ? "en" : language))
      .toBe(language === "de" ? "Roadworks (Baustelle)" : works);
    expect(headlineWords(ours(language, " ", language === "de" ? { headline: " " } : {}), language)).toBe(works);
  });
  it("the publisher's, and today's entries without the new members, read as before", () => {
    const { headlineBy: _, ...today } = sit({ headline: "A7 | Nord - Süd" });
    for (const s of [today, sit({ headline: "A7 | Nord - Süd", headlineBy: "publisher" })]) expect(headlineWords(s, language)).toBe("A7 | Nord - Süd");
    const { headlineBy: __, ...code } = sit({ headline: "constructionWorks" });
    expect(headlineWords(code, language)).toBe(works);
  });
});

describe("ViaFrei's word is no text of the publisher", () => {
  const word = ours("en", "Traffic measure", { kind: "jam", road: "A3" });
  it("a jam's or a closure's place is not read from it", () => {
    expect(jamPlace(word, "en")).toBe(jamPlace({ ...word, headline: "operatorAction", headlineBy: null }, "en"));
    expect(closureWhere(word, "en")).toBe("A3, place not given");
  });
  it("the Autobahn line quotes the publisher's text without it", () => {
    const now = new Date("2026-12-22T12:00:00Z");
    expect(autobahnLine({ ...word, description: "Zwischen A und B" }, "en", now)).toBe(autobahnLine({ ...word, headline: "operatorAction", headlineBy: null, description: "Zwischen A und B" }, "en", now));
  });
});

describe("the structured result", () => {
  const events = async (tool: string, args: Record<string, unknown>, situations: T.RoadSituation[]): Promise<Record<string, unknown>[]> => {
    const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("getMotorwayConditions");
    mockServer.use(handlerFor("getMotorwayConditions", () => HttpResponse.json({ ...ex, data: { ...ex.data, situations, counts: [] } })));
    const { client, close } = await connect();
    try {
      const r = (await client.callTool({ name: tool, arguments: args })) as CallToolResult;
      expect(textOf(r)).not.toContain("operatorAction:");
      return ((r.structuredContent as { events: Record<string, unknown>[] }).events);
    } finally {
      await close();
    }
  };
  const { headlineBy: _, ...today } = sit({ id: "c", headline: "maintenanceWorks" });
  const rows = [sit({ id: "a" }), ours("en", "Traffic measure", { id: "b" }), today, sit({ id: "d", headline: "A7 | Nord - Süd", headlineBy: "publisher" })];
  it.each([["check_autobahn_traffic", { roads: ["A7"] }], ["check_road_status", { road: "A7" }]])("%s: never empty, ViaFrei's in the answer's language and marked, today's as sent with no mark", async (tool, args) => {
    const said = new Map((await events(tool, { ...args, language: "en" }, rows)).map((e) => [e["id"], ["headlineBy" in e ? e["headlineBy"] : "no mark", e["headline"]]]));
    expect(Object.fromEntries(said)).toEqual({
      a: [null, "Roadworks (Baustelle)"], b: ["viafrei", "Traffic measure"], c: ["no mark", "maintenanceWorks"], d: ["publisher", "A7 | Nord - Süd"],
    });
  });
});

describe("the contract", () => {
  type Schema = { type?: string | string[]; enum?: (string | null)[]; required?: string[]; properties?: Record<string, Schema> };
  const read = (f: string) => (JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8")) as { components: { schemas: Record<string, Schema> } }).components.schemas;
  it("the members read here are the API's: headline stays a string, who worded it, the word in the language asked", () => {
    const next = read("api-proposed.json");
    const p = next["RoadSituation"]!.properties!;
    expect(p["headline"]!.type).toBe("string");
    expect(p["headline"]!.type).toBe(read("api-openapi.json")["RoadSituation"]!.properties!["headline"]!.type);
    expect(p["headlineBy"]!.enum).toEqual(expect.arrayContaining(["publisher", "viafrei"]));
    expect(p["headlineTranslation"]).toMatchObject({ $ref: "#/components/schemas/HeadlineWord" });
    expect(Object.keys(next["HeadlineWord"]!.properties!).sort()).toEqual(expect.arrayContaining(["language", "text"]));
  });
});
