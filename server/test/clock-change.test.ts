/** The hour that comes twice in the night the clocks go back ("02:30 to 02:30" named neither): each time says its offset, and no other time does. */
import { describe, expect, it } from "vitest";
import { berlinDateTime, berlinTime, datedTime, whichOfTwo } from "../src/presentation.js";
import { BOARD, berlinStamp } from "../src/tools/departure-words.js";

describe("the hour that comes twice", () => {
  const first = "2026-10-25T00:30:00Z", second = "2026-10-25T01:30:00Z";
  it("the board's window names both ends", () => {
    expect(BOARD.en.head("Köln Hbf", berlinTime(first), berlinTime(second), false)).toContain("02:30 (UTC+2) to 02:30 (UTC+1)");
  });
  it("in every form of a time", () => {
    const now = new Date("2026-10-26T12:00:00Z");
    expect([berlinDateTime(first, "de"), datedTime(second, "de", now), berlinStamp(second, "en")]).toEqual(["25.10.2026, 02:30 (UTC+2)", "25.10. 02:30 (UTC+1)", "2026-10-25 02:30 (UTC+1)"]);
  });
  it("its edges, and no other hour: the one before and after it, the night the clocks go forward, a day of summer and of winter", () => {
    const marks = (...at: string[]): string[] => at.map((t) => whichOfTwo(new Date(t)));
    expect(marks("2026-10-25T00:00:00Z", "2026-10-25T00:59:00Z", "2026-10-25T01:00:00Z", "2026-10-25T01:59:00Z")).toEqual([" (UTC+2)", " (UTC+2)", " (UTC+1)", " (UTC+1)"]);
    expect(marks("2026-10-24T23:59:00Z", "2026-10-25T02:00:00Z", "2026-03-29T00:30:00Z", "2026-03-29T01:30:00Z", "2026-07-01T00:30:00Z", "2026-12-01T00:30:00Z")).toEqual(["", "", "", "", "", ""]);
  });
});
