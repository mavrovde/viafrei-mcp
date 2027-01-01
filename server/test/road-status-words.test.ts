/**
 * check_road_status's answer for a road asked by its number, from the proposed roadStatus (today's headLine,
 * itemLines, tailLines and strategyLine).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { DataMeta } from "../src/api/client.js";
import type * as T from "../src/api/types.js";
import { HANDLERS } from "../src/tools/handlers.js";
import { dayText, guidanceLine, roadStatusData, roadStatusHead, roadStatusItem, roadStatusMore, publisherOf, roadStatusOf as roadStatusOfOf, roadStatusText, sourceName } from "../src/tools/road-status-words.js";
import { credited } from "./credited.js";

// The lines as a tool call says them, with the credits of what it read.
const roadStatusOf = credited(roadStatusOfOf);

const now = new Date("2026-11-25T00:10:00Z");
const item = (o: Partial<T.RoadStatusItem> = {}): T.RoadStatusItem => ({
  label: "Closure (Sperrung)", road: "A7", namedRoad: false, shown: "AS Alpha — Bauphase", facts: null, from: "2026-11-23T08:00:00Z", to: "2026-11-25T17:00:00Z", measureTo: null, ...o,
});
const status = (o: Partial<T.RoadStatus> = {}): T.RoadStatus => ({
  counts: { closed: 24, restricted: 141, planned: 38, current: 41, currentBy: ["BASt", "Autobahn GmbH"] }, windowEnd: "2026-11-28T00:08:00Z",
  items: [item()], hidden: 239, hiddenClosures: 19, canRaise: false,
  sourcesAnswered: [{ label: "Autobahn GmbH", asOf: "2026-11-25T00:06:00Z" }, { label: "BASt (roadworks)", asOf: "2026-11-24T22:44:00Z" }, { label: "BAB traffic messages", asOf: null }],
  guidance: [], plannedByRoad: true, ...o,
});

describe("the head line", () => {
  it("the tally, who counted the current roadworks, the window", () => {
    expect(roadStatusHead("A7", status(), "en")).toBe("A7: partly closed within the window — 24 closures, 141 restrictions, 38 planned roadworks sites, 41 current roadworks sites per BASt and Autobahn GmbH — window until 2026-11-28.");
    expect(roadStatusHead("A7", status({ counts: { closed: 1, restricted: 1, planned: 1, current: 1, currentBy: ["BASt"] }, windowEnd: null }), "de"))
      .toBe("A7: teilweise gesperrt — 1 Sperrung, 1 Einschränkung, 1 geplante Arbeitsstelle, 1 laufende Arbeitsstelle laut BASt — Zeitraum: jetzt.");
    expect(roadStatusHead("A7", status({ counts: { closed: 2, restricted: 0, planned: 2, current: 0, currentBy: [] } }), "de")).toBe("A7: im Zeitraum teilweise gesperrt — 2 Sperrungen, 0 Einschränkungen, 2 geplante Arbeitsstellen — Zeitraum bis 28.11.2026.");
    expect(roadStatusHead("A7", status({ counts: { closed: 1, restricted: 1, planned: 1, current: 2, currentBy: ["A", "B", "C"] }, windowEnd: null }), "en"))
      .toBe("A7: partly closed — 1 closure, 1 restriction, 1 planned roadworks site, 2 current roadworks sites per A, B and C — window: right now.");
    expect(roadStatusHead("A7", status({ counts: { closed: 0, restricted: 0, planned: 0, current: 1, currentBy: ["A", "B"] } }), "de")).toMatch(/1 laufende Arbeitsstelle laut A und B — /u);
    expect(roadStatusHead("A7", status({ counts: { closed: 0, restricted: 0, planned: 0, current: 3, currentBy: ["A"] } }), "de")).toMatch(/3 laufende Arbeitsstellen laut A — /u);
    expect(roadStatusHead("A7", status({ counts: { closed: 0, restricted: 0, planned: 0, current: 0, currentBy: [] } }), "en")).toBe("A7: open as far as reported — 0 closures, 0 restrictions, 0 planned roadworks sites — window until 2026-11-28.");
    expect(roadStatusHead("A7", status({ counts: { closed: 0, restricted: 0, planned: 0, current: 1, currentBy: ["A"] } }), "en")).toMatch(/, 1 current roadworks site per A — /u);
 
  });
  it("the verdict first, for \"is the A7 open?\": any closure is partly closed, a restriction alone open with restrictions, neither open as reported", () => {
    const head = (closed: number, restricted: number, language: "de" | "en", windowEnd: string | null = null) => roadStatusHead("A7", status({ counts: { closed, restricted, planned: 3, current: 0, currentBy: [] }, windowEnd }), language).split(" — ")[0];
    // A window past now counts planned closures too: the verdict is said for the window, not for now (review of #289).
    expect([head(1, 0, "de", "2026-12-05"), head(1, 0, "en", "2026-12-05"), head(0, 2, "de", "2026-12-05"), head(0, 2, "en", "2026-12-05"), head(0, 0, "en", "2026-12-05")]).toEqual([
      "A7: im Zeitraum teilweise gesperrt", "A7: partly closed within the window", "A7: offen, im Zeitraum mit Einschränkungen", "A7: open, with restrictions within the window", "A7: open as far as reported",
    ]);
    expect([head(1, 0, "de"), head(1, 5, "en"), head(0, 1, "de"), head(0, 1, "en"), head(0, 0, "de"), head(0, 0, "en")]).toEqual([
      "A7: teilweise gesperrt", "A7: partly closed", "A7: offen, mit Einschränkungen", "A7: open, with restrictions", "A7: offen, soweit gemeldet", "A7: open as far as reported",
    ]);
  });
});

describe("an entry", () => {
  it("English: the publisher's words quoted, the facts, the span by day", () => {
    expect(roadStatusItem(item({ facts: { towards: "Hamburg" } }), "en")).toBe('• Closure (Sperrung): Provider text (German): "AS Alpha — Bauphase" — towards Hamburg (2026-11-23–2026-11-25)');
  });
  it("the road named for a Land publisher; the whole measure; only an end; nothing stated", () => {
    expect(roadStatusItem(item({ namedRoad: true, from: "2025-02-28T21:00:00Z", to: "2027-10-31T05:00+01:00", measureTo: "2030-04-30T00:00:00+02:00" }), "en"))
      .toBe('• Closure (Sperrung) A7: Provider text (German): "AS Alpha — Bauphase" (2025-02-28–2027-10-31, whole measure until 2030-04-30)');
    expect(roadStatusItem(item({ from: null }), "de")).toBe("• Closure (Sperrung): AS Alpha — Bauphase (25.11.2026)");
    expect(roadStatusItem(item({ from: null, to: null, measureTo: "2030-04-30T00:00:00+02:00", facts: { towards: "X" } }), "de")).toBe("• Closure (Sperrung): AS Alpha — Bauphase (Gesamtmaßnahme bis 30.04.2030)");
    expect(roadStatusItem(item({ from: null, to: null, shown: "" }), "en")).toBe("• Closure (Sperrung)");
    expect(roadStatusItem(item({ from: null, to: null, facts: {} }), "en")).toBe('• Closure (Sperrung): Provider text (German): "AS Alpha — Bauphase"');
  });
  it("an end before its start: the start alone", () => {
    expect(roadStatusItem(item({ from: "2026-11-10T08:00:00Z", to: "2026-10-29T08:00:00Z" }), "en")).toMatch(/ \(2026-11-10\)$/u);
  });
});

describe("the rest, the sources, the guidance, the by-road note", () => {
  it("the rest counted, with the closures among them; a higher limit where it would show all", () => {
    expect(roadStatusMore(239, 19, false, "en")).toBe("… 239 more entries, 19 of them closures; one answer holds at most 11 — narrow it with a place (road and place together), shorten the window or ask about a single road.");
    expect(roadStatusMore(1, 1, true, "en")).toBe("… 1 more entry, 1 of them a closure; ask again with a higher limit (max 11) or narrow it with a place (road and place together).");
    expect(roadStatusMore(1, 0, true, "de")).toBe("… 1 weiterer Eintrag; mit einem höheren limit (max 11) abrufen oder mit place eingrenzen (road und place zusammen).");
    expect(roadStatusMore(3, 1, false, "de")).toBe("… 3 weitere Einträge, davon 1 Sperrung; eine Antwort fasst höchstens 11 — mit place eingrenzen (road und place zusammen), den Zeitraum verkürzen oder eine einzelne Straße abfragen.");
    expect(roadStatusMore(3, 2, false, "de")).toMatch(/, davon 2 Sperrungen;/u);
    expect(roadStatusMore(0, 0, false, "en")).toBeNull();
  });
  it("the guidance in the publisher's words, its own English on an English answer", () => {
    const g: T.RoadGuidance = { title: "optimierte Zielführung", titleEn: "Improved routing", words: "A7.Süd", wordsEn: "A7.South", from: null, to: null, via: null, until: null };
    expect(guidanceLine(g, "en")).toBe("• Traffic guidance by the Autobahn GmbH (strategic routing, switched on): \"Improved routing\" — \"A7.South\" (the Autobahn GmbH's own words). The Autobahn GmbH's recommendation, not a route of ViaFrei's.");
    expect(guidanceLine({ ...g, words: "optimierte Zielführung", from: "Alpha", to: "Beta", via: "A9", until: "2026-11-25T05:00:00Z" }, "de"))
      .toBe("• Verkehrslenkung der Autobahn GmbH (strategisches Routing, geschaltet bis 06:00) bei Alpha – Beta: über A9: „optimierte Zielführung“. Empfehlung der Autobahn GmbH, keine Routenempfehlung von ViaFrei.");
    expect(guidanceLine({ ...g, from: "Alpha", to: "Alpha" }, "de")).toContain("geschaltet) bei Alpha: ");
    expect(guidanceLine({ ...g, title: null, titleEn: " ", words: null, wordsEn: null, from: "Alpha", to: " ", until: "2026-11-25T05:00:00Z", via: "A9" }, "en"))
      .toBe("• Traffic guidance by the Autobahn GmbH (strategic routing, switched on until 06:00) at Alpha: via A9. The Autobahn GmbH's recommendation, not a route of ViaFrei's.");
  });
  it("the whole answer: the sources with their Stand, the by-road note", () => {
    const lines = roadStatusText("A7", status(), "en", now).split("\n");
    expect(lines[3]).toBe("Sources that answered: Autobahn GmbH — As of 01:06; BASt (roadworks) — As of 2026-11-24 23:44; BAB traffic messages.");
    expect(lines[4]).toBe("Planned roadworks are filed by road and section — the planning data carries no coordinates at all, so this is answered by road rather than by radius.");
    const de = roadStatusText("A7", status({ hidden: 0, plannedByRoad: false, sourcesAnswered: [{ label: "BASt", asOf: "2026-11-24T22:44:00Z" }] }), "de", now).split("\n");
    expect(de.slice(2)).toEqual(["Geantwortet haben: BASt — Stand 24.11. 23:44."]);
    expect(roadStatusText("A7", status({ plannedByRoad: true, guidance: [] }), "de", now).split("\n").at(-1)).toBe("Geplante Arbeitsstellen werden nach Straße und Abschnitt geführt — die Planungsdaten enthalten keine Koordinaten, deshalb wird hier nach Straße geantwortet und nicht nach Umkreis.");
    expect(dayText("2026-11-24T23:30:00Z", "de")).toBe("25.11.2026");
    const g: T.RoadGuidance = { title: null, titleEn: "R", words: null, wordsEn: null, from: null, to: null, via: null, until: null };
    expect(roadStatusText("A7", status({ guidance: [g] }), "en", now).split("\n")[4]).toMatch(/^• Traffic guidance by the Autobahn GmbH /u);
  });
});

describe("API 2.0.4's roadStatus, as prod sent it for the A7", () => {
  // The answer of getMotorwayConditions for A7, trimmed: the roadStatus the contract's example leaves null.
  const a7 = JSON.parse(readFileSync(new URL("./fixtures/road-status-a7.json", import.meta.url), "utf8")) as { data: { roadStatus: T.ApiRoadStatus }; meta: DataMeta };
  const run = async (roadStatus: T.ApiRoadStatus | null, args: Record<string, unknown> = { road: "A7" }) => {
    const asked: string[] = [];
    const get = async (op: string) => {
      asked.push(op);
      if (op === "getMotorwayConditions") return { data: { lamp: "amber", lampReason: "narrowing", situations: [], roadStatus }, meta: a7.meta };
      if (op === "listRoadConditions") return { data: { lamp: "amber", lampReason: "narrowing", situations: [] }, meta: a7.meta };
      if (op === "resolvePlace") return { data: { name: "Seesen", label: "Seesen", kind: "municipality", location: { lat: 51.89, lon: 10.18 } }, meta: a7.meta };
      throw new Error(op);
    };
    const r = await HANDLERS["check_road_status"]!({ language: "en", ...args }, { tool: "check_road_status", language: "en", api: { get, config: {} } } as never);
    return { text: (r.content[0] as { text: string }).text, isError: r.isError === true, asked };
  };
  it("is read, not crashed on: the tally names its publishers, each entry its provider text", async () => {
    const { text, isError } = await run(a7.data.roadStatus);
    expect(isError).toBe(false);
    const lines = text.split("\n");
    // The tally names who counted (the publisher), not the dataset's "title: holder" line.
    expect(lines).toContain("A7: partly closed within the window — 20 closures, 137 restrictions, 22 planned roadworks sites, 38 current roadworks sites per Autobahn GmbH des Bundes and Bundesanstalt für Straßen- und Verkehrswesen (BASt) — window until 2026-11-28.");
    // The road operator's entry: title · junction — description; another publisher's: its message, the road named.
    expect(lines).toContain('• Closure (Sperrung): Provider text (German): "A7 von Beispiel-Nord (Rastanlage) nach Beispiel-Süd (Parkplatz) Fahrbahninstandsetzung · AS Beispiel-Nord (aus Richtung Beispiel-West) nach A7 — Die…" (2026-11-28, whole measure until 2026-11-28)');
    // The police's message (173 characters, three lines) may not be cut: it stands whole, that the entry is closed included.
    expect(lines.filter((l) => l.startsWith('• Closure (Sperrung) A7: Provider text (German): "A7 Hamburg Richtung Flensburg Einfahrt Neumünster-Mitte gesperrt, geplante Bauarbeiten, Fahrbahnerneuerung, der Umleitungsbeschilderung folgen, von 17.08.2026 bis 27.11.2026" ('))).toHaveLength(1);
    // The clock decides whether the day stands beside the time (standOf), so the day is optional here.
    expect(text).toMatch(/^Sources that answered: "Verkehrsdaten: Autobahn GmbH des Bundes" — As of (2026-11-27 )?06:32; "Arbeitsstellen: Bundesanstalt für Straßen- und Verkehrswesen \(BASt\)" — As of (2026-11-27 )?05:54; "Arbeitsstellen auf Autobahnen \(14 Tage\): Die Autobahn GmbH des Bundes"\.$/mu);
    expect(text).toMatch(/^Planned roadworks are filed by road and section/mu);
  });
  it("names a source by its family when the answer credits none, and says a planned entry by its bucket", async () => {
    const s = roadStatusOf({ ...a7.data.roadStatus, items: [{ ...a7.data.roadStatus.items[0]!, status: "planned", term: "roadworks" }] }, { ...a7.meta, attribution: [] }, "de");
    expect(s.counts.currentBy).toEqual(["ald_14d", "roadworks_bast"]);
    expect(s.sourcesAnswered[0]!.label).toBe("„autobahn“");
    // Two datasets of one publisher are one name in the tally.
    const both = roadStatusOf({ ...a7.data.roadStatus, counts: { ...a7.data.roadStatus.counts, currentFamilies: ["ald_14d", "autobahn", "x"] } }, a7.meta, "en");
    expect(both.counts.currentBy).toEqual(["Autobahn GmbH des Bundes", "x"]);
    expect(roadStatusOf({ ...a7.data.roadStatus, counts: { ...a7.data.roadStatus.counts, currentFamilies: ["ald_14d", "ald_14d"] } }, a7.meta, "en").counts.currentBy).toEqual(["Autobahn GmbH des Bundes"]);
    expect(publisherOf("Nur ein Name")).toBe("Nur ein Name");
    expect(publisherOf("Daten: Der Kreis Alpha")).toBe("Kreis Alpha");
    expect(publisherOf("Das Amt")).toBe("Amt");
    expect(publisherOf("Dieselwerk")).toBe("Dieselwerk");
    expect(s.items[0]!.label).toBe("Geplante Arbeitsstelle");
    expect(s.items[0]!.namedRoad).toBe(false);
    expect(sourceName("x", { ...a7.meta, attribution: [{ family: "x", text: "Nur ein Name" }] })).toBe("Nur ein Name");
  });
  it("every status × every term has a label in words, in both languages, never the raw value", () => {
    const statuses = ["closed", "restricted", "current", "programme", "planned"];
    const terms = ["closure", "roadworks", "restriction"];
    const raw = [...statuses, ...terms];
    for (const language of ["de", "en"] as const) {
      for (const status of statuses) {
        for (const term of terms) {
          const label = roadStatusOf({ ...a7.data.roadStatus, items: [{ ...a7.data.roadStatus.items[0]!, status, term }] }, a7.meta, language).items[0]!.label;
          expect(raw).not.toContain(label);
          expect(label).toMatch(/^\p{Lu}/u);
          // German says no English value at all.
          if (language === "de") for (const r of raw) expect(label.toLowerCase()).not.toContain(r);
        }
      }
      // A works bucket (planned, current, programme) is told apart from what the entry is called, and from each other.
      const labelOf = (status: string, term: string) => roadStatusOf({ ...a7.data.roadStatus, items: [{ ...a7.data.roadStatus.items[0]!, status, term }] }, a7.meta, language).items[0]!.label;
      const buckets = ["planned", "current", "programme"].map((b) => labelOf(b, "roadworks"));
      expect(new Set(buckets).size).toBe(3);
      for (const b of buckets) expect(b).not.toBe(labelOf("closed", "roadworks"));
    }
  });
  it("a motorway with a place is the place's situations on it, as the more line offers", async () => {
    const { asked, text } = await run(a7.data.roadStatus, { road: "A7", place: "Seesen" });
    expect(asked).toContain("listRoadConditions");
    expect(asked).not.toContain("getMotorwayConditions");
    expect(text).toMatch(/^A7 near Seesen/u);
  });
  it("today's list without it", async () => {
    expect((await run(null)).text.split("\n")[0]).toBe("A7: there is no traffic message — which explicitly does not mean the road is clear.");
  });
});

/** The API's translation of a German text, by a machine or its phrase table. */
const done = (language: string, text: string, machine = true): T.MessageTranslation => ({ state: "done", language, text, machine });
const pending = (language: string): T.MessageTranslation => ({ state: "pending", language, text: null, machine: false });

describe.each([
  ["ru", "Текст поставщика (машинный перевод с немецкого)", "Текст поставщика (на немецком)", "машинный перевод слов Autobahn GmbH с немецкого", "слова Autobahn GmbH на немецком"],
  ["en", "Provider text (machine translation from German)", "Provider text (German)", "machine translation of the Autobahn GmbH's German words", "the Autobahn GmbH's own words"],
] as const)("a motorway asked by its number, in %s", (language, machine, german, guidanceMachine, guidanceOwn) => {
  const api = (o: Partial<T.ApiRoadStatusItem> = {}): T.ApiRoadStatusItem => ({
    status: "restricted", term: "hazard", sourceFamily: "autobahn", road: "A7", kind: null, title: null, subtitle: null, description: [], place: null, detail: null, segments: 0, from: null, to: null, measureTo: null, ...o,
  });
  const read = (items: T.ApiRoadStatusItem[], guidance: T.ApiRoadStatus["guidance"] = []): T.RoadStatus => roadStatusOf(
    { windowEnd: "", counts: { currentFamilies: [] }, items, sourcesAnswered: [], guidance } as unknown as T.ApiRoadStatus,
    { attribution: [{ family: "autobahn", text: "Autobahn GmbH" }] } as never, language);
  const line = (o: Partial<T.ApiRoadStatusItem>): string => roadStatusItem(read([api(o)]).items[0]!, language);

  it("a message is said by its translated detail, else place, else title", () => {
    const [d, p, t] = [done(language, "T-DETAIL"), done(language, "T-PLACE"), done(language, "T-TITLE")];
    const all = { detail: "Detail", place: "Ort", title: "Titel", detailTranslation: d, placeTranslation: p, titleTranslation: t };
    expect(line(all)).toContain(`${machine}: "T-DETAIL"`);
    expect(line({ ...all, detail: null })).toContain(`${machine}: "T-PLACE"`);
    expect(line({ ...all, detail: null, place: null })).toContain(`${machine}: "T-TITLE"`);
    // The text shown is the detail: another part's translation is none of it.
    expect(line({ ...all, detailTranslation: pending(language) })).toContain(german);
    expect(line({ ...all, detailTranslation: pending(language) })).not.toContain("T-");
    expect(line({ detail: "Detail", detailTranslation: done(language, "T-DETAIL", false) })).not.toContain(machine);
    expect(line({ detail: "Detail", detailTranslation: done(language, "T-DETAIL", false) })).toContain("T-DETAIL");
    expect(line({ detailTranslation: d })).not.toContain("T-DETAIL");
  });
  it("the road operator's entry: its title translated with the junction as published; with a description it stays German as a whole", () => {
    const o = { segments: 2, title: "Fahrbahnerneuerung", subtitle: "AS Alpha", titleTranslation: done(language, "T-TITLE") };
    expect(line(o)).toContain(`${machine}: "T-TITLE · AS Alpha"`);
    expect(line({ ...o, subtitle: null })).toContain(`${machine}: "T-TITLE"`);
    const whole = line({ ...o, description: ["Rechter Fahrstreifen gesperrt."] });
    expect(whole).toContain("Fahrbahnerneuerung · AS Alpha — Rechter Fahrstreifen gesperrt.");
    expect(whole).toContain(german);
    expect(whole).not.toContain("T-TITLE");
  });
  it("the entries as data carry the publisher's German beside a translation, and only there", () => {
    const s = read([api({ detail: "Detail", detailTranslation: done(language, "T-DETAIL") }), api({ detail: "Detail" }), api()]);
    const { entries } = roadStatusData(s, language);
    expect(entries[0]).toMatchObject({ road: "A7", text: "T-DETAIL", textOriginal: "Detail", textMachineTranslated: true });
    expect(entries[1]).toMatchObject({ text: "Detail" });
    expect(entries[1]).not.toHaveProperty("textOriginal");
    expect(entries[2]).toMatchObject({ text: null });
  });

  const g = { title: "Netzbeeinflussung", titleEnglish: null, words: "Umleitung empfohlen", wordsEnglish: null, from: null, to: null, via: null, until: null };
  const guided = (o: Partial<T.ApiRoadStatus["guidance"][number]>): string => guidanceLine(read([], [{ ...g, ...o }]).guidance[0]!, language);
  it("the guidance is said translated, its words marked so; half translated it is the operator's own", () => {
    const both = guided({ titleTranslation: done(language, "T-TITLE"), wordsTranslation: done(language, "T-WORDS", false) });
    expect(both).toMatch(/T-TITLE.* — .*T-WORDS/u);
    expect(both).toContain(`(${guidanceMachine})`);
    expect(both).not.toContain("Umleitung");
    const table = guided({ titleTranslation: done(language, "T-TITLE", false), wordsTranslation: done(language, "T-WORDS", false) });
    expect(table).not.toContain(guidanceMachine);
    expect(table).not.toContain(guidanceOwn);
    expect(guided({ words: null, titleTranslation: done(language, "T-TITLE") })).toContain(`(${guidanceMachine})`);
    for (const half of [{ titleTranslation: done(language, "T-TITLE"), wordsTranslation: pending(language) }, { wordsTranslation: done(language, "T-WORDS") }]) {
      expect(guided(half)).toBe(guided({}));
      expect(guided(half)).not.toContain("T-");
    }
    const [data] = roadStatusData(read([], [{ ...g, titleTranslation: done(language, "T-TITLE"), wordsTranslation: done(language, "T-WORDS") }]), language).guidance;
    expect(data).toMatchObject({ title: "T-TITLE", words: "T-WORDS", titleOriginal: "Netzbeeinflussung", wordsOriginal: "Umleitung empfohlen", machineTranslated: true });
    expect(roadStatusData(read([], [g]), language).guidance[0]).not.toHaveProperty("titleOriginal");
  });
  it("the operator's own English leads on an English answer, and a translation fills what it lacks", () => {
    const own = { titleEnglish: "Improved routing", wordsEnglish: "Detour advised" };
    const t = { titleTranslation: done(language, "T-TITLE"), wordsTranslation: done(language, "T-WORDS") };
    const said = guided({ ...own, ...t });
    if (language === "en") {
      expect(said).toContain(`"Improved routing" — "Detour advised" (${guidanceOwn})`);
      expect(guided({ ...own, wordsEnglish: " ", ...t })).toContain(`"Improved routing" — "T-WORDS" (${guidanceMachine})`);
      expect(guided(own)).toContain(`(${guidanceOwn})`);
      // No English of the operator's and no translation yet: its German, marked, never nothing.
      expect(guided({ wordsTranslation: pending(language) })).toContain('"Netzbeeinflussung" — "Umleitung empfohlen" (the Autobahn GmbH\'s own words, in German)');
      expect(guided({ titleEnglish: "Improved routing", wordsTranslation: pending(language) })).toContain('"Netzbeeinflussung" — "Umleitung empfohlen" (the Autobahn GmbH\'s own words, in German)');
      expect(roadStatusData(read([], [g]), language).guidance[0]).toMatchObject({ title: "Netzbeeinflussung", words: "Umleitung empfohlen" });
    } else {
      expect(said).toContain("T-TITLE");
      expect(said).not.toContain("Improved routing");
    }
  });
});
