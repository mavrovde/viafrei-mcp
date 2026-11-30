/**
 * A name several towns share is asked, not guessed (round Q50 "Neustadt" took a Hamburg district; mcp #291), and
 * find_place says a place held twice once and, with near, lists nearest first (round Q61, Q64, Q65). Built on the
 * rows the round's answers showed.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { HttpResponse } from "msw";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import type * as T from "../src/api/types.js";
import { inQualifier, NAMESAKES_SHOWN, namesakes, onePerPlace, qualifiedName, SAME_PLACE_M } from "../src/tools/find-place.js";
import { SPEED_NOTICE_DE, speedNotice } from "../src/tools/speed-cameras.js";
import { kreisNamed } from "../src/tools/context.js";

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
/** A speed-camera answer's lines after the planning notice it opens with. */
function afterNotice(r: CallToolResult, language: Parameters<typeof speedNotice>[0]): string[] {
  const t = textOf(r);
  expect(t.startsWith(`${speedNotice(language)}\n\n`)).toBe(true);
  return t.slice(speedNotice(language).length + 2).split("\n");
}
const meta = () => exampleOf<{ meta: Record<string, unknown> }>("listPlaces").meta;
const place = (o: Partial<T.PlaceItem> & { name: string; lat: number; lon: number }): T.PlaceItem => {
  const { lat, lon, ...rest } = o;
  return { id: `p-${o.name}-${lat}`, kind: "municipality", districtCode: null, sourceFamily: "geonames", location: { lat, lon }, ...rest } as T.PlaceItem;
};
/** The district the location read places a keyless row's point in (53.71979, 9.30941: Drochtersen, Kreis Stade). */
const STADE = { municipality: { id: "m", name: "Drochtersen", code: "03359010", location: { lat: 53.7, lon: 9.4 }, distanceM: 0, sourceFamily: "bkg_gvisys" }, district: { id: "d", name: "Stade", code: "03359", location: { lat: 53.6, lon: 9.5 }, distanceM: 0, sourceFamily: "bkg_gvisys" } };
/** The resolver names no one place (several alike), the place search answers `rows`, the location read `located`. */
function world(rows: T.PlaceItem[], located: Record<string, unknown> = STADE) {
  const ex = exampleOf<{ data: Record<string, unknown>; meta: Record<string, unknown> }>("describeLocation");
  mockServer.use(
    handlerFor("resolvePlace", () => HttpResponse.json({ data: null, meta: meta() })),
    handlerFor("listPlaces", () => HttpResponse.json({ data: rows, meta: meta() })),
    handlerFor("describeLocation", () => HttpResponse.json({ ...ex, data: { ...ex.data, ...located } })),
  );
}

// The round's "Neustadt" rows (Q61), two with their official key and Kreis as the BKG rows carry them.
const NEUSTADT = [
  place({ name: "Neustadt", lat: 53.55196, lon: 9.98558, kind: "locality", districtCode: "02000000" }),
  place({ name: "Neustadt", lat: 51.46725, lon: 10.46726, districtCode: "16061074", kreis: "Kreis Eichsfeld" }),
  place({ name: "Neustadt", lat: 53.71979, lon: 9.30941 }),
];

describe("an ambiguous town name is asked (mcp #291 A1)", () => {
  const LAND_NI: Record<string, string> = { de: "Niedersachsen", en: "Lower Saxony" };
  for (const language of ["de", "en", "ru", "bg", "uk", "ro", "tr"] as const) {
    it(`find_speed_cameras "Neustadt": the candidates with Land and Kreis, no guess, no camera read (${language})`, async () => {
      world(NEUSTADT);
      const r = await call("find_speed_cameras", { place: "Neustadt", language });
      expect(r.isError).toBeFalsy();
      // The keyless GeoNames row's Kreis and Land are read at its point (round 2.10.4 "Neustadt": kreis null, no Land; #291 AC 1).
      expect(ops()).toEqual(["resolvePlace", "listPlaces", "describeLocation"]);
      const lines = afterNotice(r, language);
      if (language === "de" || language === "en") {
        expect(lines[0]).toBe(language === "de"
          ? "„Neustadt“ heißen 3 Orte, ich rate nicht. Welcher ist gemeint? Bitte erneut fragen, mit dem Ort und seinem Kreis oder Land (z. B. „Neustadt, Hamburg“) oder mit lat und lon des gemeinten Orts:"
          : '3 places are called "Neustadt", so I do not guess. Which one is meant? Please ask again with the place and its Kreis or Land (for example "Neustadt, Hamburg") or with the lat and lon of the one meant:');
        expect(lines[2]).toBe(language === "de"
          ? "2. Neustadt — Stadt/Gemeinde, Thüringen, Kreis Eichsfeld, 51.46725, 10.46726"
          : "2. Neustadt — town, Thuringia, district Eichsfeld, 51.46725, 10.46726");
        expect(lines[3]).toBe(language === "de"
          ? "3. Neustadt — Stadt/Gemeinde, Niedersachsen, Kreis Stade, 53.71979, 9.30941"
          : "3. Neustadt — town, Lower Saxony, district Stade, 53.71979, 9.30941");
      }
      // Every language lists the keyless row with its Kreis and its Land, as the structured candidate carries them.
      const s = r.structuredContent as { candidates: { land: string | null }[] };
      const land = s.candidates[2]!.land;
      expect(land, language).toEqual(expect.any(String));
      if (LAND_NI[language] !== undefined) expect(land).toBe(LAND_NI[language]);
      expect(lines[3]!.startsWith("3. Neustadt — "), lines[3]).toBe(true);
      expect(lines[3]).toContain(`${land}, `);
      expect(lines[3]).toContain("Stade");
      expect(lines[3]!.endsWith(", 53.71979, 9.30941"), lines[3]).toBe(true);
      expect(lines[2]).toContain("Eichsfeld");
      expect(lines[2]!.endsWith(", 51.46725, 10.46726"), lines[2]).toBe(true);
      expect(r._meta?.["attribution"]).not.toBe("");
      expect(r.structuredContent).toMatchObject({ ambiguous: true, query: "Neustadt", candidates: [
        { districtCode: "02000000", land: expect.any(String) },
        { kreis: "Kreis Eichsfeld", land: expect.any(String) },
        { lat: 53.71979, districtCode: "03359", kreis: "Kreis Stade", land: expect.any(String) },
      ], planningOnly: true, noticeDe: SPEED_NOTICE_DE });
      expect(new Set(s.candidates.map((c) => c.land)).size, language).toBe(3);
    });
  }

  it("a location read that fails leaves its candidate as found; the list still stands", async () => {
    world(NEUSTADT);
    mockServer.use(handlerFor("describeLocation", () => HttpResponse.json({ error: { code: "internal", message: "boom" } }, { status: 500 })));
    const r = await call("find_speed_cameras", { place: "Neustadt", language: "en" });
    expect(r.isError).toBeFalsy();
    const lines = afterNotice(r, "en");
    expect(lines[0]!.startsWith('3 places are called "Neustadt"')).toBe(true);
    expect(lines[3]).toBe("3. Neustadt — town, 53.71979, 9.30941");
    expect(r.structuredContent).toMatchObject({ candidates: [{}, {}, { lat: 53.71979, districtCode: null }] });
  });

  it("a Landkreis seat is in its Kreis, a kreisfreie Stadt is told by its key, not its name", async () => {
    const seat = { municipality: { ...STADE.municipality, name: "Stade", code: "03359028" }, district: STADE.district };
    world(NEUSTADT, seat);
    expect(afterNotice(await call("find_speed_cameras", { place: "Neustadt", language: "de" }), "de")[3]).toContain("Kreis Stade, 53.71979");
    expect(kreisNamed("Stade", "03359", "03359028")).toBe("Kreis Stade");
    expect(kreisNamed("Fulda", "06631", "06631009")).toBe("Kreis Fulda");
    expect(kreisNamed("Gießen", "06531", "06531005")).toBe("Kreis Gießen");
    expect(kreisNamed("Hamburg", "02000", "02000000")).toBe("kreisfreie Stadt");
    expect(kreisNamed("München", "09162", "09162000")).toBe("kreisfreie Stadt");
    expect(kreisNamed("Region Hannover", "03241", "03241001")).toBe("Region Hannover");
    expect(kreisNamed("Rhein-Sieg-Kreis", "05382", "05382056")).toBe("Rhein-Sieg-Kreis");
    expect(kreisNamed("Stade", "03359", null)).toBe("Kreis Stade");
  });

  it("get_driving_rules and every place tool go through the same ask (watch, parking: one resolver)", async () => {
    world(NEUSTADT);
    const r = await call("find_parking", { place: "Neustadt", language: "en" });
    expect(textOf(r).startsWith('3 places are called "Neustadt"')).toBe(true);
  });

  it("one clear match is answered at once: one town of the name, the others other names", async () => {
    // A name that only begins with the asked one ("Neustadtl"), or holds it inside ("Bad Neustadt"), is no namesake (#291 A2).
    world([NEUSTADT[1]!, place({ name: "Bad Neustadt an der Saale", lat: 50.32, lon: 10.21 }), place({ name: "Neustadtl", lat: 50.85, lon: 9.11 })]);
    expect(namesakes("Neustadt", [NEUSTADT[1]!, place({ name: "Neustadt an der Weinstraße", lat: 49.35, lon: 8.14 })])).toHaveLength(1);
    mockServer.use(handlerFor("listSpeedCameras", () => HttpResponse.json({ data: { official: [], officialTotal: 0, osm: [], osmTotal: 0 }, meta: exampleOf<{ meta: Record<string, unknown> }>("listSpeedCameras").meta })));
    const r = await call("find_speed_cameras", { place: "Neustadt", language: "en" });
    expect(r.isError).toBeFalsy();
    expect(ops()).toEqual(["resolvePlace", "listPlaces", "listSpeedCameras"]);
  });

  it("one town held twice (GeoNames beside BKG, 160 m apart) is one place: answered, not asked", () => {
    const halle = [place({ name: "Halle", lat: 51.99122, lon: 9.56532 }), place({ name: "Halle", lat: 51.99125, lon: 9.56302, districtCode: "03255021", kreis: "Kreis Holzminden" })];
    expect(namesakes("halle", halle)).toEqual([halle[1]]);
  });

  it("a stop or a district of the name is not a town to ask between", () => {
    expect(namesakes("Neustadt", [NEUSTADT[1]!, place({ name: "Neustadt", lat: 50, lon: 8, kind: "station_area" }), place({ name: "Neustadt", lat: 49, lon: 9, kind: "district" })])).toHaveLength(1);
  });

  it("at most five are listed, the rest counted", async () => {
    world(Array.from({ length: 7 }, (_, i) => place({ name: "Neustadt", lat: 48 + i, lon: 9 })), { district: null });
    const t = afterNotice(await call("find_speed_cameras", { place: "Neustadt", language: "en" }), "en");
    expect(NAMESAKES_SHOWN).toBe(5);
    expect(t[6]).toBe("… and 2 more (find_place lists them).");
    expect(t[0]).toContain('"Neustadt, district"');
  });
});

describe("find_place: a place held twice said once, nearest first with near", () => {
  it("Q64 'Munich': München, Landeshauptstadt (Munich) and the GeoNames 'Munich' 500 m away are one row", () => {
    const rows = [
      place({ name: "München, Landeshauptstadt", nameEn: "Munich", lat: 48.13452, lon: 11.571, districtCode: "09162000" }),
      place({ name: "Munich", lat: 48.13743, lon: 11.57549 }),
      place({ name: "Landkreis München", nameEn: "Munich", lat: 48.05139, lon: 11.64222, kind: "district" }),
    ];
    expect(onePerPlace(rows).map((p) => p.name)).toEqual(["München, Landeshauptstadt", "Landkreis München"]);
  });

  it("Q65 'Halle': the copy that names its Land and Kreis takes the first one's slot; two Halle far apart stay two", () => {
    const rows = [
      place({ name: "Halle", lat: 52.06007, lon: 8.36083 }),
      place({ name: "Halle", lat: 51.99122, lon: 9.56532, distanceM: 10 }),
      place({ name: "Halle", lat: 51.99125, lon: 9.56302, districtCode: "03255021", kreis: "Kreis Holzminden" }),
    ];
    const once = onePerPlace(rows);
    expect(once.map((p) => [p.location.lon, p.kreis ?? null, p.distanceM ?? null])).toEqual([[8.36083, null, null], [9.56302, "Kreis Holzminden", 10]]);
    expect(SAME_PLACE_M).toBe(2_000);
    expect(onePerPlace([rows[0]!, place({ name: "Halle", lat: 52.06007 + 0.017, lon: 8.36083 })])).toHaveLength(1);
    expect(onePerPlace([rows[0]!, place({ name: "Halle", lat: 52.06007 + 0.017, lon: 8.36083, kind: "district" })])).toHaveLength(2);
  });

  it("Q61 with near: nearest first, equal distances in the API's order", async () => {
    const km = [1, 234, 49, 96, 49];
    mockServer.use(handlerFor("listPlaces", () => HttpResponse.json({ data: km.map((k, i) => place({ name: `Neustadt ${i}`, lat: 50 + i, lon: 9, distanceM: k * 1000 })), meta: meta() })));
    const r = await call("find_place", { query: "Neustadt", lat: 53.55, lon: 9.99, language: "en" });
    expect(textOf(r).split("\n").slice(1, 6).map((l) => /(\d+) km/u.exec(l)?.[1] + /Neustadt (\d)/u.exec(l)![1]!)).toEqual(["10", "492", "494", "963", "2341"]);
  });
});

describe("a shared name asked with its Land or Kreis (mcp #291 A3)", () => {
  const SH = place({ name: "Neustadt", lat: 54.1, lon: 10.8, districtCode: "01055033", kreis: "Kreis Ostholstein" });
  const BY = [place({ name: "Neustadt", lat: 49.73, lon: 12.17, districtCode: "09374140", kreis: "Kreis Neustadt a.d.Waldnaab" }), place({ name: "Neustadt", lat: 50.3, lon: 11.1, districtCode: "09473150", kreis: "Kreis Coburg" })];
  it("the one namesake in the asked Land is answered at once, the base name searched", async () => {
    world([...NEUSTADT, SH]);
    mockServer.use(handlerFor("listSpeedCameras", () => HttpResponse.json({ data: { official: [], officialTotal: 0, osm: [], osmTotal: 0 }, meta: exampleOf<{ meta: Record<string, unknown> }>("listSpeedCameras").meta })));
    const r = await call("find_speed_cameras", { place: "Neustadt, Thüringen", language: "en" });
    expect(r.isError).toBeFalsy();
    expect(ops()).toEqual(["resolvePlace", "listPlaces", "listSpeedCameras"]);
    expect(calls[1]!.url.searchParams.get("q")).toBe("Neustadt");
    expect(calls[2]!.url.searchParams.get("at")).toBe("51.46725,10.46726");
  });
  it("the Kreis named, in English or German Land words", async () => {
    world([...NEUSTADT, SH]);
    mockServer.use(handlerFor("listSpeedCameras", () => HttpResponse.json({ data: { official: [], officialTotal: 0, osm: [], osmTotal: 0 }, meta: exampleOf<{ meta: Record<string, unknown> }>("listSpeedCameras").meta })));
    await call("find_speed_cameras", { place: "Neustadt, Kreis Ostholstein", language: "de" });
    expect(calls.at(-1)!.url.searchParams.get("at")).toBe("54.1,10.8");
  });
  it("two namesakes in the asked Land are asked between, only those two", async () => {
    world([...NEUSTADT, SH, ...BY]);
    const r = await call("find_parking", { place: "Neustadt, Bavaria", language: "en" });
    expect(textOf(r).startsWith('2 places are called "Neustadt, Bavaria"')).toBe(true);
    expect((r.structuredContent as { candidates: unknown[] }).candidates).toHaveLength(2);
  });
  it("the base name is read at the API's largest page (10): the one Land match tenth in it is found", async () => {
    const others = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => place({ name: "Neustadt", lat: 48 + i / 10, lon: 8, districtCode: "08111000", kreis: `Kreis K${i}` }));
    world([...others, SH]);
    mockServer.use(handlerFor("listSpeedCameras", () => HttpResponse.json({ data: { official: [], officialTotal: 0, osm: [], osmTotal: 0 }, meta: exampleOf<{ meta: Record<string, unknown> }>("listSpeedCameras").meta })));
    await call("find_speed_cameras", { place: "Neustadt, Schleswig-Holstein", language: "en" });
    expect(calls[1]!.url.searchParams.get("limit")).toBe("10");
    expect(calls.at(-1)!.url.searchParams.get("at")).toBe("54.1,10.8");
  });
  it("the Kreis prefixes (Kreis, Landkreis, kreisfreie Stadt) are matched without them; a bare \"Kreis\" qualifies nothing", async () => {
    const town = place({ name: "Neustadt", lat: 49.35, lon: 8.14, districtCode: "07316000", kreis: "kreisfreie Stadt Neustadt an der Weinstraße" });
    expect(inQualifier([town, SH], qualifiedName("Neustadt, kreisfreie Stadt Neustadt an der Weinstraße")!.qualifier)).toEqual([town]);
    expect(inQualifier([town, SH], "landkreis ostholstein")).toEqual([SH]);
    expect(inQualifier([town, SH], "kreis")).toEqual([]);
    expect(qualifiedName("Neustadt, Kreis")).toBeNull();
    expect(qualifiedName("Neustadt, Landkreis Ostholstein")?.base).toBe("Neustadt");
  });
  it("an address keeps its comma: no Land and no Kreis after it, no base search", async () => {
    world([]);
    await call("find_parking", { place: "Herborner Str. 52, Niederweimar", language: "en" });
    expect(calls.filter((c) => c.operationId === "listPlaces").map((c) => c.url.searchParams.get("q"))).not.toContain("Herborner Str. 52");
  });
});
