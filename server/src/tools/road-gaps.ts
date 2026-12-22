/**
 * Where ViaFrei holds no road source of the town or the Land itself, and which road classes that leaves without one
 * (#253): an answer for such a place names them, so that nothing listed is never read as nothing there. The towns
 * and Länder are those of ViaFrei's own survey of open road data, read again with every minor release; a town whose
 * source is taken in leaves this list. Everything is built per call, never held at module level (STATIC_MAX in
 * scripts/mutation.mjs).
 */
import type * as T from "../api/types.js";
import { pick, type Language } from "../presentation.js";
import { LANDS } from "./region.js";

export type RoadClass = "federal" | "state" | "district" | "municipal";
export type RoadGap = { readonly name: string; readonly wholeLand: boolean; readonly classes: readonly RoadClass[]; readonly jamsHeld: boolean };

/** The two Länder with no source below the motorway: Saarland and Sachsen-Anhalt. */
function landGap(code: string): boolean {
  return code === "10" || code === "15";
}

/** Bonn publishes its traffic state, which is held; its roadworks it does not. */
function holdsJams(ags: string): boolean {
  return ags === "05314000";
}

/** The surveyed towns that publish no usable roadworks, by their official key (AGS). */
function towns(): Readonly<Record<string, string>> {
  return {
    "01001000": "Flensburg", "01003000": "Lübeck", "03101000": "Braunschweig", "03102000": "Salzgitter", "03103000": "Wolfsburg",
    "03159016": "Göttingen", "03254021": "Hildesheim", "03403000": "Oldenburg", "03404000": "Osnabrück", "04012000": "Bremerhaven",
    "05111000": "Düsseldorf", "05113000": "Essen", "05114000": "Krefeld", "05116000": "Mönchengladbach", "05117000": "Mülheim an der Ruhr",
    "05119000": "Oberhausen", "05120000": "Remscheid", "05122000": "Solingen", "05124000": "Wuppertal", "05158028": "Ratingen",
    "05162024": "Neuss", "05170024": "Moers", "05314000": "Bonn", "05316000": "Leverkusen", "05358008": "Düren",
    "05378004": "Bergisch Gladbach", "05512000": "Bottrop", "05562024": "Marl", "05562032": "Recklinghausen", "05754008": "Gütersloh",
    "05774032": "Paderborn", "05914000": "Hagen", "05915000": "Hamm", "05954036": "Witten", "05962024": "Iserlohn", "05970040": "Siegen",
    "06411000": "Darmstadt", "06413000": "Offenbach am Main", "06435014": "Hanau", "06531005": "Gießen", "07111000": "Koblenz",
    "07211000": "Trier", "07312000": "Kaiserslautern", "07314000": "Ludwigshafen am Rhein", "07315000": "Mainz", "07319000": "Worms",
    "09362000": "Regensburg", "09562000": "Erlangen", "09563000": "Fürth", "09564000": "Nürnberg", "09663000": "Würzburg",
    "09761000": "Augsburg", "12052000": "Cottbus", "12054000": "Potsdam", "13004000": "Schwerin", "16051000": "Erfurt",
    "16052000": "Gera", "16053000": "Jena",
  };
}

/**
 * The gap of a place by its official key: a Land's two digits, a town's eight, or the five of its Kreis. Five digits
 * are a town's own where the town is its own Kreis (its key ends in 000), else the Kreis the town lies in, and the
 * name the answer uses tells which town was asked. Undefined where no gap is recorded or no key is known, and then
 * nothing is said about one.
 */
export function roadGapOf(code: string | null | undefined, label: string | null, language: Language): RoadGap | undefined {
  if (code === null || code === undefined) return undefined;
  if (landGap(code.slice(0, 2))) {
    return { name: LANDS().find((l) => l.code === code.slice(0, 2))![language], wholeLand: true, classes: ["federal", "state", "district", "municipal"], jamsHeld: false };
  }
  const found = Object.entries(towns()).find(([ags, name]) => ags === code || (code.length === 5 && ags.startsWith(code) && (ags.endsWith("000") || label === name)));
  return found === undefined ? undefined : { name: found[1], wholeLand: false, classes: ["municipal"], jamsHeld: holdsJams(found[0]) };
}

/** The class of a listed entry's road: its number's letter, a town street where it has none; undefined for a motorway. */
function classOf(road: string | null): RoadClass | undefined {
  const letter = (road ?? "").trim().charAt(0).toUpperCase();
  return letter === "" ? "municipal" : letter === "B" ? "federal" : letter === "L" || letter === "S" ? "state" : letter === "K" ? "district" : undefined;
}

/** The classes for the structured result: the gap's, without any an entry of the answer is on after all. */
export function uncoveredClasses(gap: RoadGap | undefined, entries: readonly T.RoadSituation[]): RoadClass[] {
  const seen = entries.map((e) => classOf(e.road));
  return (gap?.classes ?? []).filter((c) => !seen.includes(c));
}

/** The sentence: the classes, whose source is missing, and that what is listed comes from others. */
export function roadGapLine(gap: RoadGap, language: Language): string {
  const { name, wholeLand, jamsHeld } = gap;
  const streets = wholeLand
    ? pick(language, { de: `Bundes-, Landes-, Kreis- und Gemeindestraßen in ${name}`, en: `federal, state, district and town roads in ${name} (Bundes-, Landes-, Kreis- and Gemeindestraßen)`, ru: `федеральных, земельных, районных и городских дорог (Bundes-, Landes-, Kreis-, Gemeindestraßen), ${name},`, bg: `федералните, провинциалните, окръжните и общинските пътища (Bundes-, Landes-, Kreis-, Gemeindestraßen), ${name},`, uk: `федеральних, земельних, районних і міських доріг (Bundes-, Landes-, Kreis-, Gemeindestraßen), ${name},`, ro: `drumurile federale, de land, districtuale și comunale (Bundes-, Landes-, Kreis-, Gemeindestraßen), ${name},`, tr: `federal, eyalet, ilçe ve belediye yolları (Bundes-, Landes-, Kreis-, Gemeindestraßen), ${name},` })
    : pick(language, { de: `die Gemeindestraßen in ${name}`, en: `the town streets (Gemeindestraßen) of ${name}`, ru: `городских улиц (Gemeindestraßen), ${name},`, bg: `общинските улици (Gemeindestraßen), ${name},`, uk: `міських вулиць (Gemeindestraßen), ${name},`, ro: `străzile comunale (Gemeindestraßen), ${name},`, tr: `belediye sokakları (Gemeindestraßen), ${name},` });
  const jams = pick(language, { de: "Staus, ", en: "jams, ", ru: "пробки, ", bg: "задръствания, ", uk: "затори, ", ro: "ambuteiaje, ", tr: "trafik sıkışıklığı, " });
  const what = `${jamsHeld ? "" : jams}${pick(language, { de: "Baustellen und Sperrungen", en: "roadworks and closures", ru: "дорожные работы и перекрытия", bg: "ремонти и затваряния", uk: "дорожні роботи й перекриття", ro: "lucrări și închideri", tr: "yol çalışmaları ve kapanmalar" })}`;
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
