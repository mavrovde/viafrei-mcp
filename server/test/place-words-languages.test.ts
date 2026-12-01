/**
 * The place words of every tool in all seven languages (the parity pin reads German and English only): each
 * language has its own non-empty text, and an unknown place is named in it. placeWordsOf builds one tool's words
 * alone and agrees with placeWords; a name that is no tool has none.
 *
 * The tool names are a literal list: nothing here builds words while the tests are collected, outside a test, or
 * Stryker would count every word as a static mutant (STATIC_MAX, scripts/mutation.mjs; the 2.11.3 release run).
 */
import { describe, expect, it } from "vitest";
import { LANGUAGES } from "../src/presentation.js";
import { placeWords, placeWordsOf } from "../src/tools/place-words.js";

const TOOLS = [
  "get_driving_rules", "check_autobahn_traffic", "check_road_status", "check_transit_disruption", "check_weather_warnings",
  "find_charging_station", "find_cheapest_fuel", "find_fuel_station", "find_hydrogen_station", "find_nearby", "find_parking",
  "find_roadworks_ahead", "find_sharing", "find_speed_cameras", "get_departures",
] as const;

describe("place words in seven languages", () => {
  it("the list names every tool that has words, in their order", () => {
    expect(Object.keys(placeWords())).toEqual([...TOOLS]);
  });
  it.each(TOOLS)("%s: a missing place has its own text in each language", (tool) => {
    const w = placeWordsOf(tool);
    const texts = LANGUAGES.map((l) => w?.missing[l] ?? "");
    for (const t of texts) expect(t.trim().length).toBeGreaterThan(10);
    expect(new Set(texts).size).toBe(LANGUAGES.length);
  });
  it.each(TOOLS)("%s: an unknown place is named in each language, where the tool has its own words for it", (tool) => {
    const unknown = placeWordsOf(tool)?.unknown;
    if (unknown === undefined) return;
    const texts = LANGUAGES.map((l) => unknown[l]("Qzx"));
    for (const t of texts) expect(t).toContain("Qzx");
    expect(new Set(texts).size).toBe(LANGUAGES.length);
  });
  it("placeWordsOf builds the one tool's words, the same as placeWords; no words for a name that is no tool", () => {
    const all = placeWords();
    for (const tool of TOOLS) {
      const one = placeWordsOf(tool);
      expect(one?.missing).toEqual(all[tool]?.missing);
      expect(one?.ignorePlace).toBe(all[tool]?.ignorePlace);
      expect(one?.unknown?.de("Qzx")).toBe(all[tool]?.unknown?.de("Qzx"));
    }
    expect(placeWordsOf("no_such_tool")).toBeUndefined();
    expect(placeWordsOf("toString")).toBeUndefined();
  });
});
