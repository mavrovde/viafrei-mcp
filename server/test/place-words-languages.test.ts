/**
 * The place words of every tool in all seven languages (the parity pin reads German and English only): each
 * language has its own non-empty text, and an unknown place is named in it. placeWordsOf builds one tool's words
 * alone and agrees with placeWords; a name that is no tool has none.
 */
import { describe, expect, it } from "vitest";
import { LANGUAGES } from "../src/presentation.js";
import { placeWords, placeWordsOf } from "../src/tools/place-words.js";

describe("place words in seven languages", () => {
  const all = Object.entries(placeWords());
  it("covers every tool that has words", () => {
    expect(all.length).toBe(15);
  });
  it.each(all)("%s: a missing place has its own text in each language", (_, w) => {
    const texts = LANGUAGES.map((l) => w.missing[l]);
    for (const t of texts) expect(t.trim().length).toBeGreaterThan(10);
    expect(new Set(texts).size).toBe(LANGUAGES.length);
  });
  it.each(all.filter(([, w]) => w.unknown !== undefined))("%s: an unknown place is named in each language", (_, w) => {
    const texts = LANGUAGES.map((l) => w.unknown![l]("Qzx"));
    for (const t of texts) expect(t).toContain("Qzx");
    expect(new Set(texts).size).toBe(LANGUAGES.length);
  });
  it("placeWordsOf builds the one tool's words, the same as placeWords; no words for a name that is no tool", () => {
    for (const [tool, w] of all) {
      const one = placeWordsOf(tool);
      expect(one?.missing).toEqual(w.missing);
      expect(one?.ignorePlace).toBe(w.ignorePlace);
      expect(one?.unknown?.de("Qzx")).toBe(w.unknown?.de("Qzx"));
    }
    expect(placeWordsOf("no_such_tool")).toBeUndefined();
    expect(placeWordsOf("toString")).toBeUndefined();
  });
});
