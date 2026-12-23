/**
 * Where ViaFrei holds no road source of the town or the Land itself, and which road classes that leaves without one
 * (#253): an answer for such a place names them, so that nothing listed is never read as nothing there. The towns
 * come from the register of open-data gaps, read again with every minor
 * release: content/road-gap-towns.ts, written by scripts/gen-road-gaps.mjs, which refuses a town whose key the
 * gazetteer does not hold. The Länder with no source below the motorway are the register's too.
 */
import type { Attribution } from "../api/client.js";
import type { RoadSituation } from "../api/types.js";
import { roadGapTowns } from "../content/road-gap-towns.js";
import { pick, type Language } from "../presentation.js";
import type { Position } from "./context.js";
import { LANDS } from "./region.js";

export type RoadClass = "federal" | "state" | "district" | "municipal";
/** noJams: the register proves that no source of the place's jams is held either; else nothing is said about them here. */
export type RoadGap = { readonly name: string; readonly wholeLand: boolean; readonly classes: readonly RoadClass[]; readonly noJams: boolean };

/** The two Länder with no source below the motorway: Saarland and Sachsen-Anhalt. */
function landGap(code: string): boolean {
  return code === "10" || code === "15";
}

/** The class of a road by its number's letter; undefined for a motorway. */
function classOf(road: string): RoadClass | undefined {
  const letter = road.charAt(0).toUpperCase();
  return letter === "B" ? "federal" : letter === "L" || letter === "S" ? "state" : undefined;
}

/**
 * The gap of a place by its official key: a Land's two digits, a town's eight, or the five of its Kreis. The town is
 * found by its key; by its name in the same Land where only its Kreis or Land is known. With a road asked, only where the gap is about that road's class. Undefined where no
 * gap is recorded or no key is known (a question by coordinates), and then nothing is said about one: it is not
 * known that nothing is missing.
 */
export function roadGapOf(place: Pick<Position, "code" | "name">, road: string | undefined, language: Language, listed: Listed = { situations: [], credits: [] }): RoadGap | undefined {
  const code = place.code ?? "";
  const gap = gapAt(code, place.name, language);
  return gap === undefined || overtaken(gap, listed) || (road !== undefined && !gap.classes.some((c) => c === classOf(road))) ? undefined : gap;
}

/**
 * The town's name as words of their own, in full or without its addition ("Stadt Frankfurt" for Frankfurt am Main,
 * "Stadt Halle" for Halle (Saale)): "Hamm" is not in "Hammer Straße", Mainz not in "Mainz-Kastel" (Wiesbaden's).
 */
export function namesTown(source: string, town: string): boolean {
  const short = town.replace(/ (?:\(|am |an der ).*$/u, "");
  return new RegExp(`(?<![\\p{L}-])${short}(?!-?\\p{L})`, "u").test(source);
}

/** What an answer lists, and its credits: what a gap is checked against. */
type Listed = { readonly situations: readonly Pick<RoadSituation, "kind" | "sourceFamily">[]; readonly credits: readonly Attribution[] };

/** A roadwork or closure listed from a source whose credit names the place: it has a source now, whatever the register of gaps still says. */
function overtaken(gap: RoadGap, { situations, credits }: Listed): boolean {
  const families = new Set(situations.filter((s) => s.kind === "roadworks" || s.kind === "closure").map((s) => s.sourceFamily));
  return credits.some((a) => families.has(a.family) && namesTown(a.text, gap.name));
}

/** A listed town by its key; by its name in the same Land only where the place has no full municipality key: a full key that is not listed is another town, or one the register must be regenerated for. */
export function gapTown<T extends { readonly name: string }>(towns: Readonly<Record<string, T>>, code: string, name: string | undefined): T | undefined {
  if (/^\d{8}$/u.test(code)) return towns[code];
  return Object.entries(towns).find(([key, t]) => key.slice(0, 2) === code.slice(0, 2) && t.name === name)?.[1];
}

function gapAt(code: string, name: string | undefined, language: Language): RoadGap | undefined {
  const land = code.slice(0, 2);
  if (landGap(land)) {
    return { name: LANDS().find((l) => l.code === land)![language], wholeLand: true, classes: ["federal", "state", "district", "municipal"], noJams: false };
  }
  const town = gapTown(roadGapTowns(), code, name);
  return town === undefined ? undefined : { ...town, wholeLand: false, classes: ["municipal"] };
}

/** The sentence: the classes, whose source is missing, and that what is listed comes from others. */
export function roadGapLine(gap: RoadGap, language: Language): string {
  const { name, wholeLand, noJams } = gap;
  const streets = wholeLand
    ? pick(language, { de: `Bundes-, Landes-, Kreis- und Gemeindestraßen in ${name}`, en: `federal, state, district and town roads in ${name} (Bundes-, Landes-, Kreis- and Gemeindestraßen)`, ru: `федеральных, земельных, районных и городских дорог (Bundes-, Landes-, Kreis-, Gemeindestraßen), ${name},`, bg: `федералните, провинциалните, окръжните и общинските пътища (Bundes-, Landes-, Kreis-, Gemeindestraßen), ${name},`, uk: `федеральних, земельних, районних і міських доріг (Bundes-, Landes-, Kreis-, Gemeindestraßen), ${name},`, ro: `drumurile federale, de land, districtuale și comunale (Bundes-, Landes-, Kreis-, Gemeindestraßen), ${name},`, tr: `federal, eyalet, ilçe ve belediye yolları (Bundes-, Landes-, Kreis-, Gemeindestraßen), ${name},` })
    : pick(language, { de: `die Gemeindestraßen in ${name}`, en: `the town streets (Gemeindestraßen) of ${name}`, ru: `городских улиц (Gemeindestraßen), ${name},`, bg: `общинските улици (Gemeindestraßen), ${name},`, uk: `міських вулиць (Gemeindestraßen), ${name},`, ro: `străzile comunale (Gemeindestraßen), ${name},`, tr: `belediye sokakları (Gemeindestraßen), ${name},` });
  const jams = pick(language, { de: "Staus, ", en: "jams, ", ru: "пробки, ", bg: "задръствания, ", uk: "затори, ", ro: "ambuteiaje, ", tr: "trafik sıkışıklığı, " });
  const what = `${noJams ? jams : ""}${pick(language, { de: "Baustellen und Sperrungen", en: "roadworks and closures", ru: "дорожные работы и перекрытия", bg: "ремонти и затваряния", uk: "дорожні роботи й перекриття", ro: "lucrări și închideri", tr: "yol çalışmaları ve kapanmalar" })}`;
  return pick(language, {
    de: `Für ${streets} habe ich keine Quelle ${wholeLand ? "des Landes oder der Städte" : "der Stadt"}: ${what} dort fehlen hier, soweit keine andere Quelle sie meldet.`,
    en: `I hold no source of the ${wholeLand ? "Land or its towns" : "town"} for ${streets}: ${what} there are missing here unless another source reports them.`,
    ru: `Для ${streets} у меня нет источника ${wholeLand ? "земли или городов" : "города"}: ${what} там здесь отсутствуют, если о них не сообщает другой источник.`,
    bg: `За ${streets} нямам източник на ${wholeLand ? "провинцията или градовете" : "града"}: ${what} там липсват тук, освен ако друг източник не ги съобщава.`,
    uk: `Для ${streets} я не маю джерела ${wholeLand ? "землі чи міст" : "міста"}: ${what} там тут відсутні, якщо про них не повідомляє інше джерело.`,
    ro: `Pentru ${streets} nu am o sursă a ${wholeLand ? "landului sau a orașelor" : "orașului"}: ${what} de acolo lipsesc aici, dacă nu le raportează altă sursă.`,
    tr: `${streets} için ${wholeLand ? "eyaletin veya şehirlerin" : "şehrin"} bir kaynağı elimde yok: oradaki ${what}, başka bir kaynak bildirmedikçe burada eksiktir.`,
  });
}
