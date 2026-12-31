/**
 * check_weather_warnings for what one point does not speak for: a whole Land, a town or a Kreis with several warn
 * areas, a point abroad. "No warning" for the middle point of a Land was read as one for all of it.
 */
import { HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { LANGUAGES } from "../src/presentation.js";
import { landOf, LANDS } from "../src/tools/region.js";
import { calls, exampleOf, handlerFor, mockServer } from "./api-mock.js";
import { connect, textOf } from "./harness.js";

beforeAll(() => mockServer.listen({ onUnhandledRequest: "error" }));
afterEach(() => mockServer.resetHandlers());
afterAll(() => mockServer.close());
type Row = Record<string, unknown>;
const at = { lat: 48.8566, lon: 2.3522 };
const event = (o: Row = {}): Row => ({ event: "STURMBÖEN", level: 2, notices: 3, cells: 41, until: "2099-01-05T19:00:00Z", ...o });
const serve = (op: string, data: unknown, meta: Row = {}): void => mockServer.use(handlerFor(op, () => { const e = exampleOf<{ meta: Row }>(op); return HttpResponse.json({ ...e, data, meta: { ...e.meta, ...meta } }); }));
const land = (events: Row[], meta?: Row): void => serve("listStateWeatherWarnings", { state: "09", events }, meta);
const risk = (warnings: Row[], meta?: Row): void => serve("getWeatherRisk", { ...(exampleOf<{ data: Row }>("getWeatherRisk").data), warnings, roadForecast: [] }, meta);
/** The three states of an answer that is not the present one, and what the text says of each. */
const PART = { warnings: [{ code: "withheld", detail: "A source family that could answer was withheld under the key's licence terms." }] };
const old = (op: string, dataAsOf: string | null): Row => ({ freshness: exampleOf<{ meta: { freshness: Row[] } }>(op).meta.freshness.map((f) => ({ ...f, stale: true, dataAsOf })) });
const place = (name: string, kind: string, code: string | null): void => mockServer.use(handlerFor("resolvePlace", () => HttpResponse.json({ data: { name, label: name, kind, location: { lat: 50.9, lon: 11.5 }, districtCode: code, state: null, kreis: null, alternatives: [] }, meta: { ...exampleOf<{ meta: object }>("resolvePlace").meta } })));
const ask = async (args: Row, tool = "check_weather_warnings") => {
  const { client, close } = await connect();
  try {
    calls.length = 0;
    const r = await client.callTool({ name: tool, arguments: args });
    expect(r.isError ?? false, textOf(r)).toBe(false);
    return { text: textOf(r), s: r.structuredContent as Row & { warnings: Row[] }, ops: calls.map((c) => c.operationId) };
  } finally { await close(); }
};
const warning = (): Row => exampleOf<{ data: { warnings: Row[] } }>("getWeatherRisk").data.warnings[0]!;

describe("a whole Land", () => {
  beforeEach(() => { land([event({ level: 3 }), event({ event: "FROST", level: 1, notices: 1, cells: 7, until: null })]); });
  it("is asked as a whole, each event with its level, warnings, cells and end; what the read leaves out is said", async () => {
    const { text, s, ops } = await ask({ place: "Bayern", language: "en" });
    expect(ops).toEqual(["listStateWeatherWarnings"]);
    const lines = text.split("\n");
    expect(lines[0]).toBe("Bavaria, the whole Land: the official DWD weather warnings in force now, by event:");
    expect(lines[1]).toBe("• Storm gusts (STURMBÖEN): highest level 3 of 4; warnings of every level: 3, warn cells (municipalities, city districts): 41, at the latest until 2099-01-05 20:00");
    expect(lines[2]).toBe("• Frost (FROST): highest level 1 of 4; warnings of every level: 1, warn cells (municipalities, city districts): 7");
    expect(lines[3]).toMatch(/^Not included: advance notices \(level 0\) and warnings that begin later\. This is not an all-clear/u);
    expect(text).toContain("zusammengefasst");
    expect(s).toMatchObject({ place: "Bavaria", state: "09", available: true, highestLevel: 3, lookaheadHours: 0, hiddenBelowLevel: 0 });
    expect(s.warnings).toHaveLength(2);
    expect(s.warnings[0]).toEqual({ event: "STURMBÖEN", level: 3, notices: 3, cells: 41, validUntil: "2099-01-05T19:00:00Z", inForce: true, area: "Bavaria" });
  });
  it("the level asked is applied and what it hides is counted; none is said of the level asked", async () => {
    const some = await ask({ place: "Bayern", min_level: 2, language: "en" });
    expect(some.text).not.toContain("FROST");
    expect(some.text).toContain("Events whose highest level is below 2, not shown here: 1.");
    expect(some.s).toMatchObject({ hiddenBelowLevel: 1, minLevel: 2 });
    const none = await ask({ place: "Bayern", min_level: 4, language: "en" });
    expect(none.text.split("\n").slice(0, 2)).toEqual(["Bavaria, the whole Land: no official DWD weather warning at level 4 or above is in force at present.", "Events whose highest level is below 4, not shown here: 2."]);
    expect(none.s).toMatchObject({ highestLevel: null, warnings: [] });
    land([]);
    expect((await ask({ place: "Bayern", language: "de" })).text).toMatch(/^Bayern, das ganze Land: Zurzeit gilt keine amtliche Wetterwarnung des DWD ab Stufe 1\.\nNicht enthalten/u);
  });
  it("a warning that names no event is said so, in every language", async () => {
    land([event({ event: null })]);
    const said = await Promise.all(LANGUAGES.map(async (language) => (await ask({ place: "Hessen", language })).text.split("\n")[1]!));
    expect(said[1]).toContain("event not named");
    expect(new Set(said).size).toBe(LANGUAGES.length);
    for (const x of said) expect(x).not.toMatch(/null|undefined/u);
  });
  it("by its name in every language, whichever dash; a name the search alone knows too", async () => {
    for (const l of LANDS()) for (const x of LANGUAGES) expect(landOf(l[x].replace(/[—-]/u, "–"), "de")?.name).toBe(l.de);
    expect(landOf("Bayernland", "de")).toBeUndefined();
    place("Nordrhein-Westfalen", "state", null);
    const { ops } = await ask({ place: "NRW", language: "de" });
    expect(ops.at(-1)).toBe("listStateWeatherWarnings");
    expect(ops).not.toContain("getWeatherRisk");
    // By its key, whatever it is called; a Land of no known name and key is one point, and is said to be.
    place("Freistaat Bayern", "state", "09");
    expect((await ask({ place: "Freistaat Bayern", language: "en" })).text).toMatch(/^Bavaria, the whole Land/u);
    place("Anderland", "state", null);
    risk([warning()]);
    expect((await ask({ place: "Anderland", language: "en" })).text).toContain("Checked at one point of Anderland");
  });
  it("given beside a point, the point is asked", async () => {
    risk([warning()]);
    expect((await ask({ ...at, place: "Bayern", language: "en" })).ops).toEqual(["getWeatherRisk"]);
  });
});

describe("a city that is a Land", () => {
  beforeEach(() => { place("Hamburg", "municipality", "02000"); land([event()]); });
  it("has the full answer for its middle, or, with nothing there, what is in force elsewhere in it", async () => {
    risk([warning()]);
    const full = await ask({ place: "Hamburg", language: "en" });
    expect(full.ops).not.toContain("listStateWeatherWarnings");
    expect(full.text).toContain("Checked at one point of Hamburg");
    risk([]);
    expect((await ask({ place: "Hamburg", language: "en" })).text).toMatch(/^Hamburg, the whole Land: the official DWD/u);
    // Also where the level asked hides what the middle has.
    risk([{ ...warning(), level: 1 }]);
    land([event({ level: 3 })]);
    expect((await ask({ place: "Hamburg", min_level: 2, language: "en" })).text).toMatch(/^Hamburg, the whole Land[^\n]*\n• .*highest level 3 of 4/u);
    land([event({ level: 1 })]);
    expect((await ask({ place: "Hamburg", min_level: 2, language: "en" })).text).toMatch(/^No official warnings at level 2 or above are in force for Hamburg/u);
    risk([]);
    land([]);
    expect((await ask({ place: "Hamburg", language: "en" })).text).toMatch(/^No official DWD weather warning is currently in force for Hamburg .*\nChecked at one point of Hamburg/u);
  });
});

describe("an area asked at one point", () => {
  it.each(["municipality", "district", "region", "island"])("%s: said, with a warning and without", async (kind) => {
    place("Musterland", kind, "02000");
    for (const language of LANGUAGES) for (const warnings of [[warning()], []]) {
      risk(warnings);
      const lines = (await ask({ place: "Musterland", language })).text.split("\n");
      expect(lines[1], `${language} ${String(warnings.length)}`).toMatch(/DWD.*(?:Gemeinde|municipality|общинам|общини|громадами|comune|belediyelere)/u);
    }
  });
  it("a station, an address or a point is one place", async () => {
    risk([warning()]);
    place("Musterstadt Hbf", "station_area", null);
    expect((await ask({ place: "Musterstadt Hbf", language: "en" })).text).not.toContain("Checked at one point");
    expect((await ask({ ...at, language: "en" })).text).not.toContain("Checked at one point");
  });
});

describe("data that is old or was read in part", () => {
  const SINCE = "2026-01-05T09:30:00Z";
  const cases = (op: string): [string, Row, RegExp][] => [
    ["old", old(op, SINCE), /the data is out of date, last known current at 2026-01-05 10:30/u], ["old, unknown since when", old(op, null), /out of date, since when is not known/u],
    ["given again", { warnings: [{ code: "served_stale", detail: "d" }], generatedAt: SINCE }, /last known current at 2026-01-05 10:30/u], ["in part", PART, /a part of the data could not be read/u], ["in part, by the other code", { warnings: [{ code: "partial", detail: "d" }] }, /a part of the data could not be read/u],
  ];
  it("a point and a Land with nothing shown: not known, since when, no all-clear; never \"none\"", async () => {
    place("Musterstadt", "municipality", "02000");
    for (const [op, args, serveNone] of [["getWeatherRisk", { place: "Musterstadt" }, (m: Row) => risk([], m)], ["listStateWeatherWarnings", { place: "Bayern" }, (m: Row) => land([], m)]] as const) {
      for (const [name, meta, why] of cases(op)) {
        serveNone(meta);
        const { text, s } = await ask({ ...args, language: "en" });
        expect(text, `${op} ${name}`).toMatch(/^I cannot say whether an official DWD weather warning is in force for/u);
        expect(text).toMatch(why);
        expect(text).toContain("This is not an all-clear");
        expect(text).not.toMatch(/[Nn]o official DWD weather warning|checked for now/u);
        expect(s).toMatchObject({ degraded: true, warnings: [] });
      }
    }
  });
  it("with all that is known hidden by the level: not known at that level, and what is known below it", async () => {
    place("Musterstadt", "municipality", "02000");
    risk([{ ...warning(), level: 2 }], old("getWeatherRisk", SINCE));
    land([event()], old("listStateWeatherWarnings", SINCE));
    const point = (await ask({ place: "Musterstadt", min_level: 3, language: "en" })).text.split("\n");
    expect(point[0]).toMatch(/^I cannot say whether an official DWD weather warning at level 3 or above is in force for Musterstadt at present: the data is out of date/u);
    expect(point[1]).toBe("Warnings known below level 3, not shown here: 1.");
    const whole = (await ask({ place: "Bayern", min_level: 3, language: "en" })).text.split("\n");
    expect(whole[0]).toMatch(/^I cannot say whether an official DWD weather warning at level 3 or above is in force for Bavaria/u);
    expect(whole[1]).toBe("Events whose highest level is below 3, not shown here: 1.");
    expect((await ask({ place: "Musterstadt", min_level: 3, language: "de" })).text).toMatch(/^Ob für Musterstadt gerade eine amtliche Wetterwarnung des DWD ab Stufe 3 gilt, kann ich nicht sagen/u);
  });
  it("a list cut at its limit: there may be more", async () => {
    place("Musterstadt", "municipality", "02000");
    for (const [truncated, more] of [[true, true], [false, false]] as const) {
      serve("getWeatherRisk", { ...(exampleOf<{ data: Row }>("getWeatherRisk").data), warnings: [warning()], roadForecast: [], truncated });
      const { text, s } = await ask({ place: "Musterstadt", language: "en" });
      expect(text.includes("There may be more warnings: the list was cut at its limit.")).toBe(more);
      expect(s).toMatchObject({ degraded: more });
    }
  });
  it("with warnings shown: there may be more, in every language", async () => {
    place("Musterstadt", "municipality", "02000");
    for (const language of LANGUAGES) for (const args of [{ place: "Musterstadt" }, { place: "Bayern" }]) {
      risk([{ ...warning(), level: 2 }], PART);
      land([event()], PART);
      const { text, s } = await ask({ ...args, language });
      expect(text.split("\n")[1], `${language} ${JSON.stringify(args)}`).toMatch(/weitere Warnungen|more warnings|может быть больше|още предупреждения|може бути більше|alte avertizări|Başka uyarılar/u);
      expect(s).toMatchObject({ degraded: true });
    }
  });
  it("one of several DWD feeds behind is enough, for a point and a Land: no answer says which of them decides", async () => {
    place("Musterstadt", "municipality", "02000");
    const f = exampleOf<{ meta: { freshness: Row[]; attribution: Row[] } }>("getWeatherRisk").meta;
    const meta = { freshness: [{ ...f.freshness[0]!, family: "a", stale: false }, { ...f.freshness[0]!, family: "b", stale: true, dataAsOf: SINCE }], attribution: ["a", "b"].map((family) => ({ ...f.attribution[0]!, family })) };
    risk([], meta);
    land([], meta);
    for (const args of [{ place: "Musterstadt" }, { place: "Bayern" }]) {
      const { text, s } = await ask({ ...args, language: "en" });
      expect(text).toMatch(/^I cannot say whether an official DWD weather warning is in force for [^\n]*last known current at 2026-01-05 10:30/u);
      expect(s).toMatchObject({ degraded: true });
    }
    // Since the one the longest behind; one never known current has no time.
    const older = { ...f.freshness[0]!, family: "a", stale: true, dataAsOf: "2026-01-01T09:30:00Z" };
    risk([], { ...meta, freshness: [older, meta.freshness[1]!] });
    expect((await ask({ place: "Musterstadt", language: "en" })).text).toContain("last known current at 2026-01-01 10:30");
    risk([], { ...meta, freshness: [{ ...older, dataAsOf: null }, meta.freshness[1]!] });
    expect((await ask({ place: "Musterstadt", language: "en" })).text).toContain("since when is not known");
  });
  it("another source's age is no doubt about the warnings", async () => {
    place("Musterstadt", "municipality", "02000");
    const f = exampleOf<{ meta: { freshness: Row[] } }>("getWeatherRisk").meta.freshness[0]!;
    serve("getWeatherRisk", { ...(exampleOf<{ data: Row }>("getWeatherRisk").data), warnings: [warning()], roadForecast: [] }, { freshness: [{ ...f, family: warning()["sourceFamily"], stale: false }, { ...f, family: "another", stale: true }] });
    const { text, s } = await ask({ place: "Musterstadt", language: "en" });
    expect(text).not.toContain("There may be more");
    expect(s).toMatchObject({ degraded: false });
  });
});

describe("a point abroad", () => {
  const where = (mayLieOutsideGermany: boolean, meta?: Row): void => serve("describeLocation", { ...exampleOf<{ data: Row }>("describeLocation").data, mayLieOutsideGermany }, meta);
  it("a read without all its sources judged nothing: said, in every language; a yes of it stands", async () => {
    risk([]);
    where(false, PART);
    for (const language of LANGUAGES) {
      const { text, s } = await ask({ ...at, language });
      expect(text.split("\n")[0], language).toMatch(/^(?:Ob für|I cannot say|Я не могу сказать|Не мога да кажа|Я не можу сказати|Nu pot spune|Şu anda resmî).*(?:Deutschland|Germany|Германии|Германия|Німеччині|Germania|Almanya)/u);
      expect(s).toMatchObject({ degraded: true, available: true });
    }
    where(true, PART);
    expect((await ask({ ...at, language: "en" })).s).toMatchObject({ available: false });
    where(false);
    expect((await ask({ ...at, language: "en" })).text).not.toContain("could not be checked");
  });
  it("no warning there is no answer: the coverage ends at the border, in every language", async () => {
    risk([]);
    where(true);
    for (const language of LANGUAGES) {
      const { text, s } = await ask({ ...at, language });
      expect(text.split("\n")[0]).toMatch(/^48\.857, 2\.352.*(?:Deutschland|Germany|Германии|Германия|Німеччини|Germania|Almanya)/u);
      expect(text).not.toContain("Entwarnung für die weitere");
      expect(s).toMatchObject({ available: false, mayLieOutsideGermany: true });
      expect(s.warnings).toBeUndefined();
    }
  });
  it("a point in Germany and a warning held there are answered as before; a place with an official key is not asked for", async () => {
    risk([]);
    where(false);
    expect((await ask({ ...at, language: "en" })).text).toMatch(/^No official DWD weather warning is currently in force/u);
    where(true);
    risk([warning()]);
    expect((await ask({ ...at, language: "en" })).ops).toEqual(["getWeatherRisk"]);
    risk([]);
    place("Musterstadt", "municipality", "05315000");
    expect((await ask({ place: "Musterstadt", language: "en" })).ops).not.toContain("describeLocation");
  });
});

describe("a weather watch waits on one warn cell", () => {
  const watch = async (key: string, language = "en") => ask({ kind: "weather", key, language }, "watch_situation");
  it("a Land, a Kreis and a region open none and ask for a town, in every language", async () => {
    for (const language of LANGUAGES) {
      const { text, s, ops } = await watch("Bayern", language);
      expect(text).toMatch(/Bayern.*DWD.*check_weather_warnings/u);
      expect(s).toMatchObject({ watchOpened: false, reason: "area_of_many_cells" });
      expect(ops).toEqual([]);
    }
    for (const [key, name, kind] of [["NRW", "Nordrhein-Westfalen", "state"], ["Muster", "Muster", "district"], ["Oberbayern", "Oberbayern", "region"]] as const) {
      place(name, kind, kind === "district" ? "05315" : null);
      const { s, ops } = await watch(key);
      expect(s, key).toMatchObject({ watchOpened: false });
      expect(ops).not.toContain("getWatch");
    }
  });
  it("a town does, also one that is a Land or a Kreis of its own; a place watch may stand anywhere", async () => {
    for (const [name, kind] of [["Hamburg", "municipality"], ["Musterstadt", "district"]] as const) {
      place(name, kind, null);
      expect((await watch(name)).ops, name).toContain("getWatch");
    }
    place("Muster", "district", "05315");
    expect((await ask({ kind: "place", key: "Landkreis Muster", language: "en" }, "watch_situation")).ops).toContain("getWatch");
  });
});
