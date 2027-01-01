/**
 * What a place is called, the one sentence of every list and answer: its own name; without one its kind, its operator or
 * else its brand, and where it is ("near" a street that is not stated as its own: it may be the next one). Where neither
 * operator nor brand is stated, that is said: an operator withheld or a place privately run is never called unknown.
 */
import type * as T from "../api/types.js";
import type { Language } from "../presentation.js";
import { FACT_WORDS } from "./fact-words.js";
import { poiCategoryWord } from "./osm-words.js";

/** What tells a place from the others of a list. An API before it lists places without a name states none of the rest. */
export type Callable = Pick<T.PlaceFacts, "operator" | "brand" | "moreFacts"> & T.NearStreet & { readonly name?: string | null };
export type Naming = {
  /** "amenity=atm", or OpenStreetMap's value with its category. */
  readonly kind: string | null; readonly category?: string | null;
  /** The kind in words, where it is more than one kind's. */
  readonly words?: string;
  /** Its own street, with the number or the whole address. */
  readonly street?: string | null;
  /** The line says beside the name where it is: known, and not said twice. */
  readonly streetSaid?: boolean;
  /** The line says something else of it beside the name, which the place does not state as a fact of its own. */
  readonly told?: boolean;
};

const stated = (text: string | null | undefined): string | null => { const said = text?.trim() ?? ""; return said === "" ? null : said; };
const phrase = (key: string, language: Language): string => FACT_WORDS.phrases[key]![language];

/** Its own name; null for one without, however the API leaves it out. */
export const ownName = (p: { readonly name?: string | null }): string | null => stated(p.name);

/** Why no operator is said of a place that states none, as a word of its own; undefined where nothing at all is stated. */
export function operatorMark(p: Pick<T.PlaceFacts, "moreFacts">, language: Language): string | undefined {
  if (p.moreFacts?.["operator_withheld"] === "yes") return phrase("operatorWithheld", language);
  return p.moreFacts?.["operator_private"] === "yes" ? phrase("operatorPrivate", language) : undefined;
}

function kindSaid(how: Naming, language: Language): string {
  const kind = how.kind ?? "", at = kind.indexOf("=");
  const words = how.words ?? (at < 0 ? poiCategoryWord(how.category ?? "", kind, language) : poiCategoryWord(kind.slice(0, at), kind.slice(at + 1), language));
  return words.charAt(0).toLocaleUpperCase(language) + words.slice(1);
}

function isStated(v: unknown): boolean {
  if (v === null || v === undefined || v === false || v === "") return false;
  return typeof v !== "object" || Object.values(v).some(isStated);
}

/** Whether a place states anything of itself beside its name, its operator and where it is: then it is not one whose details are unknown. */
function statesMore(p: object): boolean {
  const { openingHours, openingState, fee, moreFacts, ...rest } = p as Partial<T.ParkingFacts>;
  // The marks say why there is no operator, no more.
  const { operator_withheld: _, operator_private: __, ...facts } = moreFacts ?? {};
  const keys = new Set(["openUntil", "opensAt", "maxStay", "maxHeight", "note", "addressText", "capacityTotal", "capacityDisabled", "wheelchair", "payment", "cuisine", "phone", "website", "whoMayPark", "forVehicles", "occupancy", "forecast", "prices"]);
  return openingHours != null || fee != null || ["open", "closed"].includes(openingState ?? "") || isStated(facts) || Object.entries(rest).some(([k, v]) => keys.has(k) && isStated(v));
}

export function placeName(p: Callable, how: Naming, language: Language): string {
  const own = ownName(p);
  if (own !== null) return own;
  const street = stated(how.street), near = stated(p.nearStreet), by = stated(p.operator) ?? stated(p.brand);
  const beside = how.streetSaid === true;
  const where = beside ? null : street ?? (near === null ? null : phrase("near", language).replace("{street}", () => near));
  const unsaid = by !== null ? null : operatorMark(p, language) ?? phrase(!beside && where === null && how.told !== true && !statesMore(p) ? "detailsUnknown" : "operatorUnknown", language);
  return [kindSaid(how, language), by, where, unsaid].filter((x) => x !== null).join(", ");
}

/** A stop or a station by its name; of one without, that the name is unknown. */
export function stopName(s: { readonly name: string | null }, language: Language, kind: "stop" | "station" = "stop"): string {
  return ownName(s) ?? `${phrase(kind, language)}, ${nameUnknown(language)}`;
}
/** Said of an entry without a name whose kind stands above it. */
export function nameUnknown(language: Language): string {
  return phrase("nameUnknown", language);
}

/** A junction by its name and road; one without a name by its number and its road, else by what it is. */
export function junctionName(j: Pick<T.NearbyJunction, "name" | "road" | "number">, language: Language): string {
  const name = ownName(j), road = stated(j.road), number = stated(j.number);
  if (name !== null) return road === null || name.includes(road) ? name : `${name} (${road})`;
  const what = [phrase("junction", language), number].filter((x) => x !== null).join(" ");
  return `${what}, ${road ?? phrase(number === null ? "detailsUnknown" : "roadUnknown", language)}`;
}

/** The facts the name says already: an operator or a brand that is the name, or that a place without one is called by. */
export function saidInName(p: Callable): string[] {
  const own = ownName(p), operator = stated(p.operator), brand = stated(p.brand);
  const said = own ?? operator ?? brand;
  if (said === null) return ["operator"];
  return [...(alike(operator, said) ? ["operator"] : []), ...(alike(brand, said) ? ["brand"] : [])];
}
const alike = (a: string | null, b: string): boolean => a?.toLowerCase() === b.toLowerCase();

/** The name as data: null for a place without one, and then what it is called here (label), which is no name to ask for. */
export function nameData(p: Callable, how: Naming, language: Language): { name: string | null; label?: string } {
  const name = ownName(p);
  return name === null ? { name, label: placeName(p, how, language) } : { name };
}
