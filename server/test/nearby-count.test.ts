/**
 * find_nearby says how many of how many (mcp #294 A1, A2; prod re-read 2026-11-30 on 2.8.2, Q68 "Apotheken bei Köln
 * Hbf": the nearest listed, nearest first, and no "N of M"). The count is the API's NeedBlock.total (2.1.1).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { HttpResponse } from "msw";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { readFileSync } from "node:fs";
import { needHead } from "../src/tools/nearby.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "bypass" }));
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => mockServer.close());

async function call(args: Record<string, unknown>): Promise<CallToolResult> {
  const { client, close } = await connect();
  try {
    return (await client.callTool({ name: "find_nearby", arguments: args })) as CallToolResult;
  } finally {
    await close();
  }
}
const at = { lat: 50.943, lon: 6.959 };
const p = (name: string, kind: string, distanceM: number) => ({ name, kind, street: null, houseNo: null, location: at, distanceM, sourceFamily: "osm" });
function needs(blocks: Record<string, unknown>[]) {
  const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("listNearby");
  mockServer.use(handlerFor("listNearby", () => HttpResponse.json({ ...ex, data: { needs: blocks } })));
}

describe("an everyday need's head (#294 A1)", () => {
  it("the nearest N of M where the API counts more than it lists", () => {
    expect(needHead({ radiusM: 2000, widened: false, places: [1, 2, 3, 4, 5], total: 32 }, "en")).toBe("within 2.0 km, the nearest 5 of 32");
    expect(needHead({ radiusM: 5000, widened: true, places: [1, 2, 3], total: 4 }, "de")).toBe("wenige in der Nähe, Umkreis 5,0 km, die nächsten 3 von 4");
  });
  it("edges: all listed, one, a total the API does not send, a total below the list", () => {
    expect(needHead({ radiusM: 2000, widened: false, places: [1, 2], total: 2 }, "en")).toBe("within 2.0 km");
    expect(needHead({ radiusM: 2000, widened: false, places: [1], total: 1 }, "de")).toBe("Umkreis 2,0 km");
    expect(needHead({ radiusM: 2000, widened: false, places: [1, 2] }, "en")).toBe("within 2.0 km");
    expect(needHead({ radiusM: 2000, widened: false, places: [1, 2], total: 1 }, "en")).toBe("within 2.0 km");
  });
});

describe("find_nearby health at Köln Hbf (round Q68)", () => {
  it("nearest first, equal distances in the API's order, and how many of how many", async () => {
    needs([{ need: "health", radiusM: 2000, widened: false, total: 32, places: [
      p("Dom Apotheke", "amenity=pharmacy", 200), p("Apotheke im Hauptbahnhof", "amenity=pharmacy", 100), p("Zahnarztpraxis Am Dom", "amenity=dentist", 200),
      p("Internistische Hausarztpraxis am Dom", "amenity=doctors", 200), p("Praxis Komödienstraße", "amenity=doctors", 300),
    ] }]);
    const line = textOf(await call({ ...at, categories: ["health"], language: "en" })).split("\n")[1]!;
    expect(line).toMatch(/^- health \(within 2\.0 km, the nearest 5 of 32\): Apotheke im Hauptbahnhof \(pharmacy, 0\.1 km\); Dom Apotheke \(pharmacy, 0\.2 km\); Zahnarztpraxis Am Dom \(dentist, 0\.2 km\); /u);
  });
  it("none within: nothing, never a count", async () => {
    needs([{ need: "health", radiusM: 5000, widened: true, total: 0, places: [] }]);
    expect(textOf(await call({ ...at, categories: ["health"], language: "de" })).split("\n")[1]).toBe("- Gesundheit: nichts im Umkreis von 5,0 km in den OpenStreetMap-Daten");
  });
});

describe("find_nearby pharmacy and cash_machine at Köln Hbf (#294 B3, round Q81 \"Apotheke und Geldautomat am Köln Hbf\")", () => {
  const blocks = [
    { need: "pharmacy", radiusM: 1000, widened: false, total: 9, places: [
      p("Dom Apotheke", "amenity=pharmacy", 200), p("Apotheke im Hauptbahnhof", "healthcare=pharmacy", 100), p("Rathaus-Apotheke", "amenity=pharmacy", 400),
    ] },
    { need: "cash_machine", radiusM: 1000, widened: false, total: 3, places: [p("Sparkasse KölnBonn", "amenity=atm", 150), p("Reisebank", "amenity=atm", 90)] },
  ];
  it("each its own kind: asked of the API by name, nearest first, how many of how many, no kind word", async () => {
    needs(blocks);
    const r = await call({ ...at, categories: ["pharmacy", "cash_machine"], language: "de" });
    expect(r.isError).toBeFalsy();
    expect(Object.fromEntries(calls.find((c) => c.operationId === "listNearby")!.url.searchParams).categories).toBe("pharmacy,cash_machine");
    const lines = textOf(r).split("\n");
    expect(lines[1]).toBe("- Apotheken (Umkreis 1,0 km, die nächsten 3 von 9): Apotheke im Hauptbahnhof (0,1 km); Dom Apotheke (0,2 km); Rathaus-Apotheke (0,4 km)");
    expect(lines[2]).toBe("- Geldautomaten (Umkreis 1,0 km, die nächsten 2 von 3): Reisebank (0,1 km); Sparkasse KölnBonn (0,2 km)");
    expect(r.structuredContent).toMatchObject({ categories: ["pharmacy", "cash_machine"], needs: { pharmacy: { total: 9, places: [{ name: "Apotheke im Hauptbahnhof" }, { name: "Dom Apotheke" }, { name: "Rathaus-Apotheke" }] }, cash_machine: { total: 3 } } });
  });
  it("named in every language, never by the API's key", async () => {
    const words: Record<string, [string, string]> = { de: ["Apotheken", "Geldautomaten"], en: ["pharmacies", "cash machines"], ru: ["аптеки", "банкоматы"], bg: ["аптеки", "банкомати"], uk: ["аптеки", "банкомати"], ro: ["farmacii", "bancomate"], tr: ["eczaneler", "ATM'ler"] };
    for (const [language, [pharmacy, cash]] of Object.entries(words)) {
      needs(blocks);
      const lines = textOf(await call({ ...at, categories: ["pharmacy", "cash_machine"], language })).split("\n");
      expect(lines[1]!.startsWith(`- ${pharmacy} (`)).toBe(true);
      expect(lines[2]!.startsWith(`- ${cash} (`)).toBe(true);
      // Tagged two ways by OpenStreetMap, still one kind: no kind word, in a language whose word the names do not hold.
      if (language === "en") expect(lines[1]).toBe("- pharmacies (within 1.0 km, the nearest 3 of 9): Apotheke im Hauptbahnhof (0.1 km); Dom Apotheke (0.2 km); Rathaus-Apotheke (0.4 km)");
    }
  });
  it("health and money stay as they are: their kinds said where mixed", async () => {
    needs([{ need: "money", radiusM: 1000, widened: false, total: 2, places: [p("Sparda-Bank", "amenity=bank", 200), p("Geldautomat", "amenity=atm", 100)] }]);
    expect(textOf(await call({ ...at, categories: ["money"], language: "en" })).split("\n")[1]).toMatch(/^- cash & post \(within 1\.0 km\): Geldautomat \(cash machine, 0\.1 km\); Sparda-Bank \(0\.2 km\)$/u);
  });
});

describe("find_nearby's categories against the pinned API contract (#294 B3)", () => {
  it("every category the tool offers is one the API release api.pin names takes, but for the cities' own lists (listRoadContext), pharmacy and cash_machine among them", () => {
    const contract = JSON.parse(readFileSync(new URL("./fixtures/api-openapi.json", import.meta.url), "utf8")) as { paths: Record<string, Record<string, { operationId?: string; parameters?: { name: string; schema?: { items?: { enum?: string[] } } }[] }>> };
    const op = Object.values(contract.paths).flatMap((item) => Object.values(item)).find((o) => o.operationId === "listNearby");
    const taken = op?.parameters?.find((x) => x.name === "categories")?.schema?.items?.enum ?? [];
    const catalogue = JSON.parse(readFileSync(new URL("../catalogue/catalogue.json", import.meta.url), "utf8")) as { tools: { name: string; inputSchema: { properties: { categories?: { items: { enum: string[] } } } } }[] };
    const offered = catalogue.tools.find((t) => t.name === "find_nearby")!.inputSchema.properties.categories!.items.enum;
    expect(offered).toEqual(expect.arrayContaining(["pharmacy", "cash_machine"]));
    const lists = ["taxi", "mobility_station", "bike_parking", "bike_service"];
    expect(offered).toEqual(expect.arrayContaining(lists));
    expect(taken).toEqual(expect.arrayContaining(offered.filter((c) => !lists.includes(c))));
  });
});
