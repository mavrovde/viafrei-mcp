/**
 * Found on production, 2026-12-22: check_road_status for four towns gave its notes, "…" and 9,000 characters of
 * credits, no answer; a closed road was listed without the word closed; a town whose streets no source covers got
 * a sentence about jams only (#253); and one answer of six was cut on its way as an open, still empty stream.
 */
import { ApiError } from "../src/api/client.js";
import type { AddressInfo } from "node:net";
import { connect } from "node:net";
import { readFileSync } from "node:fs";
import type { Server } from "node:http";
import { describe, expect, it, vi } from "vitest";
import type { Attribution, DataMeta } from "../src/api/client.js";
import type * as T from "../src/api/types.js";
import { createMcpApp, holdHeaders } from "../src/app.js";
import { compactCredits, LANGUAGES, toolResult, TOOL_RESULT_CHARS, type Language } from "../src/presentation.js";
import { autobahnLine as autobahnLineOf, closedWord, cutOrWhole as cutOrWholeOf, HANDLERS, inTheMessage, roadEventLine as roadEventLineOf, roadworksLine as roadworksLineOf, situationLine as situationLineOf, streetOf as streetOfOf } from "../src/tools/handlers.js";
import { roadStatusItem, roadStatusOf as roadStatusOfOf } from "../src/tools/road-status-words.js";
import { roadGapTowns } from "../src/content/road-gap-towns.js";
import { roadGapLine, roadGapOf } from "../src/tools/road-gaps.js";
// @ts-expect-error a plain script, no types
import { keysOf, townsOf } from "../scripts/gen-road-gaps.mjs";
import { apiStub } from "./transport/deps.js";
import { credited } from "./credited.js";

// The lines as a tool call says them, with the credits of what it read.
const roadStatusOf = credited(roadStatusOfOf);
const autobahnLine = credited(autobahnLineOf);
const cutOrWhole = credited(cutOrWholeOf);
const roadEventLine = credited(roadEventLineOf);
const roadworksLine = credited(roadworksLineOf);
const situationLine = credited(situationLineOf);
const streetOf = credited(streetOfOf);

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
      expect(lines[5]).toContain(`https://gamma.example/${a.family}`);
    }
    expect(lines[5]!.split("Authority 7 via Portal")).toHaveLength(2);
    expect(lines[5]!.split("licences.example/zero")).toHaveLength(2);
    expect(lines[5]).toMatch(/ · Lizenz: dl-de\/zero-2-0, https:\/\/licences\.example\/zero · As of 2026-03-30 02:00$/u);
    expect((r._meta as { attribution: string }).attribution).toContain("(https://gamma.example/f59; Lizenz: dl-de/zero-2-0, https://licences.example/zero)");
  });
  it("an answer that fits with its full credits keeps them; one character more and it is not cut, its credits are compact", () => {
    const one = [credit("x", "Data: X")];
    const footer = "Source: Data: X (https://gamma.example/x; Lizenz: dl-de/zero-2-0, https://licences.example/zero) · As of 2026-03-30 02:00";
    const fits = "b".repeat(TOOL_RESULT_CHARS - footer.length - "Purpose.\nCondition.\n\n\n".length);
    expect(textOf(toolResult(fits, [meta(one)], "en"))).toBe(`Purpose.\nCondition.\n${fits}\n\n${footer}`);
    expect(textOf(toolResult(`${fits}c`, [meta(one)], "en"))).toBe(`${fits}c\nPurpose.\nCondition.\n\nSource: Data: X (https://gamma.example/x; Lizenz: dl-de/zero-2-0) · Lizenz: dl-de/zero-2-0, https://licences.example/zero · As of 2026-03-30 02:00`);
  });
  const bodyOf = (body: string, language: Language = "en"): string => textOf(toolResult(body, [meta([], { purpose: [], condition: [] })], language)).split(/\n\n(?=[^\n]*02:00)/u)[0]!;
  it("an answer too long by itself is cut between its entries, never in one: a police message stays unabridged", () => {
    const item = (n: number): string => `- ${"b".repeat(n - 2)}`;
    // The head, a full stop's worth of entries and the mark: exactly the limit, then one more character.
    const fits = [item(4_000), item(TOOL_RESULT_CHARS - 4_000 - 1 - 2)].join("\n");
    expect(bodyOf(`${fits}\n${item(500)}`)).toBe(`${fits}\n…`);
    expect(bodyOf(`${fits}b\n${item(500)}`)).toBe(`${item(4_000)}\n…`);
    expect(bodyOf("b".repeat(TOOL_RESULT_CHARS))).toBe("b".repeat(TOOL_RESULT_CHARS));
    const message = `1. ${"m".repeat(9_000)}\nits second line`;
    expect(bodyOf(`${message}\n12. next\n\nblock`)).toBe(`${message}\n…`);
    expect(bodyOf(message)).toBe(message);
  });
  it("a motorway's entries (\"• \") are cut between them too", () => {
    const lines = Array.from({ length: 100 }, (_, i) => `• Jam ${i}: ${"b".repeat(170)}`);
    const said = bodyOf(["Head.", ...lines].join("\n")).split("\n");
    expect(said.at(-1)).toBe("…");
    expect(said.slice(0, -1)).toEqual(["Head.", ...lines].slice(0, said.length - 1));
    expect(said.join("\n").length).toBeLessThanOrEqual(TOOL_RESULT_CHARS);
    expect(said.join("\n").length).toBeGreaterThan(TOOL_RESULT_CHARS - 200);
  });
  it("a later entry longer than a whole answer is left out by itself, the entries after it stay", () => {
    const huge = `• ${"h".repeat(TOOL_RESULT_CHARS)}`;
    expect(bodyOf(`• a\n${huge}\n• b\n• c`)).toBe("• a\n1 traffic message too long, not shown here\n• b\n• c");
    expect(bodyOf(`• a\n${huge}\n• b\n${huge}\n${huge}`, "de")).toBe("• a\n1 Meldung zu lang, hier nicht gezeigt\n• b\n2 Meldungen zu lang, hier nicht gezeigt");
    inEveryLanguage((l) => bodyOf(`• a\n${huge}\n${huge}`, l).split("\n")[1], "2");
    expect(bodyOf(`• a\n${huge}\n${huge}\n• b`)).toBe("• a\n2 traffic messages too long, not shown here\n• b");
    // The count has its room beside the entries that fit: exactly the limit, then one more character.
    const rest = TOOL_RESULT_CHARS - "• a\n1 traffic message too long, not shown here\n• \n1 traffic message too long, not shown here\n…".length;
    expect(bodyOf(`• a\n${huge}\n• ${"f".repeat(rest)}\n• b`)).toBe(`• a\n1 traffic message too long, not shown here\n• ${"f".repeat(rest)}\n…`);
    expect(bodyOf(`• a\n${huge}\n• ${"f".repeat(rest + 1)}\n• b`)).toBe("• a\n1 traffic message too long, not shown here\n…");
    // Exactly a whole answer long: no entry left out by itself, the answer ends before it.
    expect(bodyOf(`• a\n${huge.slice(0, TOOL_RESULT_CHARS)}\n• b`)).toBe("• a\n…");
  });
  const CC = { licence: "CC BY 4.0", licenceUrl: "https://creativecommons.org/licenses/by/4.0/" };
  const BY = { licence: "dl-de/by-2-0", licenceUrl: "https://www.govdata.de/dl-de/by-2-0" };
  it("a row that does not name its licence keeps the name beside it (DWD, Destatis, DB BahnPark); one that does, does not repeat it", () => {
    const { rows, licences } = compactCredits([
      { family: "dwd", text: "Quelle: Deutscher Wetterdienst", termsUrl: "https://www.dwd.de/copyright", ...CC },
      { family: "destatis_gv_laender", text: "Fläche: © Statistisches Bundesamt (Destatis), Gemeindeverzeichnis, Stand 31.12.2024", termsUrl: "https://gamma.example/x.html", ...BY },
      { family: "mobilithek_db_bahnpark", text: "Parking Information Daten der DB BahnPark – API über den DB API Marketplace", termsUrl: "https://gamma.example/x", ...BY },
      { family: "a", text: "Works: A, Datenlizenz Deutschland – Namensnennung – Version 2.0", termsUrl: "https://alpha.example", ...BY },
      { family: "b", text: "Works: B, Datenlizenz Deutschland – Zero – Version 2.0", ...ZERO },
      { family: "c", text: "Works: C, Open Data (freie Nutzung)", licence: "LICENSE_FREE_USE_OPEN_DATA", licenceUrl: "https://eta.example/" },
      { family: "d", text: "Works: D, eingeschränkte Nutzung", licence: "LICENSE_RESTRICTED_USE_FREE_OF_CHARGE", licenceUrl: "https://eta.example/" },
      { family: "e", text: "Places: © E (CC BY 4.0)", ...CC },
    ]);
    expect(rows).toEqual([
      "Quelle: Deutscher Wetterdienst (https://www.dwd.de/copyright; Lizenz: CC BY 4.0)",
      "Fläche: © Statistisches Bundesamt (Destatis), Gemeindeverzeichnis, Stand 31.12.2024 (https://gamma.example/x.html; Lizenz: dl-de/by-2-0)",
      "Parking Information Daten der DB BahnPark – API über den DB API Marketplace (https://gamma.example/x; Lizenz: dl-de/by-2-0)",
      "Works: A, Datenlizenz Deutschland – Namensnennung – Version 2.0 (https://alpha.example)",
      "Works: B, Datenlizenz Deutschland – Zero – Version 2.0",
      "Works: C, Open Data (freie Nutzung)", "Works: D, eingeschränkte Nutzung", "Places: © E (CC BY 4.0)",
    ]);
    expect(licences).toBe("Lizenz: CC BY 4.0, https://creativecommons.org/licenses/by/4.0/; dl-de/by-2-0, https://www.govdata.de/dl-de/by-2-0; dl-de/zero-2-0, https://licences.example/zero; LICENSE_FREE_USE_OPEN_DATA, https://eta.example/; LICENSE_RESTRICTED_USE_FREE_OF_CHARGE, https://eta.example/");
  });
  it("the OpenStreetMap row: every address whole, the licence's URI with its scheme (ODbL 4.3a)", () => {
    const { rows, licences } = compactCredits([{ family: "osm", text: "Kartendaten: © OpenStreetMap-Mitwirkende, ODbL 1.0", termsUrl: "https://www.openstreetmap.org/copyright", licence: "ODbL 1.0", licenceUrl: "https://opendatacommons.org/licenses/odbl/1-0/" }]);
    expect(rows).toEqual(["Kartendaten: © OpenStreetMap-Mitwirkende, ODbL 1.0 (https://www.openstreetmap.org/copyright)"]);
    expect(licences).toBe("Lizenz: ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/");
    expect(compactCredits([{ family: "f", text: "Lines: F — Open Database License 1.0", licence: "ODbL 1.0", licenceUrl: "https://eta.example/" }]).rows).toEqual(["Lines: F — Open Database License 1.0"]);
  });
  it("a prescribed row is never merged into another, and a licence not named in the line stays beside it", () => {
    const { rows } = compactCredits([
      { family: "a", text: "Quelle: Deutscher Wetterdienst" }, { family: "b", text: "Datenbasis: Deutscher Wetterdienst" }, { family: "c", text: "Weather: Deutscher Wetterdienst" },
      ...["LICENSE_FREE_USE_OPEN_DATA", "LICENSE_RESTRICTED_USE_FREE_OF_CHARGE", "ODbL 1.0"].map((licence) => ({ family: licence, text: `Data of ${licence.slice(0, 11)}`, licence, licenceUrl: "https://eta.example/" })),
    ]);
    expect(rows).toEqual(["Quelle: Deutscher Wetterdienst", "Datenbasis: Deutscher Wetterdienst", "Weather: Deutscher Wetterdienst", "Data of LICENSE_FRE (Lizenz: LICENSE_FREE_USE_OPEN_DATA)", "Data of LICENSE_RES (Lizenz: LICENSE_RESTRICTED_USE_FREE_OF_CHARGE)", "Data of ODbL 1.0"]);
  });
  it("the data sets of one publisher joined before its separator (Freiburg, Münster)", () => {
    const at = (text: string): Attribution => ({ family: text, text });
    expect(compactCredits([
      at("Parkleitsystem Freiburg — Datengrundlage: Stadt Freiburg, www.freiburg.de"), at("P+R-Belegung Freiburg — Datengrundlage: Stadt Freiburg, www.freiburg.de"),
      at("Baustellen Münster — Datenquelle: Stadt Münster"), at("Parkhausbelegung Münster — Datenquelle: Stadt Münster"),
    ]).rows).toEqual(["Parkleitsystem Freiburg; P+R-Belegung Freiburg — Datengrundlage: Stadt Freiburg, www.freiburg.de", "Baustellen Münster; Parkhausbelegung Münster — Datenquelle: Stadt Münster"]);
  });
  it("no licence, no address, a prescribed row: each said as it is", () => {
    const { rows, licences } = compactCredits([
      { family: "a", text: "Quelle: Deutscher Wetterdienst" }, { family: "b", text: "Datenbasis: DWD, changed" }, { family: "c", text: "© City C" },
      { family: "d", text: "Works: City D", termsUrl: "http://eta.example/" }, { family: "e", text: "Works: City D" },
    ]);
    expect(rows).toEqual(["Quelle: Deutscher Wetterdienst", "Datenbasis: DWD, changed", "© City C", "Works: City D (http://eta.example/)"]);
    expect(licences).toBe("");
    expect(textOf(toolResult("b".repeat(TOOL_RESULT_CHARS), [meta([{ family: "c", text: "© City C" }])], "en"))).toMatch(/\nSource: © City C · As of 2026-03-30 02:00$/u);
  });
});

const entry = (o: Partial<T.RoadSituation> = {}): T.RoadSituation => ({
  id: "k1", kind: "closure", severity: "road_closed", road: "A620", direction: null, directionText: null,
  validity: { from: null, until: null }, headline: "A620 | Bridge A - Bridge B", description: "Teststraße", delayMin: null, lengthM: null, ...o,
});
const NOW = new Date("2026-12-22T12:00:00Z");
/** Said in each of the seven languages in its own words, none empty, each with `part`. */
const inEveryLanguage = (say: (l: Language) => string | undefined, part = ""): void => {
  const said = LANGUAGES.map((l) => say(l) ?? "");
  expect(new Set(said).size).toBe(LANGUAGES.length);
  for (const s of said) { expect(s).toMatch(/\p{L}{4}/u); expect(s).toContain(part); }
};

describe("a closed road is said to be closed", () => {
  it("beside a headline that names only the section, in every language", () => {
    expect(situationLine(entry(), "de")).toBe("- A620: gesperrt · A620 | Bridge A - Bridge B · Teststraße");
    expect(situationLine(entry(), "en")).toBe("- A620: closed · A620 | Bridge A - Bridge B · Teststraße");
    inEveryLanguage((l) => closedWord(entry(), "x", l, NOW));
  });
  const later = { validity: { from: "2026-12-23T08:00:00Z", until: null } };
  it("a junction's ramp is a ramp, now and still to come", () => {
    const ramp = { closureScope: "ramp" } as const;
    expect(closedWord(entry(ramp), "x", "de", NOW)).toBe("Anschlussstelle gesperrt");
    expect(closedWord(entry(ramp), "x", "en", NOW)).toBe("junction ramp closed");
    expect(closedWord(entry({ ...ramp, ...later }), "x", "de", NOW)).toBe("Anschlussstelle gesperrt ab 23.12.2026, 09:00");
    expect(closedWord(entry({ ...ramp, ...later }), "x", "en", NOW)).toBe("junction ramp closed from 23/12/2026, 09:00");
    inEveryLanguage((l) => closedWord(entry(ramp), "x", l, NOW));
    inEveryLanguage((l) => closedWord(entry({ ...ramp, ...later }), "x", l, NOW), "09:00");
    for (const l of LANGUAGES) expect(closedWord(entry({ ...ramp, ...later }), "x", l, NOW)).not.toBe(closedWord(entry(later), "x", l, NOW));
    // "Sperrung" alone does not say it is the ramp's; with the junction named, nothing is added.
    expect(closedWord(entry(ramp), "Sperrung", "de", NOW)).toBe("Anschlussstelle gesperrt");
    for (const said of ["Auffahrt gesperrt", "Sperrung AS Musterstadt", "Rampe gesperrt"]) expect(closedWord(entry(ramp), said, "de", NOW)).toBeUndefined();
    expect(closedWord(entry(ramp), "Auffahrt Nord", "de", NOW)).toBe("Anschlussstelle gesperrt");
    expect(closedWord(entry(ramp), "Auffahrt gesperrt", "en", NOW)).toBe("junction ramp closed");
  });
  it("a closure still to come says from when, whatever its headline says", () => {
    expect(closedWord(entry(later), "Vollsperrung", "de", NOW)).toBe("gesperrt ab 23.12.2026, 09:00");
    expect(closedWord(entry(later), "x", "en", NOW)).toBe("closed from 23/12/2026, 09:00");
    inEveryLanguage((l) => closedWord(entry(later), "x", l, NOW), "09:00");
    expect(closedWord(entry({ validity: { from: NOW.toISOString(), until: null } }), "x", "en", NOW)).toBe("closed");
  });
  it("nothing is added where the line says it, or where nothing is closed", () => {
    expect(closedWord(entry(), "Straßensperrung", "de", NOW)).toBeUndefined();
    expect(closedWord(entry(), "Closure (Sperrung)", "en", NOW)).toBeUndefined();
    expect(closedWord(entry(), "Straßensperrung", "en", NOW)).toBe("closed");
    expect(closedWord(entry({ kind: "roadworks", severity: "none" }), "x", "de", NOW)).toBeUndefined();
  });
});

describe("a police message is shown whole or not at all", () => {
  const first = "Landesstraße zwischen Musterdorf und Beispielhausen in beiden Richtungen gesperrt";
  const second = "Unfallaufnahme, eine Umleitung ist eingerichtet, bitte fahren Sie besonders vorsichtig und halten Sie eine Gasse frei";
  const short = `${first}\n${second}`;
  const long = `${short}. ${"Weitere Hinweise folgen in Kürze. ".repeat(7)}`.trim();
  const police = (o: Partial<T.RoadSituation> = {}): T.RoadSituation => entry({ headline: "", headlineBy: "viafrei", road: "L99", directionText: "Musterdorf", sourceFamily: "mobilithek_traffic_bw", description: long, ...o });
  const FAMILIES = ["traffic_bw", "nms_events", "traffic_nrw", "traffic_nrw_einzel", "traffic_sh", "traffic_lms_berlin", "traffic_hamburg"];
  const LINES: Record<string, (s: T.RoadSituation, l: Language) => string> = { streetOf, roadEventLine, roadworksLine, autobahnLine: (s, l) => autobahnLine(s, l, NOW) };
  /** No three words of the message in a row, no cut mark. */
  const nothingQuoted = (line: string): void => {
    const words = long.split(/\s+/u);
    for (let i = 0; i + 3 <= words.length; i++) expect(line).not.toContain(words.slice(i, i + 3).join(" "));
    expect(line).not.toContain("…");
  };
  it("whose message it is, by what the API states of the source or by its credit; a source no read credits counts as one, any other is cut", () => {
    expect(long.length).toBeGreaterThan(400);
    expect(short.length).toBeGreaterThan(160);
    for (const f of FAMILIES) for (const family of [f, `mobilithek_${f}`]) expect(cutOrWhole(long, family), family).toBeUndefined();
    expect(cutOrWhole(long, undefined)).toBeUndefined();
    for (const f of ["autobahn", "roadworks_bast", "traffic_berlin"]) expect(cutOrWhole(long, f), f).toMatch(/^Landesstraße .*…$/u);
    expect(cutOrWhole(long, "never_credited")).toBeUndefined();
    const stated = credited(cutOrWholeOf, [{ family: "new_police", text: "Meldungen: Musterland", unabridged: true }, { family: "traffic_bw", text: "Landesmeldestelle", unabridged: false }]);
    expect(stated(long, "new_police")).toBeUndefined();
    expect(stated(long, "traffic_bw")).toMatch(/…$/u);
    expect(cutOrWhole("m".repeat(400), "traffic_sh", 100)).toBe("m".repeat(400));
    expect(cutOrWhole("m".repeat(401), "traffic_sh")).toBeUndefined();
    expect(cutOrWhole("a\n b ", "traffic_sh")).toBe("a b");
  });
  for (const [name, line] of Object.entries(LINES)) {
    it(`${name}: a long one gives our words in every language, a short one stands whole with both its lines`, () => {
      inEveryLanguage((l) => line(police(), l));
      for (const l of LANGUAGES) {
        for (const s of [police(), police({ sourceFamily: "nms_events" }), police({ descriptionShown: `${first} …` })]) {
          nothingQuoted(line(s, l));
          expect(line(s, l)).toContain(inTheMessage(l));
        }
        // Its stretch where the API places it.
        const placed = line(police({ position: { fromKm: 12.3, toKm: null, junctionFrom: null, junctionTo: null } }), l);
        expect(placed).toMatch(/km 12[.,]3/u);
        expect(placed).not.toContain(inTheMessage(l));
        expect(line(police({ description: short, descriptionShown: "L99 …" }), l)).toContain(`${first} ${second}`);
        expect(line(police({ sourceFamily: "autobahn", description: "L99 gesperrt\nUnfall" }), l)).toContain("L99 gesperrt");
      }
    });
  }
  it("the lines as they read", () => {
    expect(roadEventLine(police(), "de")).toBe("• Sperrung L99: Ort steht in der Meldung der Quelle, hier nicht gezeigt — Musterdorf");
    expect(autobahnLine(police(), "de", NOW)).toBe("• Sperrung: L99, Musterdorf, Ort steht in der Meldung der Quelle, hier nicht gezeigt");
    expect(autobahnLine(police({ directionText: null, kind: "jam" }), "en", NOW)).toBe("• Jam (Stau): L99, the place is in the source's own message, not shown here");
    expect(streetOf(police(), "en")).toBe("the place is in the source's own message, not shown here");
    expect(streetOf(police({ description: null }), "de")).toBe("Ort nicht angegeben");
    expect(roadEventLine(police({ description: null }), "de")).toBe("• Sperrung L99: — Musterdorf");
  });
  it("a headline and a subtitle of a message left out are left out with it", () => {
    const o = { headline: "Unfall mit Lkw", headlineBy: null, subtitle: "Musterkreuz", description: long };
    expect(roadEventLine(police(o), "de")).toBe("• Sperrung L99: Ort steht in der Meldung der Quelle, hier nicht gezeigt — Musterdorf");
    expect(autobahnLine(police(o), "en", NOW)).toBe("• Closure (Sperrung): L99, Musterdorf, the place is in the source's own message, not shown here");
    expect(roadworksLine(police({ position: { fromKm: 12.3, toKm: null, junctionFrom: null, junctionTo: null } }), "de")).toBe("- L99 Musterdorf: Sperrung · km 12,3 · ohne Zeitangabe");
  });
  it("a message that ends with its headline keeps it; the Autobahn GmbH's copy is not read twice", () => {
    const o = { headline: "Unfall", headlineBy: null, description: "L99 gesperrt nach Unfall" };
    expect(roadEventLine(police(o), "de")).toContain('Meldungstext: "Unfall — L99 gesperrt nach Unfall"');
    expect(roadEventLine(police({ ...o, sourceFamily: "autobahn", description: `${o.description} \n` }), "de")).toContain('Meldungstext: "Unfall — L99 gesperrt nach"');
  });
  it("check_road_status by road number: never the API's place for a message left out", () => {
    const item = { status: "closed", term: "closure", sourceFamily: "mobilithek_nms_events", road: "A7", kind: null, title: null, subtitle: null, description: [], segments: 0, place: "A7 Musterdorf", detail: long, from: null, to: null, measureTo: null };
    const line = (o: Partial<T.ApiRoadStatusItem>, l: Language): string => {
      const s = { windowEnd: "", counts: { currentFamilies: [] }, items: [{ ...item, ...o }], sourcesAnswered: [], guidance: [] } as unknown as T.ApiRoadStatus;
      return roadStatusItem(roadStatusOf(s, meta([]), l).items[0]!, l);
    };
    for (const l of LANGUAGES) {
      nothingQuoted(line({}, l));
      for (const place of [first, null, long]) expect(line({ place }, l)).toMatch(new RegExp(` A7: ${inTheMessage(l)}$`, "u"));
      expect(line({ detail: short }, l)).toContain(`${first} ${second}`);
      expect(line({ sourceFamily: "roadworks_bast" }, l)).toContain("…");
    }
    expect(line({ sourceFamily: "autobahn", segments: 1, title: long }, "de")).toContain("…");
    expect(line({ detail: null, place: null }, "de")).toBe("• Sperrung A7");
  });
  it("fifty entries of a recorded police message: the answer stays within its limit, every message in it whole", () => {
    const recorded = JSON.parse(readFileSync(new URL("fixtures/road-status-a7.json", import.meta.url), "utf8")) as { data: { roadStatus: { items: { sourceFamily: string; detail: string }[] } } };
    const message = recorded.data.roadStatus.items.find((i) => i.sourceFamily === "traffic_sh")!.detail;
    const whole = message.replaceAll("\n", " ");
    for (const line of [situationLine, roadworksLine, roadEventLine, (s: T.RoadSituation, l: Language) => autobahnLine(s, l, NOW)]) {
      const lines = Array.from({ length: 50 }, () => line(police({ description: message }), "de"));
      const said = textOf(toolResult(lines.join("\n"), [meta([], { purpose: [], condition: [] })], "de")).split("\n\n")[0]!.split("\n");
      expect(said.join("\n").length).toBeLessThanOrEqual(TOOL_RESULT_CHARS);
      expect(said.at(-1)).toBe("…");
      expect(said.length - 1).toBeGreaterThanOrEqual(30);
      for (const l of said.slice(0, -1)) expect(l).toContain(whole);
    }
  });
});

describe("a place no source of the town or Land covers names the road classes (#253)", () => {
  const gapOf = (code: string | null | undefined, language: "de" | "en" = "de", name?: string, road?: string) => roadGapOf({ code, ...(name === undefined ? {} : { name }) }, road, language);
  it("a town by its key, else by its name in the same Land; no key or no recorded gap says nothing", () => {
    expect(gapOf("05114000")).toEqual({ name: "Krefeld", wholeLand: false, classes: ["municipal"], noJams: true });
    expect(gapOf("05314000")?.noJams).toBe(false);
    expect(gapOf("06435014".slice(0, 5), "de", "Hanau")?.name).toBe("Hanau");
    // A full key that is not listed is another town of that name.
    expect(gapOf("06999000", "de", "Hanau")).toBeUndefined();
    expect(gapOf("05774032".slice(0, 5), "de", "Paderborn")?.name).toBe("Paderborn");
    expect(gapOf("05999000", "de", "Hanau")).toBeUndefined();
    expect(gapOf("05774032".slice(0, 5), "de", "Delbrück")).toBeUndefined();
    for (const none of [undefined, null, "05", "05315000"]) expect(gapOf(none)).toBeUndefined();
    expect(gapOf(undefined, "de", "Krefeld")).toBeUndefined();
  });
  it("every town of the register is found by its key", () => {
    const towns = Object.entries(roadGapTowns());
    expect(towns).toHaveLength(61);
    for (const [code, town] of towns) expect(gapOf(code, "de")?.name).toBe(code.startsWith("10") ? "Saarland" : code.startsWith("15") ? "Sachsen-Anhalt" : town.name);
  });
  it("the generator refuses a town whose key is missing or not single, and marks only proven jams", () => {
    const row = (place: string, o: object = {}): object => ({ place, land: "HE", kind: "city", class: "roadworks", ...o });
    const keys = keysOf("06435014|Hanau\n06411000|Darmstadt (Wiss.)\n05111000|Hanau\nnoise\n");
    expect(townsOf([row("Hanau"), row("Darmstadt"), row("Darmstadt", { class: "traffic_state" }), row("Hessen", { kind: "land" })], keys))
      .toEqual({ "06411000": { name: "Darmstadt", noJams: true }, "06435014": { name: "Hanau", noJams: false } });
    expect(() => townsOf([row("Gone")], keys)).toThrow("Gone (HE): 0 keys");
    expect(() => townsOf([row("Hanau")], [...keys, { code: "06435099", name: "Hanau" }])).toThrow("Hanau (HE): 2 keys");
    expect(() => townsOf([], keys)).toThrow("no roadworks town");
  });
  it("Saarland and Sachsen-Anhalt: every class below the motorway, for the Land and each of its towns", () => {
    for (const code of ["10", "10041100", "15", "15003000"]) expect(gapOf(code)?.classes).toEqual(["federal", "state", "district", "municipal"]);
    expect(gapOf("15003000", "en", "Magdeburg")?.name).toBe("Saxony-Anhalt");
  });
  it("with a road asked, only where the gap is about that road's class", () => {
    for (const road of ["B51", "L 126", "S3", "b 51"]) expect(gapOf("10", "de", undefined, road)?.name).toBe("Saarland");
    expect(gapOf("10", "de", undefined, "A620")).toBeUndefined();
    for (const road of ["A57", "B9", "L443"]) expect(gapOf("05114000", "de", undefined, road)).toBeUndefined();
  });
  it("the sentence says jams only where the register proves that their source is missing too", () => {
    expect(roadGapLine(gapOf("05113000")!, "de")).toBe("Für die Gemeindestraßen in Essen habe ich keine Quelle der Stadt: Staus, Baustellen und Sperrungen dort fehlen hier, soweit keine andere Quelle sie meldet.");
    expect(roadGapLine(gapOf("05512000", "en")!, "en")).toBe("I hold no source of the town for the town streets (Gemeindestraßen) of Bottrop: roadworks and closures there are missing here unless another source reports them.");
    expect(roadGapLine(gapOf("10", "en")!, "en")).toBe("I hold no source of the Land or its towns for federal, state, district and town roads in Saarland (Bundes-, Landes-, Kreis- and Gemeindestraßen): roadworks and closures there are missing here unless another source reports them.");
    const line = (code: string, l: Language): string => roadGapLine(roadGapOf({ code }, undefined, l)!, l);
    for (const code of ["10", "05113000", "05512000"]) inEveryLanguage((l) => line(code, l), "Gemeindestraßen");
    // Essen's jams are named beside its works, Bottrop's are not, in every language.
    for (const l of LANGUAGES) expect(line("05113000", l).length - "Essen".length).toBeGreaterThan(line("05512000", l).length - "Bottrop".length + 5);
    expect(roadGapLine(gapOf("15")!, "de")).toContain("keine Quelle des Landes oder der Städte: Baustellen");
  });
  const ask = async (where: string | { lat: number; lon: number }, districtCode: string | null, situations: T.RoadSituation[] = []): Promise<{ lines: string[]; classes: unknown; has: boolean }> => {
    const place = typeof where === "string" ? where : "never asked";
    const get = async (op: string) => {
      if (op === "resolvePlace") return { data: { name: place, label: place, kind: "municipality", location: { lat: 51, lon: 7 }, districtCode }, meta: meta([], { purpose: [], condition: [] }) };
      if (op === "listRoadConditions" || op === "listStateRoadConditions") return { data: { lamp: "amber", lampReason: "limited_sight", situations }, meta: meta([], { purpose: [], condition: [] }) };
      if (op === "listRoadContext" || op === "listCityTraffic") throw new ApiError("not_offered", "not offered", 404);
      throw new Error(op);
    };
    const r = await HANDLERS["check_road_status"]!({ language: "de", ...(typeof where === "string" ? { place } : where) }, { tool: "check_road_status", language: "de", api: { get, config: {}, within: () => ({ get }) } } as never);
    const structured = r.structuredContent as { uncoveredRoadClasses?: unknown };
    return { lines: textOf(r).split("\n"), classes: structured.uncoveredRoadClasses, has: "uncoveredRoadClasses" in structured };
  };
  it("check_road_status says it for a town and a Land, in place of the jam sentence; elsewhere the jam sentence stays", async () => {
    const essen = await ask("Essen", "05113000");
    expect(essen.lines[1]).toMatch(/^Für die Gemeindestraßen in Essen /u);
    expect(essen.lines.join("\n")).not.toContain("flächendeckend");
    expect(essen.classes).toEqual(["municipal"]);
    const land = await ask("Saarland", null, [entry()]);
    expect(land.lines[1]).toMatch(/^Für Bundes-, Landes-, Kreis- und Gemeindestraßen in Saarland /u);
    expect(land.classes).toEqual(["federal", "state", "district", "municipal"]);
    const bottrop = await ask("Bottrop", "05512000", [entry({ road: null }), entry({ id: "k2", road: "B224" })]);
    expect(bottrop.lines[1]).toMatch(/^Für die Gemeindestraßen in Bottrop .*: Baustellen und Sperrungen/u);
    expect(bottrop.lines[2]).toContain("flächendeckend");
    // An entry on a town street, a neighbour's perhaps, takes nothing from the field: it says what the sentence says.
    expect(bottrop.classes).toEqual(["municipal"]);
    const koeln = await ask("Köln", "05315000");
    expect(koeln.lines[1]).toContain("flächendeckend");
    expect(koeln.has).toBe(false);
    const point = await ask({ lat: 51.45, lon: 7.01 }, null);
    expect(point.lines[1]).toContain("flächendeckend");
    expect(point.has).toBe(false);
  });
});

describe("a POST's headers leave with its first event", () => {
  const INIT = { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "0" } } };
  const call = (id: number): object => ({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "find_place", arguments: { query: "Köln", language: "en" } } });
  type Sent = { got: () => string; close: () => void };
  /** The real route table over a socket, an API that holds every request, a session opened. */
  const open = async (options: Partial<Parameters<typeof createMcpApp>[0]> = {}) => {
    const stub = apiStub(true);
    const mcp = createMcpApp({ deps: stub.deps, allowedOrigins: [], allowedHosts: [], maxBodyKb: 64, sessionTtlMs: 60_000, sessionSweepMs: 60_000, health: () => ({ ok: true }), ready: () => Promise.resolve("ok" as const), ...options });
    const server: Server = mcp.app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", () => { resolve(); }));
    const { port } = server.address() as AddressInfo;
    const post = (body: unknown, sid = ""): Sent => {
      let got = "";
      const payload = JSON.stringify(body);
      const c = connect(port, "127.0.0.1", () => c.write(`POST /mcp HTTP/1.1\r\nhost: 127.0.0.1:${port}\r\ncontent-type: application/json\r\naccept: application/json, text/event-stream\r\n${sid}content-length: ${Buffer.byteLength(payload)}\r\n\r\n${payload}`));
      c.on("data", (d) => { got += d.toString(); });
      return { got: () => got, close: () => { c.destroy(); } };
    };
    const init = post(INIT);
    await vi.waitFor(() => { expect(init.got()).toContain("serverInfo"); });
    init.close();
    const sid = `mcp-session-id: ${/mcp-session-id: (\S+)/iu.exec(init.got())![1]!}\r\n`;
    const stop = async (): Promise<void> => { server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => { resolve(); })); };
    return { mcp, stub, send: (body: unknown) => post(body, sid), stop };
  };
  it("nothing reaches the client while the tool runs; then headers and answer together", async () => {
    const s = await open();
    try {
      const asked = s.send(call(2));
      await vi.waitFor(() => { expect(s.stub.asked.length).toBeGreaterThan(0); });
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(asked.got()).toBe("");
      s.stub.release();
      await vi.waitFor(() => { expect(asked.got()).toContain('"id":2'); });
      expect(asked.got()).toMatch(/^HTTP\/1\.1 200 OK\r\n[\s\S]*text\/event-stream/u);
    } finally {
      await s.stop();
    }
  });
  it("a tool that outlasts the keep-alive: the headers leave with the first comment, the answer follows on the same stream", async () => {
    const s = await open({ keepAliveMs: 40 });
    try {
      const slow = s.send(call(3));
      await vi.waitFor(() => { expect(slow.got()).toContain(": keepalive"); });
      expect(slow.got()).toMatch(/^HTTP\/1\.1 200 OK\r\n[\s\S]*text\/event-stream[\s\S]*\r\n\r\n[\s\S]*: keepalive\n/u);
      expect(slow.got()).not.toContain('"id":3');
      s.stub.release();
      await vi.waitFor(() => { expect(slow.got()).toContain('"id":3'); });
      expect(slow.got().match(/HTTP\/1\.1/gu)).toHaveLength(1);
    } finally {
      await s.stop();
    }
  });
  it("a tool that fails after a keep-alive: the error is the answer on the open stream, the stream ends, the log says it", async () => {
    const lines: { rpc: string; status: number; toolError?: true }[] = [];
    const s = await open({ keepAliveMs: 40, requestLog: (l) => { lines.push(l as (typeof lines)[number]); } });
    try {
      const slow = s.send(call(6));
      await vi.waitFor(() => { expect(slow.got()).toContain(": keepalive"); });
      expect(slow.got()).not.toContain("isError");
      // The API's answer is a 503.
      s.stub.release();
      await vi.waitFor(() => { expect(slow.got()).toMatch(/\r\n0\r\n\r\n$/u); });
      expect(slow.got().match(/HTTP\/1\.1/gu)).toHaveLength(1);
      expect(slow.got()).toMatch(/: keepalive[\s\S]*data: [^\n]*"isError":true/u);
      expect(slow.got()).toContain('"id":6');
      await vi.waitFor(() => { expect(lines.find((l) => l.rpc === "tools/call")).toMatchObject({ status: 200, toolError: true }); });
    } finally {
      await s.stop();
    }
  });
  it("a client that leaves before the first event frees its slot, and the session answers the next call", async () => {
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    const lines: { rpc: string }[] = [];
    const s = await open({ ipLimits: { maxInflight: 1, ratePerMin: 0, burst: 1 }, requestLog: (l) => { lines.push(l as { rpc: string }); } });
    try {
      const gone = s.send(call(4));
      await vi.waitFor(() => { expect(s.stub.asked.length).toBeGreaterThan(0); });
      expect(s.mcp.limiter?.inflight("127.0.0.1")).toBe(1);
      gone.close();
      await vi.waitFor(() => { expect(s.mcp.limiter?.inflight("127.0.0.1")).toBe(0); });
      expect(gone.got()).toBe("");
      await vi.waitFor(() => { expect(lines.filter((l) => l.rpc === "tools/call")).toHaveLength(1); });
      s.stub.release();
      const next = s.send(call(5));
      await vi.waitFor(() => { expect(next.got()).toContain('"id":5'); });
      expect(next.got()).not.toContain('"id":4');
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
      await s.stop();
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
