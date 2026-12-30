/**
 * The words for a value of one of the API's closed lists. The API may add a value, and this server, an installed one
 * above all, may be older than it: such a value is said as not known, or left out, and never as one of the known ones.
 * So no word is chosen by "this value, else the other": each list has its map, complete by its type (api/types.ts), and
 * wordOf gives nothing for a value the map does not hold. test/closed-lists.test.ts holds the types to the contract.
 */
import { pick, type Language, type Words } from "../presentation.js";

/** What a map says of a value; undefined for none and for a value the map does not hold. */
export function wordOf<W>(words: Readonly<Record<string, W>>, value: string | null | undefined): W | undefined {
  return value != null && Object.hasOwn(words, value) ? words[value] : undefined;
}

/** What a value that has no word here is said as. */
export const NOT_KNOWN: Words = { de: "nicht bekannt", en: "not known", ru: "неизвестно", bg: "неизвестно", uk: "невідомо", ro: "necunoscut", tr: "bilinmiyor" };

export const notKnown = (language: Language): string => pick(language, NOT_KNOWN);
