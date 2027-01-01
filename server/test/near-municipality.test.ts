/**
 * An entry of a road whose publisher gives a point and no place ("place not given" for works on the B6 and the B27): the
 * municipality the API names for it, in it or near it, in every line that says where an entry is, and as data.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { HttpResponse } from "msw";
import { LANGUAGES, type Language } from "../src/presentation.js";
import type * as T from "../src/api/types.js";
import * as handlers from "../src/tools/handlers.js";
import { exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { credited } from "./credited.js";
import { connect, textOf } from "./harness.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => mockServer.resetHandlers());
afterAll(() => mockServer.close());

const [closureWhere, roadPlace, roadworksLine, streetOf, unnamedPlace, jamHeadline] =
  [credited(handlers.closureWhere), credited(handlers.roadPlace), credited(handlers.roadworksLine), credited(handlers.streetOf), credited(handlers.unnamedPlace), credited(handlers.jamHeadline)];
const near = { id: "m", slug: null, name: "Musterstadt", district: "Kreis Beispiel", inside: true, distanceM: 2400 };
const works = (o: Record<string, unknown> = {}): T.RoadSituation => ({
  id: "w", kind: "roadworks", severity: "minor", road: "B6", direction: null, directionText: null, validity: { from: null, until: null }, headline: "", description: null,
  delayMin: null, lengthM: null, sourceFamily: "roadworks_b", location: { lat: 52.5, lon: 9.5 }, position: null, nearMunicipality: near, ...o,
}) as unknown as T.RoadSituation;

describe("where an entry without a place lies", () => {
  it("in its municipality, or near it, in the seven languages", () => {
    const said = (inside: boolean): string[] => LANGUAGES.map((l) => unnamedPlace(works({ nearMunicipality: { ...near, inside } }), l));
    expect(said(true)).toEqual(["in Musterstadt (Kreis Beispiel)", "in Musterstadt (district Beispiel)", "в Musterstadt (район Beispiel)", "в Musterstadt (окръг Beispiel)", "у Musterstadt (район Beispiel)", "în Musterstadt (districtul Beispiel)", "Musterstadt (Beispiel ilçesi) içinde"]);
    expect(said(false)).toEqual(["in der Nähe von Musterstadt (Kreis Beispiel)", "near Musterstadt (district Beispiel)", "недалеко от Musterstadt (район Beispiel)", "близо до Musterstadt (окръг Beispiel)", "неподалік від Musterstadt (район Beispiel)", "în apropiere de Musterstadt (districtul Beispiel)", "Musterstadt (Beispiel ilçesi) yakınında"]);
  });
  it("a district that is the town itself, or none, is not said beside it; without a municipality all stays as it was", () => {
    for (const district of ["Musterstadt", "Landkreis Musterstadt", null, " "]) expect(unnamedPlace(works({ nearMunicipality: { ...near, district } }), "en"), String(district)).toBe("in Musterstadt");
    for (const none of [undefined, { ...near, name: " " }]) {
      const s = works({ nearMunicipality: none, town: { name: "Göttingen" } });
      expect(unnamedPlace(s, "en")).toBe("near Göttingen, exact place not given");
      expect(roadPlace(s, "en")).toBe("at 52.500, 9.500");
    }
  });
  it("every line that says where: a list's, the works', a closure's and a jam's; the publisher's own place goes before it", () => {
    for (const l of ["de", "en"] as Language[]) {
      const place = `in Musterstadt (${l === "de" ? "Kreis" : "district"} Beispiel)`;
      expect(streetOf(works(), l)).toBe(place);
      expect(roadworksLine(works(), l)).toContain(` · ${place} · `);
      expect(closureWhere(works({ kind: "closure" }), l)).toBe(`B6 ${place}`);
      expect(jamHeadline({ lampReason: null }, [works({ kind: "jam", autobahnList: "warning" })], l)).toContain(`: B6 ${place}`);
    }
    expect(streetOf(works({ subtitle: "Ortsdurchfahrt" }), "en")).toBe("Ortsdurchfahrt");
    expect(roadPlace(works({ position: { fromKm: null, toKm: null, junctionFrom: "Nord", junctionTo: "Nord" } }), "en")).toBe("at Nord");
  });
  it("find_roadworks_ahead and check_road_status say it, and give it as data", async () => {
    const answer = (op: string) => handlerFor(op, () => {
      const body = exampleOf<{ data: { situations: Record<string, unknown>[] } }>(op);
      body.data.situations = [{ ...body.data.situations[0], kind: "roadworks", headline: "", headlineBy: null, subtitle: null, description: null, position: null, directionText: null, location: { lat: 52.5, lon: 9.5 }, nearMunicipality: near }];
      delete body.data.situations[0]!["descriptionTranslation"];
      return HttpResponse.json(body);
    });
    mockServer.use(answer("listRoadConditions"), answer("listStateRoadConditions"));
    const { client, close } = await connect();
    try {
      for (const call of [{ name: "find_roadworks_ahead", arguments: { place: "Berlin", language: "en" } }, { name: "check_road_status", arguments: { lat: 52.5, lon: 9.5, language: "en" } }]) {
        const r = await client.callTool(call);
        expect(textOf(r), call.name).toContain("in Musterstadt (district Beispiel)");
        expect(textOf(r), call.name).not.toContain("place not given");
        expect(JSON.stringify(r.structuredContent), call.name).toContain('"municipality":{"name":"Musterstadt","district":"Kreis Beispiel","inside":true,"distanceM":2400}');
      }
    } finally {
      await close();
    }
  });
});
