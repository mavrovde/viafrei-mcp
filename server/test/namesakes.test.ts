/**
 * A name several towns share is asked, not guessed (round Q50 "Neustadt" took a Hamburg district; mcp #291), and
 * find_place says a place held twice once and, with near, lists nearest first (round Q61, Q64, Q65). Which places bear
 * a name is the API's to say (API 2.37.0: ambiguous, with the bearers as suggestions); no far larger one is taken here.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { HttpResponse } from "msw";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { gazetteer, row } from "./gazetteer.js";
import { connect, textOf } from "./harness.js";
import type * as T from "../src/api/types.js";
import { onePerPlace, SAME_PLACE_M } from "../src/tools/find-place.js";
import { SPEED_NOTICE_DE, speedNotice } from "../src/tools/speed-cameras.js";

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
const place = (o: Partial<T.PlaceItem> & { name: string; lat: number; lon: number }): T.PlaceItem => {
  const { lat, lon, name, kind, ...rest } = o;
  return row(name, kind ?? "municipality", lat, lon, rest);
};

const NEUSTADT = [
  place({ name: "Neustadt", lat: 51.46725, lon: 10.46726, districtCode: "16061074", kreis: "Kreis Eichsfeld" }),
  place({ name: "Neustadt", lat: 54.1, lon: 10.8, districtCode: "01055033", kreis: "Kreis Ostholstein" }),
  place({ name: "Neustadt an der Weinstraße", lat: 49.35, lon: 8.14, districtCode: "07316000", population: 5_000_000 }),
  place({ name: "Neustadt", lat: 49.73, lon: 12.17, districtCode: "09374140", kreis: "Kreis Neustadt a.d.Waldnaab" }),
];

describe("an ambiguous town name is asked (mcp #291 A1)", () => {
  for (const language of ["de", "en", "ru", "bg", "uk", "ro", "tr"] as const) {
    it(`find_speed_cameras "Neustadt": three of its bearers with Land and point, the rest counted, no camera read (${language})`, async () => {
      gazetteer(NEUSTADT);
      const r = await call("find_speed_cameras", { place: "Neustadt", language });
      expect(r.isError).toBeFalsy();
      expect(ops()).toEqual(["resolvePlace"]);
      const lines = afterNotice(r, language);
      if (language === "de" || language === "en") {
        expect(lines.slice(0, 5)).toEqual(language === "de" ? [
          "„Neustadt“ heißen mehrere Orte, ich rate nicht. Welcher ist gemeint? Bitte mit dem genauen Namen aus dieser Liste erneut fragen oder mit lat und lon:",
          "1. Neustadt (Kreis Eichsfeld) — Stadt/Gemeinde, Thüringen, 51.46725, 10.46726", "2. Neustadt (Kreis Ostholstein) — Stadt/Gemeinde, Schleswig-Holstein, 54.10000, 10.80000",
          "3. Neustadt an der Weinstraße — Stadt/Gemeinde, Rheinland-Pfalz, 49.35000, 8.14000", "… und 1 weitere.",
        ] : [
          'Several places are called "Neustadt", so I do not guess. Which one is meant? Please ask again with the exact name from this list, or with its lat and lon:',
          "1. Neustadt (Kreis Eichsfeld) — town, Thuringia, 51.46725, 10.46726", "2. Neustadt (Kreis Ostholstein) — town, Schleswig-Holstein, 54.10000, 10.80000",
          "3. Neustadt an der Weinstraße — town, Rhineland-Palatinate, 49.35000, 8.14000", "… and 1 more.",
        ]);
      }
      expect(lines[0]).toContain("Neustadt");
      expect(lines[4]).toContain("1");
      expect(r._meta?.["attribution"]).not.toBe("");
      expect(r.structuredContent).toMatchObject({ ambiguous: true, query: "Neustadt", candidates: [
        { name: "Neustadt (Kreis Eichsfeld)", kind: "municipality", districtCode: "16061074", land: expect.any(String), lat: 51.46725, lon: 10.46726 },
        { districtCode: "01055033" }, { districtCode: "07316000" },
      ], planningOnly: true, noticeDe: SPEED_NOTICE_DE });
      expect((r.structuredContent as { candidates: unknown[] }).candidates).toHaveLength(3);
    });
  }

  it("a town alone of its name is answered at once", async () => {
    gazetteer([NEUSTADT[0]!, place({ name: "Bad Neustadt", lat: 50.32, lon: 10.21 }), place({ name: "Neustadtl", lat: 50.85, lon: 9.11 })]);
    const r = await call("find_speed_cameras", { place: "Neustadt", language: "en" });
    expect(r.isError).toBeFalsy();
    expect(ops()).toEqual(["resolvePlace", "listSpeedCameras"]);
    expect(calls[1]!.url.searchParams.get("at")).toBe("51.46725,10.46726");
  });

  it("a name with its Land is the API's to read, as typed", async () => {
    gazetteer(NEUSTADT);
    await call("find_parking", { place: "Neustadt, Thüringen", language: "en" });
    expect(calls[0]!.url.searchParams.get("q")).toBe("Neustadt, Thüringen");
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
    mockServer.use(handlerFor("listPlaces", () => HttpResponse.json({ data: km.map((k, i) => ({ ...place({ name: `Neustadt ${i}`, lat: 50 + i, lon: 9, distanceM: k * 1000 }), match: "exact" })), meta: exampleOf<{ meta: Record<string, unknown> }>("listPlaces").meta })));
    const r = await call("find_place", { query: "Neustadt", lat: 53.55, lon: 9.99, language: "en" });
    expect(textOf(r).split("\n").slice(1, 6).map((l) => /(\d+) km/u.exec(l)?.[1] + /Neustadt (\d)/u.exec(l)![1]!)).toEqual(["10", "492", "494", "963", "2341"]);
  });
});
