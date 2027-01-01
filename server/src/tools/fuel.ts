/**
 * The fuel tools in today's server's words: find_cheapest_fuel (main tools/find_cheapest_fuel.ts),
 * find_fuel_station (tools/find_fuel_station.ts), and the area sentence find_nearby's empty fuel line
 * carries (presentation/fuel-area.ts). Every sentence is main's, verbatim.
 *
 * The coverage of an area (fuel-area.ts, #522) is read from the contract: the stations held in the radius are
 * listFuelOptions' meta.query.matched with no filter but the circle, and the nearest priced station within
 * the provider's ceiling is the nearest row with a price in a 25 km read. find_cheapest_fuel asks the API's
 * live refresher (createRefresh, source fuel-prices-de) where today's server asks the provider: where no
 * station is held near the place (fuelDiscoverable). What the contract does not carry is not said
 * (scratchpad api-gap.md, lane A): the watch state of held stations, when a station's opening hours were read.
 */
import { placeName } from "./place-name.js";
import { hoursOpenness, osmFuelData, osmFuelLines, unrankedLine, wholeDayOpen } from "./fuel-words.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { asArguments, ApiError, problemCode, type DataMeta, type Envelope, type FuelEnvelope, type LatLon } from "../api/client.js";
import { log, redact } from "../log.js";
import type * as T from "../api/types.js";
import { addressLine, decimalMark, refreshedText, toolResult, type Language, pick, roDe } from "../presentation.js";
import { atParam, bool, isResult, num, position, str, type Args, type Handler, type ToolContext } from "./context.js";
import { kmText } from "./nearby.js";
import { openingNow } from "./opening-words.js";
import { FUEL_REFRESH_WINDOW_MS, RefreshBudget } from "../refresh-budget.js";
import { dateFormat } from "../formatters.js";

/** The provider's radius ceiling (MAX_RADIUS_KM) and the default radius of a fuel question. */
export const FUEL_MAX_RADIUS_KM = 25;
export const FUEL_DEFAULT_RADIUS_KM = 5;
/** The circle in which holding no station makes a place unknown (FUEL_SPARSE_RADIUS_KM). */
const FUEL_SPARSE_RADIUS_KM = 5;
/** find_cheapest_fuel's default list length. */
const CHEAPEST_LIMIT = 5;
/** The live source that asks the provider about an area. */
const FUEL_SOURCE = "fuel-prices-de";

const FUEL_LABEL = (): Readonly<Record<string, Readonly<Record<Language, string>>>> => ({
  e5: { de: "Super E5", en: "Super E5", ru: `Super E5`, bg: `Super E5`, uk: `Super E5`, ro: `Super E5`, tr: `Super E5` },
  e10: { de: "Super E10", en: "Super E10", ru: `Super E10`, bg: `Super E10`, uk: `Super E10`, ro: `Super E10`, tr: `Super E10` },
  diesel: { de: "Diesel", en: "diesel", ru: `дизель`, bg: `дизел`, uk: `дизель`, ro: `motorină`, tr: `dizel` },
});
const GRADE_ORDER = ["diesel", "e10", "e5"];
const gradeWord = (fuel: string, language: Language): string => FUEL_LABEL()[fuel]?.[language] ?? fuel;

export type FuelAreaWording = "discovering" | "fetching" | "refused" | "unconfigured" | "elsewhere" | "none_here";

/** presentation/fuel-area.ts FUEL_AREA_TEXT, verbatim (the states this server can tell). */
function FUEL_AREA_TEXT(): Readonly<Record<FuelAreaWording, Readonly<Record<Language, string>>>> {
  return {
  discovering: {
    de: "Wir haben den Anbieter gerade gefragt, welche Tankstellen es hier gibt; seine Antwort bringt ihre Preise mit, sie liegen in etwa einer Minute vor. Bitte dann noch einmal fragen.",
    en: "We have just asked the provider which filling stations are here; its answer carries their prices, which will be in within about a minute. Please ask again then.", ru: `Мы только что спросили поставщика, какие здесь есть АЗС; его ответ содержит их цены, они будут примерно через минуту. Пожалуйста, спросите тогда ещё раз.`, bg: `Току-що попитахме доставчика кои бензиностанции има тук; отговорът му съдържа цените им, които ще са налични след около минута. Моля, попитайте отново тогава.`, uk: `Ми щойно запитали постачальника, які тут є АЗС; його відповідь містить їхні ціни, вони будуть приблизно за хвилину. Будь ласка, запитайте тоді ще раз.`, ro: `Tocmai am întrebat furnizorul ce benzinării există aici; răspunsul lui aduce prețurile, care vor fi disponibile în circa un minut. Vă rugăm să întrebați din nou atunci.`, tr: `Sağlayıcıya burada hangi akaryakıt istasyonlarının olduğunu az önce sorduk; yanıtı fiyatlarını da getiriyor, yaklaşık bir dakika içinde hazır olur. Lütfen o zaman yeniden sorun.`,
  },
  fetching: {
    de: "Die Preise für diese Gegend sind beim Anbieter angefordert, für eine Frage wie diese und nicht im Hintergrund; die Anfrage wartet in der Warteschlange, bis sie an der Reihe ist. Bitte danach noch einmal fragen.",
    en: "Prices for this area have been requested from the provider, for a question like this one and not in the background; the request waits in the queue until its turn comes. Please ask again after that.", ru: `Цены для этого района запрошены у поставщика — для такого вопроса, а не в фоновом режиме; запрос ждёт в очереди своей очереди. Пожалуйста, спросите после этого ещё раз.`, bg: `Цените за този район са поискани от доставчика — за въпрос като този, а не във фонов режим; заявката чака на опашката, докато дойде редът ѝ. Моля, попитайте отново след това.`, uk: `Ціни для цього району запитано в постачальника — для такого запитання, а не у фоновому режимі; запит чекає в черзі, поки не настане його черга. Будь ласка, запитайте після цього ще раз.`, ro: `Prețurile pentru această zonă au fost cerute furnizorului, pentru o întrebare ca aceasta și nu în fundal; cererea așteaptă la coadă până îi vine rândul. Vă rugăm să întrebați din nou după aceea.`, tr: `Bu bölgenin fiyatları, arka planda değil bunun gibi bir soru için sağlayıcıdan istendi; istek sırası gelene kadar kuyrukta bekliyor. Lütfen ardından yeniden sorun.`,
  },
  none_here: {
    de: "Wir haben für diese Gegend bereits beim Anbieter nachgefragt: Er führt hier keine Tankstelle. Dieselbe Gegend fragen wir so bald nicht noch einmal ab.",
    en: "We have already asked the provider about this area: it lists no filling station here. We will not ask about the same area again for a while.", ru: `Мы уже спрашивали поставщика об этом районе: АЗС здесь у него нет. Тот же район мы в ближайшее время снова не запрашиваем.`, bg: `Вече попитахме доставчика за този район: той не води бензиностанция тук. Същия район скоро няма да питаме отново.`, uk: `Ми вже запитували постачальника про цей район: АЗС тут у нього немає. Той самий район ми найближчим часом знову не запитуємо.`, ro: `Am întrebat deja furnizorul despre această zonă: nu are nicio benzinărie aici. Nu vom mai întreba despre aceeași zonă o vreme.`, tr: `Bu bölgeyi sağlayıcıya zaten sorduk: burada kayıtlı akaryakıt istasyonu yok. Aynı bölgeyi bir süre yeniden sormayacağız.`,
  },
  refused: {
    de: "Diese Gegend beobachten wir noch nicht, und gerade können wir sie nicht beim Anbieter abfragen — neue Gegenden fragen wir nacheinander ab, höchstens eine Anfrage je Minute, und eine schon abgefragte so bald nicht noch einmal. Bitte später noch einmal fragen.",
    en: "We do not watch this area yet, and we cannot ask the provider about it right now — new areas are asked about one at a time, at most one request a minute, and one already asked about not again for a while. Please ask again later.", ru: `Этот район мы пока не отслеживаем и сейчас не можем запросить его у поставщика — новые районы запрашиваются по очереди, не чаще одного запроса в минуту, а уже запрошенный — не скоро повторно. Пожалуйста, спросите позже.`, bg: `Този район още не наблюдаваме и в момента не можем да го поискаме от доставчика — новите райони се питат един по един, най-много една заявка в минута, а вече поискан район не скоро отново. Моля, попитайте по-късно.`, uk: `Цей район ми поки не відстежуємо й зараз не можемо запитати його в постачальника — нові райони запитуються по черзі, не частіше одного запиту на хвилину, а вже запитаний — не скоро повторно. Будь ласка, запитайте пізніше.`, ro: `Nu urmărim încă această zonă și nu putem întreba furnizorul despre ea acum — zonele noi sunt întrebate pe rând, cel mult o cerere pe minut, iar una deja întrebată nu din nou o vreme. Vă rugăm să întrebați mai târziu.`, tr: `Bu bölgeyi henüz izlemiyoruz ve şu anda sağlayıcıya soramıyoruz — yeni bölgeler sırayla, dakikada en fazla bir istekle sorulur; zaten sorulmuş bir bölge bir süre yeniden sorulmaz. Lütfen daha sonra yeniden sorun.`,
  },
  unconfigured: {
    de: "Diese Gegend beobachten wir noch nicht, und diese Installation fragt keine neuen Gegenden beim Anbieter ab.",
    en: "We do not watch this area yet, and this installation does not ask the provider about new areas.", ru: `Этот район мы пока не отслеживаем, а эта установка не запрашивает новые районы у поставщика.`, bg: `Този район още не наблюдаваме, а тази инсталация не пита доставчика за нови райони.`, uk: `Цей район ми поки не відстежуємо, а ця інсталяція не запитує нові райони в постачальника.`, ro: `Nu urmărim încă această zonă, iar această instalare nu întreabă furnizorul despre zone noi.`, tr: `Bu bölgeyi henüz izlemiyoruz ve bu kurulum sağlayıcıya yeni bölgeleri sormuyor.`,
  },
  elsewhere: {
    de: "In unseren Preisdaten ist für diese Gegend noch keine Tankstelle. find_cheapest_fuel kann den Anbieter fragen, welche es hier gibt — neue Gegenden nur nacheinander, höchstens eine Anfrage je Minute; seine Antwort bringt ihre Preise mit, in etwa einer Minute.",
    en: "Our price data holds no filling station in this area yet. find_cheapest_fuel can ask the provider which ones are here — new areas one at a time, at most one request a minute; its answer carries their prices, within about a minute.", ru: `В наших данных о ценах для этого района пока нет ни одной АЗС. find_cheapest_fuel может спросить поставщика, какие здесь есть — новые районы только по очереди, не чаще одного запроса в минуту; его ответ содержит их цены, примерно через минуту.`, bg: `В нашите данни за цени още няма бензиностанция в този район. find_cheapest_fuel може да попита доставчика кои има тук — новите райони само един по един, най-много една заявка в минута; отговорът му съдържа цените им след около минута.`, uk: `У наших даних про ціни для цього району поки немає жодної АЗС. find_cheapest_fuel може запитати постачальника, які тут є — нові райони лише по черзі, не частіше одного запиту на хвилину; його відповідь містить їхні ціни, приблизно за хвилину.`, ro: `Datele noastre de preț nu conțin încă nicio benzinărie în această zonă. find_cheapest_fuel poate întreba furnizorul ce benzinării există aici — zonele noi doar pe rând, cel mult o cerere pe minut; răspunsul lui aduce prețurile în circa un minut.`, tr: `Fiyat verilerimizde bu bölgede henüz akaryakıt istasyonu yok. find_cheapest_fuel sağlayıcıya burada hangilerinin olduğunu sorabilir — yeni bölgeler yalnızca sırayla, dakikada en fazla bir istekle; yanıtı fiyatlarını yaklaşık bir dakika içinde getirir.`,
  },
};
}

export const fuelAreaText = (language: Language, state: FuelAreaWording): string => FUEL_AREA_TEXT()[state][language];

type Coverage = { coverage: "unknown" | "priced_beyond" | "held"; stationsInRadius: number; nearestPricedM: number | null; metas: DataMeta[] };

const matchedOf = (r: Envelope<T.FuelStation[]>): number => {
  const q = (r.meta as { query?: { matched?: number } }).query;
  return typeof q?.matched === "number" ? q.matched : r.data.length;
};

/** readFuelCoverage over the contract: what we hold around a point, by no filter but the grade. */
export async function fuelCoverage(ctx: ToolContext, at: LatLon, radiusM: number, fuel: string | undefined): Promise<Coverage> {
  const [inRadius, ceiling] = await Promise.all([
    ctx.api.get<T.FuelStation[]>("listFuelOptions", { at: atParam(at), radius_m: radiusM, sort: "distance", limit: 1 }),
    ctx.api.get<T.FuelStation[]>("listFuelOptions", { at: atParam(at), radius_m: FUEL_MAX_RADIUS_KM * 1000, fuel, sort: "distance", limit: 10 }),
  ]);
  const stationsInRadius = matchedOf(inRadius);
  const priced = ceiling.data.find((s) => s.prices.some((p) => fuel === undefined || p.fuel === fuel));
  const nearestPricedM = priced?.distanceM ?? null;
  const coverage = stationsInRadius > 0 ? "held" : nearestPricedM === null ? "unknown" : "priced_beyond";
  return { coverage, stationsInRadius, nearestPricedM, metas: [] };
}

function fuelDiscoverable(c: Coverage, radiusKm: number, heldWithinSparse?: number): boolean {
  if (c.coverage === "unknown") return true;
  if (c.coverage !== "priced_beyond") return false;
  return radiusKm >= FUEL_SPARSE_RADIUS_KM || heldWithinSparse === 0;
}

/**
 * readOnlyAreaWording: the area sentence of a tool that may not ask the provider. A held area's watch state
 * is not in the contract, so a held area gets none (today's unwatched/fetching sentences are an API gap).
 */
export function readOnlyAreaWording(c: Coverage, radiusKm: number): FuelAreaWording | undefined {
  if (c.coverage === "unknown") return "elsewhere";
  if (c.coverage === "priced_beyond" && fuelDiscoverable(c, radiusKm)) return "elsewhere";
  return undefined;
}

/** "Im Umkreis von 10 km um Leipzig kenne ich 34 Tankstellen" (fuelHeldText). */
const heldText = (language: Language, around: string, radiusKm: number, n: number): string =>
  pick(language, { de: `Im Umkreis von ${radiusKm} km um ${around} kenne ich ${n} ${n === 1 ? "Tankstelle" : "Tankstellen"}`, en: `Within ${radiusKm} km of ${around} I know ${n} ${n === 1 ? "filling station" : "filling stations"}`, ru: `В радиусе ${radiusKm} км вокруг ${around} мне известно АЗС: ${n}`, bg: `В радиус от ${radiusKm} км около ${around} познавам ${n} ${n === 1 ? "бензиностанция" : "бензиностанции"}`, uk: `У радіусі ${radiusKm} км навколо ${around} мені відомо АЗС: ${n}`, ro: `Pe o rază de ${radiusKm} km în jurul ${around} cunosc ${n} ${n === 1 ? "benzinărie" : `${roDe(n)}benzinării`}`, tr: `${around} çevresinde ${radiusKm} km yarıçapta ${n} akaryakıt istasyonu biliyorum` });

const fmtPrice = (eur: number, language: Language): string => `${pick(language, { de: eur.toFixed(3).replace(".", ","), en: eur.toFixed(3), ru: eur.toFixed(3).replace(".", decimalMark(language)), bg: eur.toFixed(3).replace(".", decimalMark(language)), uk: eur.toFixed(3).replace(".", decimalMark(language)), ro: eur.toFixed(3).replace(".", decimalMark(language)), tr: eur.toFixed(3).replace(".", decimalMark(language)) })} €/l`;

/** "2026-11-23T02:00+01:00": a Berlin wall-clock instant with its offset (format.ts berlinIso). */
function berlinIso(iso: string): string {
  const d = new Date(iso);
  const parts = Object.fromEntries(dateFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, timeZoneName: "longOffset" }).formatToParts(d).map((p) => [p.type, p.value]));
  const offset = (parts["timeZoneName"] ?? "GMT+00:00").replace("GMT", "") || "+00:00";
  return `${parts["year"]}-${parts["month"]}-${parts["day"]}T${parts["hour"] === "24" ? "00" : parts["hour"]}:${parts["minute"]}${offset}`;
}

/** "Aral, Marktweg 1, 10001 Kansilkamp" (stationLabel): brand or name, street and town. */
function stationLabel(s: T.FuelStation, a: T.FuelAddress | null, language: Language): string {
  const has = (x: string | null | undefined): x is string => typeof x === "string" && x.trim() !== "";
  const who = [s.brand, s.name].filter(has)[0];
  const where = addressLine(a);
  if (who === undefined) return placeName(s, { kind: "amenity=fuel", street: where }, language);
  return where === null ? who : `${who}, ${where}`;
}

/**
 * Each listed station's detail (getFuelStation), null on an API error. The list's item carries no address, and a
 * station is named by its street and place: so every listed one costs one more read, in parallel, as many as the
 * list's limit. The reads go when the list's item carries the address (an API-side change).
 */
async function detailsOf(ctx: ToolContext, rows: readonly T.FuelStation[]): Promise<(T.FuelStationData | null)[]> {
  return Promise.all(rows.map(async (s) => {
    try {
      return (await ctx.api.get<T.FuelStationData>("getFuelStation", { fuelId: s.id })).data;
    } catch (err) {
      if (err instanceof ApiError) return null;
      throw err;
    }
  }));
}

/**
 * "open until 22:00" where the hours say what holds next; else the open state as observed with the price (openText):
 * past tense; its time is the price's, said once beside the price.
 */
function observedOpen(s: T.FuelStation, language: Language, now: Date): string {
  const until = (s.openUntil ?? s.opensAt ?? null) === null ? undefined : openingNow(s, language, now);
  if (until !== undefined) return until;
  if (s.openingState !== "open" && s.openingState !== "closed") return pick(language, { de: "Öffnungszeit unbekannt", en: "opening hours unknown", ru: `часы работы неизвестны`, bg: `работното време е неизвестно`, uk: `години роботи невідомі`, ro: `program necunoscut`, tr: `çalışma saatleri bilinmiyor` });
  return s.openingState === "open" ? pick(language, { de: "zuletzt offen", en: "open when last seen", ru: `было открыто при последней проверке`, bg: `отворено при последната проверка`, uk: `було відчинено під час останньої перевірки`, ro: `deschis la ultima verificare`, tr: `son görüldüğünde açıktı` }) : pick(language, { de: "zuletzt geschlossen", en: "closed when last seen", ru: `было закрыто при последней проверке`, bg: `затворено при последната проверка`, uk: `було зачинено під час останньої перевірки`, ro: `închis la ultima verificare`, tr: `son görüldüğünde kapalıydı` });
}

/** Said once under a list that holds a price past the provider's window (`current` false); each price says its own age. */
export const olderPricesNote = (language: Language): string =>
  pick(language, { de: "Ältere Preise können sich seitdem geändert haben.", en: "Older prices may have changed since then.", ru: "Более старые цены с тех пор могли измениться.", bg: "По-старите цени може да са се променили оттогава.", uk: "Старіші ціни відтоді могли змінитися.", ro: "Prețurile mai vechi s-ar fi putut schimba între timp.", tr: "Daha eski fiyatlar o zamandan beri değişmiş olabilir." });

/**
 * A refresh ask or read the API refused, logged at warn with the API's problem code and the parameters it named
 * (stale fuel prices, 2026-11-27 to 11-30: every fuel ask was a 400 naming body.subject.at, and the tools read it
 * as "not asked" without a word). The position is never logged.
 */
function warnRefreshRefused(step: "ask" | "read", err: ApiError): void {
  const named: unknown = err.problem?.["errors"];
  const errors = Array.isArray(named) ? (named as readonly { parameter?: unknown; code?: unknown }[]) : [];
  log.warn({
    source: FUEL_SOURCE, step, error: err.kind, status: err.status, code: problemCode(err.problem),
    parameters: errors.map((e) => `${typeof e.parameter === "string" ? e.parameter : ""}:${typeof e.code === "string" ? e.code : ""}`),
    reason: redact(err.message),
  }, "fuel price refresh refused or failed");
}

/** pending: this call's ask is under way; joined: an earlier call's ask, still under way, was joined (reused). */
type DiscoveryOutcome = "settled" | "pending" | "joined" | "refused" | "not_asked";

/** Asks the live refresher about the area, as today's server asks the provider; waits as a train board does. */
async function discover(ctx: ToolContext, at: LatLon): Promise<DiscoveryOutcome> {
  let data: T.RefreshData;
  try {
    data = (await ctx.api.post<T.RefreshData>("createRefresh", { source: FUEL_SOURCE, subject: { at: `pt:${at.lat},${at.lon}` } })).data;
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    warnRefreshRefused("ask", err);
    return err.kind === "rate_limited" ? "refused" : "not_asked";
  }
  const deadline = Date.now() + ctx.refreshWait.totalMs;
  while (data.state === "pending" && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, Math.min(ctx.refreshWait.pollMs, Math.max(0, deadline - Date.now()))));
    try {
      data = (await ctx.api.get<T.RefreshData>("getRefresh", { id: data.id })).data;
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
      warnRefreshRefused("read", err);
      return data.reused ? "joined" : "pending";
    }
  }
  if (data.state === "pending") return data.reused ? "joined" : "pending";
  if (data.state === "refused") return "refused";
  return "settled";
}

/** What a refresh ask came to, as the answer may say it: none says nothing. */
type RefreshOutcome = "asked" | "fresh" | "failed" | "none";

/**
 * The held prices refreshed where they are old (stale fuel prices: price rows come only from asks, and the
 * tools asked only where no station was held, so held prices aged for days). Main's refreshPricesNow rule: a
 * listed price older than 30 min (or none) asks the live refresher about the place, within the process's budget.
 * Each state is said only as it is: pending is "asked" (fresh prices follow), refreshed by this ask is "fresh"
 * (the caller reads the prices again), failed is "the source did not answer"; none_due, a refresh another ask
 * made (reused), a refusal and an API error say nothing.
 */
async function refreshOld(ctx: ToolContext, at: LatLon, rows: readonly T.FuelStation[], fuel: string | undefined): Promise<RefreshOutcome> {
  const times = rows.flatMap((s) => s.prices.filter((p) => fuel === undefined || p.fuel === fuel).map((p) => Date.parse(p.reportedAt)));
  const now = Date.now();
  if (times.length > 0 && Math.min(...times) >= now - FUEL_REFRESH_WINDOW_MS) return "none";
  if (ctx.fuelAsks === undefined || !ctx.fuelAsks.take(RefreshBudget.placeKey(at), now)) return "none";
  let d: T.RefreshData;
  try {
    d = (await ctx.api.post<T.RefreshData>("createRefresh", { source: FUEL_SOURCE, subject: { at: `pt:${at.lat},${at.lon}` } })).data;
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    warnRefreshRefused("ask", err);
    return "none";
  }
  if (d.state === "pending") return "asked";
  if (d.state === "refreshed" && !d.reused) return "fresh";
  if (d.state === "failed") return "failed";
  return "none";
}

/** The sentence beside held prices for a refresh outcome; none for "none" and "fresh" (the prices shown are new). */
function refreshingText(outcome: RefreshOutcome, language: Language): string[] {
  if (outcome === "asked") {
    // Areas asked at once are read one after the other: the wait is minutes, and no exact number is promised.
    return [pick(language, {
      de: "Ich habe neue Preise für diese Gegend angefragt. Meist sind sie in wenigen Minuten da, bei vielen Anfragen später; ob ein Preis neu ist, sagt die Zeit neben ihm.",
      en: "I have asked for new prices for this area. They are usually here within a few minutes, later when many areas are asked at once; the time beside a price says whether it is new.",
      ru: "Я запросил новые цены для этого района. Обычно они появляются через несколько минут, при большом числе запросов позже; новая ли цена, видно по времени рядом с ней.",
      bg: "Поисках нови цени за този район. Обикновено идват до няколко минути, при много запитвания по-късно; дали една цена е нова, показва часът до нея.",
      uk: "Я запитав нові ціни для цього району. Зазвичай вони з'являються за кілька хвилин, за великої кількості запитів пізніше; чи ціна нова, видно з часу поруч із нею.",
      ro: "Am cerut prețuri noi pentru această zonă. De obicei apar în câteva minute, mai târziu când sunt multe cereri; ora de lângă preț arată dacă este nou.",
      tr: "Bu bölge için yeni fiyat istedim. Genellikle birkaç dakika içinde gelir, çok sayıda istek varsa daha geç; bir fiyatın yeni olup olmadığını yanındaki saat gösterir.",
    })];
  }
  if (outcome === "failed") {
    return [pick(language, { de: "Die Preisquelle hat auf die Aktualisierung nicht geantwortet; die Preise oben sind die zuletzt gemeldeten.", en: "The price source did not answer the refresh; the prices above are the last reported.", ru: `Источник цен не ответил на обновление; цены выше — последние сообщённые.`, bg: `Източникът на цени не отговори на обновяването; цените по-горе са последните съобщени.`, uk: `Джерело цін не відповіло на оновлення; ціни вище — останні повідомлені.`, ro: `Sursa de prețuri nu a răspuns la reîmprospătare; prețurile de mai sus sunt ultimele raportate.`, tr: `Fiyat kaynağı güncellemeye yanıt vermedi; yukarıdaki fiyatlar en son bildirilenlerdir.` })];
  }
  return [];
}

/** emptyAnswerText: what an empty cheapest-fuel answer may say, from the two numbers and the area state. */
function emptyAnswerText(language: Language, around: string, grade: string, radiusKm: number, c: Coverage, area: FuelAreaWording | undefined): string {
  const head = c.stationsInRadius === 0
    ? pick(language, { de: `Für ${around} liegen im Umkreis von ${radiusKm} km keine Tankstellenpreise vor.`, en: `No fuel prices are held within ${radiusKm} km of ${around}.`, ru: `Для ${around} в радиусе ${radiusKm} км цен на топливо нет.`, bg: `За ${around} в радиус от ${radiusKm} км няма цени на горивата.`, uk: `Для ${around} у радіусі ${radiusKm} км цін на пальне немає.`, ro: `Nu există prețuri la carburanți pe o rază de ${radiusKm} km în jurul ${around}.`, tr: `${around} çevresinde ${radiusKm} km yarıçapta akaryakıt fiyatı yok.` })
    : pick(language, { de: `${heldText(language, around, radiusKm, c.stationsInRadius)}, aber keine mit einem Preis für ${grade}.`, en: `${heldText(language, around, radiusKm, c.stationsInRadius)}, but none with a ${grade} price.`, ru: `${heldText(language, around, radiusKm, c.stationsInRadius)}, но ни одной с ценой на ${grade}.`, bg: `${heldText(language, around, radiusKm, c.stationsInRadius)}, но нито една с цена за ${grade}.`, uk: `${heldText(language, around, radiusKm, c.stationsInRadius)}, але жодної з ціною на ${grade}.`, ro: `${heldText(language, around, radiusKm, c.stationsInRadius)}, dar niciuna cu preț pentru ${grade}.`, tr: `${heldText(language, around, radiusKm, c.stationsInRadius)}, ancak hiçbirinde ${grade} fiyatı yok.` });
  if (c.nearestPricedM === null) {
    const noRadiusHelp = pick(language, { de: `${head} Auch im größtmöglichen Umkreis von ${FUEL_MAX_RADIUS_KM} km beobachten wir dort keine Tankstelle mit ${grade}-Preis — ein größerer Radius hilft hier also nicht.`, en: `${head} Within the largest radius the provider allows (${FUEL_MAX_RADIUS_KM} km) we watch no station there with a ${grade} price either, so a larger radius will not help.`, ru: `${head} И в максимально возможном радиусе ${FUEL_MAX_RADIUS_KM} км мы не отслеживаем там АЗС с ценой на ${grade} — так что больший радиус здесь не поможет.`, bg: `${head} И в най-големия възможен радиус от ${FUEL_MAX_RADIUS_KM} км не наблюдаваме там бензиностанция с цена за ${grade} — по-голям радиус тук няма да помогне.`, uk: `${head} І в максимально можливому радіусі ${FUEL_MAX_RADIUS_KM} км ми не відстежуємо там АЗС із ціною на ${grade} — тож більший радіус тут не допоможе.`, ro: `${head} Nici în raza maximă permisă de furnizor (${FUEL_MAX_RADIUS_KM} km) nu urmărim acolo vreo benzinărie cu preț pentru ${grade}, deci o rază mai mare nu ajută.`, tr: `${head} Sağlayıcının izin verdiği en büyük yarıçapta (${FUEL_MAX_RADIUS_KM} km) da orada ${grade} fiyatlı istasyon izlemiyoruz, yani daha büyük bir yarıçap işe yaramaz.` });
    const part = pick(language, { de: "Wir beobachten nur einen Teil der Tankstellen in Deutschland", en: "We watch only part of Germany's filling stations", ru: `Мы отслеживаем только часть АЗС Германии`, bg: `Наблюдаваме само част от бензиностанциите в Германия`, uk: `Ми відстежуємо лише частину АЗС Німеччини`, ro: `Urmărim doar o parte din benzinăriile Germaniei`, tr: `Almanya'daki akaryakıt istasyonlarının yalnızca bir kısmını izliyoruz` });
    if (area !== undefined) return `${noRadiusHelp} ${part}. ${fuelAreaText(language, area)}`;
    return c.stationsInRadius > 0
      ? pick(language, { de: `${noRadiusHelp} ${part}; die hier bekannten melden derzeit keinen ${grade}-Preis.`, en: `${noRadiusHelp} ${part}; the ones known here report no ${grade} price at the moment.`, ru: `${noRadiusHelp} ${part}; известные здесь сейчас не сообщают цену на ${grade}.`, bg: `${noRadiusHelp} ${part}; познатите тук в момента не съобщават цена за ${grade}.`, uk: `${noRadiusHelp} ${part}; відомі тут зараз не повідомляють ціну на ${grade}.`, ro: `${noRadiusHelp} ${part}; cele cunoscute aici nu raportează momentan niciun preț pentru ${grade}.`, tr: `${noRadiusHelp} ${part}; burada bilinenler şu anda ${grade} fiyatı bildirmiyor.` })
      : pick(language, { de: `${noRadiusHelp} ${part}, und diese Gegend gehört noch nicht dazu.`, en: `${noRadiusHelp} ${part}, and this area is not among them yet.`, ru: `${noRadiusHelp} ${part}, и этот район пока к ней не относится.`, bg: `${noRadiusHelp} ${part}, и този район още не е сред тях.`, uk: `${noRadiusHelp} ${part}, і цей район поки до неї не належить.`, ro: `${noRadiusHelp} ${part}, iar această zonă nu este încă printre ele.`, tr: `${noRadiusHelp} ${part} ve bu bölge henüz bunlar arasında değil.` });
  }
  if (c.nearestPricedM <= radiusKm * 1000) return head;
  const km = c.nearestPricedM / 1000;
  const suggest = Math.min(FUEL_MAX_RADIUS_KM, Math.ceil(km));
  const advice = pick(language, { de: `${head} Die nächste Tankstelle mit einem ${grade}-Preis liegt etwa ${kmText(c.nearestPricedM, language)} entfernt — mit einem Umkreis von ${suggest} km ist sie dabei.`, en: `${head} The nearest station with a ${grade} price is about ${kmText(c.nearestPricedM, language)} away — a radius of ${suggest} km reaches it.`, ru: `${head} Ближайшая АЗС с ценой на ${grade} находится примерно в ${kmText(c.nearestPricedM, language)} — радиус ${suggest} км её охватит.`, bg: `${head} Най-близката бензиностанция с цена за ${grade} е на около ${kmText(c.nearestPricedM, language)} — радиус от ${suggest} км я обхваща.`, uk: `${head} Найближча АЗС із ціною на ${grade} розташована приблизно за ${kmText(c.nearestPricedM, language)} — радіус ${suggest} км її охопить.`, ro: `${head} Cea mai apropiată benzinărie cu preț pentru ${grade} este la circa ${kmText(c.nearestPricedM, language)} — o rază de ${suggest} km o cuprinde.`, tr: `${head} ${grade} fiyatlı en yakın istasyon yaklaşık ${kmText(c.nearestPricedM, language)} uzaklıkta — ${suggest} km yarıçap ona ulaşır.` });
  return area === undefined ? advice : `${advice} ${fuelAreaText(language, area)}`;
}

const aroundOf = (label: string | null, at: LatLon): string => label ?? `${at.lat.toFixed(3)}, ${at.lon.toFixed(3)}`;

const cheapestRead = (ctx: ToolContext, args: Args, at: LatLon, radiusKm: number, fuel: string, limit: number) =>
  ctx.api.get<T.FuelStation[]>("listFuelOptions", { at: atParam(at), radius_m: radiusKm * 1000, fuel, sort: "price", limit, brand: str(args["brand"]), name: str(args["name"]), ...asArguments({ radius_m: "radius_km" }) });

export const findCheapestFuel: Handler = async (args, ctx): Promise<CallToolResult> => {
  const { language } = ctx;
  const pos = await position(args, ctx);
  if (isResult(pos)) return pos;
  const radiusKm = num(args["radius_km"]) ?? FUEL_DEFAULT_RADIUS_KM;
  const fuel = str(args["fuel"]) ?? "e10";
  const limit = num(args["limit"]) ?? CHEAPEST_LIMIT;
  const grade = gradeWord(fuel, language);
  const around = aroundOf(pos.label, pos.at);
  let r = await cheapestRead(ctx, args, pos.at, radiusKm, fuel, limit);
  if (r.data.length === 0) {
    const cover = await fuelCoverage(ctx, pos.at, radiusKm * 1000, fuel);
    const heldWithinSparse = cover.coverage === "priced_beyond" && radiusKm < FUEL_SPARSE_RADIUS_KM ? (await fuelCoverage(ctx, pos.at, FUEL_SPARSE_RADIUS_KM * 1000, fuel)).stationsInRadius : undefined;
    let area: FuelAreaWording | undefined;
    if (fuelDiscoverable(cover, radiusKm, heldWithinSparse)) {
      const outcome = await discover(ctx, pos.at);
      if (outcome === "settled") r = await cheapestRead(ctx, args, pos.at, radiusKm, fuel, limit);
      // A discovery THIS call started says so; one an earlier call started, still under way, is "fetching".
      area = outcome === "not_asked" ? (cover.coverage === "unknown" ? "unconfigured" : undefined) : outcome === "refused" ? "refused" : outcome === "joined" ? "fetching" : "discovering";
    }
    if (r.data.length === 0) {
      return toolResult([emptyAnswerText(language, around, grade, radiusKm, cover, area), ...osmFuelLines(language, withoutPrice(r))].join("\n"), [r.meta], language, {
        structured: { ...osmFuelData(withoutPrice(r), language).structured, place: around, fuel, radiusKm, stations: [], stationsInRadius: cover.stationsInRadius, nearestPricedKm: cover.nearestPricedM === null ? null : Math.round(cover.nearestPricedM) / 1000, maxRadiusKm: FUEL_MAX_RADIUS_KM, areaState: area ?? null, areaCoverage: cover.coverage },
      });
    }
  }
  // Old held prices: the refresher is asked; a refresh this ask made is read again and answered (stale fuel prices).
  const refreshed = await refreshOld(ctx, pos.at, r.data, fuel);
  if (refreshed === "fresh") {
    const again = await cheapestRead(ctx, args, pos.at, radiusKm, fuel, limit);
    if (again.data.length > 0) r = again;
  }
  // Cheapest first is said, so it is made true here (round 2.7.9 Q18, Q20: with no current price the API's rows
  // came in distance order): current prices first, each part by the asked grade's price, ties in the API's order.
  const rows = cheapestOrder(r.data, fuel);
  const details = await detailsOf(ctx, rows);
  const addresses = details.map((d) => d?.address ?? null);
  const isCurrent = (s: T.FuelStation): boolean => s.prices.some((x) => x.fuel === fuel && x.current);
  const noneCurrent = !rows.some(isCurrent);
  // Listed rows without a current price (stale or unpriced) stand below current ones, so a plain "cheapest first"
  // would be false once one of them is cheaper (#299).
  const listedNotCurrent = rows.filter((s) => !isCurrent(s)).length;
  const priced = (s: T.FuelStation): boolean => s.prices.some((x) => x.fuel === fuel);
  const hasStale = rows.some((s) => priced(s) && !isCurrent(s));
  const hasUnpriced = rows.some((s) => !priced(s));
  // What stands below the current prices: older prices, stations without one, or both.
  const after = hasStale && hasUnpriced
    ? pick(language, { de: "danach ältere oder keine Preise", en: "then older or no prices", ru: `затем более старые цены или без цен`, bg: `след това по-стари или без цени`, uk: `потім старіші ціни або без цін`, ro: `apoi prețuri mai vechi sau lipsă`, tr: `ardından daha eski fiyatlar veya fiyatsızlar` })
    : hasStale ? (pick(language, { de: "danach ältere", en: "then older prices", ru: `затем более старые`, bg: `след това по-стари`, uk: `потім старіші`, ro: `apoi prețuri mai vechi`, tr: `ardından daha eski fiyatlar` })) : pick(language, { de: "danach Tankstellen ohne Preis", en: "then stations without a price", ru: `затем АЗС без цены`, bg: `след това бензиностанции без цена`, uk: `потім АЗС без ціни`, ro: `apoi benzinării fără preț`, tr: `ardından fiyatı olmayan istasyonlar` });
  const head = noneCurrent
    ? pick(language, { de: `${grade} um ${around} (Umkreis ${radiusKm} km): Keine Tankstelle hat einen aktuellen ${grade}-Preis. Hier die zuletzt gemeldeten Preise, günstigste zuerst; sie können sich seitdem geändert haben:`, en: `${grade} around ${around} (within ${radiusKm} km): no station has a current ${grade} price. These are the last prices reported, cheapest first; they may have changed since:`, ru: `${grade} вокруг ${around} (радиус ${radiusKm} км): ни у одной АЗС нет актуальной цены на ${grade}. Вот последние сообщённые цены, сначала самые низкие; с тех пор они могли измениться:`, bg: `${grade} около ${around} (радиус ${radiusKm} км): нито една бензиностанция няма актуална цена за ${grade}. Ето последните съобщени цени, най-евтините първо; оттогава може да са се променили:`, uk: `${grade} навколо ${around} (радіус ${radiusKm} км): у жодної АЗС немає актуальної ціни на ${grade}. Ось останні повідомлені ціни, спочатку найнижчі; відтоді вони могли змінитися:`, ro: `${grade} în jurul ${around} (rază ${radiusKm} km): nicio benzinărie nu are un preț actual pentru ${grade}. Acestea sunt ultimele prețuri raportate, cele mai ieftine primele; între timp se pot fi schimbat:`, tr: `${around} çevresinde ${grade} (yarıçap ${radiusKm} km): hiçbir istasyonda güncel ${grade} fiyatı yok. En son bildirilen fiyatlar, en ucuzu önce; o zamandan beri değişmiş olabilirler:` })
    : listedNotCurrent > 0
      ? pick(language, { de: `${grade} um ${around} (Umkreis ${radiusKm} km), aktuelle Preise günstigste zuerst, ${after}:`, en: `${grade} around ${around} (within ${radiusKm} km), current prices cheapest first, ${after}:`, ru: `${grade} вокруг ${around} (радиус ${radiusKm} км), актуальные цены, сначала самые низкие, ${after}:`, bg: `${grade} около ${around} (радиус ${radiusKm} км), актуални цени, най-евтините първо, ${after}:`, uk: `${grade} навколо ${around} (радіус ${radiusKm} км), актуальні ціни, спочатку найнижчі, ${after}:`, ro: `${grade} în jurul ${around} (rază ${radiusKm} km), prețuri actuale, cele mai ieftine primele, ${after}:`, tr: `${around} çevresinde ${grade} (yarıçap ${radiusKm} km), güncel fiyatlar en ucuzu önce, ${after}:` })
      : pick(language, { de: `${grade} um ${around} (Umkreis ${radiusKm} km), günstigste zuerst:`, en: `${grade} around ${around} (within ${radiusKm} km), cheapest first:`, ru: `${grade} вокруг ${around} (радиус ${radiusKm} км), сначала самые низкие цены:`, bg: `${grade} около ${around} (радиус ${radiusKm} км), най-евтините първо:`, uk: `${grade} навколо ${around} (радіус ${radiusKm} км), спочатку найнижчі ціни:`, ro: `${grade} în jurul ${around} (rază ${radiusKm} km), cele mai ieftine primele:`, tr: `${around} çevresinde ${grade} (yarıçap ${radiusKm} km), en ucuzu önce:` });
  const now = new Date();
  const lines = rows.map((s, i) => {
    const p = s.prices.find((x) => x.fuel === fuel);
    return `${i + 1}. ${stationLabel(s, addresses[i] ?? null, language)} — ${p === undefined ? "–" : `${fmtPrice(p.priceEur, language)}, ${refreshedText(p.reportedAt, language, now)}`}, ${kmText(s.distanceM ?? 0, language)}, ${wholeDayOpen(details[i] ?? null, s, language, now) ?? observedOpen(s, language, now)}`;
  });
  // With no current price at all the head says it.
  const older = hasStale && !noneCurrent ? `\n${olderPricesNote(language)}` : "";
  const short = rows.length >= limit
    ? ""
    : pick(language, { de: `\nPreise liegen mir nur für ${rows.length === 1 ? "eine Tankstelle" : `${rows.length} Tankstellen`} im Umkreis von ${radiusKm} km vor (${grade}, gewünscht: ${limit})${radiusKm < FUEL_MAX_RADIUS_KM ? ` — ein größerer Umkreis (bis ${FUEL_MAX_RADIUS_KM} km) findet vielleicht mehr` : ""}.`, en: `\nI hold a ${grade} price for only ${rows.length === 1 ? "one station" : `${rows.length} stations`} within ${radiusKm} km (asked for: ${limit})${radiusKm < FUEL_MAX_RADIUS_KM ? ` — a wider radius (up to ${FUEL_MAX_RADIUS_KM} km) may find more` : ""}.`, ru: `\nЦены есть у меня только для ${rows.length} АЗС в радиусе ${radiusKm} км (${grade}, запрошено: ${limit})${radiusKm < FUEL_MAX_RADIUS_KM ? ` — больший радиус (до ${FUEL_MAX_RADIUS_KM} км), возможно, найдёт больше` : ""}.`, bg: `\nИмам цени само за ${rows.length === 1 ? "една бензиностанция" : `${rows.length} бензиностанции`} в радиус от ${radiusKm} км (${grade}, поискани: ${limit})${radiusKm < FUEL_MAX_RADIUS_KM ? ` — по-голям радиус (до ${FUEL_MAX_RADIUS_KM} км) може да намери повече` : ""}.`, uk: `\nЦіни є в мене лише для ${rows.length} АЗС у радіусі ${radiusKm} км (${grade}, запитано: ${limit})${radiusKm < FUEL_MAX_RADIUS_KM ? ` — більший радіус (до ${FUEL_MAX_RADIUS_KM} км), можливо, знайде більше` : ""}.`, ro: `\nAm un preț pentru ${grade} doar la ${rows.length === 1 ? "o benzinărie" : `${rows.length} ${roDe(rows.length)}benzinării`} pe o rază de ${radiusKm} km (cerute: ${limit})${radiusKm < FUEL_MAX_RADIUS_KM ? ` — o rază mai mare (până la ${FUEL_MAX_RADIUS_KM} km) poate găsi mai multe` : ""}.`, tr: `\n${radiusKm} km yarıçapta yalnızca ${rows.length} istasyon için ${grade} fiyatım var (istenen: ${limit})${radiusKm < FUEL_MAX_RADIUS_KM ? ` — daha geniş bir yarıçap (en fazla ${FUEL_MAX_RADIUS_KM} km) daha fazlasını bulabilir` : ""}.` });
  // Today's sentence on the held stations the ranking leaves out for want of a current price; then the
  // unpriced OpenStreetMap stations, when the API lists them.
  const q = ((r.meta as { query?: Record<string, unknown> }).query ?? {}) as { stationsWithoutCurrentPrice?: number; stationsInRadius?: number};
  // With no current price at all the head says so; "not in the ranking" would contradict the list below it.
  // The API counts every held station without a current price, the listed ones too: those are shown, marked, so
  // only the rest are "not in the ranking" (#299).
  const uncovered = noneCurrent ? "" : unrankedLine(language, Math.max(0, (q.stationsWithoutCurrentPrice ?? 0) - listedNotCurrent), q.stationsInRadius ?? 0, grade);
  const osm = osmFuelLines(language, withoutPrice(r));
  const observed = rows.flatMap((s) => s.prices.filter((p) => p.fuel === fuel).map((p) => p.reportedAt)).sort();
  // Today's stamp: the oldest price observation ranked (oldestObservedAt), not the feed's last write.
  const stamp = observed.length === 0 ? {} : { asOf: observed[0]! };
  const refreshing = refreshingText(refreshed, language).map((x) => `\n${x}`).join("");
  return toolResult(`${head}\n${lines.join("\n")}${older}${short}${uncovered}${osm.length === 0 ? "" : `\n${osm.join("\n")}`}${refreshing}`, [r.meta], language, { ...stamp, ...osmFuelData(withoutPrice(r), language) });
};

/** The mapped stations the answer names beside its priced ones. */
const withoutPrice = (r: Envelope<unknown>): readonly T.OsmFuelStation[] => (r as FuelEnvelope<unknown, T.OsmFuelStation>).osmWithoutPrice ?? [];

/** The rows cheapest first by `fuel`: current prices before older ones, unpriced last, equal prices in the API's order (the sort is stable). */
export function cheapestOrder(rows: readonly T.FuelStation[], fuel: string): T.FuelStation[] {
  const key = (s: T.FuelStation): [number, number] => {
    const p = s.prices.find((x) => x.fuel === fuel);
    return p === undefined ? [2, 0] : [p.current ? 0 : 1, p.priceEur];
  };
  return rows.map((s) => ({ s, k: key(s) })).sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1]).map((x) => x.s);
}

/**
 * "diesel 2.500 €/l, Super E10 2.340 €/l, refreshed 12 minutes ago (13:21)": the asked grade, else every grade held.
 * One time for all of them where they were checked together, else each price's own.
 */
function pricesText(s: T.FuelStation, fuel: string | undefined, language: Language, now: Date): string {
  const ps = s.prices.filter((p) => fuel === undefined || p.fuel === fuel).sort((a, b) => GRADE_ORDER.indexOf(a.fuel) - GRADE_ORDER.indexOf(b.fuel));
  if (ps.length === 0) return pick(language, { de: "noch kein Preis", en: "no price yet", ru: `цены пока нет`, bg: `още няма цена`, uk: `ціни поки немає`, ro: `încă fără preț`, tr: `henüz fiyat yok` });
  const said = ps.map((p) => ({ price: `${gradeWord(p.fuel, language)} ${fmtPrice(p.priceEur, language)}`, at: refreshedText(p.reportedAt, language, now) }));
  const at = said[0]!.at;
  return said.every((x) => x.at === at) ? `${said.map((x) => x.price).join(", ")}, ${at}` : said.map((x) => `${x.price}, ${x.at}`).join("; ");
}

/** opennessText without the hours' date, which the contract does not carry. */
function openness(s: T.FuelStation, language: Language, now: Date): string {
  const state = openingNow(s, language, now);
  if (state !== undefined) return state;
  return pick(language, { de: "Öffnung unbekannt", en: "opening state unknown", ru: `режим работы неизвестен`, bg: `дали е отворено, е неизвестно`, uk: `режим роботи невідомий`, ro: `stare de deschidere necunoscută`, tr: `açık olup olmadığı bilinmiyor` });
}

const STATIONS = { de: ["Tankstelle", "Tankstellen"], en: ["station", "stations"], ru: ["АЗС", "АЗС"], bg: ["бензиностанция", "бензиностанции"], uk: ["АЗС", "АЗС"], ro: ["benzinărie", "benzinării"], tr: ["istasyon", "istasyon"] } as const;
const counted = (language: Language, n: number): string => `${n} ${language === "ro" ? roDe(n) : ""}${STATIONS[language][n === 1 ? 0 : 1]}`;

export const findFuelStation: Handler = async (args, ctx): Promise<CallToolResult> => {
  const { language } = ctx;
  const pos = await position(args, ctx);
  if (isResult(pos)) return pos;
  const radiusKm = num(args["radius_km"]) ?? FUEL_DEFAULT_RADIUS_KM;
  const fuel = str(args["fuel"]);
  const read = () => ctx.api.get<T.FuelStation[]>("listFuelOptions", {
    at: atParam(pos.at), radius_m: radiusKm * 1000, fuel, brand: str(args["brand"]), name: str(args["name"]),
    open_now: bool(args["open_now"]), open_at: str(args["open_at"]), whole_day: bool(args["whole_day"]), sort: str(args["sort"]) ?? "distance", limit: num(args["limit"]), ...asArguments({ radius_m: "radius_km" }),
  });
  let r = await read();
  // Old held prices: the refresher is asked; a refresh this ask made is read again and answered (stale fuel prices).
  const refreshed = r.data.length === 0 ? "none" : await refreshOld(ctx, pos.at, r.data, fuel);
  if (refreshed === "fresh") {
    const again = await read();
    if (again.data.length > 0) r = again;
  }
  const around = aroundOf(pos.label, pos.at);
  const q = ((r.meta as { query?: Record<string, unknown> }).query ?? {}) as { droppedClosed?: number; droppedUnknown?: number; droppedNotWholeDay?: number; openAt?: string | null };
  const filterWords: string[] = [];
  if (fuel !== undefined) filterWords.push(gradeWord(fuel, language));
  if (str(args["brand"]) !== undefined) filterWords.push(pick(language, { de: `Marke ${str(args["brand"])}`, en: `brand ${str(args["brand"])}`, ru: `марка ${str(args["brand"])}`, bg: `марка ${str(args["brand"])}`, uk: `марка ${str(args["brand"])}`, ro: `marca ${str(args["brand"])}`, tr: `marka ${str(args["brand"])}` }));
  if (str(args["name"]) !== undefined) filterWords.push(pick(language, { de: `Name enthält "${str(args["name"])}"`, en: `name contains "${str(args["name"])}"`, ru: `название содержит «${str(args["name"])}»`, bg: `името съдържа „${str(args["name"])}“`, uk: `назва містить «${str(args["name"])}»`, ro: `numele conține „${str(args["name"])}”`, tr: `adında "${str(args["name"])}" geçiyor` }));
  if (args["whole_day"] === true) filterWords.push(pick(language, { de: "durchgehend geöffnet", en: "open 24 h", ru: `круглосуточно`, bg: `денонощно`, uk: `цілодобово`, ro: `deschis non-stop`, tr: `24 saat açık` }));
  if (args["open_now"] === true) filterWords.push(pick(language, { de: "jetzt geöffnet", en: "open now", ru: `открыто сейчас`, bg: `отворено сега`, uk: `відчинено зараз`, ro: `deschis acum`, tr: `şu anda açık` }));
  if (str(args["open_at"]) !== undefined && typeof q.openAt === "string") filterWords.push(pick(language, { de: `geöffnet am ${berlinIso(q.openAt)}`, en: `open at ${berlinIso(q.openAt)}`, ru: `открыто в ${berlinIso(q.openAt)}`, bg: `отворено в ${berlinIso(q.openAt)}`, uk: `відчинено о ${berlinIso(q.openAt)}`, ro: `deschis la ${berlinIso(q.openAt)}`, tr: `${berlinIso(q.openAt)} saatinde açık` }));
  const filters = filterWords.length === 0 ? "" : ` — ${filterWords.join(", ")}`;
  const notes: string[] = [];
  const unknown = q.droppedUnknown ?? 0;
  if (unknown > 0) {
    notes.push(pick(language, { de: `${counted(language, unknown)} in der Nähe habe ich weggelassen, weil ihre Öffnungszeiten hier nicht bekannt sind — ${unknown === 1 ? "sie kann" : "sie können"} trotzdem offen sein.`, en: `${counted(language, unknown)} nearby ${unknown === 1 ? "was" : "were"} left out because ${unknown === 1 ? "its" : "their"} opening hours are not known here — ${unknown === 1 ? "it" : "they"} may well be open.`, ru: `Поблизости ${counted(language, unknown)} я не показал, потому что их часы работы здесь неизвестны — они вполне могут быть открыты.`, bg: `${counted(language, unknown)} наблизо пропуснах, защото работното им време тук не е известно — въпреки това може да са отворени.`, uk: `Поблизу ${counted(language, unknown)} я не показав, бо їхні години роботи тут невідомі — вони цілком можуть бути відчинені.`, ro: `Am omis ${counted(language, unknown)} din apropiere, pentru că programul lor nu este cunoscut aici — pot fi totuși deschise.`, tr: `Yakındaki ${counted(language, unknown)} çalışma saatleri burada bilinmediği için dışarıda bırakıldı — yine de açık olabilirler.` }));
  }
  const closed = q.droppedClosed ?? 0;
  if (closed > 0) notes.push(pick(language, { de: `${closed} weitere sind zu dieser Zeit laut Öffnungszeiten geschlossen.`, en: `${closed} more are closed at that time according to their opening hours.`, ru: `Ещё ${closed} в это время закрыты по часам работы.`, bg: `Още ${closed} са затворени по това време според работното си време.`, uk: `Ще ${closed} у цей час зачинені за годинами роботи.`, ro: `Încă ${closed} sunt închise la acea oră conform programului.`, tr: `${closed} istasyon daha çalışma saatlerine göre o saatte kapalı.` }));
  const notWholeDay = q.droppedNotWholeDay ?? 0;
  if (notWholeDay > 0) {
    notes.push(pick(language, { de: `${counted(language, notWholeDay)} ${notWholeDay === 1 ? "ist" : "sind"} nicht als durchgehend geöffnet gemeldet.`, en: `${counted(language, notWholeDay)} ${notWholeDay === 1 ? "is" : "are"} not reported as open around the clock.`, ru: `${counted(language, notWholeDay)}: не заявлены как круглосуточные.`, bg: `${counted(language, notWholeDay)} не са обявени като денонощни.`, uk: `${counted(language, notWholeDay)}: не заявлені як цілодобові.`, ro: `${counted(language, notWholeDay)} nu sunt raportate ca deschise non-stop.`, tr: `${counted(language, notWholeDay)} 24 saat açık olarak bildirilmemiş.` }));
  }
  if (r.data.length === 0) {
    const matching = filters === "" ? "" : ` (${filterWords.join(", ")})`;
    const cover = await fuelCoverage(ctx, pos.at, radiusKm * 1000, fuel);
    const area = readOnlyAreaWording(cover, radiusKm);
    let empty: string;
    if (cover.coverage === "held") {
      const held = heldText(language, around, radiusKm, cover.stationsInRadius);
      empty = filters === "" ? `${held}.` : pick(language, { de: `${held}, aber keine, auf die das zutrifft${matching}.`, en: `${held}, but none matching that${matching}.`, ru: `${held}, но ни одной, к которой это подходит${matching}.`, bg: `${held}, но нито една, за която това важи${matching}.`, uk: `${held}, але жодної, до якої це підходить${matching}.`, ro: `${held}, dar niciuna care să corespundă${matching}.`, tr: `${held}, ancak buna uyan yok${matching}.` });
    } else {
      empty = filters === ""
        ? pick(language, { de: `Ich finde um ${around} im Umkreis von ${radiusKm} km keine Tankstelle.`, en: `I find no filling station within ${radiusKm} km of ${around}.`, ru: `Я не нахожу АЗС в радиусе ${radiusKm} км вокруг ${around}.`, bg: `Не намирам бензиностанция в радиус от ${radiusKm} км около ${around}.`, uk: `Я не знаходжу АЗС у радіусі ${radiusKm} км навколо ${around}.`, ro: `Nu găsesc nicio benzinărie pe o rază de ${radiusKm} km în jurul ${around}.`, tr: `${around} çevresinde ${radiusKm} km yarıçapta akaryakıt istasyonu bulamıyorum.` })
        : pick(language, { de: `Ich finde um ${around} im Umkreis von ${radiusKm} km keine Tankstelle, auf die das zutrifft${matching}.`, en: `I find no filling station within ${radiusKm} km of ${around} matching that${matching}.`, ru: `Я не нахожу АЗС в радиусе ${radiusKm} км вокруг ${around}, к которой это подходит${matching}.`, bg: `Не намирам бензиностанция в радиус от ${radiusKm} км около ${around}, за която това важи${matching}.`, uk: `Я не знаходжу АЗС у радіусі ${radiusKm} км навколо ${around}, до якої це підходить${matching}.`, ro: `Nu găsesc nicio benzinărie pe o rază de ${radiusKm} km în jurul ${around} care să corespundă${matching}.`, tr: `${around} çevresinde ${radiusKm} km yarıçapta buna uyan akaryakıt istasyonu bulamıyorum${matching}.` });
    }
    if (cover.coverage === "priced_beyond" && cover.nearestPricedM !== null) {
      const suggest = Math.min(FUEL_MAX_RADIUS_KM, Math.ceil(cover.nearestPricedM / 1000));
      const g = fuel === undefined ? "" : pick(language, { de: ` für ${gradeWord(fuel, "de")}`, en: ` ${gradeWord(fuel, "en")}`, ru: ` на ${gradeWord(fuel, language)}`, bg: ` за ${gradeWord(fuel, language)}`, uk: ` на ${gradeWord(fuel, language)}`, ro: ` pentru ${gradeWord(fuel, language)}`, tr: ` ${gradeWord(fuel, language)}` });
      const filtered = filterWords.length > (fuel === undefined ? 0 : 1);
      empty += pick(language, { de: ` Die nächste Tankstelle mit einem Preis${g} liegt etwa ${kmText(cover.nearestPricedM, language)} entfernt — mit einem Umkreis von ${suggest} km ist sie dabei${filtered ? "; ob sie zu den übrigen Angaben passt, ist damit nicht gesagt" : ""}.`, en: ` The nearest station with a${g} price is about ${kmText(cover.nearestPricedM, language)} away — a radius of ${suggest} km reaches it${filtered ? "; whether it matches the other filters is not said by that" : ""}.`, ru: ` Ближайшая АЗС с ценой${g} находится примерно в ${kmText(cover.nearestPricedM, language)} — радиус ${suggest} км её охватит${filtered ? "; подходит ли она к остальным условиям, этим не сказано" : ""}.`, bg: ` Най-близката бензиностанция с цена${g} е на около ${kmText(cover.nearestPricedM, language)} — радиус от ${suggest} км я обхваща${filtered ? "; дали отговаря на останалите условия, с това не е казано" : ""}.`, uk: ` Найближча АЗС із ціною${g} розташована приблизно за ${kmText(cover.nearestPricedM, language)} — радіус ${suggest} км її охопить${filtered ? "; чи підходить вона до інших умов, цим не сказано" : ""}.`, ro: ` Cea mai apropiată benzinărie cu preț${g} este la circa ${kmText(cover.nearestPricedM, language)} — o rază de ${suggest} km o cuprinde${filtered ? "; dacă îndeplinește celelalte filtre nu rezultă de aici" : ""}.`, tr: ` ${g.trim() === "" ? "Fiyatlı" : `${g.trim()} fiyatlı`} en yakın istasyon yaklaşık ${kmText(cover.nearestPricedM, language)} uzaklıkta — ${suggest} km yarıçap ona ulaşır${filtered ? "; diğer filtrelere uyup uymadığı bundan anlaşılmaz" : ""}.` });
    }
    const advice = area === undefined ? "" : ` ${fuelAreaText(language, area)}`;
    return toolResult([empty + advice, ...notes, ...osmFuelLines(language, withoutPrice(r))].join("\n"), [r.meta], language, {
      structured: { ...osmFuelData(withoutPrice(r), language).structured, place: around, stations: [], radiusKm, fuel: fuel ?? null, sort: str(args["sort"]) ?? "distance", areaCoverage: cover.coverage, stationsInRadius: cover.stationsInRadius, areaState: area ?? null },
    });
  }
  const details = await detailsOf(ctx, r.data);
  const now = new Date();
  const head = pick(language, { de: `Tankstellen um ${around} (Umkreis ${radiusKm} km)${filters}:`, en: `Filling stations around ${around} (within ${radiusKm} km)${filters}:`, ru: `АЗС вокруг ${around} (радиус ${radiusKm} км)${filters}:`, bg: `Бензиностанции около ${around} (радиус ${radiusKm} км)${filters}:`, uk: `АЗС навколо ${around} (радіус ${radiusKm} км)${filters}:`, ro: `Benzinării în jurul ${around} (rază ${radiusKm} km)${filters}:`, tr: `${around} çevresindeki akaryakıt istasyonları (yarıçap ${radiusKm} km)${filters}:` });
  const lines = r.data.map((s, i) => {
    const d = details[i] ?? null;
    return `${i + 1}. ${stationLabel(s, d?.address ?? null, language)} — ${[pricesText(s, fuel, language, now), kmText(s.distanceM ?? 0, language), hoursOpenness(d, language, now) ?? openness(s, language, now)].join(", ")}`;
  });
  // Today's block of the stations OpenStreetMap maps without a price, when the API lists them.
  const osm = osmFuelLines(language, withoutPrice(r));
  // Today's stamp: the newest price observation among the stations shown, not the feed's last write.
  const newest = r.data.flatMap((s) => s.prices.filter((p) => fuel === undefined || p.fuel === fuel).map((p) => p.reportedAt)).sort().at(-1);
  const older = r.data.some((s) => s.prices.some((p) => (fuel === undefined || p.fuel === fuel) && !p.current)) ? [olderPricesNote(language)] : [];
  const refreshing = refreshingText(refreshed, language);
  return toolResult([head, ...lines, ...older, ...notes, ...osm, ...refreshing].join("\n"), [r.meta], language, { ...(newest === undefined ? {} : { asOf: newest }), ...osmFuelData(withoutPrice(r), language) });
};
