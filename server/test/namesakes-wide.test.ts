/**
 * Prod re-read 2026-11-30 (2.8.2) Q50 find_speed_cameras "Neustadt": the one town of exactly that name the place
 * search's first ten held beside its stations was taken; Neustadt an der Weinstraße, Neustadt (Aisch) and the others
 * lay beyond them (mcp #291 A1-A3). The towns going on from a bare name are read too and asked about, unless one
 * is far larger.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { HttpResponse } from "msw";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import type * as T from "../src/api/types.js";
import { DOMINANT_RATIO, dominantTown, landCodeOf, townsCalled } from "../src/tools/find-place.js";
import { speedNotice } from "../src/tools/speed-cameras.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => mockServer.close());

async function call(tool: string, args: Record<string, unknown>): Promise<CallToolResult> {
  const { client, close } = await connect();
  try {
    return (await client.callTool({ name: tool, arguments: args })) as CallToolResult;
  } finally {
    await close();
  }
}
const ops = (): string[] => calls.map((c) => c.operationId);
function afterNotice(r: CallToolResult, language: "de" | "en"): string[] {
  const t = textOf(r);
  expect(t.startsWith(`${speedNotice(language)}\n\n`)).toBe(true);
  return t.slice(speedNotice(language).length + 2).split("\n");
}
const meta = () => exampleOf<{ meta: Record<string, unknown> }>("listPlaces").meta;
const place = (o: Partial<T.PlaceItem> & { name: string; lat: number; lon: number }): T.PlaceItem => {
  const { lat, lon, ...rest } = o;
  return { id: `p-${o.name}-${lat}`, kind: "municipality", districtCode: null, sourceFamily: "geonames", location: { lat, lon }, ...rest } as T.PlaceItem;
};
/** A row whose gazetteer holds no population. */
const unpeopled = ({ population: _, ...rest }: T.PlaceItem): T.PlaceItem => rest;
const station = (i: number): T.PlaceItem => place({ name: `Neustadt (Aisch) Bahnhof ${i}`, lat: 49.5 + i / 100, lon: 10.5, kind: "station_area" });
const firstPage = [place({ name: "Neustadt", lat: 47.91217, lon: 8.2143 }), ...Array.from({ length: 9 }, (_, i) => station(i))];
const towns = [
  place({ name: "Neustadt an der Weinstraße", lat: 49.35, lon: 8.14, districtCode: "07316000", kreis: "kreisfreie Stadt", population: 53_000 }),
  place({ name: "Neustadt (Aisch)", lat: 49.58, lon: 10.61, districtCode: "09575153", kreis: "Landkreis Neustadt an der Aisch-Bad Windsheim", population: 13_000 }),
];
/** The resolver names no one place; the place search answers `first`, and `byKind` when asked for municipalities. */
function pages(first: T.PlaceItem[], byKind: T.PlaceItem[]) {
  mockServer.use(
    handlerFor("resolvePlace", () => HttpResponse.json({ data: null, meta: meta() })),
    handlerFor("listPlaces", (url) => HttpResponse.json({ data: url.searchParams.get("kind") === "municipality" ? byKind : first, meta: meta() })),
    handlerFor("listSpeedCameras", () => HttpResponse.json({ data: { official: [], officialTotal: 0, osm: [], osmTotal: 0 }, meta: exampleOf<{ meta: Record<string, unknown> }>("listSpeedCameras").meta })),
  );
}

describe("the towns a bare name may mean", () => {
  it("names going on from the asked one are namesakes; one that merely begins so, or holds it inside, is not", () => {
    const rows = [...towns, place({ name: "Neustadt-Glewe", lat: 53.38, lon: 11.59 }), place({ name: "Neustadt/Harz", lat: 51.56, lon: 10.84 }),
      place({ name: "Neustadtl", lat: 50, lon: 9 }), place({ name: "Bad Neustadt an der Saale", lat: 50.32, lon: 10.21 })];
    expect(townsCalled("neustadt", rows).map((p) => p.name)).toEqual(["Neustadt an der Weinstraße", "Neustadt (Aisch)", "Neustadt-Glewe", "Neustadt/Harz"]);
    expect(townsCalled("Neustadt", [station(1)])).toEqual([]);
  });
  it("one far larger is meant (A3); of similar rank, or a population unknown, none is", () => {
    const big = place({ name: "Halle (Saale)", lat: 51.48, lon: 11.97, population: 240_000 });
    const small = place({ name: "Halle (Westf.)", lat: 52.06, lon: 8.36, population: 22_000 });
    expect(dominantTown([small, big])).toBe(big);
    expect(dominantTown([big, { ...small, population: 240_000 / DOMINANT_RATIO }])).toBe(big);
    expect(dominantTown([big, { ...small, population: 240_000 / DOMINANT_RATIO + 1 }])).toBeUndefined();
    expect(dominantTown([big, unpeopled(small)])).toBeUndefined();
    expect(dominantTown([unpeopled(big), small])).toBeUndefined();
  });
});

describe("find_speed_cameras with a bare shared name (#291 A1-A3)", () => {
  for (const language of ["de", "en"] as const) {
    it(`"Neustadt": the towns read beyond the first page, asked with Land and Kreis, no camera read (${language})`, async () => {
      pages(firstPage, towns);
      const r = await call("find_speed_cameras", { place: "Neustadt", language });
      expect(calls.filter((c) => c.operationId === "listPlaces").map((c) => c.url.searchParams.get("kind"))).toEqual([null, "municipality"]);
      expect(ops()).not.toContain("listSpeedCameras");
      const lines = afterNotice(r, language);
      expect(lines[0]).toMatch(language === "de" ? /^„Neustadt“ heißen 3 Orte, ich rate nicht\./u : /^3 places are called "Neustadt", so I do not guess\./u);
      expect(lines.slice(1, 4).join("\n")).toContain(language === "de" ? "Neustadt an der Weinstraße — Stadt/Gemeinde, Rheinland-Pfalz" : "Neustadt an der Weinstraße — town, Rhineland-Palatinate");
      expect(r.structuredContent).toMatchObject({ ambiguous: true, candidates: [{ name: "Neustadt" }, { districtCode: "07316000" }, { kreis: "Landkreis Neustadt an der Aisch-Bad Windsheim" }] });
    });
  }
  it("a short first page holds every match: no second read, answered", async () => {
    pages([place({ name: "Neustadt", lat: 47.91217, lon: 8.2143 }), station(1)], towns);
    await call("find_speed_cameras", { place: "Neustadt", language: "en" });
    expect(ops()).toEqual(["resolvePlace", "listPlaces", "listSpeedCameras"]);
  });
  it("a namesake within the first page is asked about without a second read", async () => {
    pages([place({ name: "Neustadt", lat: 47.91217, lon: 8.2143 }), towns[0]!], []);
    const r = await call("find_speed_cameras", { place: "Neustadt", language: "en" });
    // The keyless row's Kreis and Land are read at its point (#291 AC 1), no second place read.
    expect(ops()).toEqual(["resolvePlace", "listPlaces", "describeLocation"]);
    expect(afterNotice(r, "en")[0]).toMatch(/^2 places are called "Neustadt"/u);
  });
  it("one far larger is answered at once with its name", async () => {
    pages([place({ name: "Halle (Saale)", lat: 51.48, lon: 11.97, population: 240_000 }), place({ name: "Halle (Westf.)", lat: 52.06, lon: 8.36, population: 22_000 })], []);
    const r = await call("find_speed_cameras", { place: "Halle", language: "en" });
    expect(ops()).toEqual(["resolvePlace", "listPlaces", "listSpeedCameras"]);
    expect(afterNotice(r, "en").join("\n")).toContain("Halle (Saale)");
  });
  it("a locality of no known size forces no new question: the town is answered as before", async () => {
    const quarter = unpeopled(place({ name: "Halle-Neustadt", lat: 51.48, lon: 11.92, kind: "locality", population: 1 }));
    pages([place({ name: "Halle (Saale)", lat: 51.48, lon: 11.97, population: 240_000 }), quarter], []);
    const r = await call("find_speed_cameras", { place: "Halle", language: "en" });
    expect(ops()).toEqual(["resolvePlace", "listPlaces", "listSpeedCameras"]);
    expect(afterNotice(r, "en").join("\n")).toContain("Halle (Saale)");
  });
  it("localities alone, going on from the name, are no namesake towns: answered as before", () => {
    const a = place({ name: "Neustadt-Süd", lat: 50, lon: 8, kind: "locality", population: 4_000 });
    const b = place({ name: "Neustadt-Nord", lat: 51, lon: 9, kind: "locality", population: 3_000 });
    expect(townsCalled("Neustadt", [a, b])).toEqual([]);
    expect(townsCalled("Neustadt", [a, b, towns[0]!]).map((p) => p.name)).toEqual(["Neustadt-Süd", "Neustadt-Nord", "Neustadt an der Weinstraße"]);
  });
  it("the same name with a Land given is read in that Land (API 2.1.1 state), not widened by kind", async () => {
    pages(firstPage, towns);
    await call("find_speed_cameras", { place: "Neustadt, Thüringen", language: "en" });
    const reads = calls.filter((c) => c.operationId === "listPlaces").map((c) => c.url.searchParams);
    expect(reads[0]!.get("q")).toBe("Neustadt");
    expect(reads[0]!.get("state")).toBe("16");
    expect(reads.map((p) => p.get("kind"))).not.toContain("municipality");
  });
  it("a Kreis given names no Land key: no state filter", async () => {
    pages(firstPage, towns);
    await call("find_speed_cameras", { place: "Neustadt, Kreis Eichsfeld", language: "en" });
    expect(calls.find((c) => c.operationId === "listPlaces")!.url.searchParams.has("state")).toBe(false);
  });
  it("a Land's key by its German or English name", () => {
    expect(landCodeOf("thüringen")).toBe("16");
    expect(landCodeOf("Rhineland-Palatinate")).toBe("07");
    expect(landCodeOf("kreis eichsfeld")).toBeUndefined();
  });
});
