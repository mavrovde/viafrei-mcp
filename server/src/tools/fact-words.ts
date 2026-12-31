/** The words and tables of the facts a place states, as catalogue/fact-words.json holds them: a new word or kind is a row there. */
import { readFileSync } from "node:fs";
import type { Words } from "../presentation.js";

type Table = Readonly<Record<string, Words>>;
type Same = Readonly<Record<string, string>>;
type Group = { readonly now: readonly string[]; readonly choose: readonly string[]; readonly kinds?: readonly string[]; readonly categories?: readonly string[] };
export const FACT_WORDS = JSON.parse(readFileSync(new URL("../../catalogue/fact-words.json", import.meta.url), "utf8")) as {
  names: Table; values: Table; words: Readonly<Record<string, Table>>; phrases: Table; same: Readonly<Record<string, Same>>; countries: Same; fixed: { fuels: Same; payment: Same };
  vehicles: Same; access: Same; numbers: readonly string[]; texts: readonly string[]; yesToo: readonly string[]; groups: Readonly<Record<string, Group>>;
  /** What a kind is called in the five languages the kinds' own catalogue (osm-words.ts) has no word in. */
  kinds: Readonly<Record<string, Omit<Words, "de" | "en">>>;
};
