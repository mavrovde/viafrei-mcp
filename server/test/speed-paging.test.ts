/** The official speed-check lists page by page (API 2.28.0's `cursor`, viafrei-api #547): every entry of a long list is reachable. */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { HttpResponse } from "msw";
import { LANGUAGES } from "../src/presentation.js";
import { noMobileHereLine, noMobileLine, pageLine } from "../src/tools/speed-cameras.js";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { pinned } from "./pinned.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => mockServer.close());

type Body = { data: { official: Record<string, unknown>[]; osm: Record<string, unknown>[] }; meta: Record<string, unknown> };
const ask = async (o: { rows: number; total: number; next?: string | null; kind?: string }, args: Record<string, unknown> = {}) => {
  const { data, meta } = exampleOf<Body>("listSpeedCameras");
  const camera = { ...data.osm[0]!, location: { lat: 50.73, lon: 7.1 } };
  const official = Array.from({ length: o.rows }, (_, i) => ({ ...camera, id: String(i), kind: o.kind ?? "measuring_site", street: `Ring ${i}` }));
  const page = o.next === undefined ? {} : { page: { limit: 2, hasMore: true, nextCursor: o.next } };
  mockServer.use(handlerFor("listSpeedCameras", () => HttpResponse.json({ data: { official, officialTotal: o.total, osm: [{ ...camera, id: "osm", kind: "fixed", street: "Karte" }], osmTotal: 5 }, meta: { ...meta, ...page } })));
  const { client, close } = await connect();
  try {
    const r = await client.callTool({ name: "find_speed_cameras", arguments: { lat: 50.73, lon: 7.1, language: "de", ...args } });
    return { text: textOf(r), next: r._meta?.["nextCursor"], locations: (r.structuredContent as { locations: unknown[] }).locations.length, sent: calls.find((c) => c.operationId === "listSpeedCameras")!.url.searchParams.get("cursor") };
  } finally {
    await close();
  }
};
const [MORE, LAST, NONE, NONE_HERE] = ["Die Liste geht auf der nächsten Seite weiter.", "Das war die letzte Seite; die Liste hat insgesamt 5 Standorte.", "kündigt keine unserer Quellen eine an", "In diesem Teil der Liste steht keine"] as const;

describe("find_speed_cameras page by page", () => {
  it("the first page: how many more, that the list goes on, the cursor, and OpenStreetMap's block", async () => {
    const a = await ask({ rows: 2, total: 5, next: "c2" });
    expect(a.sent).toBeNull();
    expect(a.next).toBe("c2");
    expect(a.locations).toBe(3);
    for (const said of ["… und 3 weitere Standorte in diesem Gebiet.", MORE, NONE_HERE, "(OpenStreetMap)", "… und 4 weitere in OpenStreetMap"]) expect(a.text).toContain(said);
    for (const not of [LAST, NONE]) expect(a.text).not.toContain(not);
  });
  it("a later page: the cursor is sent, the official rows alone, no count of what is left", async () => {
    const a = await ask({ rows: 2, total: 5, next: "c3" }, { cursor: "c2" });
    expect([a.sent, a.next, a.locations]).toEqual(["c2", "c3", 2]);
    for (const said of [MORE, NONE_HERE, "Ring 1"]) expect(a.text).toContain(said);
    for (const not of [LAST, NONE, "in OpenStreetMap", "Karte", "weitere Standorte"]) expect(a.text).not.toContain(not);
  });
  it("the last page, an empty one too, says so and never that nothing is published", async () => {
    for (const rows of [1, 0]) {
      const a = await ask({ rows, total: 5, next: null }, { cursor: "c3" });
      expect(a.next).toBeUndefined();
      expect(a.text).toContain(LAST);
      for (const not of [MORE, "kein Standort veröffentlicht"]) expect(a.text).not.toContain(not);
    }
  });
  it("a later page as long as the whole list is still a part of it", async () => {
    expect((await ask({ rows: 5, total: 5, next: null }, { cursor: "c3" })).text).toContain(NONE_HERE);
  });
  it("a list that fits on one page: no word of pages, and that no source announces a mobile check", async () => {
    for (const o of [{ rows: 5, total: 5, next: null }, { rows: 5, total: 5 }]) {
      const a = await ask(o);
      expect(a.text).toContain(NONE);
      for (const not of [MORE, LAST, NONE_HERE, "weitere Standorte"]) expect(a.text).not.toContain(not);
    }
    expect((await ask({ rows: 5, total: 5, kind: "mobile_announced" })).text).not.toContain("möglich.\nStand");
    expect((await ask({ rows: 2, total: 5, next: "c2", kind: "mobile_announced" })).text).not.toContain(NONE_HERE);
  });
  it("the sentences in every language", async () => {
    await pinned("speed-paging", LANGUAGES.map((l) => [pageLine(l, null), pageLine(l, 5000), noMobileHereLine(l)].join("\n")).join("\n"));
    for (const l of LANGUAGES) expect(noMobileHereLine(l)).not.toBe(noMobileLine(l));
  });
});
