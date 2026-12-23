/**
 * Golden prompts for the facts the site shows and the answers now say too: each is a question as a person asks it, the
 * call an assistant makes of it, and the answer in every language (test/__snapshots__/facts).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { HttpResponse } from "msw";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";
import { pinned } from "./pinned.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import { noPointLine } from "../src/tools/speed-cameras.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  mockServer.resetHandlers();
  calls.length = 0;
});
afterAll(() => mockServer.close());

type Body = { data: unknown; meta: Record<string, unknown> };
const serve = (op: string, data: unknown, meta: Record<string, unknown> = {}): void =>
  mockServer.use(handlerFor(op, () => HttpResponse.json({ data, meta: { ...exampleOf<Body>(op).meta, ...meta } })));
const query = (op: string) => calls.filter((c) => c.operationId === op).map((c) => Object.fromEntries(c.url.searchParams));
/** The answer's own words, without the notes and the credits after them. */
const said = (text: string) => text.split("\n\n").slice(0, -1).join("\n\n");
async function ask(tool: string, args: Record<string, unknown>) {
  const { client, close } = await connect();
  try {
    const r = await client.callTool({ name: tool, arguments: args });
    expect(r.isError ?? false, textOf(r)).toBe(false);
    return { text: textOf(r), said: said(textOf(r)), structured: r.structuredContent as Record<string, unknown> };
  } finally {
    await close();
  }
}
/** One golden prompt in every language: every answer its own words, none in another's. */
function golden(prompt: string, tool: string, args: Record<string, unknown>, arrange: () => void, check: (a: Awaited<ReturnType<typeof ask>>, language: Language) => void): void {
  const seen = new Map<string, Language>();
  for (const language of LANGUAGES) {
    it(`„${prompt}“ (${language})`, async () => {
      arrange();
      const a = await ask(tool, { ...args, language });
      check(a, language);
      expect(seen.get(a.said), `the ${language} answer is another language's`).toBeUndefined();
      seen.set(a.said, language);
      await pinned("facts", a.said);
    });
  }
}
const at = { lat: 52.52, lon: 13.405 };

describe("speed checks by street: a town's list without points", () => {
  const cam = (o: Record<string, unknown>) => ({ ...exampleOf<{ data: { osm: Record<string, unknown>[] } }>("listSpeedCameras").data.osm[0], ...o });
  const row = exampleOf<{ data: Record<string, unknown>[] }>("listPlaces").data[0]!;
  const arrange = () => {
    serve("listPlaces", [{ ...row, name: "Musterstadt", kind: "municipality", ags: "05315000", districtCode: "05315" }]);
    serve("listSpeedCameras", {
      official: [cam({ id: "a", street: "Ringstraße", municipality: "Musterstadt" }), cam({ id: "b", kind: "mobile_announced", street: "Allee", municipality: "Musterstadt", location: null }), cam({ id: "c", kind: "mobile_announced", street: "Uferweg", municipality: "Musterstadt", location: null })],
      officialTotal: 3, osm: [], osmTotal: 0,
    });
  };
  golden("Wo wird heute in Musterstadt geblitzt?", "find_speed_cameras", { place: "Musterstadt" }, arrange, (a, language) => {
    expect(query("listSpeedCameras")[0]).toMatchObject({ ags: "05315000" });
    expect(a.said).toContain("- Allee, Musterstadt");
    expect(a.said).toContain("- Uferweg, Musterstadt");
    expect(a.said).toContain(noPointLine(language, 2));
    expect(a.said).toContain("2");
  });
  it("without a town's key only the radius is read, and nothing is said of streets without a point", async () => {
    serve("listSpeedCameras", { official: [cam({ id: "a" })], officialTotal: 1, osm: [], osmTotal: 0 });
    const a = await ask("find_speed_cameras", { ...at, language: "de" });
    expect(query("listSpeedCameras")[0]).not.toHaveProperty("ags");
    expect(a.said).not.toContain("ohne Punkt auf der Karte");
    serve("listPlaces", [{ ...row, name: "Musterkreis", kind: "district", ags: null, districtCode: "05315" }]);
    await ask("find_speed_cameras", { place: "Musterkreis", language: "de" });
    expect(query("listSpeedCameras")[1]).not.toHaveProperty("ags");
  });
});
