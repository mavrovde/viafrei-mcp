/**
 * Found on production, 2026-12-22: check_road_status for four towns gave its notes, "…" and 9,000 characters of
 * credits, no answer; a closed road was listed without the word closed; a town whose streets no source covers got
 * a sentence about jams only (#253); and one answer of six was cut on its way as an open, still empty stream.
 */
import type { AddressInfo } from "node:net";
import { connect } from "node:net";
import type { Server } from "node:http";
import { describe, expect, it, vi } from "vitest";
import type { Attribution, DataMeta } from "../src/api/client.js";
import type * as T from "../src/api/types.js";
import { createMcpApp, holdHeaders } from "../src/app.js";
import { compactCredits, LANGUAGES, toolResult, TOOL_RESULT_CHARS } from "../src/presentation.js";
import { closedWord, HANDLERS, situationLine } from "../src/tools/handlers.js";
import { roadGapLine, roadGapOf, uncoveredClasses } from "../src/tools/road-gaps.js";
import { apiStub } from "./transport/deps.js";

const ZERO = { licence: "dl-de/zero-2-0", licenceUrl: "https://licences.example/zero" };
const credit = (family: string, text: string, o: Partial<Attribution> = {}): Attribution => ({ family, text, ...ZERO, termsUrl: `https://gamma.example/${family}`, ...o });
const meta = (attribution: Attribution[], notes = { purpose: ["Purpose."], condition: ["Condition."] }): DataMeta =>
  ({ asOf: "2026-03-30T00:00:00Z", generatedAt: "2026-12-22T12:00:00Z", attribution, notes }) as unknown as DataMeta;
const many = Array.from({ length: 60 }, (_, i) => credit(`f${i}`, `Roadworks ${i}: Authority ${i % 20} via Portal, Data licence Germany – Zero – Version 2.0, a long licence name`));
const textOf = (r: ReturnType<typeof toolResult>): string => (r.content[0] as { text: string }).text;

describe("the answer is never cut for the credits", () => {
  it("credits longer than the whole text: the answer whole and first, then the notes, then every publisher", () => {
    const r = toolResult("No jam reported.\nSecond line.", [meta(many)], "en");
    const lines = textOf(r).split("\n");
    expect(lines.slice(0, 5)).toEqual(["No jam reported.", "Second line.", "Purpose.", "Condition.", ""]);
    expect(lines).toHaveLength(6);
    expect(lines[5]).toMatch(/^Source: Roadworks 0; Roadworks 20; Roadworks 40: Authority 0 via Portal/u);
    for (const a of many) {
      expect(lines[5]).toContain(a.text.slice(0, a.text.indexOf(": ")));
      expect(lines[5]).toContain(`gamma.example/${a.family}`);
    }
    expect(lines[5]!.split("Authority 7 via Portal")).toHaveLength(2);
    expect(lines[5]!.split("licences.example/zero")).toHaveLength(2);
    expect(lines[5]).toMatch(/ · Lizenz: dl-de\/zero-2-0, licences\.example\/zero · As of 2026-03-30 02:00$/u);
    expect((r._meta as { attribution: string }).attribution).toContain("(https://gamma.example/f59; Lizenz: dl-de/zero-2-0, https://licences.example/zero)");
  });
  it("an answer that fits with its full credits keeps them; one character more and it is not cut, its credits are compact", () => {
    const one = [credit("x", "Data: X")];
    const footer = "Source: Data: X (https://gamma.example/x; Lizenz: dl-de/zero-2-0, https://licences.example/zero) · As of 2026-03-30 02:00";
    const fits = "b".repeat(TOOL_RESULT_CHARS - footer.length - "Purpose.\nCondition.\n\n\n".length);
    expect(textOf(toolResult(fits, [meta(one)], "en"))).toBe(`Purpose.\nCondition.\n${fits}\n\n${footer}`);
    expect(textOf(toolResult(`${fits}c`, [meta(one)], "en"))).toBe(`${fits}c\nPurpose.\nCondition.\n\nSource: Data: X (gamma.example/x) · Lizenz: dl-de/zero-2-0, licences.example/zero · As of 2026-03-30 02:00`);
  });
  it("an answer too long by itself is cut at its own length", () => {
    const at = (n: number): string => textOf(toolResult("b".repeat(n), [meta([], { purpose: [], condition: [] })], "en")).split("\n")[0]!;
    expect(at(TOOL_RESULT_CHARS)).toBe("b".repeat(TOOL_RESULT_CHARS));
    expect(at(TOOL_RESULT_CHARS + 1)).toBe(`${"b".repeat(TOOL_RESULT_CHARS - 1)}…`);
  });
  it("no licence, no address, a prescribed row: each said as it is", () => {
    const { rows, licences } = compactCredits([
      { family: "a", text: "Quelle: Deutscher Wetterdienst" }, { family: "b", text: "Datenbasis: DWD, changed" }, { family: "c", text: "© City C" },
      { family: "d", text: "Works: City D", termsUrl: "http://eta.example/" }, { family: "e", text: "Works: City D" },
    ]);
    expect(rows).toEqual(["Quelle: Deutscher Wetterdienst", "Datenbasis: DWD, changed", "© City C", "Works: City D (eta.example)"]);
    expect(licences).toBe("");
    expect(textOf(toolResult("b".repeat(TOOL_RESULT_CHARS), [meta([{ family: "c", text: "© City C" }])], "en"))).toMatch(/\nSource: © City C · As of 2026-03-30 02:00$/u);
  });
});

const entry = (o: Partial<T.RoadSituation> = {}): T.RoadSituation => ({
  id: "k1", kind: "closure", severity: "road_closed", road: "A620", direction: null, directionText: null,
  validity: { from: null, until: null }, headline: "A620 | Bridge A - Bridge B", description: "Teststraße", delayMin: null, lengthM: null, ...o,
});
const NOW = new Date("2026-12-22T12:00:00Z");

describe("a closed road is said to be closed", () => {
  it("beside a headline that names only the section, in every language", () => {
    expect(situationLine(entry(), "de")).toBe("- A620: gesperrt · A620 | Bridge A - Bridge B · Teststraße");
    expect(situationLine(entry(), "en")).toBe("- A620: closed · A620 | Bridge A - Bridge B · Teststraße");
    expect(new Set(LANGUAGES.map((l) => closedWord(entry(), "x", l, NOW))).size).toBe(LANGUAGES.length);
  });
  it("a junction's ramp and a closure still to come are said as such", () => {
    expect(closedWord(entry({ closureScope: "ramp" }), "x", "de", NOW)).toBe("Anschlussstelle gesperrt");
    expect(closedWord(entry({ closureScope: "ramp" }), "x", "en", NOW)).toBe("junction ramp closed");
    const later = entry({ validity: { from: "2026-12-23T08:00:00Z", until: null } });
    expect(closedWord(later, "x", "de", NOW)).toBe("gesperrt ab 23.12.2026, 09:00");
    expect(closedWord(later, "x", "en", NOW)).toBe("closed from 23/12/2026, 09:00");
    expect(closedWord(entry({ validity: { from: NOW.toISOString(), until: null } }), "x", "en", NOW)).toBe("closed");
  });
  it("nothing is added where the line says it, or where nothing is closed", () => {
    expect(closedWord(entry(), "Straßensperrung", "de", NOW)).toBeUndefined();
    expect(closedWord(entry(), "Closure (Sperrung)", "en", NOW)).toBeUndefined();
    expect(closedWord(entry(), "Straßensperrung", "en", NOW)).toBe("closed");
    expect(closedWord(entry({ kind: "roadworks", severity: "none" }), "x", "de", NOW)).toBeUndefined();
  });
});

describe("a place no source of the town or Land covers names the road classes (#253)", () => {
  it("a town by its key, or its Kreis' key and its name; no key or no recorded gap says nothing", () => {
    expect(roadGapOf("05114000", null, "de")).toEqual({ name: "Krefeld", wholeLand: false, classes: ["municipal"], jamsHeld: false });
    expect(roadGapOf("05114000".slice(0, 5), null, "de")?.name).toBe("Krefeld");
    expect(roadGapOf("05774032".slice(0, 5), "Paderborn", "de")?.name).toBe("Paderborn");
    expect(roadGapOf("05774032".slice(0, 5), "Delbrück", "de")).toBeUndefined();
    expect(roadGapOf("05314000", null, "de")?.jamsHeld).toBe(true);
    for (const none of [undefined, null, "05", "05315000", "05315"]) expect(roadGapOf(none, null, "de")).toBeUndefined();
  });
  it("Saarland and Sachsen-Anhalt: every class below the motorway, for the Land and each of its towns", () => {
    for (const code of ["10", "10041100", "15", "15003000", "15002"]) expect(roadGapOf(code, null, "en")?.classes).toEqual(["federal", "state", "district", "municipal"]);
    expect(roadGapOf("15003000", "Magdeburg", "en")?.name).toBe("Saxony-Anhalt");
  });
  it("the sentence, and jams left out where the town's traffic state is held", () => {
    expect(roadGapLine(roadGapOf("05113000", null, "de")!, "de")).toBe("Für die Gemeindestraßen in Essen habe ich keine Quelle der Stadt: Staus, Baustellen und Sperrungen dort fehlen hier, soweit keine andere Quelle sie meldet.");
    expect(roadGapLine(roadGapOf("05314000", null, "en")!, "en")).toBe("I hold no source of the town for the town streets (Gemeindestraßen) of Bonn: roadworks and closures there are missing here unless another source reports them.");
    expect(roadGapLine(roadGapOf("10", null, "en")!, "en")).toBe("I hold no source of the Land or its towns for federal, state, district and town roads in Saarland (Bundes-, Landes-, Kreis- and Gemeindestraßen): jams, roadworks and closures there are missing here unless another source reports them.");
    for (const code of ["10", "05113000", "05314000"]) expect(new Set(LANGUAGES.map((l) => roadGapLine(roadGapOf(code, null, l)!, l))).size).toBe(LANGUAGES.length);
  });
  it("the structured classes leave out one an entry is on after all", () => {
    const gap = roadGapOf("15", null, "de");
    const on = (road: string | null): T.RoadSituation => entry({ road });
    expect(uncoveredClasses(gap, [on("A2")])).toEqual(["federal", "state", "district", "municipal"]);
    expect(uncoveredClasses(gap, [on("B 1")])).toEqual(["state", "district", "municipal"]);
    expect(uncoveredClasses(gap, [on("L50"), on("K 7")])).toEqual(["federal", "municipal"]);
    expect(uncoveredClasses(gap, [on("S 3"), on(null)])).toEqual(["federal", "district"]);
    expect(uncoveredClasses(undefined, [])).toEqual([]);
  });
  const ask = async (place: string, districtCode: string | null, situations: T.RoadSituation[] = []): Promise<{ lines: string[]; classes: unknown }> => {
    const get = async (op: string) => {
      if (op === "resolvePlace") return { data: { name: place, label: place, kind: "municipality", location: { lat: 51, lon: 7 }, districtCode }, meta: meta([], { purpose: [], condition: [] }) };
      if (op === "listRoadConditions" || op === "listStateRoadConditions") return { data: { lamp: "amber", lampReason: "limited_sight", situations }, meta: meta([], { purpose: [], condition: [] }) };
      throw new Error(op);
    };
    const r = await HANDLERS["check_road_status"]!({ language: "de", place }, { tool: "check_road_status", language: "de", api: { get } } as never);
    return { lines: textOf(r).split("\n"), classes: (r.structuredContent as { uncoveredRoadClasses?: unknown }).uncoveredRoadClasses };
  };
  it("check_road_status says it for a town and a Land, in place of the jam sentence; elsewhere the jam sentence stays", async () => {
    const essen = await ask("Essen", "05113000");
    expect(essen.lines[1]).toMatch(/^Für die Gemeindestraßen in Essen /u);
    expect(essen.lines.join("\n")).not.toContain("flächendeckend");
    expect(essen.classes).toEqual(["municipal"]);
    const land = await ask("Saarland", null, [entry()]);
    expect(land.lines[1]).toMatch(/^Für Bundes-, Landes-, Kreis- und Gemeindestraßen in Saarland /u);
    expect(land.classes).toEqual(["federal", "state", "district", "municipal"]);
    const bonn = await ask("Bonn", "05314000");
    expect(bonn.lines[1]).toMatch(/^Für die Gemeindestraßen in Bonn .*: Baustellen und Sperrungen/u);
    expect(bonn.lines[2]).toContain("flächendeckend");
    const koeln = await ask("Köln", "05315000");
    expect(koeln.lines[1]).toContain("flächendeckend");
    expect(koeln.classes).toEqual([]);
  });
});

describe("a POST's headers leave with its first event", () => {
  it("nothing reaches the client while the tool runs; then headers and answer together", async () => {
    const stub = apiStub(true);
    const { app } = createMcpApp({ deps: stub.deps, allowedOrigins: [], allowedHosts: [], maxBodyKb: 64, sessionTtlMs: 60_000, sessionSweepMs: 60_000, health: () => ({ ok: true }), ready: () => Promise.resolve("ok" as const) });
    const server: Server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", () => { resolve(); }));
    const { port } = server.address() as AddressInfo;
    const send = (body: unknown, sid = ""): { got: () => string; close: () => void } => {
      let got = "";
      const payload = JSON.stringify(body);
      const c = connect(port, "127.0.0.1", () => c.write(`POST /mcp HTTP/1.1\r\nhost: 127.0.0.1:${port}\r\ncontent-type: application/json\r\naccept: application/json, text/event-stream\r\n${sid}content-length: ${Buffer.byteLength(payload)}\r\n\r\n${payload}`));
      c.on("data", (d) => { got += d.toString(); });
      return { got: () => got, close: () => { c.destroy(); } };
    };
    try {
      const init = send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "0" } } });
      await vi.waitFor(() => { expect(init.got()).toContain("serverInfo"); });
      const sid = `mcp-session-id: ${/mcp-session-id: (\S+)/iu.exec(init.got())![1]!}\r\n`;
      const call = send({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "find_place", arguments: { query: "Köln", language: "en" } } }, sid);
      await vi.waitFor(() => { expect(stub.asked.length).toBeGreaterThan(0); });
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(call.got()).toBe("");
      stub.release();
      await vi.waitFor(() => { expect(call.got()).toContain('"id":2'); });
      expect(call.got()).toMatch(/^HTTP\/1\.1 200 OK\r\n[\s\S]*text\/event-stream/u);
      init.close();
      call.close();
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => { resolve(); }));
    }
  });
  it("only the early flush is taken away", () => {
    const flushed = vi.fn();
    const res = { flushHeaders: flushed };
    holdHeaders(res);
    res.flushHeaders();
    expect(flushed).not.toHaveBeenCalled();
  });
});
