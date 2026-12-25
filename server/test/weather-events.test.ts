import { describe, expect, it } from "vitest";
import { LANGUAGES } from "../src/presentation.js";
import { EVENT_NAMES, hazardLabel, warningBlock } from "../src/tools/weather-block.js";
import { pinned } from "./pinned.js";

/** Called inside each test: at the top of the file the whole table would be static to the mutation run (scripts/static-suite.mjs). */
const words = (): string[] => Object.keys(EVENT_NAMES());
const nameOf = (label: string, word: string): string => label.slice(0, -` (${word})`.length);

describe("the DWD's event words", () => {
  it("every event word, as an answer in each language labels it", async () => {
    await pinned("weather-events", words().map((word) => [word, ...LANGUAGES.map((l) => `  ${l}: ${String(hazardLabel(l, word))}`)].join("\n")).join("\n"));
  });
  it("the German original stands in brackets after the name in every other language, and alone in German", () => {
    for (const word of words()) {
      expect(hazardLabel("de", word)).toBe(word);
      for (const l of LANGUAGES) if (l !== "de") expect(hazardLabel(l, word), l).toMatch(/^\S.* \([^()]+\)$/u);
      for (const l of LANGUAGES) if (l !== "de") expect(hazardLabel(l, word)!.endsWith(` (${word})`), `${l} ${word}`).toBe(true);
    }
  });
  it("no English or German name is left in another language, and each name is in the language's own letters", () => {
    for (const word of words()) {
      const english = nameOf(hazardLabel("en", word)!, word);
      for (const l of LANGUAGES) {
        if (l === "de" || l === "en") continue;
        const name = nameOf(hazardLabel(l, word)!, word);
        expect(name, `${l} ${word}`).not.toBe(english);
        expect(name.toUpperCase(), `${l} ${word}`).not.toBe(word);
        // Cyrillic answers carry no Latin word but the sign UV
        if (["ru", "bg", "uk"].includes(l)) expect(name.replace(/\bUV\b/u, ""), `${l} ${word}`).not.toMatch(/\p{Script=Latin}/u);
        else expect(` ${name.toLowerCase()} `, `${l} ${word}`).not.toMatch(/ (rain|snow|snowfall|gusts?|wind|gale|frost|ice|thaw|thunderstorms?|heat|fog|warning|severe|heavy|strong|with|and|of|or) /u);
      }
    }
  });
  it("a warning's head line says the event in the answer's language", () => {
    const w = { id: "1", level: 1, levelName: "Wetterwarnung", event: "DAUERREGEN", headline: "", hazard: "rain", validity: { from: "2026-12-25T00:00:00Z", to: "2026-12-26T00:00:00Z" }, inForce: true, area: null };
    const heads = LANGUAGES.map((l) => `${l}: ${warningBlock(l, w as never, 1, new Date("2026-12-25T05:00:00Z")).split("\n")[0]!.split(" — ").at(-1)!}`);
    expect(heads).toEqual([
      "de: DAUERREGEN", "en: Persistent rain (DAUERREGEN)", "ru: Затяжной дождь (DAUERREGEN)", "bg: Продължителен дъжд (DAUERREGEN)", "uk: Затяжний дощ (DAUERREGEN)", "ro: Ploaie persistentă (DAUERREGEN)", "tr: Sürekli yağmur (DAUERREGEN)",
    ]);
  });
});
