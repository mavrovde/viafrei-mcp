/**
 * A region asked in words, as the old platform resolved it: a Land by its name first (LANDS), else a Kreis by its
 * name (listPlaces, kind district; its keyed row, the Kreis words "Landkreis", "Kreis", "LK" or "Stadt" read off when
 * the name as typed is none, and a kreisfreie Stadt told from the Landkreis of its name by them), else the Kreis a
 * town lies in (resolvePlace, by the town's own name only; the answer says which town). A point is placed in the
 * Kreis describeLocation names. Every rule is national: no name is special-cased.
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { DataMeta } from "../api/client.js";
import type * as T from "../api/types.js";
import { LANGUAGES, pick, toolError, type Language, type Words } from "../presentation.js";
import { atParam, num, str, type Args, type ToolContext } from "./context.js";
import { kreisWord } from "./find-place.js";
import { haversineM } from "./location.js";
import { byName, lookUp, NO_META, unnamedAnswer } from "./named-place.js";

export type Region = {
  /** The official key: two digits a Land, five a Kreis; undefined when nothing was found. */
  readonly code: string | undefined;
  /** The region's own name, as the answer heads it. */
  readonly label: string | undefined;
  /** The town asked, when the region is the Kreis it lies in. */
  readonly town?: string;
  /** Whether the region came from a point rather than a name. */
  readonly fromPoint: boolean;
  /** From a point: metres from it to the region's own point (today's "Mittelpunkt … entfernt"). */
  readonly distanceM?: number;
  /** The answer to a text that names no region but another country, or places to choose between. */
  readonly refusal?: CallToolResult;
  /** The reads whose credit the answer carries (the place search, the point's location). */
  readonly metas: DataMeta[];
};

const fold = (s: string): string => s.normalize("NFC").toLocaleLowerCase("de").replace(/\s+/gu, " ").trim();
/** The same, whichever dash a Land's name is written with, and whether blanks stand around it. */
const foldLand = (s: string): string => fold(s.replace(/\s*[-\u2010-\u2015]\s*/gu, "-"));

/**
 * The 16 Länder: the official two-digit key, the German name and the English one, as today's server holds
 * them (its region map, Destatis), and `town` for the three that carry a town's name because they are one (the place
 * search does not say so of a place). Fixed by the constitution, not data that ages, and the API's gazetteer
 * does not hold the Länder as places (getPlacesCoverage lists only the Länder its places carry). Built per call,
 * never held at module level, so Stryker mutates it per test rather than statically against the whole suite.
 */
export function LANDS(): readonly ({ readonly code: string; readonly town?: true } & Words)[] {
  return [
    { code: "01", de: "Schleswig-Holstein", en: "Schleswig-Holstein", ru: `Шлезвиг-Гольштейн`, bg: `Шлезвиг-Холщайн`, uk: `Шлезвіг-Гольштейн`, ro: `Schleswig-Holstein`, tr: `Schleswig-Holstein` }, { code: "02", town: true, de: "Hamburg", en: "Hamburg", ru: `Гамбург`, bg: `Хамбург`, uk: `Гамбург`, ro: `Hamburg`, tr: `Hamburg` },
    { code: "03", de: "Niedersachsen", en: "Lower Saxony", ru: `Нижняя Саксония`, bg: `Долна Саксония`, uk: `Нижня Саксонія`, ro: `Saxonia Inferioară`, tr: `Aşağı Saksonya` }, { code: "04", town: true, de: "Bremen", en: "Bremen", ru: `Бремен`, bg: `Бремен`, uk: `Бремен`, ro: `Bremen`, tr: `Bremen` },
    { code: "05", de: "Nordrhein-Westfalen", en: "North Rhine-Westphalia", ru: `Северный Рейн — Вестфалия`, bg: `Северен Рейн-Вестфалия`, uk: `Північний Рейн — Вестфалія`, ro: `Renania de Nord-Westfalia`, tr: `Kuzey Ren-Vestfalya` }, { code: "06", de: "Hessen", en: "Hesse", ru: `Гессен`, bg: `Хесен`, uk: `Гессен`, ro: `Hessa`, tr: `Hessen` },
    { code: "07", de: "Rheinland-Pfalz", en: "Rhineland-Palatinate", ru: `Рейнланд-Пфальц`, bg: `Рейнланд-Пфалц`, uk: `Рейнланд-Пфальц`, ro: `Renania-Palatinat`, tr: `Rheinland-Pfalz` }, { code: "08", de: "Baden-Württemberg", en: "Baden-Württemberg", ru: `Баден-Вюртемберг`, bg: `Баден-Вюртемберг`, uk: `Баден-Вюртемберг`, ro: `Baden-Württemberg`, tr: `Baden-Württemberg` },
    { code: "09", de: "Bayern", en: "Bavaria", ru: `Бавария`, bg: `Бавария`, uk: `Баварія`, ro: `Bavaria`, tr: `Bavyera` }, { code: "10", de: "Saarland", en: "Saarland", ru: `Саар`, bg: `Саарланд`, uk: `Саар`, ro: `Saarland`, tr: `Saarland` }, { code: "11", town: true, de: "Berlin", en: "Berlin", ru: `Берлин`, bg: `Берлин`, uk: `Берлін`, ro: `Berlin`, tr: `Berlin` },
    { code: "12", de: "Brandenburg", en: "Brandenburg", ru: `Бранденбург`, bg: `Бранденбург`, uk: `Бранденбург`, ro: `Brandenburg`, tr: `Brandenburg` }, { code: "13", de: "Mecklenburg-Vorpommern", en: "Mecklenburg-Western Pomerania", ru: `Мекленбург — Передняя Померания`, bg: `Мекленбург-Предна Померания`, uk: `Мекленбург — Передня Померанія`, ro: `Mecklenburg-Pomerania Inferioară`, tr: `Mecklenburg-Ön Pomeranya` },
    { code: "14", de: "Sachsen", en: "Saxony", ru: `Саксония`, bg: `Саксония`, uk: `Саксонія`, ro: `Saxonia`, tr: `Saksonya` }, { code: "15", de: "Sachsen-Anhalt", en: "Saxony-Anhalt", ru: `Саксония-Анхальт`, bg: `Саксония-Анхалт`, uk: `Саксонія-Ангальт`, ro: `Saxonia-Anhalt`, tr: `Saksonya-Anhalt` }, { code: "16", de: "Thüringen", en: "Thuringia", ru: `Тюрингия`, bg: `Тюрингия`, uk: `Тюрингія`, ro: `Turingia`, tr: `Thüringen` },
  ];
}

/** The Land a place found by the search is: by its official key of two digits, else, as a Land without one, by its name. */
export function landOfPlace(pos: { readonly kind?: string; readonly code?: string | null | undefined; readonly name?: string }, language: Language): ReturnType<typeof landOf> {
  if (pos.kind !== "state") return undefined;
  const land = LANDS().find((l) => l.code === pos.code);
  return land === undefined ? landOf(pos.name ?? "", language) : { code: land.code, name: land[language], town: land.town === true };
}

/** The Land a name is, in any of the languages, named in the answer's language, and whether it is a town; undefined when it names none. */
export function landOf(name: string, language: Language): { code: string; name: string; town: boolean } | undefined {
  const asked = foldLand(name);
  const land = LANDS().find((l) => LANGUAGES.some((x) => foldLand(l[x]) === asked));
  return land === undefined ? undefined : { code: land.code, name: land[language], town: land.town === true };
}

/**
 * The words a Kreis is asked with that its own name does not carry, as the old platform read them (its kreisWordOf
 * and KREIS_PREFIX): "Landkreis Fulda", "Kreis Fulda", "LK Fulda", "München, Landkreis" ask for the Landkreis;
 * "Stadt München", "kreisfreie Stadt Rostock", "Stadtkreis Heilbronn" for the city. Read only after the name as
 * typed matched no Kreis, so a Kreis whose own name holds such a word keeps its name.
 */
export function kreisWordOf(name: string): { base: string; want: "landkreis" | "stadt" } | undefined {
  const n = name.normalize("NFC").replace(/\s+/gu, " ").trim();
  const front = /^(landkreis|kreis|lkr\.?|lk|kreisfreie stadt|stadtkreis|stadt)\s+(.+)$/iu.exec(n);
  if (front !== null) return { base: front[2]!, want: /^(landkreis|kreis|lkr\.?|lk)$/iu.test(front[1]!) ? "landkreis" : "stadt" };
  const back = /^(.+?),?\s+(landkreis|kreis)$/iu.exec(n);
  return back === null ? undefined : { base: back[1]!, want: "landkreis" };
}

/** The Kreis a name is, by the name as typed, else by its name without the Kreis words; undefined when none is. */
async function kreisOf(region: string, ctx: ToolContext): Promise<Region | undefined> {
  const typed = await kreiseNamed(region, ctx);
  const only = typed.rows[0];
  if (only !== undefined && typed.rows.length === 1) return { code: only.districtCode!, label: only.name, fromPoint: false, metas: [typed.meta] };
  const word = kreisWordOf(region);
  const asked = typed.rows.length > 1 || word === undefined ? { ...typed, base: region } : { ...(await kreiseNamed(word.base, ctx)), base: word.base };
  const first = asked.rows[0];
  if (first === undefined) return undefined;
  if (asked.rows.length === 1) return { code: first.districtCode!, label: first.name, fromPoint: false, metas: [asked.meta] };
  return cityOrLandkreis(asked.base, asked.rows, word?.want ?? "stadt", asked.meta, ctx);
}

/**
 * The Kreise whose own name is `name`, one row a key, with the read that found them. Ten rows are read, not one:
 * the gazetteer holds a Kreis twice, its BKG row with the key and a GeoNames copy with none ("Landkreis Fulda",
 * "Rhein-Sieg-Kreis", "Region Hannover"), and the keyless copy can rank first; read alone, it refused the Kreis
 * (prod 2026-11-30, viafrei-mcp 2.10.4).
 */
async function kreiseNamed(name: string, ctx: ToolContext): Promise<{ rows: T.PlaceItem[]; meta: DataMeta }> {
  const r = await byName<T.PlaceItem[]>(ctx.api, "listPlaces", { q: name, kind: "district", limit: 10 });
  const byCode = new Map<string, T.PlaceItem>();
  for (const p of r.data) if (p.districtCode != null && fold(p.name) === fold(name) && !byCode.has(p.districtCode)) byCode.set(p.districtCode, p);
  return { rows: [...byCode.values()], meta: r.meta };
}

/**
 * A kreisfreie Stadt and the Landkreis of its name (München, Rostock, Heilbronn): the word asked decides, a bare
 * name is the city (the old platform's rule, 1.8.4). The city is the Kreis the town of that name is a kreisfreie
 * Stadt of; with none to tell, the first Kreis as the search ranks it. The label says which of the two it is.
 */
async function cityOrLandkreis(base: string, rows: readonly T.PlaceItem[], want: "landkreis" | "stadt", meta: DataMeta, ctx: ToolContext): Promise<Region> {
  const towns = await byName<T.PlaceItem[]>(ctx.api, "listPlaces", { q: base, kind: "municipality", limit: 10 });
  const cities = new Set(towns.data.filter((p) => p.kreis?.trim() === "kreisfreie Stadt" && p.districtCode != null && fold(p.name) === fold(base)).map((p) => p.districtCode!.slice(0, 5)));
  const city = rows.find((p) => cities.has(p.districtCode!));
  const landkreis = rows.find((p) => !cities.has(p.districtCode!));
  const metas = [meta, towns.meta];
  if (city === undefined || landkreis === undefined) return { code: rows[0]!.districtCode!, label: rows[0]!.name, fromPoint: false, metas };
  const k = want === "stadt" ? city : landkreis;
  const word = want === "stadt"
    ? kreisWord("kreisfreie Stadt", ctx.language)!
    : pick(ctx.language, { de: "Landkreis", en: "district", ru: "район", bg: "окръг", uk: "район", ro: "district", tr: "ilçe" });
  return { code: k.districtCode!, label: `${k.name} (${word})`, fromPoint: false, metas };
}

/** The answer for a place that is known, while no official region key is held for it. */
function keyless(region: string, language: Language): CallToolResult {
  return toolError(pick(language, {
    de: `„${region}“ kenne ich, aber dazu ist kein amtlicher Regionalschlüssel hinterlegt, und die Daten sind nach diesem Schlüssel erfasst. Bitte den Kreis oder das Bundesland nennen.`,
    en: `I know "${region}", but I hold no official region key for it, and the data is filed by that key. Please name the Kreis or the Land.`,
    ru: `«${region}» мне известно, но официального ключа региона для него нет, а данные ведутся по этому ключу. Назовите, пожалуйста, район (Kreis) или землю (Land).`,
    bg: `Познавам „${region}“, но нямам официален регионален ключ за него, а данните се водят по този ключ. Моля, посочете окръга (Kreis) или провинцията (Land).`,
    uk: `«${region}» мені відоме, але офіційного ключа регіону для нього немає, а дані ведуться за цим ключем. Назвіть, будь ласка, район (Kreis) або землю (Land).`,
    ro: `Cunosc „${region}”, dar nu am o cheie regională oficială pentru el, iar datele sunt înregistrate după această cheie. Vă rugăm să numiți districtul (Kreis) sau landul (Land).`,
    tr: `"${region}" yerini biliyorum, ancak onun için resmî bir bölge anahtarı yok ve veriler bu anahtara göre tutuluyor. Lütfen ilçeyi (Kreis) ya da eyaleti (Land) belirtin.`,
  }), "not_found", "region");
}

export async function regionOf(args: Args, ctx: ToolContext): Promise<Region> {
  const region = str(args["region"]);
  if (region !== undefined && /^[0-9]{2,12}$/u.test(region)) return { code: region, label: region, fromPoint: false, metas: [] };
  if (region !== undefined) {
    const land = landOf(region, ctx.language);
    if (land !== undefined) return { code: land.code, label: land.name, fromPoint: false, metas: [] };
    const kreis = await kreisOf(region, ctx);
    if (kreis !== undefined) return kreis;
    // The town (or station, or landmark) the text names, as the API says; its Kreis by the town's key, else by its point.
    const found = await lookUp(region, ctx);
    if (found.place === undefined) {
      const refusal = unnamedAnswer(region, found, ctx.language);
      return { code: undefined, label: undefined, fromPoint: false, metas: [found.meta], ...(refusal === undefined ? {} : { refusal }) };
    }
    const { at, kind } = found.place;
    // A place that is known, but whose region carries no official key in the data: said so, never "I do not know it".
    const keyed = (r: Region): Region => (r.code === undefined ? { ...r, refusal: keyless(region, ctx.language) } : r);
    const name = found.place.name ?? region;
    const credits = { ...NO_META, attribution: found.credits };
    const own = found.place.code ?? undefined;
    if (own !== undefined) {
      // The town's Kreis by its own name, when the gazetteer holds it; the town's name otherwise.
      const kreise = await byName<T.PlaceItem[]>(ctx.api, "listPlaces", { q: name, kind: "district", limit: 5 });
      return { code: own, label: kreise.data.find((p) => p.districtCode === own.slice(0, 5))?.name ?? name, town: name, fromPoint: false, metas: [credits] };
    }
    if (kind === "region") {
      // An administrative region is no point in one Kreis: its own key, which the resolver does not give, by its very name.
      const regions = await byName<T.PlaceItem[]>(ctx.api, "listPlaces", { q: region, kind: "region", limit: 5 });
      const row = regions.data.find((p) => p.match === "exact" && p.districtCode != null);
      return keyed({ code: row?.districtCode ?? undefined, label: row?.name, fromPoint: false, metas: [regions.meta] });
    }
    const there = await ctx.api.get<T.LocationData>("describeLocation", { at: atParam(at) });
    if (kind === "state") return keyed({ code: there.data.state?.code ?? undefined, label: there.data.state?.name ?? undefined, fromPoint: false, metas: [credits, there.meta] });
    return keyed({ code: there.data.district?.code ?? undefined, label: there.data.district?.name ?? undefined, town: name, fromPoint: false, metas: [credits, there.meta] });
  }
  const lat = num(args["lat"]);
  const lon = num(args["lon"]);
  if (lat === undefined || lon === undefined) return { code: undefined, label: undefined, fromPoint: false, metas: [] };
  const r = await ctx.api.get<T.LocationData>("describeLocation", { at: atParam({ lat, lon }) });
  const named = r.data.district ?? r.data.state;
  return {
    code: named?.code ?? undefined, label: named?.name ?? undefined, fromPoint: true, metas: [r.meta],
    ...(named === null ? {} : { distanceM: Math.round(haversineM(lat, lon, named.location.lat, named.location.lon)) }),
  };
}
