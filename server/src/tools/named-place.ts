/**
 * What a place given in words names, for every tool that takes one: a town, a district, an address, a station or a
 * stop. The API's place resolver says it (resolvePlace), by the one rule it and the place search share: a place is
 * taken only when the text names it. A place whose name is merely similar is never the answer; it is offered as a
 * question. Nothing here lists names of places or countries.
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { ApiError, atParam, saysUnknown, type ApiClient, type Attribution, type DataMeta, type Envelope, type LatLon, type Params } from "../api/client.js";
import type { OperationId } from "../api/operations.js";
import type * as T from "../api/types.js";
import { creditPlace, pick, toolError, toolResult, type Language } from "../presentation.js";
import { normalizeName } from "./address-words.js";
import { optionalRead, type Position, type ToolContext } from "./context.js";
import { KIND_WORD, kreisWord, LAENDER } from "./find-place.js";
import { haversineM } from "./location.js";
import { poiData, poiSaid } from "./place-facts.js";
import { ownName, placeName, stopName, type Naming } from "./place-name.js";
import { displayNames } from "../formatters.js";

/** Whether a row of the place search is one the text names: an API before 2.37.0 does not say; a word not known here is no yes. */
export const isNamed = (p: Pick<T.PlaceItem, "match">): boolean => p.match === undefined || p.match === "exact";

/** A place the text names. */
export type Named = { readonly place: Position; readonly credits: readonly Attribution[] };
/** Why the text names none, with the places whose names are nearest it (never the answer). */
export type Unnamed = { readonly place: undefined; readonly why: string; readonly suggestions: readonly T.SuggestedPlace[]; readonly meta: DataMeta };

/** The envelope of a read said by its credits alone: it has no time, and an answer takes none from it (toolResult). */
export const NO_META: DataMeta = { requestId: "", generatedAt: "", language: "" };

/** The API's own reason for a text that names another country. */
const ABROAD = "outside_germany";

/**
 * A read that looks a name up (resolvePlace, listPlaces, listStations). It answers an unknown name with 200 and no row;
 * a "not found" is no answer to it. That is an outage, never "I do not know Köln".
 */
export async function byName<D>(api: ApiClient, op: OperationId, params: Params): Promise<Envelope<D>> {
  const answer = await api.get<D>(op, params).catch((err: unknown) => {
    if (saysUnknown(err)) throw new ApiError("unavailable", err.message, err.status, err.problem);
    throw err;
  });
  // A town or a district without a name is none a text can name.
  return op === "listPlaces" && Array.isArray(answer.data) ? { ...answer, data: (answer.data as T.PlaceItem[]).filter((p) => ownName(p) !== null) as D } : answer;
}

type LookUpContext = Pick<ToolContext, "api" | "language">;
/** The look-ups of one tool call, each text asked once however many of the tool's steps ask it. */
const asked = new WeakMap<LookUpContext, Map<string, Promise<Named | Unnamed>>>();

/** A road's number as people write it: "A3", "a 3", "B27", "BAB 3", "Autobahn 3", "L1025", "K 12", "St 204", "S296" (S1 is a train's line). */
function ROAD(): string {
  return "(?:(?:[ab]\\s?|(?:bab|autobahn|motorway|bundesstraße)\\s?a?\\s?)\\d{1,3}|(?:[lk]|st)\\s?\\d{2,4}|s\\s?\\d{3,4})";
}

/** Whether a text names a road and nothing else. */
export function isRoadAlone(q: string): boolean {
  return new RegExp(`^${ROAD()}$`, "iu").test(q.trim());
}

/**
 * The town of a text that says a road and, by a small word, where along it ("A3 near Frankfurt", "A1 bei Köln", "A3
 * Frankfurt yakınında"), in the server's languages: the road is no part of the town's name. Undefined for every other
 * text: without a small word the number may be a part of the name ("B 4 Mannheim", a block of houses).
 */
export function besideRoad(q: string): string | undefined {
  const text = q.trim().replace(/\s+/gu, " ");
  const near = "bei|nahe|nähe|in der nähe von|in der nähe|im raum|rund um|um|in|near|close to|next to|around|at|by|около|возле|у|под|рядом с|недалеко от|вблизи|в районе|до|край|при|близо до|в района на|в|біля|поблизу|коло|неподалік від|недалеко від|поруч з|lângă|aproape de|în apropiere de|în apropierea|la|în";
  const found = new RegExp(`^${ROAD()},? (?<word>${near}) (?<town>\\p{L}.*)$`, "iu").exec(text)?.groups;
  const beside = found?.["town"];
  // "B 4 in Mannheim" and "L 15 in Mannheim" are blocks of houses as well as roads: so few digits and "in" do not say which.
  if (beside !== undefined) return /^(?:[ab]\s?\d|[lk]\s?\d{1,2}),? /iu.test(text) && ["in", "в", "în"].includes(found?.["word"]?.toLowerCase() ?? "") ? undefined : beside;
  // Turkish says it after the town, with the case behind an apostrophe ("Frankfurt'un yakınında").
  const after = "yakınında|yakınlarında|yakını|civarında|çevresinde";
  const turkish = new RegExp(`^(?:${ROAD()},? (?<behind>\\p{L}.*?) (?:${after})|(?<before>\\p{L}.*?) (?:${after}),? ${ROAD()})$`, "iu").exec(text)?.groups;
  return (turkish?.["behind"] ?? turkish?.["before"])?.replace(/['’]\p{L}+$/u, "");
}

/** What the API says a text names; nothing is credited yet (taken). An API that holds no places to look in is an outage. */
export function lookUp(q: string, ctx: LookUpContext): Promise<Named | Unnamed> {
  const held = asked.get(ctx) ?? new Map<string, Promise<Named | Unnamed>>();
  asked.set(ctx, held);
  const found = held.get(q) ?? resolved(besideRoad(q) ?? q, ctx);
  held.set(q, found);
  return found;
}

async function resolved(q: string, { api, language }: LookUpContext): Promise<Named | Unnamed> {
  const { data, meta } = await byName<T.ResolvedPlace>(api, "resolvePlace", { q });
  if (data !== null) return { place: { at: data.location, label: ownName({ name: data.label }) ?? called(data, language), ...(ownName(data) === null ? {} : { name: data.name! }), code: data.districtCode, kind: data.kind, ...(data.poi == null ? {} : { poi: { ...data.poi, name: ownName(data) } }) }, credits: meta.attribution ?? [] };
  const why = (meta["unresolved"] as string | null | undefined) ?? "not_found";
  if (why === "gazetteer_empty") throw new ApiError("unavailable", "resolvePlace: the API holds no places to look a name up in (gazetteer_empty)");
  return { place: undefined, why, suggestions: (meta["suggestions"] as T.SuggestedPlace[] | undefined) ?? [], meta };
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
  const names = suggestions.flatMap((p) => ownName(p) ?? []).slice(0, OFFERED).join("; ");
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

/** Why the names are offered: several places bear the asked name, or several stops do; the text names several places; none bears it and these are near it; a place is named and these are its stations; the town named has none and these stand outside it; or whether it has one is not known. */
export type Offer = "alike" | { readonly nearest: string } | "stops" | "several" | "similar" | "stations" | "unsure" | { readonly outside: string };

/** A name offered: a place, or a station with the ids a tool takes it by (stop_id, eva_no); its Kreis where a read said it. */
export type Offered = T.SuggestedPlace & { readonly kreis?: string | null; readonly stopId?: string | null; readonly evaNo?: string | null };

/**
 * The question back: at most three names, each with its kind and its point, credited by the read that gave them. Each
 * name is said as the API says it, so it can be asked again as it stands. `unread`: more of them than were read.
 */
export function whichOne(q: string, places: readonly Offered[], metas: readonly DataMeta[], language: Language, why: Offer, unread = false): CallToolResult {
  const shown = places.slice(0, OFFERED);
  const more = places.length - shown.length;
  const rest = unread ? [pick(language, { de: "… und weitere.", en: "… and more.", ru: "… и другие.", bg: "… и други.", uk: "… та інші.", ro: "… și altele.", tr: "… ve başkaları." })] : more === 0 ? [] : [pick(language, { de: `… und ${more} weitere.`, en: `… and ${more} more.`, ru: `… и ещё ${more}.`, bg: `… и още ${more}.`, uk: `… і ще ${more}.`, ro: `… și încă ${more}.`, tr: `… ve ${more} tane daha.` })];
  return toolResult([question(q, language, why), ...shown.map((p, i) => `${i + 1}. ${offerLine(p, language)}`), ...rest].join("\n"), metas, language, {
    asOf: null,
    structured: {
      ...(why === "alike" || why === "stops" || why === "several" || why === "unsure" ? { ambiguous: true } : { found: 0 }), query: q,
      candidates: shown.map((p) => ({
        ...offerName(p, language), kind: p.kind, districtCode: p.districtCode ?? null, kreis: p.kreis ?? null, land: landOf(p, language), lat: p.location.lat, lon: p.location.lon,
        ...(p.stopId == null ? {} : { stopId: p.stopId }), ...(p.evaNo == null ? {} : { evaNo: p.evaNo }), ...(p.poi == null ? {} : { category: p.poi.category, osmKind: p.poi.kind, ...poiData(p.poi) }),
      })),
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
  if (why === "stops") {
    return pick(language, {
      de: `„${q}“ heißen mehrere Haltestellen, ich rate nicht. Welche ist gemeint? Bitte mit dem Ort davor erneut fragen („Ort, ${q}“):`,
      en: `Several stops are called "${q}", so I do not guess. Which one is meant? Please ask again with its town in front ("Town, ${q}"):`,
      ru: `Остановок с названием «${q}» несколько, я не угадываю. Какая имеется в виду? Спросите снова, указав перед названием населённый пункт («Город, ${q}»):`,
      bg: `Няколко спирки се казват „${q}“, затова не гадая. Коя се има предвид? Попитайте отново с населеното място отпред („Град, ${q}“):`,
      uk: `Зупинок із назвою «${q}» кілька, я не вгадую. Яка мається на увазі? Запитайте знову, вказавши перед назвою населений пункт («Місто, ${q}»):`,
      ro: `Mai multe stații se numesc „${q}”, așa că nu ghicesc. Care este cea dorită? Întrebați din nou cu localitatea în față („Localitate, ${q}”):`,
      tr: `"${q}" adını taşıyan birden fazla durak var, tahmin etmiyorum. Hangisi kastediliyor? Lütfen başına yerleşim yerini ekleyerek yeniden sorun ("Şehir, ${q}"):`,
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
  if (why === "unsure") {
    return pick(language, {
      de: `Welche Haltestelle mit „${q}“ gemeint ist, ist nicht eindeutig, ich rate nicht. Infrage kommen die folgenden. Bitte mit dem genauen Namen erneut fragen:`,
      en: `It is not clear which stop is meant by "${q}", so I do not guess. It may be one of these. Please ask again with its exact name:`,
      ru: `Неясно, какая остановка имеется в виду под «${q}», я не угадываю. Возможно, одна из следующих. Спросите снова, указав точное название:`,
      bg: `Не е ясно коя спирка се има предвид с „${q}“, затова не гадая. Възможно е да е една от следните. Попитайте отново с точното име:`,
      uk: `Незрозуміло, яка зупинка мається на увазі під «${q}», я не вгадую. Можливо, одна з наступних. Запитайте знову, вказавши точну назву:`,
      ro: `Nu este clar ce stație se înțelege prin „${q}”, așa că nu ghicesc. Poate fi una dintre următoarele. Întrebați din nou cu numele exact:`,
      tr: `"${q}" ile hangi durağın kastedildiği belli değil, tahmin etmiyorum. Aşağıdakilerden biri olabilir. Lütfen tam adıyla yeniden sorun:`,
    });
  }
  if (typeof why === "object" && "nearest" in why) {
    return pick(language, {
      de: `Eine Haltestelle „${q}“ finde ich nicht. Am nächsten an ${why.nearest} liegen die folgenden, ich rate nicht. Welche ist gemeint? Bitte mit dem genauen Namen erneut fragen:`,
      en: `I find no stop "${q}". Nearest to ${why.nearest} are the following, and I do not guess. Which one is meant? Please ask again with its exact name:`,
      ru: `Остановки «${q}» я не нахожу. Ближе всего к ${why.nearest} следующие, я не угадываю. Какая имеется в виду? Спросите снова, указав точное название:`,
      bg: `Не намирам спирка „${q}“. Най-близо до ${why.nearest} са следните, не гадая. Коя се има предвид? Попитайте отново с точното име:`,
      uk: `Зупинки «${q}» я не знаходжу. Найближче до ${why.nearest} розташовані наступні, я не вгадую. Яка мається на увазі? Запитайте знову, вказавши точну назву:`,
      ro: `Nu găsesc stația „${q}”. Cel mai aproape de ${why.nearest} sunt următoarele, nu ghicesc. Care este cea dorită? Întrebați din nou cu numele exact:`,
      tr: `"${q}" durağını bulamıyorum. ${why.nearest} yerine en yakın olanlar aşağıda, tahmin etmiyorum. Hangisi kastediliyor? Lütfen tam adıyla yeniden sorun:`,
    });
  }
  if (typeof why === "object") {
    return pick(language, {
      de: `In ${why.outside} finde ich „${q}“ nicht als Haltestelle. Die folgenden liegen außerhalb der Stadt, ich rate nicht. Ist eine davon gemeint? Dann bitte mit dem genauen Namen erneut fragen:`,
      en: `I find no stop "${q}" in the town of ${why.outside}. These stand outside the town, and I do not guess. Is one of them meant? Then please ask again with its exact name:`,
      ru: `В городе ${why.outside} я не нахожу остановки «${q}». Следующие расположены за его пределами, я не угадываю. Имеется в виду одна из них? Тогда спросите снова, указав точное название:`,
      bg: `В град ${why.outside} не намирам спирка „${q}“. Следните са извън него, не гадая. Някоя от тях ли се има предвид? Тогава попитайте отново с точното име:`,
      uk: `У місті ${why.outside} я не знаходжу зупинки «${q}». Наступні розташовані за його межами, я не вгадую. Мається на увазі одна з них? Тоді запитайте знову, вказавши точну назву:`,
      ro: `În orașul ${why.outside} nu găsesc stația „${q}”. Următoarele se află în afara orașului, nu ghicesc. Vă referiți la una dintre ele? Atunci întrebați din nou cu numele exact:`,
      tr: `${why.outside} şehrinde "${q}" durağını bulamıyorum. Aşağıdakiler şehrin dışında, tahmin etmiyorum. Bunlardan biri mi kastediliyor? Öyleyse tam adıyla yeniden sorun:`,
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

type Offerable = Pick<Offered, "name" | "kind" | "poi" | "evaNo">;
const callable = (p: Offerable): T.Poi | { name: string | null } => ({ ...p.poi, name: p.name });
/** What a place offered is, for one without a name: the place of interest's own kind, else the kind of the search. */
function naming(p: Offerable, language: Language): Naming {
  if (p.poi != null) return { kind: p.poi.kind, category: p.poi.category, street: p.poi.street === null ? null : [p.poi.street, p.poi.number].filter((x) => x !== null).join(" ") };
  const word = KIND_WORD()[p.kind]?.[language];
  return { kind: null, ...(word === undefined ? {} : { words: word }) };
}
/** Its name as data. */
export function offerName(p: Offerable, language: Language): { name: string | null; label?: string } {
  const name = ownName(p);
  return name === null ? { name, label: called(p, language) } : { name };
}
const called = (p: Offerable, language: Language): string => (p.kind === "stop" && p.poi == null ? stopName(p, language, p.evaNo == null ? "stop" : "station") : placeName(callable(p), naming(p, language), language));

/** "Wienhausen — town, Lower Saxony, 52.58000, 10.18000"; the Land not twice where the name says it already. */
function offerLine(p: Offered, language: Language): string {
  const land = landOf(p, language);
  const name = called(p, language);
  const kreis = p.kreis == null || p.kreis === land || name.includes(p.kreis) ? null : kreisWord(p.kreis, language);
  const parts = [ownName(p) === null ? null : KIND_WORD()[p.kind]?.[language], ...(p.poi == null ? [] : poiSaid({ ...p.poi, name: p.name }, false, language, new Date())), land !== null && name.includes(land) ? null : land, kreis, `${p.location.lat.toFixed(5)}, ${p.location.lon.toFixed(5)}`];
  return `${name} — ${parts.filter((x): x is string => typeof x === "string").join(", ")}${p.stopId == null ? "" : ` — stop_id ${p.stopId}`}`;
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

const regionNames = (language: string): Intl.DisplayNames => displayNames(language, { type: "region", fallback: "none" });
let countryCodes: ReadonlyMap<string, string> | undefined;

/** The codes of the countries by their names in the server's languages, folded; put together once, at the first question for one. */
function codesByName(): ReadonlyMap<string, string> {
  if (countryCodes !== undefined) return countryCodes;
  const letters = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
  const codes = letters.flatMap((a) => letters.map((b) => a + b));
  const byName = new Map<string, string>();
  for (const l of ["de", "en", "ru", "bg", "uk", "ro", "tr"]) {
    const said = regionNames(l);
    for (const code of codes) {
      const name = said.of(code);
      if (name !== undefined && !byName.has(countryFold(name))) byName.set(countryFold(name), code);
    }
  }
  countryCodes = byName;
  return byName;
}

/**
 * The country a text names, said in the answer's language: by its name in any of the server's languages or by its
 * two-letter code, from the runtime's own register of regions (CLDR), the one the API reads too. Undefined where it is
 * written as the register does not hold it ("USA"); the text itself, which the answer quotes, then says it.
 */
export function countryIn(q: string, language: Language): string | undefined {
  for (const part of countryParts(q)) {
    const written = part.replaceAll(".", "");
    const code = codesByName().get(countryFold(part)) ?? (/^[A-Z]{2}$/u.test(written) ? new Intl.Locale(`und-${written}`).region : undefined);
    const name = code === undefined ? undefined : regionNames(language).of(code);
    // By the name, not the code: the register holds Germany under a former code of its own too.
    if (name !== undefined && name !== regionNames(language).of("DE")) return name;
  }
  return undefined;
}

/**
 * The town a stop's name carries ("München, Marienplatz", "Hauptbahnhof München", "Köln Nippes"), as today's server
 * reads it (main get_departures.ts, the town out of the question): a part before or after a comma, else a word, that
 * the place resolver says is a town's name, with what the text says beside it. undefined when none is one.
 */
export async function townIn(q: string, ctx: ToolContext): Promise<{ name: string; code: string | null; at: LatLon; beside: string } | undefined> {
  const comma = q.split(",").map((p) => p.trim()).filter((p) => p !== "");
  const words = q.split(/[\s,]+/u).filter((w) => w.length >= 3 && !/\d/u.test(w));
  // At most four reads, on the not-found path only.
  for (const candidate of [...new Set([...(comma.length > 1 ? comma : []), ...words])].slice(0, 4)) {
    const { place } = await lookUp(candidate, ctx);
    if (place?.kind === "municipality") return { name: place.name ?? candidate, code: place.code ?? null, at: place.at, beside: q.replace(candidate, " ").replaceAll(/[\s,]+/gu, " ").trim() };
  }
  return undefined;
}

/**
 * A station a text names; or none, with the answer to give where the text says something all the same. `settled`: that
 * answer stands whatever kind of station is searched (the text names a town, or several stations bear it).
 */
export type NamedStation = { readonly station: T.Station | undefined; readonly meta: DataMeta; readonly refusal?: CallToolResult; readonly settled?: true };

/** A station's name as it is compared, "Hauptbahnhof" and "Hbf" as one word, as the station search reads them. */
const stationFold = (name: string): string => normalizeName(name).replace(/\bhauptbahnhof\b/gu, "hbf");

const offered = (s: T.Station): Offered => ({ name: s.name, kind: "stop", location: s.location, districtCode: s.districtCode ?? null, stopId: s.id, evaNo: s.eva });

/** A station with the Kreis it stands in, which tells it from another of its name; without it where that read fails. */
async function inItsKreis(s: T.Station, ctx: ToolContext): Promise<{ row: Offered; meta: DataMeta; town: string | undefined }> {
  const there = await optionalRead<T.LocationData>(ctx, "describeLocation", { at: atParam(s.location) });
  const district = there?.data.district;
  return { row: { ...offered(s), kreis: district?.name ?? null, districtCode: s.districtCode ?? district?.code ?? null }, meta: there?.meta ?? NO_META, town: there?.data.gemeinde?.code };
}

/** The kinds of place that hold stations and are none. */
const holdsStations = (kind: string | undefined): boolean => ["municipality", "district", "locality", "state", "region", "island"].includes(kind ?? "");

const metres = (a: LatLon, b: LatLon): number => haversineM(a.lat, a.lon, b.lat, b.lon);

/** How many stations a search by name reads. */
const STATIONS_READ = 20;
/** How far from its centre a town may reach, where it is not set. */
const TOWN_REACH_M = 15_000;

/** The metres a station's halls and forecourts reach. */
const atStationM = (): number => 1_000;

/** Whether a station is called that; one without a name is called nothing. */
function bears(s: T.Station, name: string): boolean {
  const own = ownName(s);
  return own !== null && stationFold(own) === stationFold(name);
}

/** Whether a station's name is the words asked, turned round at one gap: people say "Neumarkt Köln" or "Neumarkt, Köln", the register "Köln Neumarkt". */
function bearsTurned(s: T.Station, name: string): boolean {
  const own = stationFold(ownName(s) ?? ""), words = stationFold(name).split(" ");
  return words.some((_, gap) => gap > 0 && [...words.slice(gap), ...words.slice(0, gap)].join(" ") === own);
}

/** The station that stands where the resolver says it does: of its very name, else the nearest whose name holds it. */
async function stationAt(name: string, at: LatLon, only: Params, ctx: ToolContext): Promise<{ station: T.Station | undefined; meta: DataMeta }> {
  const { data, meta } = await byName<T.Station[]>(ctx.api, "listStations", { q: name, at: atParam(at), radius_m: atStationM(), limit: 10, ...only });
  // The search reads a town in the name and then answers with its whole Kreis, however far from the point.
  const here = data.filter((s) => metres(s.location, at) <= atStationM());
  return { station: here.find((s) => bears(s, name)) ?? here[0], meta };
}

/**
 * The main station of a town, as the resolver reads "<town> Hbf" ("Frankfurt (Main) Hbf" for Frankfurt am Main): where
 * it names a station within the town's reach, never the one of a namesake elsewhere. The resolver gives no extent of a
 * town, so the reach is a distance from its centre (VIAFREI_TOWN_REACH_M); all it does is keep a namesake's station out.
 */
async function mainStation(town: string, centre: LatLon, only: Params, ctx: ToolContext): Promise<NamedStation | undefined> {
  const townReachM = ctx.api.config.townReachM ?? TOWN_REACH_M;
  const { place } = await lookUp(`${town} Hbf`, ctx);
  if (place === undefined || !["station_area", "stop"].includes(place.kind ?? "") || metres(place.at, centre) > townReachM) return undefined;
  const found = await stationAt(place.name ?? `${town} Hbf`, place.at, only, ctx);
  return found.station === undefined ? undefined : found;
}

/** The question which of a place's stations is meant: those nearest its centre, the railway's before the bus and tram stops. */
async function whichStation(q: string, centre: LatLon, only: Params, ctx: ToolContext): Promise<NamedStation> {
  const inTownM = 5_000;
  const near = { at: atParam(centre), radius_m: inTownM, limit: OFFERED };
  const kinds: Params[] = "railway" in only ? [only] : [{ railway: "true" }, {}];
  const reads = await Promise.all(kinds.map((kind) => byName<T.Station[]>(ctx.api, "listStations", { ...near, ...kind })));
  const rows = [...new Map(reads.flatMap((r) => r.data).map((s) => [s.id, s])).values()].slice(0, OFFERED);
  const metas = reads.map((r) => r.meta);
  if (rows.length === 0) return { station: undefined, meta: metas[0]! };
  return { station: undefined, meta: metas[0]!, settled: true, refusal: whichOne(q, rows.map(offered), metas, ctx.language, "stations") };
}

/** The one station of several that bear the asked name, or the question which; undefined where none does. */
async function ofBearers(q: string, bearers: readonly T.Station[], meta: DataMeta, ctx: ToolContext): Promise<NamedStation | undefined> {
  // One a place: the stops of one station bear its name side by side. The railway's stations first, as whichStation says them.
  const ranked = [...bearers.filter((s) => s.eva !== null), ...bearers.filter((s) => s.eva === null)];
  const places = ranked.filter((s, i) => ranked.findIndex((o) => metres(o.location, s.location) <= atStationM()) === i);
  if (places.length > 1) {
    const shown = await Promise.all(places.slice(0, OFFERED).map((s) => inItsKreis(s, ctx)));
    const rows = [...shown.map((s) => s.row), ...places.slice(OFFERED).map(offered)];
    return { station: undefined, meta, settled: true, refusal: whichOne(q, rows, [meta, ...shown.map((s) => s.meta)], ctx.language, "stops", bearers.length === STATIONS_READ) };
  }
  return bearers[0] === undefined ? undefined : { station: bearers[0], meta };
}

/** What a text says beside the town it was read as: without the words of the town's name, else (an English name) without its last or its first word. */
function besideTown(q: string, town: string): string[] {
  const words = q.split(/[\s,]+/u).filter((w) => w !== "");
  const ofTown = new Set(normalizeName(town).split(" "));
  const left = words.filter((w) => !normalizeName(w).split(" ").every((x) => ofTown.has(x)));
  const rests = left.length < words.length ? [left] : [words.slice(0, -1), words.slice(1)];
  return [...new Set(rests.map((r) => r.join(" ")).filter((r) => r !== ""))];
}

/**
 * A station name of station words alone, in the seven languages ("Hauptbahnhof", "Hbf", "main station", "вокзал"): every
 * town has one, so it names none by itself, and beside a town it is that town's main station.
 */
export function onlyStationWords(name: string): boolean {
  return /^(?:(?:haupt)?bahnhof|hbf|bhf|bf|(?:main|central|train|railway) station|station|(?:главный |железнодорожный |центральный )?вокзал|(?:централна |главна |жп )?гара|(?:(?:железнодорожная |центральная |главная )?станция|(?:залізнична |центральна |головна )?станція|sta[tț]i[ea](?: (?:centrală|centrala|principală|principala))?)|(?:головний |залізничний |центральний )?вокзал|gar[aă](?: central[aă]| principal[aă]| de nord)?|(?:merkez |ana |tren )?(?:istasyonu?|gar[ıi]?))$/iu.test(name.normalize("NFC").replace(/İ/gu, "i").trim().replace(/\s+/gu, " "));
}

/** The question of which town's station is meant, for a text of station words alone; the example names the argument of the tool asked. */
function stationOfNoTown(name: string, tool: string | undefined, language: Language): CallToolResult {
  const argument = tool === "get_departures" ? "stop" : tool === "watch_situation" ? "key" : "station";
  const example = JSON.stringify({ [argument]: "Köln Hbf" }).replace(":", ": ");
  return toolError(pick(language, { de: `„${name}“ nennt keine Stadt, und fast jede Stadt hat einen. Welcher Bahnhof ist gemeint? Bitte die Person fragen und mit der Stadt erneut aufrufen, zum Beispiel ${example}.`, en: `"${name}" names no town, and almost every town has one. Which station is meant? Please ask the person and call again with the town, for example ${example}.`, ru: `«${name}» не называет города, а такой есть почти в каждом. Какой вокзал имеется в виду? Спросите человека и вызовите снова с городом, например ${example}.`, bg: `„${name}“ не посочва град, а почти всеки град има такава. Коя гара се има предвид? Попитайте човека и извикайте отново с града, например ${example}.`, uk: `«${name}» не називає міста, а такий є майже в кожному. Який вокзал мається на увазі? Запитайте людину й викличте знову з містом, наприклад ${example}.`, ro: `„${name}” nu numește un oraș, și aproape fiecare oraș are una. Care gară este? Întrebați persoana și apelați din nou cu orașul, de exemplu ${example}.`, tr: `"${name}" bir şehir adı içermiyor ve neredeyse her şehirde bir tane var. Hangi istasyon kastediliyor? Kişiye sorun ve şehirle yeniden çağırın, örneğin ${example}.` }), "invalid_input");
}

/**
 * The town a place is named with behind the comma. The API writes both orders: a thing in a town ("Neumarkt, Köln"),
 * and a part of a town behind it ("Köln, Mitte"). So the words behind the comma are the town only where they name one
 * that lies where the place does: of its official key, or within a town's reach; "Mitte" in Berlin is not Köln's, and a
 * part of that town ("Altstadt Süd, Köln") is no town. Undefined where they are none: what stands before is the town then.
 */
async function townAt(name: string, before: string, place: Position, ctx: ToolContext): Promise<{ readonly name: string; readonly code: string | null | undefined } | undefined> {
  // Read past the call's notes: this town is no place the person asked for, and no sentence of the answer is about it.
  const found = (await lookUp(name, { ...ctx, api: ctx.api.noting([]) })).place;
  if (found?.kind !== "municipality") return undefined;
  const [own, ...more] = (found.name ?? name).split(",").map(normalizeName);
  if (own !== normalizeName(name) || more.includes(normalizeName(before))) return undefined;
  const same = found.code != null && found.code === place.code;
  return same || metres(found.at, place.at) <= (ctx.api.config.townReachM ?? TOWN_REACH_M) ? { name, code: found.code } : undefined;
}

/** The town of a place the resolver gives for a text: the one behind its comma (townAt), else the place by its own name. */
async function townOf(place: Position, q: string, ctx: ToolContext): Promise<{ readonly town: string; readonly after: readonly string[]; readonly inside: Awaited<ReturnType<typeof townAt>> }> {
  const [first, ...after] = (place.name ?? q).split(",").map((x) => x.trim());
  const inside = after.length === 0 ? undefined : await townAt(after.join(", "), first!, place, ctx);
  return { town: inside?.name ?? first!, after, inside };
}

/**
 * Whether a text may mean the stops whose name is its words turned round. Not where the resolver reads the whole text as
 * something else: a town is often called by two words ("Bad Musterort"), and a stop "Musterort, Bad" is not it. So only
 * where it knows nothing of the name, where the town it reads is one part of the text ("Neumarkt Köln"), or where what it
 * names stands at such a stop.
 */
async function mayBeTurned(q: string, found: Awaited<ReturnType<typeof lookUp>>, turned: readonly T.Station[], ctx: ToolContext): Promise<boolean> {
  if (found.place === undefined) return found.why !== "ambiguous" && found.why !== ABROAD;
  const { place } = found;
  if (!holdsStations(place.kind)) return turned.some((s) => metres(s.location, place.at) <= atStationM());
  const ofTown = normalizeName((await townOf(place, q, ctx)).town).split(" ");
  const words = normalizeName(q).split(" ");
  const left = words.filter((w) => !ofTown.includes(w)).length;
  return left > 0 && left < words.length;
}

/** The stops around a town of the name asked beside it: those of the town (`its`), and those of the bare name of which that is not known. */
type InTown = { readonly its: readonly T.Station[]; readonly unsure: readonly T.Station[]; readonly meta: DataMeta };

/**
 * The stops a text means that the resolver read as the town alone: people say the stop and its town in either order
 * ("Neumarkt Köln"), the register in one ("Köln Neumarkt"). A stop that bears the town's name too is the town's. One
 * that bears the rest alone ("Rathaus") has namesakes in the towns around, so it is the town's only where it is known to
 * stand in it, by the Gemeinde of its position; else it is a question.
 */
async function stopsInTown(rests: readonly string[], town: { readonly at: LatLon; readonly name: string; readonly code: string | null | undefined }, ctx: ToolContext): Promise<InTown | undefined> {
  // How many stops of the bare name are located; in the function, so it is no static mutant.
  const located = 8;
  for (const rest of rests) {
    const { data, meta } = await byName<T.Station[]>(ctx.api, "listStations", { q: rest, at: atParam(town.at), radius_m: ctx.api.config.townReachM ?? TOWN_REACH_M, limit: STATIONS_READ });
    const whole = data.filter((s) => bears(s, `${town.name} ${rest}`));
    const bare = data.filter((s) => bears(s, rest));
    const rows = await Promise.all(bare.slice(0, located).map((s) => inItsKreis(s, ctx)));
    const known = bare.filter((_, k) => rows[k]?.town !== undefined && rows[k].town === town.code);
    if (whole.length + bare.length > 0) return { its: [...whole, ...known], unsure: bare.filter((s) => !known.includes(s)), meta };
  }
  return undefined;
}

/**
 * The station or stop a text names. The place resolver gives no station id and no EVA number, so the station search
 * gives the row. It lists every station whose name holds the text, those that begin with it first, so a row counts only
 * where it bears the very name asked, or its words turned round at one gap (mayBeTurned), or stands where the resolver says the station named stands ("Munich Central",
 * "Berlin, Alexanderplatz"). A name stops in several places bear is asked about ("Rathaus"); a town is answered at its
 * main station where it has one, else asked about.
 */
export async function stationNamed(q: string, ctx: ToolContext, railway: boolean): Promise<NamedStation> {
  // A register names a stop of some town "Bahnhof" and no more: that is not the one a person means by the word.
  if (onlyStationWords(q)) return { station: undefined, meta: NO_META, settled: true, refusal: stationOfNoTown(q, ctx.tool, ctx.language) };
  const only: Params = railway ? { railway: "true" } : {};
  const { data, meta } = await byName<T.Station[]>(ctx.api, "listStations", { q, limit: STATIONS_READ, ...only });
  const borne = await ofBearers(q, data.filter((s) => bears(s, q)), meta, ctx);
  if (borne !== undefined) return borne;
  const found = await lookUp(q, ctx);
  const turned = data.filter((s) => bearsTurned(s, q));
  if (turned.length > 0 && await mayBeTurned(q, found, turned, ctx)) return (await ofBearers(q, turned, meta, ctx))!;
  if (found.place === undefined) {
    // What the station search held is only similar: offered where the resolver has nothing nearer.
    const refusal = unnamedAnswer(q, found, ctx.language) ?? (data[0] === undefined ? undefined : whichOne(q, [offered(data[0])], [meta], ctx.language, "similar"));
    return { station: undefined, meta, ...(refusal === undefined ? {} : { refusal }) };
  }
  const { at, kind, name, code } = found.place;
  if (kind === "municipality") {
    const { after, inside, town } = await townOf(found.place, q, ctx);
    // The text may name the square alone ("Neumarkt"): then it is all said beside the town.
    const beside = besideTown(q, town);
    const rests = beside.length === 0 && inside !== undefined ? [q] : beside;
    const main = (): Promise<NamedStation | undefined> => mainStation(name ?? q, at, only, ctx);
    // The town alone, or with a word for its station.
    if (rests.length === 0 || rests.some(onlyStationWords)) return await main() ?? whichStation(q, at, only, ctx);
    const inTown = await stopsInTown(rests, { at, name: town, code: inside?.code ?? code }, ctx);
    if (inTown !== undefined) {
      const its = await ofBearers(q, inTown.its.filter((s) => !railway || s.eva !== null), inTown.meta, ctx);
      if (its !== undefined) return its;
      // Known, but no railway station, or not known to be the town's: not settled, so a tool that reads stops too goes on.
      const shown = await Promise.all((inTown.its.length > 0 ? inTown.its : inTown.unsure).slice(0, OFFERED).map((s) => inItsKreis(s, ctx)));
      return { station: undefined, meta: inTown.meta, refusal: whichOne(q, shown.map((s) => s.row), [inTown.meta, ...shown.map((s) => s.meta)], ctx.language, "unsure") };
    }
    return await main() ?? whichStation(q, at, only, ctx);
  }
  if (holdsStations(kind)) return whichStation(q, at, only, ctx);
  const there = data.find((s) => metres(s.location, at) <= atStationM());
  const beside = there === undefined ? await stationAt(name ?? q, at, only, ctx) : { station: there, meta };
  return beside.station === undefined && data.length > 0 ? (await inKreisOnly(q, data, meta, { at, name: name ?? q }, only, ctx)) ?? beside : beside;
}

/**
 * No stop stands where the text's place is, but the search holds some of the name. A town that is a Kreis too ("Fulda",
 * 226 names in production on 2026-12-30) is searched as the whole Kreis. The town comes first: what stands in it is
 * offered alone. That the town has none is said only where every stop found was located, in the search and in one more
 * around the town's centre; the Kreis's ones are then offered, never taken. Else it is asked which is meant, without
 * that claim. Where the town has none but the thing named stands in it ("Fulda, Rathaus"), the stops nearest to that
 * thing are offered: they help, a stop of the name in another town does not. Undefined where the stops found are of neither: a namesake elsewhere is not offered.
 */
async function inKreisOnly(q: string, data: readonly T.Station[], meta: DataMeta, thing: { readonly at: LatLon; readonly name: string }, only: Params, ctx: ToolContext): Promise<NamedStation | undefined> {
  const town = await townIn(q, ctx);
  if (town === undefined) return undefined;
  const near = town.beside === "" ? undefined : await optionalRead<T.Station[]>(ctx, "listStations", { q: town.beside, at: atParam(town.at), radius_m: ctx.api.config.townReachM ?? TOWN_REACH_M, limit: STATIONS_READ });
  // The nearest to the town's centre first: those are the ones located, as many as one answer may read.
  const found = [...new Map([...data, ...(near?.data ?? [])].map((s) => [s.id, s])).values()].sort((a, b) => metres(a.location, town.at) - metres(b.location, town.at));
  const located = 8;
  const rows = await Promise.all(found.slice(0, located).map((s) => inItsKreis(s, ctx)));
  const whole = near !== undefined && near.data.length < STATIONS_READ && data.length < STATIONS_READ && found.length <= located && rows.every((r) => r.town !== undefined);
  const inTown = rows.filter((r) => r.town !== undefined && r.town === town.code);
  // Not located is not "elsewhere": it may be the one meant.
  const others = rows.filter((r) => r.town === undefined || normalizeName(r.row.kreis ?? "") === normalizeName(town.name));
  if (whole && inTown.length === 0 && metres(thing.at, town.at) <= (ctx.api.config.townReachM ?? TOWN_REACH_M)) {
    const around = await optionalRead<T.Station[]>(ctx, "listStations", { at: atParam(thing.at), radius_m: atStationM(), limit: OFFERED, ...only });
    if (around !== undefined && around.data.length > 0) return { station: undefined, meta, refusal: whichOne(q, around.data.map(offered), [meta, around.meta], ctx.language, { nearest: thing.name }) };
  }
  const shown = inTown.length > 0 ? inTown : others;
  if (shown.length === 0) return undefined;
  const metas = [meta, ...(near === undefined ? [] : [near.meta]), ...shown.map((r) => r.meta)];
  return { station: undefined, meta, refusal: whichOne(q, shown.map((r) => r.row), metas, ctx.language, whole && inTown.length === 0 ? { outside: town.name } : "unsure") };
}
