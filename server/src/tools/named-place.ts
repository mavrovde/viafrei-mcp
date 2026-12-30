/**
 * What a place given in words names, for every tool that takes one: a town, a district, an address, a station or a
 * stop. The API's place resolver says it (resolvePlace), by the one rule it and the place search share: a place is
 * taken only when the text names it. A place whose name is merely similar is never the answer; it is offered as a
 * question. Nothing here lists names of places or countries.
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { ApiError, atParam, type Attribution, type DataMeta } from "../api/client.js";
import type * as T from "../api/types.js";
import { creditPlace, pick, toolError, toolResult, type Language } from "../presentation.js";
import { normalizeName } from "./address-words.js";
import type { Position, ToolContext } from "./context.js";
import { KIND_WORD, LAENDER } from "./find-place.js";
import { haversineM } from "./location.js";

/** A place the text names. */
export type Named = { readonly place: Position; readonly credits: readonly Attribution[] };
/** Why the text names none, with the places whose names are nearest it (never the answer). */
export type Unnamed = { readonly place: undefined; readonly why: string; readonly suggestions: readonly T.SuggestedPlace[]; readonly meta: DataMeta };

/** The envelope of a read said by its credits alone. */
export const NO_META: DataMeta = { requestId: "", generatedAt: "", language: "" };

/** The API's own reason for a text that names another country. */
const ABROAD = "outside_germany";

/** What the API says a text names; nothing is credited yet (taken). An API that answers 404 knows no such place. */
export async function lookUp(q: string, ctx: ToolContext): Promise<Named | Unnamed> {
  try {
    const { data, meta } = await ctx.api.get<T.ResolvedPlace>("resolvePlace", { q });
    if (data !== null) return { place: { at: data.location, label: data.label, name: data.name, code: data.districtCode, kind: data.kind }, credits: meta.attribution ?? [] };
    return { place: undefined, why: (meta["unresolved"] as string | null | undefined) ?? "not_found", suggestions: (meta["suggestions"] as T.SuggestedPlace[] | undefined) ?? [], meta };
  } catch (err) {
    if (err instanceof ApiError && err.kind === "not_found") return { place: undefined, why: "not_found", suggestions: [], meta: { requestId: "", generatedAt: new Date().toISOString(), language: ctx.language } };
    throw err;
  }
}

/** The place of a look-up, credited, for an answer that is given for it. */
export function taken(found: Named): Position {
  creditPlace(found.credits);
  return found.place;
}

/**
 * The answer to a text that names no place here but says something all the same: another country, or names to choose
 * between. Undefined where the API has nothing to offer; the tool then says it does not know the place.
 */
export function unnamedAnswer(q: string, found: Unnamed, language: Language): CallToolResult | undefined {
  if (found.why === ABROAD) return abroad(q, found.suggestions, language);
  return found.suggestions.length === 0 ? undefined : whichOne(q, found.suggestions, [found.meta], language, found.why === "ambiguous" ? "alike" : "similar");
}

/**
 * For a tool whose own search of another kind of thing (an address, a landmark) found nothing: whether the text names
 * another country. Undefined where it does not or the API does not say: the tool's own answer then stands.
 */
export async function abroadAnswer(q: string, ctx: ToolContext): Promise<CallToolResult | undefined> {
  const found = await lookUp(q, ctx).catch((err: unknown) => { if (err instanceof ApiError) return undefined; throw err; });
  return found !== undefined && found.place === undefined && found.why === ABROAD ? abroad(q, found.suggestions, ctx.language) : undefined;
}

/** How many names are offered. */
export const OFFERED = 3;

/** ViaFrei covers Germany, the country the text names, and a place in Germany of a similar name where the API gives one. */
function abroad(q: string, suggestions: readonly T.SuggestedPlace[], language: Language): CallToolResult {
  const country = countryIn(q, language);
  const there = country === undefined ? "" : ` (${country})`;
  const said = pick(language, {
    de: `ViaFrei deckt nur Deutschland ab. „${q}“ nennt einen anderen Staat${there}, dazu habe ich keine Daten.`,
    en: `ViaFrei covers Germany only. "${q}" names another country${there}, and I hold no data for it.`,
    ru: `ViaFrei охватывает только Германию. В «${q}» названа другая страна${there}, данных о ней у меня нет.`,
    bg: `ViaFrei обхваща само Германия. В „${q}“ е посочена друга държава${there}, за нея нямам данни.`,
    uk: `ViaFrei охоплює лише Німеччину. У «${q}» названо іншу країну${there}, даних про неї я не маю.`,
    ro: `ViaFrei acoperă numai Germania. „${q}” numește o altă țară${there}, pentru care nu am date.`,
    tr: `ViaFrei yalnızca Almanya'yı kapsar. "${q}" başka bir ülkeyi${there} adlandırıyor; orası için verim yok.`,
  });
  const names = suggestions.slice(0, OFFERED).map((p) => p.name).join("; ");
  if (names === "") return toolError(said, "not_found");
  const offer = pick(language, {
    de: `Ähnlich heißt in Deutschland: ${names}. Ist das gemeint?`,
    en: `Of a similar name in Germany: ${names}. Is that the one meant?`,
    ru: `Похожее название в Германии: ${names}. Имеется в виду это место?`,
    bg: `С подобно име в Германия: ${names}. Това ли се има предвид?`,
    uk: `Схожа назва в Німеччині: ${names}. Мається на увазі це місце?`,
    ro: `Cu un nume asemănător în Germania: ${names}. La acesta vă referiți?`,
    tr: `Almanya'da benzer adlı yer: ${names}. Kastedilen bu mu?`,
  });
  return toolError(`${said} ${offer}`, "not_found");
}

/** Why the names are offered: several places bear the asked name; the text names several places; none bears it and these are near it; or a place is named and these are its stations. */
export type Offer = "alike" | "several" | "similar" | "stations";

/**
 * The question back: at most three names, each with its kind and its point, credited by the read that gave them. Each
 * name is said as the API says it, so it can be asked again as it stands.
 */
export function whichOne(q: string, places: readonly T.SuggestedPlace[], metas: readonly DataMeta[], language: Language, why: Offer): CallToolResult {
  const shown = places.slice(0, OFFERED);
  const more = places.length - shown.length;
  const rest = more === 0 ? [] : [pick(language, { de: `… und ${more} weitere.`, en: `… and ${more} more.`, ru: `… и ещё ${more}.`, bg: `… и още ${more}.`, uk: `… і ще ${more}.`, ro: `… și încă ${more}.`, tr: `… ve ${more} tane daha.` })];
  return toolResult([question(q, language, why), ...shown.map((p, i) => `${i + 1}. ${offerLine(p, language)}`), ...rest].join("\n"), metas, language, {
    asOf: null,
    structured: {
      ...(why === "alike" || why === "several" ? { ambiguous: true } : { found: 0 }), query: q,
      candidates: shown.map((p) => ({ name: p.name, kind: p.kind, districtCode: p.districtCode ?? null, land: landOf(p, language), lat: p.location.lat, lon: p.location.lon })),
    },
  });
}

/** The question's first line. */
function question(q: string, language: Language, why: Offer): string {
  if (why === "alike") {
    return pick(language, {
      de: `„${q}“ heißen mehrere Orte, ich rate nicht. Welcher ist gemeint? Bitte mit dem genauen Namen aus dieser Liste erneut fragen oder mit lat und lon:`,
      en: `Several places are called "${q}", so I do not guess. Which one is meant? Please ask again with the exact name from this list, or with its lat and lon:`,
      ru: `Мест с названием «${q}» несколько, я не угадываю. Какое имеется в виду? Спросите снова, указав точное название из этого списка или lat и lon:`,
      bg: `Няколко места се казват „${q}“, затова не гадая. Кое се има предвид? Попитайте отново с точното име от този списък или с lat и lon:`,
      uk: `Місць із назвою «${q}» кілька, я не вгадую. Яке мається на увазі? Запитайте знову, вказавши точну назву з цього списку або lat і lon:`,
      ro: `Mai multe locuri se numesc „${q}”, așa că nu ghicesc. Care este cel dorit? Întrebați din nou cu numele exact din această listă sau cu lat și lon:`,
      tr: `"${q}" adını taşıyan birden fazla yer var, tahmin etmiyorum. Hangisi kastediliyor? Lütfen bu listedeki tam adla ya da lat ve lon ile yeniden sorun:`,
    });
  }
  if (why === "several") {
    return pick(language, {
      de: `„${q}“ nennt mehrere Orte, ich rate nicht. Welcher ist gemeint? Bitte mit diesem einen Ort und seinem Land erneut fragen oder mit lat und lon:`,
      en: `"${q}" names several places, so I do not guess. Which one is meant? Please ask again with that one place and its Land, or with its lat and lon:`,
      ru: `В «${q}» названо несколько мест, я не угадываю. Какое имеется в виду? Спросите снова, указав одно место и его землю (Land) или lat и lon:`,
      bg: `В „${q}“ са посочени няколко места, затова не гадая. Кое се има предвид? Попитайте отново само с него и неговата провинция (Land) или с lat и lon:`,
      uk: `У «${q}» названо кілька місць, я не вгадую. Яке мається на увазі? Запитайте ще раз, вказавши одне місце та його землю (Land) або lat і lon:`,
      ro: `„${q}” numește mai multe locuri, așa că nu ghicesc. Care este cel dorit? Întrebați din nou doar cu acel loc și landul (Land) său sau cu lat și lon:`,
      tr: `"${q}" birden fazla yer adı içeriyor, tahmin etmiyorum. Hangisi kastediliyor? Lütfen yalnızca o yer ve eyaleti (Land) ile ya da lat ve lon ile yeniden sorun:`,
    });
  }
  if (why === "stations") {
    return pick(language, {
      de: `„${q}“ nennt einen Ort, keinen einzelnen Bahnhof und keine einzelne Haltestelle, ich rate nicht. Was ist gemeint? Am nächsten an der Ortsmitte liegen:`,
      en: `"${q}" names a place, not one station or stop, so I do not guess. Which one is meant? Nearest to its centre are:`,
      ru: `«${q}» называет место, а не один вокзал или остановку, я не угадываю. Что имеется в виду? Ближе всего к центру:`,
      bg: `„${q}“ посочва място, а не една гара или спирка, затова не гадая. Коя се има предвид? Най-близо до центъра са:`,
      uk: `«${q}» називає місце, а не один вокзал чи зупинку, я не вгадую. Що мається на увазі? Найближче до центру:`,
      ro: `„${q}” numește un loc, nu o singură gară sau stație, așa că nu ghicesc. Care este cea dorită? Cel mai aproape de centru sunt:`,
      tr: `"${q}" tek bir istasyonu ya da durağı değil, bir yeri adlandırıyor; tahmin etmiyorum. Hangisi kastediliyor? Merkeze en yakın olanlar:`,
    });
  }
  return pick(language, {
    de: `„${q}“ kenne ich in Deutschland nicht. Ähnlich heißen die folgenden, ich rate nicht. Ist einer davon gemeint? Dann bitte mit dem genauen Namen erneut fragen oder mit lat und lon:`,
    en: `I know no "${q}" in Germany. These have a similar name, and I do not guess. Is one of them meant? Then please ask again with its exact name, or with its lat and lon:`,
    ru: `«${q}» в Германии мне неизвестно. Похожие названия ниже, я не угадываю. Имеется в виду одно из них? Тогда спросите снова, указав точное название или lat и lon:`,
    bg: `Не познавам „${q}“ в Германия. Следните имат подобно име, не гадая. Някое от тях ли се има предвид? Тогава попитайте отново с точното име или с lat и lon:`,
    uk: `«${q}» у Німеччині мені невідоме. Схожі назви нижче, я не вгадую. Мається на увазі одна з них? Тоді запитайте знову, вказавши точну назву або lat і lon:`,
    ro: `Nu cunosc „${q}” în Germania. Următoarele au un nume asemănător, nu ghicesc. Vă referiți la unul dintre ele? Atunci întrebați din nou cu numele exact sau cu lat și lon:`,
    tr: `Almanya'da "${q}" adlı bir yer bilmiyorum. Aşağıdakilerin adı benziyor, tahmin etmiyorum. Bunlardan biri mi kastediliyor? Öyleyse tam adıyla ya da lat ve lon ile yeniden sorun:`,
  });
}

/** The Land a place's key lies in, in the answer's language. */
function landOf(p: T.SuggestedPlace, language: Language): string | null {
  return LAENDER()[(p.districtCode ?? "").slice(0, 2)]?.[language] ?? null;
}

/** "Wienhausen — town, Lower Saxony, 52.58000, 10.18000"; the Land not twice where the name says it already. */
function offerLine(p: T.SuggestedPlace, language: Language): string {
  const land = landOf(p, language);
  const parts = [KIND_WORD()[p.kind]?.[language], land !== null && p.name.includes(land) ? null : land, `${p.location.lat.toFixed(5)}, ${p.location.lon.toFixed(5)}`];
  return `${p.name} — ${parts.filter((x): x is string => typeof x === "string").join(", ")}`;
}

/** A country's name as it is compared: the place names' fold, no article, ae, oe and ue read as umlauts, the Turkish dotless i as i. */
function countryFold(name: string): string {
  return normalizeName(name).replaceAll("ı", "i").replace(/^(?:the|die|der|den|dem|das) /u, "").replace(/([aou])e/gu, "$1");
}

/** The parts of a text a country may be said in: what stands apart (behind a comma, in brackets), then its last words, the most first. */
function countryParts(q: string): string[] {
  const words = q.split(/\s+/u);
  return [...q.split(/[,()]/u).slice(1).reverse(), ...words.map((_, i) => words.slice(i).join(" "))].map((p) => p.trim()).filter((p) => p !== "");
}

/**
 * The country a text names, said in the answer's language: by its name in any of the server's languages or by its
 * two-letter code, from the runtime's own register of regions (CLDR), the one the API reads too. Undefined where it is
 * written as the register does not hold it ("USA"); the text itself, which the answer quotes, then says it.
 */
export function countryIn(q: string, language: Language): string | undefined {
  const names = (l: string): Intl.DisplayNames => new Intl.DisplayNames([l], { type: "region", fallback: "none" });
  const letters = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
  const codes = letters.flatMap((a) => letters.map((b) => a + b));
  const byName = new Map<string, string>();
  for (const l of ["de", "en", "ru", "bg", "uk", "ro", "tr"]) {
    const said = names(l);
    for (const code of codes) {
      const name = said.of(code);
      if (name !== undefined && !byName.has(countryFold(name))) byName.set(countryFold(name), code);
    }
  }
  for (const part of countryParts(q)) {
    const written = part.replaceAll(".", "");
    const code = byName.get(countryFold(part)) ?? (/^[A-Z]{2}$/u.test(written) ? new Intl.Locale(`und-${written}`).region : undefined);
    const name = code === undefined ? undefined : names(language).of(code);
    // By the name, not the code: the register holds Germany under a former code of its own too.
    if (name !== undefined && name !== names(language).of("DE")) return name;
  }
  return undefined;
}

/** A station a text names; or none, with the answer to give where the text says something all the same. */
export type NamedStation = { readonly station: T.Station | undefined; readonly meta: DataMeta; readonly refusal?: CallToolResult };

/** A station's name as it is compared, "Hauptbahnhof" and "Hbf" as one word, as the station search reads them. */
const stationFold = (name: string): string => normalizeName(name).replace(/\bhauptbahnhof\b/gu, "hbf");

const offered = (s: T.Station): T.SuggestedPlace => ({ name: s.name, kind: "stop", location: s.location, districtCode: s.districtCode ?? null });

/** The kinds of place that hold stations and are none. */
const holdsStations = (kind: string | undefined): boolean => ["municipality", "district", "locality", "state", "region", "island"].includes(kind ?? "");

/**
 * The station or stop a text names. The place resolver gives no station id and no EVA number, so the station search
 * gives the row. It lists every station whose name holds the text, so its row counts only where it bears the very name
 * asked, or stands where the resolver says the station named stands ("Munich Central", "Berlin, Alexanderplatz").
 */
export async function stationNamed(q: string, ctx: ToolContext, railway: boolean): Promise<NamedStation> {
  // The metres a station's halls and forecourts reach, and how far from a town's centre its stations are offered.
  const atStationM = 1_000, inTownM = 5_000;
  const only = railway ? { railway: "true" } : {};
  const { data, meta } = await ctx.api.get<T.Station[]>("listStations", { q, limit: 1, ...only });
  const row = data[0];
  if (row !== undefined && stationFold(row.name) === stationFold(q)) return { station: row, meta };
  const found = await lookUp(q, ctx);
  if (found.place === undefined) {
    // What the station search held is only similar: offered where the resolver has nothing nearer.
    const refusal = unnamedAnswer(q, found, ctx.language) ?? (row === undefined ? undefined : whichOne(q, [offered(row)], [meta], ctx.language, "similar"));
    return { station: undefined, meta, ...(refusal === undefined ? {} : { refusal }) };
  }
  const { at, kind, name } = found.place;
  if (holdsStations(kind)) {
    const there = await ctx.api.get<T.Station[]>("listStations", { at: atParam(at), radius_m: inTownM, limit: OFFERED, ...only });
    return { station: undefined, meta: there.meta, ...(there.data.length === 0 ? {} : { refusal: whichOne(q, there.data.map(offered), [there.meta], ctx.language, "stations") }) };
  }
  if (row !== undefined && haversineM(row.location.lat, row.location.lon, at.lat, at.lon) <= atStationM) return { station: row, meta };
  const beside = await ctx.api.get<T.Station[]>("listStations", { q: name ?? q, at: atParam(at), radius_m: atStationM, limit: 1, ...only });
  return { station: beside.data[0], meta: beside.meta };
}
