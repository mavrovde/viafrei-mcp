/**
 * get_train_departures over a board read that ends before the asked window does: the API gives at most 50 departures
 * (`capped` says what it cut) and at most 120 minutes ahead, and has no next page. The answer says how far the board
 * was read, and a window it did not reach is never "no train departs".
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { API_BASE, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";

type Body = { data: Record<string, unknown>; meta: Record<string, unknown> };
beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-03-30T00:00:00Z")); });
afterEach(() => { vi.useRealTimers(); mockServer.resetHandlers(); });
afterAll(() => mockServer.close());

const LANGS = ["de", "en", "ru", "bg", "uk", "ro", "tr"] as const;
const NONE = { de: "kein Zug", en: "No train", ru: "не отправляется", bg: "не заминава", uk: "не відправляється", ro: "nu pleacă", tr: "kalkmıyor" };
const CUT = { de: "Die Tafel wurde nur bis", en: "The board was read only up to", ru: "Табло прочитано только до", bg: "Таблото е прочетено само до", uk: "Табло прочитано лише до", ro: "Tabela a fost citită numai până la", tr: "Tablo yalnızca" };
const dep = (plannedAt: string, number: string) => ({
  line: null, category: "ICE", number, destination: "Hamburg-Altona", plannedAt, expectedAt: plannedAt,
  delayMin: 0, platform: "4", plannedPlatform: "4", platformChanged: false, cancelled: false, stationPart: null, sourceFamily: "db_timetables",
});
/** A board of trains at 02:05 and 02:12 Berlin; `capped` as the API states what its limit cut. */
async function ask(args: Record<string, unknown>, capped: unknown, board: (eva: string) => Record<string, unknown> = () => ({})): Promise<CallToolResult> {
  mockServer.use(
    handlerFor("createRefresh", () => { const r = exampleOf<Body>("getRefresh"); return HttpResponse.json({ ...r, data: { ...r.data, source: "train-board-de" } }, { status: 201 }); }),
    handlerFor("getTrainBoard", (url) => { const b = exampleOf<Body>("getTrainBoard"); return HttpResponse.json({ ...b, data: { ...b.data, capped, departures: [dep("2026-03-30T00:05:00Z", "1"), dep("2026-03-30T00:12:00Z", "2")], ...board(url.pathname.split("/").at(-1)!) } }); }),
  );
  const { client, close } = await connect();
  try {
    return (await client.callTool({ name: "get_train_departures", arguments: { ...("station" in args ? {} : { eva_no: "8001001" }), language: "de", ...args } })) as CallToolResult;
  } finally {
    await close();
  }
}
const CAPPED = { more: 7, until: "2026-03-30T00:58:00Z" };

describe("a board read that ends before the asked window", () => {
  it.each(LANGS)("cut by its size: the trains read, and how far the read went (%s)", async (language) => {
    const r = await ask({ language }, CAPPED);
    expect(textOf(r)).toContain("ICE 1");
    // The limit comes first: the trains below are not all of the time asked.
    const lines = textOf(r).split("\n");
    expect(lines[0]!.startsWith(CUT[language]) && lines[0]!.includes("02:12")).toBe(true);
    expect(lines.filter((l) => l.startsWith(CUT[language]))).toHaveLength(1);
    expect(lines.findIndex((l) => l.includes("ICE 1"))).toBeGreaterThan(0);
    expect(r.structuredContent).toMatchObject({ readUntil: "2026-03-30T00:12:00Z" });
  });

  it.each(LANGS)("none of the trains read lies in the window: not known, never \"no train\" (%s)", async (language) => {
    const r = await ask({ language, when: "2026-03-30T00:30:00Z", duration_min: 30 }, CAPPED);
    expect(textOf(r)).not.toContain(NONE[language]);
    expect(textOf(r)).toContain(CUT[language]);
    expect(textOf(r)).toContain("02:12");
    expect(textOf(r)).toContain("8001001");
    expect(r.structuredContent).toMatchObject({ departures: [], readUntil: "2026-03-30T00:12:00Z" });
  });

  it("a window past the 120 minutes the API reads ahead: read up to there", async () => {
    const r = await ask({ when: "2026-03-30T01:30:00Z", duration_min: 60 }, null);
    expect(textOf(r)).not.toContain(NONE.de);
    expect(textOf(r)).toContain(`${CUT.de} 04:00`);
    expect(r.structuredContent).toMatchObject({ readUntil: "2026-03-30T02:00:00.000Z" });
  });

  it("a window that ends with the 120 minutes, nothing cut: no train is no train, and nothing is said of a cut", async () => {
    const r = await ask({ when: "2026-03-30T01:00:00Z", duration_min: 60 }, null);
    expect(textOf(r)).toContain(NONE.de);
    expect(textOf(r)).not.toContain(CUT.de);
    expect(r.structuredContent).not.toHaveProperty("readUntil");
  });

  it("the trains that limit leaves out are still counted beside it", async () => {
    const r = await ask({ limit: 1 }, CAPPED);
    expect(textOf(r)).toContain("mindestens 1 weitere");
    expect(textOf(r)).toContain(CUT.de);
  });
});

describe("a board not fully held", () => {
  const UNKNOWN = { de: "ist unvollständig", en: "is incomplete", ru: "неполное", bg: "е непълно", uk: "неповне", ro: "este incompletă", tr: "eksik" };
  it.each(LANGS)("a plan hour or the changes missing (degraded), none in the window: not known (%s)", async (language) => {
    const r = await ask({ language }, null, () => ({ degraded: true, departures: [] }));
    expect(textOf(r)).not.toContain(NONE[language]);
    expect(textOf(r)).toContain(UNKNOWN[language]);
    expect(textOf(r)).toContain("8001001");
    expect(r.structuredContent).toMatchObject({ departures: [], incomplete: true });
  });

  it("one part of the station not current, the other empty: not known", async () => {
    const r = await ask({ station: "Schömpingbach Hbf" }, null, (eva) => (eva === "8001001" ? { departures: [] } : { departures: [], fresh: false, fetchedAt: "2026-03-29T20:00:00Z" }));
    expect(textOf(r)).not.toContain(NONE.de);
    expect(textOf(r)).toContain(UNKNOWN.de);
    expect(r.structuredContent).toMatchObject({ incomplete: true });
  });

  it("a degraded board with trains lists them and says it is not complete", async () => {
    const r = await ask({}, null, () => ({ degraded: true }));
    expect(textOf(r)).toContain("ICE 1");
    expect(textOf(r)).toContain("Die Bahn-Daten sind gerade nicht vollständig erreichbar.");
    expect(r.structuredContent).toMatchObject({ incomplete: true });
  });

  it("a whole board says nothing of it", async () => {
    expect((await ask({}, null)).structuredContent).not.toHaveProperty("incomplete");
  });
});
