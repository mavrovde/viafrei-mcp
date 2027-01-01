/**
 * find_place, in today's server's words (main packages/mcp/src/tools/find_place.ts, COPY; geo/distinguish.ts):
 * a head line, '"Essen" — 2 Treffer:', then one numbered line per place, "Essen — Stadt/Gemeinde,
 * Nordrhein-Westfalen, 51.45560, 7.01160". No match: '"Fulda" finde ich nicht im Ortsverzeichnis.', or,
 * when the places coverage lists no kind at all, that no place index is loaded.
 *
 * The Kreis is the API's own text (kreis), the English name beside the name in English (nameEn). What the contract
 * does not carry is not said: a place's population, the merge of one place's rows from several publishers.
 */
import { ownName } from "./place-name.js";
import { asArguments } from "../api/client.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type * as T from "../api/types.js";
import { asOfDayLabel, toolResult, type Language, pick } from "../presentation.js";
import type { DataMeta } from "../api/client.js";
import { atParam, isResult, num, optionalRead, position, radiusM, str, type Handler, type ToolContext } from "./context.js";
import { haversineM } from "./location.js";
import { normalizeName } from "./address-words.js";
import { byName, isNamed, lookUp, NO_META, taken, unnamedAnswer, whichOne } from "./named-place.js";
import { searchedLine } from "./reach.js";
import { aroundText } from "./weather-words.js";
import { wordOf } from "./closed-list.js";
import { poiData, poiSaid } from "./place-facts.js";

const COPY = {
  de: {
    none: (q: string): string => `"${q}" finde ich nicht im Ortsverzeichnis.`,
    head: (q: string, n: number): string => `"${q}" — ${n} Treffer:`,
    one: (q: string): string => `"${q}" — ein Treffer:`,
    more: (q: string, n: number, max: number): string => `"${q}" — ${n === 1 ? "der erste Treffer" : `die ersten ${n} Treffer`}; es gibt weitere, das ist also keine Zählung aller Orte dieses Namens (eingrenzen mit near oder kind, limit bis ${max}):`,
    empty: "Für diese Installation ist kein Ortsverzeichnis geladen.",
  },
  en: {
    none: (q: string): string => `I do not find "${q}" in the place index.`,
    head: (q: string, n: number): string => `"${q}" — ${n} matches:`,
    one: (q: string): string => `"${q}" — one match:`,
    more: (q: string, n: number, max: number): string => `"${q}" — ${n === 1 ? "the first match" : `the first ${n} matches`}; more exist, so this is not a count of every place with that name (narrow with near or kind, limit up to ${max}):`,
    empty: "This installation holds no place index.",
  }, ru: { none: (q: string): string => `«${q}» в справочнике мест я не нахожу.`, head: (q: string, n: number): string => `«${q}» — совпадений: ${n}:`, one: (q: string): string => `«${q}» — одно совпадение:`, more: (q: string, n: number, max: number): string => `«${q}» — ${n === 1 ? "первое совпадение" : `первые ${n} совпадений`}; есть и другие, так что это не подсчёт всех мест с таким названием (уточните через near или kind, limit до ${max}):`, empty: "Для этой установки справочник мест не загружен.", }, bg: { none: (q: string): string => `Не намирам „${q}“ в справочника на местата.`, head: (q: string, n: number): string => `„${q}“ — ${n} съвпадения:`, one: (q: string): string => `„${q}“ — едно съвпадение:`, more: (q: string, n: number, max: number): string => `„${q}“ — ${n === 1 ? "първото съвпадение" : `първите ${n} съвпадения`}; има още, така че това не е преброяване на всички места с това име (стеснете с near или kind, limit до ${max}):`, empty: "За тази инсталация не е зареден справочник на местата.", }, uk: { none: (q: string): string => `«${q}» у довіднику місць я не знаходжу.`, head: (q: string, n: number): string => `«${q}» — збігів: ${n}:`, one: (q: string): string => `«${q}» — один збіг:`, more: (q: string, n: number, max: number): string => `«${q}» — ${n === 1 ? "перший збіг" : `перші ${n} збігів`}; є й інші, тож це не підрахунок усіх місць із такою назвою (уточніть через near або kind, limit до ${max}):`, empty: "Для цієї інсталяції довідник місць не завантажено.", }, ro: { none: (q: string): string => `Nu găsesc „${q}” în indexul de locuri.`, head: (q: string, n: number): string => `„${q}” — ${n} rezultate:`, one: (q: string): string => `„${q}” — un rezultat:`, more: (q: string, n: number, max: number): string => `„${q}” — ${n === 1 ? "primul rezultat" : `primele ${n} rezultate`}; există și altele, deci aceasta nu este o numărătoare a tuturor locurilor cu acest nume (restrângeți cu near sau kind, limit până la ${max}):`, empty: "Această instalare nu deține niciun index de locuri.", }, tr: { none: (q: string): string => `"${q}" yer dizininde bulunamadı.`, head: (q: string, n: number): string => `"${q}" — ${n} sonuç:`, one: (q: string): string => `"${q}" — bir sonuç:`, more: (q: string, n: number, max: number): string => `"${q}" — ${n === 1 ? "ilk sonuç" : `ilk ${n} sonuç`}; başkaları da var, yani bu adı taşıyan tüm yerlerin sayımı değildir (near veya kind ile daraltın, limit en fazla ${max}):`, empty: "Bu kurulumda yer dizini yüklü değil.", },
} as const;

/** The head over the places of the very name, where places of a longer one follow. */
const thatVeryName = (q: string, n: number, language: Language): string => pick(language, {
  de: `„${q}“ — ${n === 1 ? "ein Ort" : `${n} Orte`} mit genau diesem Namen:`, en: `"${q}" — ${n === 1 ? "one place" : `${n} places`} of that very name:`, ru: `«${q}» — мест с точно таким названием: ${n}:`, bg: `„${q}“ — места с точно това име: ${n}:`,
  uk: `«${q}» — місць із точно такою назвою: ${n}:`, ro: `„${q}” — locuri cu exact acest nume: ${n}:`, tr: `"${q}" — tam bu adı taşıyan yer sayısı: ${n}:`,
});

/** Over the places whose longer name begins with the text; `more`: the search holds more than it gave. */
const longerHead = (language: Language, more: boolean): string => pick(language, {
  de: `Mit längerem Namen, der so beginnt${more ? " (es gibt weitere; eingrenzen mit near oder kind)" : ""}:`, en: `With a longer name that begins so${more ? " (more exist; narrow with near or kind)" : ""}:`,
  ru: `С более длинным названием, которое так начинается${more ? " (есть и другие; уточните через near или kind)" : ""}:`, bg: `С по-дълго име, което започва така${more ? " (има и други; стеснете с near или kind)" : ""}:`,
  uk: `З довшою назвою, що так починається${more ? " (є й інші; уточніть через near або kind)" : ""}:`, ro: `Cu un nume mai lung care începe așa${more ? " (există și altele; restrângeți cu near sau kind)" : ""}:`,
  tr: `Böyle başlayan daha uzun adlar${more ? " (başkaları da var; near veya kind ile daraltın)" : ""}:`,
});

/** Today's find_place limit cap (MAX_RESULTS). */
const MAX_RESULTS = 10;

/** The API's place kinds in today's words (geo/distinguish.ts KIND_WORD, by the kind each maps from). */
export function KIND_WORD(): Readonly<Record<string, Readonly<Record<Language, string>>>> {
  return {
    municipality: { de: "Stadt/Gemeinde", en: "town", ru: `город/община`, bg: `град/община`, uk: `місто/громада`, ro: `oraș/comună`, tr: `şehir/belediye` },
    district: { de: "Kreis", en: "district", ru: `район`, bg: `окръг`, uk: `район`, ro: `district`, tr: `ilçe` },
    region: { de: "Verwaltungseinheit", en: "administrative area", ru: `административная единица`, bg: `административна единица`, uk: `адміністративна одиниця`, ro: `unitate administrativă`, tr: `idari birim` },
    station_area: { de: "Bahnhof", en: "station", ru: `вокзал`, bg: `гара`, uk: `вокзал`, ro: `gară`, tr: `istasyon` },
    stop: { de: "Haltestelle", en: "stop", ru: `остановка`, bg: `спирка`, uk: `зупинка`, ro: `stație`, tr: `durak` },
    motorway: { de: "Autobahn", en: "motorway", ru: `автомагистраль`, bg: `магистрала`, uk: `автомагістраль`, ro: `autostradă`, tr: `otoyol` },
    junction: { de: "Anschlussstelle", en: "junction", ru: `развязка`, bg: `пътен възел`, uk: `розв'язка`, ro: `nod rutier`, tr: `kavşak` },
    state: { de: "Bundesland", en: "state", ru: "федеральная земля", bg: "провинция", uk: "федеральна земля", ro: "land", tr: "eyalet" },
    locality: { de: "Ort", en: "place", ru: "населённый пункт", bg: "населено място", uk: "населений пункт", ro: "localitate", tr: "yerleşim" },
    postcode: { de: "Postleitzahl", en: "postcode", ru: "почтовый индекс", bg: "пощенски код", uk: "поштовий індекс", ro: "cod poștal", tr: "posta kodu" },
    island: { de: "Insel", en: "island", ru: `остров`, bg: `остров`, uk: `острів`, ro: `insulă`, tr: `ada` },
  };
}

/** The Länder by their AGS key (Statistisches Bundesamt; main packages/ingest/src/platform/ags.ts). */
export function LAENDER(): Readonly<Record<string, Readonly<Record<Language, string>>>> {
  return {
    "01": { de: "Schleswig-Holstein", en: "Schleswig-Holstein", ru: `Шлезвиг-Гольштейн`, bg: `Шлезвиг-Холщайн`, uk: `Шлезвіг-Гольштейн`, ro: `Schleswig-Holstein`, tr: `Schleswig-Holstein` }, "02": { de: "Hamburg", en: "Hamburg", ru: `Гамбург`, bg: `Хамбург`, uk: `Гамбург`, ro: `Hamburg`, tr: `Hamburg` },
    "03": { de: "Niedersachsen", en: "Lower Saxony", ru: `Нижняя Саксония`, bg: `Долна Саксония`, uk: `Нижня Саксонія`, ro: `Saxonia Inferioară`, tr: `Aşağı Saksonya` }, "04": { de: "Bremen", en: "Bremen", ru: `Бремен`, bg: `Бремен`, uk: `Бремен`, ro: `Bremen`, tr: `Bremen` },
    "05": { de: "Nordrhein-Westfalen", en: "North Rhine-Westphalia", ru: `Северный Рейн — Вестфалия`, bg: `Северен Рейн-Вестфалия`, uk: `Північний Рейн — Вестфалія`, ro: `Renania de Nord-Westfalia`, tr: `Kuzey Ren-Vestfalya` }, "06": { de: "Hessen", en: "Hesse", ru: `Гессен`, bg: `Хесен`, uk: `Гессен`, ro: `Hessa`, tr: `Hessen` },
    "07": { de: "Rheinland-Pfalz", en: "Rhineland-Palatinate", ru: `Рейнланд-Пфальц`, bg: `Рейнланд-Пфалц`, uk: `Рейнланд-Пфальц`, ro: `Renania-Palatinat`, tr: `Rheinland-Pfalz` }, "08": { de: "Baden-Württemberg", en: "Baden-Württemberg", ru: `Баден-Вюртемберг`, bg: `Баден-Вюртемберг`, uk: `Баден-Вюртемберг`, ro: `Baden-Württemberg`, tr: `Baden-Württemberg` },
    "09": { de: "Bayern", en: "Bavaria", ru: `Бавария`, bg: `Бавария`, uk: `Баварія`, ro: `Bavaria`, tr: `Bavyera` }, "10": { de: "Saarland", en: "Saarland", ru: `Саар`, bg: `Саарланд`, uk: `Саар`, ro: `Saarland`, tr: `Saarland` }, "11": { de: "Berlin", en: "Berlin", ru: `Берлин`, bg: `Берлин`, uk: `Берлін`, ro: `Berlin`, tr: `Berlin` },
    "12": { de: "Brandenburg", en: "Brandenburg", ru: `Бранденбург`, bg: `Бранденбург`, uk: `Бранденбург`, ro: `Brandenburg`, tr: `Brandenburg` }, "13": { de: "Mecklenburg-Vorpommern", en: "Mecklenburg-Western Pomerania", ru: `Мекленбург — Передняя Померания`, bg: `Мекленбург-Предна Померания`, uk: `Мекленбург — Передня Померанія`, ro: `Mecklenburg-Pomerania Inferioară`, tr: `Mecklenburg-Ön Pomeranya` },
    "14": { de: "Sachsen", en: "Saxony", ru: `Саксония`, bg: `Саксония`, uk: `Саксонія`, ro: `Saxonia`, tr: `Saksonya` }, "15": { de: "Sachsen-Anhalt", en: "Saxony-Anhalt", ru: `Саксония-Анхальт`, bg: `Саксония-Анхалт`, uk: `Саксонія-Ангальт`, ro: `Saxonia-Anhalt`, tr: `Saksonya-Anhalt` }, "16": { de: "Thüringen", en: "Thuringia", ru: `Тюрингия`, bg: `Тюрингия`, uk: `Тюрингія`, ro: `Turingia`, tr: `Thüringen` },
  };
}

export function PLACE_KIND(): Readonly<Record<string, string>> {
  return { city: "municipality", district: "district", admin: "region", station: "station_area", stop: "station_area", motorway: "motorway", junction: "junction" };
}

/**
 * The Kreis a place lies in, as the API's place search states it in German (PlaceItem.kreis): said as given in a
 * German answer; in an English one "kreisfreie Stadt" is "independent city", "Kreis X" is "district X", and a name
 * that says its kind itself ("Vogtlandkreis", "Region Hannover") is "district" and that name. None given, none said.
 */
export function kreisWord(kreis: string | null | undefined, language: Language): string | null {
  const k = kreis?.trim() ?? "";
  if (k === "") return null;
  if (language === "de") return k;
  const free = /^kreisfreie Stadt(?: (.+))?$/u.exec(k);
  const city = pick(language, { de: "kreisfreie Stadt", en: "independent city", ru: "город земельного подчинения", bg: "самостоятелен град", uk: "місто земельного підпорядкування", ro: "oraș independent", tr: "bağımsız şehir" });
  if (free !== null) return free[1] === undefined ? city : `${city} ${free[1]}`;
  const name = /^Kreis (.+)$/u.exec(k)?.[1] ?? k;
  return pick(language, { de: k, en: `district ${name}`, ru: `район ${name}`, bg: `окръг ${name}`, uk: `район ${name}`, ro: `districtul ${name}`, tr: `${name} ilçesi` });
}

/** Two rows of one name and kind this close are one place held twice (a GeoNames point beside the BKG Gemeinde). */
export const SAME_PLACE_M = 2_000;

function foldName(x: string): string {
  return x.normalize("NFC").toLocaleLowerCase("de").trim();
}

/** The names a row answers to: its own, its English one, and its own before a comma ("München, Landeshauptstadt"). */
function namesOf(p: T.PlaceItem): string[] {
  return [p.name, p.name.split(",")[0] ?? p.name, p.nameEn ?? ""].map(foldName).filter((n) => n !== "");
}

/** How much a row says of where it lies: its Land key and its Kreis. */
function adminContext(p: T.PlaceItem): number {
  return (p.districtCode == null ? 0 : 1) + (p.kreis === undefined || p.kreis.trim() === "" ? 0 : 1);
}

/**
 * The rows of a place search with a place held twice said once (round Q64 "Munich" twice, Q65 one Halle twice):
 * the same kind, a shared name, within SAME_PLACE_M. The first row's slot is kept, with the row that says more of
 * where it lies (its Land and Kreis), so the two Halle are told apart where either row can tell them.
 */
export function onePerPlace(rows: readonly T.PlaceItem[]): T.PlaceItem[] {
  const out: T.PlaceItem[] = [];
  for (const p of rows) {
    const names = namesOf(p);
    const i = out.findIndex((o) => o.kind === p.kind && namesOf(o).some((n) => names.includes(n))
      && haversineM(o.location.lat, o.location.lon, p.location.lat, p.location.lon) < SAME_PLACE_M);
    if (i < 0) out.push(p);
    else if (adminContext(p) > adminContext(out[i]!)) out[i] = { ...p, ...(out[i]!.distanceM === undefined ? {} : { distanceM: out[i]!.distanceM }) };
  }
  return out;
}

/** A row's Land, from the first two digits of its official key; null where the row has none. */
function landOf(p: T.PlaceItem, language: Language): string | null {
  const code = p.districtCode ?? null;
  return code !== null && /^\d{2,12}$/u.test(code) && !(p.kind === "region" && code.length === 2) ? LAENDER()[code.slice(0, 2)]?.[language] ?? null : null;
}

/** "Essen — Stadt/Gemeinde, Nordrhein-Westfalen, 306 km, 51.45560, 7.01160": kind, Land, distance, coordinate. */
function line(p: T.PlaceItem, language: Language, near: boolean, abroad = false): string {
  const land = landOf(p, language);
  const parts = [
    wordOf(KIND_WORD(), p.kind)?.[language] ?? null,
    land,
    kreisWord(p.kreis, language),
    abroad ? pick(language, { de: "wohl nicht in Deutschland", en: "probably not in Germany", ru: "вероятно, не в Германии", bg: "вероятно не е в Германия", uk: "імовірно, не в Німеччині", ro: "probabil nu în Germania", tr: "muhtemelen Almanya'da değil" }) : null,
    near && p.distanceM !== undefined ? `${(p.distanceM / 1000).toFixed(0)} km` : null,
    `${p.location.lat.toFixed(5)}, ${p.location.lon.toFixed(5)}`,
  ];
  // An English answer gives the English name beside the German one, which signs and local apps use.
  const name = language === "en" && p.nameEn !== undefined && p.nameEn.trim() !== "" && p.nameEn !== p.name ? `${p.name} (${p.nameEn.trim()})` : p.name;
  return `${name} — ${parts.filter((x) => x !== null && x !== "").join(", ")}`;
}

/**
 * The rows that by the API may stand outside Germany, with the reads that say so: coaches stop abroad too ("Paris (Bercy Seine)"), and
 * only such a stop is held without a Land. Which country it is, the API does not say.
 */
async function standAbroad(rows: readonly T.PlaceItem[], ctx: ToolContext): Promise<ReadonlyMap<T.PlaceItem, DataMeta>> {
  const unplaced = rows.filter((p) => (p.kind === "station_area" || p.kind === "stop") && (p.districtCode ?? null) === null && p.kreis === undefined);
  const reads = await Promise.all(unplaced.map((p) => optionalRead<T.LocationData>(ctx, "describeLocation", { at: atParam(p.location) })));
  return new Map(unplaced.flatMap((p, i) => (reads[i]?.data.mayLieOutsideGermany === true ? [[p, reads[i].meta] as const] : [])));
}

export const findPlace: Handler = async (args, ctx) => {
  const { language } = ctx;
  const c = COPY[language];
  const query = str(args["query"]) ?? "";
  const kindArg = str(args["kind"]);
  let at: string | undefined;
  let from: T.PlaceItem["location"] | undefined;
  let around = "";
  if (str(args["near"]) !== undefined || num(args["lat"]) !== undefined) {
    const pos = await position(args, ctx, "near");
    if (isResult(pos)) return pos;
    from = pos.at;
    at = atParam(from);
    around = aroundText(pos.label, pos.at);
  }
  const radiusKm = num(args["radius_km"]);
  const r = await byName<T.PlaceItem[]>(ctx.api, "listPlaces", { q: str(args["query"]), kind: kindArg === undefined ? undefined : PLACE_KIND()[kindArg], at, radius_m: radiusM(args["radius_km"]), limit: num(args["limit"]), ...asArguments({ radius_m: "radius_km", at: "near" }) });
  // The places the text names, as the API marks them. One of a merely similar name is none of them: with nothing else
  // held, what the resolver knows by that text (a landmark, an address, another country) is said, else which is meant.
  const named = r.data.filter(isNamed);
  if (named.length === 0) {
    const found = await lookUp(query, ctx);
    const distanceM = found.place === undefined || from === undefined ? undefined : haversineM(from.lat, from.lon, found.place.at.lat, found.place.at.lon);
    // A place known, but farther from `near` than asked, is not found there; nor is one of a similar name what was asked.
    const outside = distanceM !== undefined && radiusKm !== undefined && distanceM > radiusKm * 1000;
    if (found.place !== undefined && kindArg === undefined && !outside) {
      const { at: point, label, name, kind, code, poi } = taken(found);
      const what = poi === undefined ? [] : poiSaid(poi, true, language, new Date());
      return toolResult([c.one(query), `1. ${line({ id: "", name: label ?? name ?? query, kind: KIND_WORD()[kind ?? ""] === undefined ? "" : kind!, location: point, districtCode: code ?? null, sourceFamily: "", ...(distanceM === undefined ? {} : { distanceM }) }, language, true)}`, ...(what.length === 0 ? [] : [`   ${what.join("; ")}`])].join("\n"), [NO_META], language, {
        asOf: null, ...(poi === undefined ? {} : { structured: { found: 1, query, results: [{ ...(ownName(poi) === null ? { name: null, label } : { name: label ?? name ?? query }), kind: poi.kind, category: poi.category, lat: point.lat, lon: point.lon, ...poiData(poi) }] } }),
      });
    }
    if (found.place === undefined && found.why === "outside_germany") return unnamedAnswer(query, found, language)!;
    if (r.data.length > 0 && !outside) return whichOne(query, onePerPlace(r.data), [r.meta], language, "similar");
    // Today's server tells "this name is not in the index" from "no index is loaded" (placeGazetteerLoaded).
    const cov = await ctx.api.get<T.PlacesCoverageData>("getPlacesCoverage", {});
    return toolResult(cov.data.kinds.length === 0 ? c.empty : `${c.none(query)}${at === undefined || radiusKm === undefined ? "" : ` ${searchedLine(radiusKm, around, language)}`}`, [r.meta], language, { structured: { found: 0, query } });
  }
  // A place held twice is said once; with near, nearest first (round Q61 listed 1, 234, 49, 96, 105 km).
  const once = onePerPlace(named);
  const rows = at === undefined ? once : once.map((p, i) => ({ p, i })).sort((a, b) => (a.p.distanceM ?? Infinity) - (b.p.distanceM ?? Infinity) || a.i - b.i).map((x) => x.p);
  const n = rows.length;
  // A longer name that begins with the text ("Neustadt an der Weinstraße") is no place of that very name, and is what is often meant.
  const asked = `${normalizeName(query)} `;
  const longer = onePerPlace(r.data.filter((p) => !isNamed(p) && normalizeName(p.name).startsWith(asked)));
  // The API lists the places of the name first: with a similar one on the page, no further one of the name follows.
  const head = r.meta.page?.hasMore === true && named.length === r.data.length ? c.more(query, n, MAX_RESULTS) : longer.length > 0 ? thatVeryName(query, n, language) : n === 1 ? c.one(query) : c.head(query, n);
  const abroad = await standAbroad([...rows, ...longer], ctx);
  // The place index is reference data: its day, never the clock time of its load or of this read; no day known,
  // none said or sent (no _meta.asOf, asOfLocal or structured asOf, rather than the time of this read).
  const asOf = typeof r.meta.asOf === "string" ? r.meta.asOf : undefined;
  return toolResult([head, ...rows.map((p, i) => `${i + 1}. ${line(p, language, at !== undefined, abroad.has(p))}`),
    ...(longer.length === 0 ? [] : [longerHead(language, r.meta.page?.hasMore === true), ...longer.map((p) => `- ${line(p, language, at !== undefined, abroad.has(p))}`)])].join("\n"), [r.meta, ...abroad.values()], language, asOf === undefined ? { asOf: null } : { asOfLabel: asOfDayLabel(asOf, language) });
};
