/** Opening hours in words (src/tools/opening-words.ts): the state now, the week, the exceptions. */
import { describe, expect, it } from "vitest";
import type * as T from "../src/api/types.js";
import { LANGUAGES, type Language } from "../src/presentation.js";
import { openingNow, openingSaid, publisherWords, weekText } from "../src/tools/opening-words.js";
import { listOf } from "./next-contract.js";
import { pinned } from "./pinned.js";

const NOW = new Date("2026-12-30T12:00:00Z");
const TODAY = "2026-12-30T21:00:00Z", TOMORROW = "2026-12-31T05:00:00Z";
const WEEK = ["monday", "tuesday", "wednesday", "thursday", "friday"];
const hours = (o: Partial<T.OpeningHours> = {}): T.OpeningHours => ({ alwaysOpen: false, times: [{ weekdays: WEEK, publicHolidays: false, from: "06:00", to: "22:00" }], publicHolidays: "not_stated", exceptions: [], text: "Mo-Fr 6-22 Uhr", ...o });
const always = hours({ alwaysOpen: true, times: null, text: null });
const open = (openUntil: string | null, openingHours: T.OpeningHours | null = null): T.OpeningFacts => ({ openingState: "open", openUntil, opensAt: null, openingHours });
const closed = (opensAt: string | null, openingHours: T.OpeningHours | null = null): T.OpeningFacts => ({ openingState: "closed", openUntil: null, opensAt, openingHours });
const unknown = (openingHours: T.OpeningHours | null = null): T.OpeningFacts => ({ openingState: "unknown", openUntil: null, opensAt: null, openingHours });
const inEach = (say: (l: Language) => string | undefined): string => LANGUAGES.map((l) => `${l}: ${say(l) ?? "-"}`).join("\n");
const en = (o: T.OpeningFacts): string | undefined => openingSaid(o, "en", NOW);

describe("the state now", () => {
  it("in the seven languages", async () => {
    const cases: Record<string, T.OpeningFacts> = { "open until": open(TODAY), "open until another day": open(TOMORROW), open: open(null), "open 24 h": open(null, always), "opens today": closed(TODAY), "opens tomorrow": closed(TOMORROW), closed: closed(null) };
    await pinned("opening", Object.entries(cases).map(([name, o]) => `${name}\n${inEach((l) => openingNow(o, l, NOW))}`).join("\n\n"));
  });
  it("is the API's: open, closed, and nothing for any other or for none", () => {
    expect(listOf("ParkingListing", "openingState").sort()).toEqual(["closed", "open", "unknown"]);
    const say = (openingState?: string) => openingNow({ ...(openingState === undefined ? {} : { openingState }), openUntil: TODAY, opensAt: TODAY }, "en", NOW);
    expect([say("open"), say("closed"), say("unknown"), say("a_later_value"), say()]).toEqual(["open until 22:00", "closed, opens at 22:00", undefined, undefined, undefined]);
  });
  it("holds until its end and not after it: a state whose end has passed is not known", () => {
    const at = (iso: string) => openingNow(open(TODAY), "en", new Date(iso));
    expect([at("2026-12-30T20:59:59Z"), at(TODAY), at("2026-12-30T21:00:01Z")]).toEqual(["open until 22:00", undefined, undefined]);
    expect(openingNow(closed("2026-12-30T11:00:00Z"), "en", NOW)).toBeUndefined();
  });
  it("each state is ended by its own time", () => {
    expect(openingNow({ openingState: "open", openUntil: null, opensAt: TODAY }, "en", NOW)).toBe("open");
    expect(openingNow({ openingState: "closed", openUntil: TODAY, opensAt: null }, "en", NOW)).toBe("closed");
  });
});

describe("the state with the week beside it", () => {
  it("in the seven languages: known, not known, always open, closed on public holidays, with exceptions", async () => {
    const exceptions = [{ from: "2026-12-31T13:00:00Z", to: "2027-01-01T05:00:00Z", open: false, text: null }, { from: "2027-01-06T07:00:00Z", to: "2027-01-06T11:00:00Z", open: true, text: null }];
    const cases: Record<string, T.OpeningFacts> = {
      known: open(TODAY, hours()), "not known": unknown(hours()), "always, but closed now": closed(TOMORROW, always), "public holidays": open(TODAY, hours({ publicHolidays: "closed" })), exceptions: open(TODAY, hours({ exceptions })),
    };
    await pinned("opening", Object.entries(cases).map(([name, o]) => `${name}\n${inEach((l) => openingSaid(o, l, NOW))}`).join("\n\n"));
  });
  it("in German and English", () => {
    expect(openingSaid(open(TODAY, hours()), "de", NOW)).toBe("offen bis 22:00 (Mo–Fr 06:00–22:00)");
    expect(openingSaid(closed(TOMORROW, hours()), "de", NOW)).toBe("geschlossen, öffnet am 31.12. 06:00 (Mo–Fr 06:00–22:00)");
    expect(en(closed(TOMORROW, hours()))).toBe("closed, opens 2026-12-31 06:00 (Mon–Fri 06:00–22:00)");
  });
  it("open is said only where the API says open", () => {
    expect(en(unknown(hours()))).toBe("opening hours Mon–Fri 06:00–22:00, whether it is open now is not known");
    expect(en(unknown(always))).toBe("opening hours around the clock, whether it is open now is not known");
    expect(en({ ...open("2026-12-30T11:00:00Z", hours()) })).toBe("opening hours Mon–Fri 06:00–22:00, whether it is open now is not known");
  });
  it("around the clock is said once, and beside a closed state as what holds otherwise", () => {
    expect(en(open(null, always))).toBe("open 24 h");
    expect(en(open(TODAY, always))).toBe("open until 22:00 (otherwise around the clock)");
  });
  it("without hours the state alone; without either nothing", () => {
    expect([en(open(null)), en(unknown()), en({}), en(unknown(hours({ times: [], text: null }))), en(open(null, hours({ times: null, text: " " })))]).toEqual(["open", undefined, undefined, undefined, "open"]);
  });
  it("hours that could not be read whole are said in their publisher's words", () => {
    const unread = hours({ alwaysOpen: null, times: null, text: "nach  Vereinbarung", publicHolidays: "closed" });
    expect(en(unknown(unread))).toBe('opening hours "nach Vereinbarung", closed on public holidays, whether it is open now is not known');
    expect(openingSaid(closed(null, unread), "de", NOW)).toBe("geschlossen (nach Vereinbarung, an Feiertagen geschlossen)");
  });
  it("public holidays: rows that hold then are named, and nothing is said where the hours do not say", () => {
    const row = (weekdays: string[], publicHolidays: boolean) => ({ weekdays, publicHolidays, from: "08:00", to: "20:00" });
    expect(en(open(null, hours({ times: [row(["sunday"], true)], publicHolidays: "stated" })))).toBe("open (Sun 08:00–20:00, public holidays 08:00–20:00)");
    expect(en(open(null, hours({ times: [row([], true)], publicHolidays: "stated" })))).toBe("open (public holidays 08:00–20:00)");
    expect(en(open(null, hours({ publicHolidays: "a_later_value" })))).toBe("open (Mon–Fri 06:00–22:00)");
  });
  it("exceptions: the first two, one that cannot be read in its publisher's words, else left out", () => {
    const e = (o: Partial<T.OpeningException>): T.OpeningException => ({ from: "2026-12-31T13:00:00Z", to: "2027-01-01T05:00:00Z", open: false, text: "Silvester zu", ...o });
    const said = (...exceptions: T.OpeningException[]) => en(open(null, hours({ exceptions })))!.replace("open (Mon–Fri 06:00–22:00)", "");
    expect(said(e({}))).toBe("; exception: closed 2026-12-31 14:00 – 2027-01-01 06:00");
    expect(said(e({}), e({ open: true }), e({ open: null }))).toBe("; exception: closed 2026-12-31 14:00 – 2027-01-01 06:00, open 2026-12-31 14:00 – 2027-01-01 06:00");
    for (const unread of [{ open: null }, { from: null }, { to: null }]) expect(said(e(unread))).toBe('; exception: "Silvester zu"');
    expect(said(e({ from: null, text: null }))).toBe("");
    expect(en(open(null, hours({ alwaysOpen: true, exceptions: [e({})] })))).toBe("open 24 h; exception: closed 2026-12-31 14:00 – 2027-01-01 06:00");
  });
});

describe("the pieces", () => {
  it("a week: the same hours of neighbouring days folded, two periods of a day, days not known here last", () => {
    const day = (d: string, from: string, to: string) => ({ day: d, from, to });
    expect(weekText([day("tuesday", "08:00", "12:00"), day("monday", "08:00", "12:00"), day("monday", "14:00", "18:00"), day("thursday", "08:00", "12:00")], "de")).toBe("Mo 08:00–12:00, 14:00–18:00, Di 08:00–12:00, Do 08:00–12:00");
    expect(weekText([day("school", "08:00", "09:00"), day("sunday", "08:00", "09:00"), day("publicholidays", "08:00", "09:00"), day("saturday", "08:00", "09:00")], "en")).toBe("Sat–Sun 08:00–09:00, public holidays 08:00–09:00, school 08:00–09:00");
  });
  it("a publisher's words: one line, quoted but in German, none for none", () => {
    expect([publisherWords(" a\n b ", "de"), publisherWords("a", "ru"), publisherWords(" ", "en"), publisherWords(null, "de"), publisherWords(undefined, "de")]).toEqual(["a b", '"a"', undefined, undefined, undefined]);
    expect(publisherWords("Wort ".repeat(60), "de")!.length).toBeLessThanOrEqual(161);
  });
});
