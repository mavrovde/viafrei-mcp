import { describe, expect, it } from "vitest";
import type * as T from "../src/api/types.js";
import { LANGUAGES } from "../src/presentation.js";
import { calendarDay } from "../src/tools/calendar-day.js";
import { countsText, reasonText, rowPage, sharedPage, speedListNotes } from "../src/tools/speed-facts.js";
import { pinned } from "./pinned.js";

const row = (o: Partial<T.SpeedCamera> = {}): T.SpeedCamera => ({
  id: "1", kind: "measuring_site", enforces: "speed", street: "Ring", locationLabel: null, municipality: "Bottrop", direction: null, limitKmh: null, lorryLimitKmh: null, firstDay: null, lastDay: null,
  dataAsOf: null, staleYear: null, location: null, sourceFamily: "town", reason: null, counts: null, office: null, publisherUrl: null, basis: "list", ...o,
});
const YEAR = { from: "2024-01-01", to: "2024-12-31", cases: 5000, checks: null, vehicles: null, violations: null };
const LOG = { from: "2026-01-26", to: "2026-11-26", cases: null, checks: 79, vehicles: 20000, violations: 2000 };
const office = { phone: "0000/1", email: "p@alpha.example" };

describe("what a town states of its speed checks", () => {
  it("counts, reason, page, office and the caution, in every language", async () => {
    await pinned("speed-facts", LANGUAGES.map((l) => [
      l, countsText(YEAR, l), countsText(LOG, l), reasonText("Lärmschutz", l), ...speedListNotes([row({ basis: "yearly_statistic", office, publisherUrl: "https://alpha.example/a" })], l),
    ].join("\n  ")).join("\n"));
  });
  it("a count never stands without its period, and a value not published is not said", () => {
    expect(countsText(YEAR, "de")).toBe("Fälle: 5.000 (2024)");
    expect(countsText({ ...YEAR, to: "2024-12-30" }, "de")).toBe("Fälle: 5.000 (01.01.2024 – 30.12.2024)");
    expect(countsText({ ...YEAR, from: "2024-01-02" }, "de")).toBe("Fälle: 5.000 (02.01.2024 – 31.12.2024)");
    expect(countsText({ ...YEAR, from: "2023-01-01" }, "de")).toBe("Fälle: 5.000 (01.01.2023 – 31.12.2024)");
    expect(countsText({ ...LOG, to: LOG.from, checks: 1, vehicles: 0, violations: null }, "en")).toBe("checks: 1, vehicles measured: 0 (2026-01-26)");
    expect(countsText({ ...YEAR, cases: null }, "de")).toBeNull();
    expect([null, undefined].map((c) => countsText(c, "de"))).toEqual([null, null]);
    expect([null, undefined, " "].map((r) => reasonText(r, "de"))).toEqual([null, null, null]);
  });
  it("a calendar day in the answer's language, and a value that is none as it came", () => {
    expect(["de", "en", "ru"].map((l) => calendarDay("2026-11-02", l as "de"))).toEqual(["02.11.2026", "2026-11-02", "02.11.2026"]);
    for (const x of ["seit 2026-11-02", "2026-11-02T01:00", "2026"]) expect(calendarDay(x, "de")).toBe(x);
  });
  it("the page all rows share stands once below them, several each on its row", () => {
    const [a, b, none] = [row({ publisherUrl: "https://alpha.example/a" }), row({ publisherUrl: "https://alpha.example/b" }), row()];
    expect(sharedPage([a, a])).toBe("https://alpha.example/a");
    for (const rows of [[a, b], [a, none], [none], []]) expect(sharedPage(rows)).toBeNull();
    expect(rowPage(a, null, "de")).toBe("Seite der Stadt: https://alpha.example/a");
    expect(rowPage(a, "https://alpha.example/a", "de")).toBeNull();
    expect(rowPage(none, null, "de")).toBeNull();
    expect(speedListNotes([a, b], "de")).toEqual([]);
    expect(speedListNotes([a, a], "de")).toEqual(["Seite der Stadt: https://alpha.example/a"]);
  });
  it("an office is said once for all its rows, two towns' apart; the caution only where figures of the past are among them", () => {
    expect(speedListNotes([row({ office }), row({ id: "2", office }), row({ id: "3", office, municipality: "Essen" }), row({ id: "4", office: { phone: " ", email: null } })], "de")).toEqual([
      "Auskunft der Stadt (Bottrop): 0000/1, p@alpha.example", "Auskunft der Stadt (Essen): 0000/1, p@alpha.example",
    ]);
    expect(speedListNotes([row({ office: { phone: null, email: "p@alpha.example" }, municipality: null })], "en")).toEqual(["The town's office for questions: p@alpha.example"]);
    for (const [basis, n] of [["yearly_statistic", 1], ["check_log", 1], ["list", 0], ["announcement", 0]] as const) expect(speedListNotes([row({ basis })], "de"), basis).toHaveLength(n);
  });
});
