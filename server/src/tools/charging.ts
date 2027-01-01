/**
 * find_charging_station, in today's server's words (main tools/find_charging_station.ts): the head "Laden um
 * Hannover (Umkreis 20 km, CCS2), nächste zuerst, Standorte ganz außer Betrieb zuletzt:", one numbered line per
 * site, the note that "keine Statusdaten" is unknown and not free; with nothing matching, the sites the circle
 * holds without the filter ("kenne ich 4 Ladestandorte, aber keinen (CCS2, ≥ 50 kW)").
 *
 * The API folds one place's records into one item (group=place), whatever is asked: its label is its name and address,
 * never a record id, with its plugs, price per kWh, terms, live counts and their time, the register flag and release, and
 * the site id a charger watch takes. An API before 2.42.0 refuses the grouping with max_power_kw, operator or conditions:
 * then each record is a line, named by its name or operator, else "Charging station, operator unknown", never by its id.
 * A site whose data's publication the API gives (sourceVersion) says it, apart from the status time.
 */
import { nameData, placeName, type Naming } from "./place-name.js";
import { asArguments, refusesValue, type Envelope, type Params } from "../api/client.js";
import { feesData, feesUnread, pricesOfPoints, pricesText, taxNotStated } from "./charging-fees.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type * as T from "../api/types.js";
import { berlinDay, berlinTime, decimalMark, localDay, pick, toolResult, type Language, roDe } from "../presentation.js";
import { atParam, bool, isResult, num, position, str, strs, type Args, type Handler, type ToolContext } from "./context.js";
import { clock, kmText, registerCaveat } from "./nearby.js";
import { aroundText } from "./weather-words.js";
import { wordOf } from "./closed-list.js";
import { factsData, hoursSaid, placeFacts as statedFacts, withFacts } from "./place-facts.js";

/** Today's default and largest radius. */
const CHARGING_RADIUS_KM = 10;
const CHARGING_MAX_RADIUS_KM = 25;

function CONNECTOR_WORD(): Readonly<Record<string, Readonly<Record<Language, string>>>> {
  return {
  ccs2: { de: "CCS2", en: "CCS2", ru: "CCS2", bg: "CCS2", uk: "CCS2", ro: "CCS2", tr: "CCS2" }, type2: { de: "Typ 2", en: "Type 2", ru: `Type 2`, bg: `Type 2`, uk: `Type 2`, ro: `Type 2`, tr: `Tip 2` }, chademo: { de: "CHAdeMO", en: "CHAdeMO", ru: "CHAdeMO", bg: "CHAdeMO", uk: "CHAdeMO", ro: "CHAdeMO", tr: "CHAdeMO" }, mcs: { de: "MCS", en: "MCS", ru: "MCS", bg: "MCS", uk: "MCS", ro: "MCS", tr: "MCS" },
};
}
function TERM_WORDS(): Readonly<Record<Language, Readonly<Record<string, string>>>> {
  return {
  de: { open247: "rund um die Uhr", card: "Kartenzahlung am Gerät", free: "kostenlos", public: "öffentlich zugänglich" },
  en: { open247: "open 24/7", card: "card at the charger", free: "free of charge", public: "open to the public" }, ru: { open247: "круглосуточно", card: "оплата картой на станции", free: "бесплатно", public: "общедоступно" }, bg: { open247: "денонощно", card: "плащане с карта на станцията", free: "безплатно", public: "обществено достъпно" }, uk: { open247: "цілодобово", card: "оплата карткою на станції", free: "безкоштовно", public: "загальнодоступно" }, ro: { open247: "non-stop", card: "plată cu cardul la stație", free: "gratuit", public: "accesibil publicului" }, tr: { open247: "7/24 açık", card: "şarj cihazında kartla ödeme", free: "ücretsiz", public: "herkese açık" },
};
}

/** "50 kW", "7,4 kW" (main fmtKw). */
const kw = (n: number, language: Language): string => `${String(n).replace(".", decimalMark(language))} kW`;

/** The asked filters as today's head and sentences name them (main filterWordsOf). */
function filterWordsOf(args: Args, language: Language): string[] {
  const words: string[] = [];
  const connector = str(args["connector"]);
  if (connector !== undefined) words.push(CONNECTOR_WORD()[connector]?.[language] ?? connector);
  const min = num(args["min_power_kw"]);
  if (min !== undefined) words.push(`≥ ${kw(min, language)}`);
  const max = num(args["max_power_kw"]);
  if (max !== undefined) words.push(`≤ ${kw(max, language)}`);
  const operator = str(args["operator"]);
  if (operator !== undefined) words.push(pick(language, { de: `Betreiber ${operator.trim()}`, en: `operator ${operator.trim()}`, ru: `оператор ${operator.trim()}`, bg: `оператор ${operator.trim()}`, uk: `оператор ${operator.trim()}`, ro: `operator ${operator.trim()}`, tr: `işletmeci ${operator.trim()}` }));
  for (const t of strs(args["conditions"]) ?? []) words.push(TERM_WORDS()[language][t] ?? t);
  return words;
}

type Tally = { available: number; occupied: number; outOfOrder: number; unknown: number; stale: number };
function tally(s: T.ChargingSite): Tally {
  const t: Tally = { available: 0, occupied: 0, outOfOrder: 0, unknown: 0, stale: 0 };
  for (const p of s.chargePoints ?? []) {
    const st = p.availability?.state;
    if (st === "available") t.available++;
    else if (st === "occupied" || st === "reserved") t.occupied++;
    else if (st === "out_of_order") t.outOfOrder++;
    else if (st === "stale") t.stale++;
    else t.unknown++;
  }
  return t;
}

/**
 * A record's status as a place's is counted (ChargingPlace.status): the current reports with the newest one's time; with
 * none, stale reports by their newest time alone (their counts are not published). Null when no point has a report.
 */
function recordStatus(s: T.ChargingSite, t: Tally): PlaceStatus | null {
  const known = t.available + t.occupied + t.outOfOrder;
  if (known + t.stale === 0) return null;
  const counted = known > 0 ? ["available", "occupied", "reserved", "out_of_order"] : ["stale"];
  const observedAt = (s.chargePoints ?? []).flatMap((p) => (p.availability !== null && counted.includes(p.availability.state) ? [p.availability.observedAt] : []))
    .reduce((x, y) => (new Date(y).getTime() > new Date(x).getTime() ? y : x));
  return { free: t.available, occupied: t.occupied, outOfOrder: t.outOfOrder, total: known === 0 ? t.unknown : known + t.unknown + t.stale, observedAt, stale: known === 0 };
}

const wholeOutOfOrder = (t: Tally): boolean => t.outOfOrder > 0 && t.available + t.occupied + t.unknown + t.stale === 0;

/** "8 h 17 min ago", "42 min ago", "under 1 min ago": how long ago a status was confirmed. */
function ageText(ms: number, language: Language): string {
  const min = Math.floor(ms / 60_000);
  if (min < 1) return pick(language, { de: "vor weniger als 1 min", en: "under 1 min ago", ru: `менее 1 мин назад`, bg: `преди по-малко от 1 мин`, uk: `менш ніж 1 хв тому`, ro: `acum mai puțin de 1 min`, tr: `1 dakikadan kısa süre önce` });
  const h = Math.floor(min / 60);
  const span = h === 0 ? `${min} min` : `${h} h${min % 60 === 0 ? "" : ` ${min % 60} min`}`;
  return pick(language, { de: `vor ${span}`, en: `${span} ago`, ru: `${span} назад`, bg: `преди ${span}`, uk: `${span} тому`, ro: `acum ${span}`, tr: `${span} önce` });
}

type PlaceStatus = NonNullable<T.ChargingPlace["status"]>;
/**
 * A place's live counts (ChargingPlace.status), or a record's (recordStatus): "2 of 3 free, 1 without status (as of 09:36)"; a status no point
 * confirms now (stale) leads with its last counts and says how old it is: "7 free, 1 occupied, status from 09:36
 * (8 h 17 min ago) — possibly out of date". null: no point has a status, "no status data", never 0.
 */
export function placeStatusText(st: PlaceStatus | null, language: Language, now: Date): string {
  if (st === null) return pick(language, { de: "keine Statusdaten", en: "no status data", ru: `нет данных о статусе`, bg: `няма данни за статуса`, uk: `немає даних про статус`, ro: `fără date de stare`, tr: `durum verisi yok` });
  const unknown = Math.max(0, st.total - st.free - st.occupied - st.outOfOrder);
  const unknownTail = unknown === 0 ? "" : pick(language, { de: `, ${unknown} ohne Status`, en: `, ${unknown} without status`, ru: `, ${unknown} без статуса`, bg: `, ${unknown} без статус`, uk: `, ${unknown} без статусу`, ro: `, ${unknown} fără stare`, tr: `, ${unknown} durumu bilinmiyor` });
  const at = clock(st.observedAt, language, now);
  if (st.stale) {
    const ms = now.getTime() - new Date(st.observedAt).getTime();
    const when = ms >= 0 && ms < 86_400_000 ? `${at} (${ageText(ms, language)})` : at;
    const counts = [
      st.free > 0 ? `${st.free} ${pick(language, { de: "frei", en: "free", ru: `свободно`, bg: `свободни`, uk: `вільно`, ro: `libere`, tr: `boş` })}` : null,
      st.occupied > 0 ? `${st.occupied} ${pick(language, { de: "belegt", en: "occupied", ru: `занято`, bg: `заети`, uk: `зайнято`, ro: `ocupate`, tr: `dolu` })}` : null,
      st.outOfOrder > 0 ? `${st.outOfOrder} ${pick(language, { de: "außer Betrieb", en: "out of order", ru: `не работает`, bg: `не работят`, uk: `не працює`, ro: `defecte`, tr: `arızalı` })}` : null,
    ].filter((x): x is string => x !== null);
    return `${counts.length === 0 ? "" : `${counts.join(", ")}, `}${pick(language, { de: `Status von ${when} — möglicherweise veraltet`, en: `status from ${when} — possibly out of date`, ru: `статус от ${when} — возможно, устарел`, bg: `статус от ${when} — възможно е да е остарял`, uk: `статус від ${when} — можливо, застарілий`, ro: `stare din ${when} — posibil depășită`, tr: `${when} tarihli durum — güncel olmayabilir` })}${unknownTail}`;
  }
  const stamp = pick(language, { de: ` (Stand ${at})`, en: ` (as of ${at})`, ru: ` (по состоянию на ${at})`, bg: ` (към ${at})`, uk: ` (станом на ${at})`, ro: ` (situația la ${at})`, tr: ` (veri zamanı ${at})` });
  const known = st.free + st.occupied + st.outOfOrder;
  if (st.free > 0) return `${pick(language, { de: `${st.free} von ${known} frei`, en: `${st.free} of ${known} free`, ru: `свободно ${st.free} из ${known}`, bg: `свободни ${st.free} от ${known}`, uk: `вільно ${st.free} з ${known}`, ro: `${st.free} din ${known} libere`, tr: `${known} noktadan ${st.free} boş` })}${unknownTail}${stamp}`;
  const broken = st.outOfOrder > 0 ? (pick(language, { de: `, ${st.outOfOrder} außer Betrieb`, en: `, ${st.outOfOrder} out of order`, ru: `, ${st.outOfOrder} не работает`, bg: `, ${st.outOfOrder} не работят`, uk: `, ${st.outOfOrder} не працює`, ro: `, ${st.outOfOrder} defecte`, tr: `, ${st.outOfOrder} arızalı` })) : "";
  if (st.occupied > 0) return `${pick(language, { de: "belegt", en: "occupied", ru: `занято`, bg: `заето`, uk: `зайнято`, ro: `ocupat`, tr: `dolu` })}${broken}${unknownTail}${stamp}`;
  if (st.outOfOrder > 0) return `${pick(language, { de: "außer Betrieb", en: "out of order", ru: `не работает`, bg: `не работи`, uk: `не працює`, ro: `defect`, tr: `arızalı` })}${unknownTail}${stamp}`;
  return pick(language, { de: "keine Statusdaten", en: "no status data", ru: `нет данных о статусе`, bg: `няма данни за статуса`, uk: `немає даних про статус`, ro: `fără date de stare`, tr: `durum verisi yok` });
}

/**
 * "0.57 €/kWh net", "0,489 €/kWh brutto": the price as the API publishes it, to its three decimals with trailing zeros
 * trimmed (0.590 is "0,59"), never rounded to cents; its basis said, and that the tax is not stated for any other than
 * net or gross; null for an absent price, never 0.
 */
export function priceText(price: T.ChargingPlace["price"], language: Language): string | null {
  if (price === null) return null;
  const n = price.amount.toFixed(3).replace(/\.?0+$/u, "");
  const words: Record<T.PriceBasis, string> = {
    net: pick(language, { de: "netto", en: "net", ru: `нетто`, bg: `нето`, uk: `нетто`, ro: `net`, tr: `net` }),
    gross: pick(language, { de: "brutto", en: "gross", ru: `брутто`, bg: `бруто`, uk: `брутто`, ro: `brut`, tr: `brüt` }),
    not_stated: `(${taxNotStated(language)})`,
  };
  const basis = wordOf(words, price.basis) ?? words.not_stated;
  return `${n.replace(".", decimalMark(language))} €/kWh ${basis}`;
}

/**
 * A site's publication as its source states it (sourceVersion): a date alone, or a time with its zone. Undefined for
 * none and for anything else (no such day, a time without a zone), so an unreadable value is never said or passed on.
 */
export function publicationOf(value: string | null | undefined): string | undefined {
  const [stated, day] = /^(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/u.exec(value ?? "") ?? [];
  if (stated === undefined || Number.isNaN(new Date(stated).getTime())) return undefined;
  // A day past its month's end would roll over into the next month.
  return new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day ? stated : undefined;
}

/** "address and charge points published on 2026-12-22 14:00", never readable as the status's time: a time in Berlin, a date alone as that day; nothing where none is stated. */
export function publishedText(value: string | null | undefined, language: Language): string[] {
  const stated = publicationOf(value);
  if (stated === undefined) return [];
  const timed = stated.includes("T");
  // Noon keeps a date alone on its own day in Berlin.
  const moment = timed ? stated : `${stated}T12:00:00Z`;
  const day = language === "en" ? berlinDay(new Date(moment)) : localDay(moment, language, true);
  const at = timed ? `${day} ${berlinTime(moment)}` : day;
  return [pick(language, { de: `Standortdaten veröffentlicht am ${at}`, en: `address and charge points published on ${at}`, ru: `адрес и зарядные точки опубликованы: ${at}`, bg: `адрес и зарядни точки, публикувани: ${at}`, uk: `адресу й зарядні точки опубліковано: ${at}`, ro: `adresa și punctele de încărcare publicate: ${at}`, tr: `adres ve şarj noktalarının yayım tarihi: ${at}` })];
}

/**
 * Whether a watch on a place can fire. It reads the place's first record alone, whose id it takes: one of an ended source
 * reports nothing more, though another record of the place may. Where several records are one place, the API does not say
 * which of them reports.
 */
export const canBeWatched = (p: T.ChargingPlace): boolean => p.status !== null && !p.sourceEnded;

/** The place's facts after its distance: plugs, power, price, live status, the register flag, the address-located point. */
function placeFacts(s: T.ChargingSite, p: T.ChargingPlace, language: Language, now: Date): string[] {
  const plugs = [...new Set(p.connectors.map((c) => c.type.trim()).filter((x) => x !== ""))];
  // all prices of one point where the API gives them; else the price per kWh, never alone where a further fee is known
  const whole = (p.priceWithFees ?? null) === null ? null : pricesText(p.priceWithFees!, { from: p.pricesDiffer === true, feesDiffer: p.feesDiffer === true, further: p.furtherFee === true }, language, now);
  const alone = priceText(p.price, language);
  const price = whole ?? (alone !== null && p.furtherFee === true ? `${alone}, ${feesUnread(language)}` : alone);
  return [
    ...(plugs.length === 0 ? [] : [plugs.join("/")]),
    ...(s.summary.maxPowerKw === null ? [] : [`${pick(language, { de: "bis", en: "up to", ru: `до`, bg: `до`, uk: `до`, ro: `până la`, tr: `en fazla` })} ${kw(s.summary.maxPowerKw, language)}`]),
    ...(price === null ? [] : [price, ...pricedPoints(s, language)]),
    ...termsText(s, price !== null, language, now),
    p.sourceEnded && p.status === null ? (pick(language, { de: "Quelle vom Betreiber eingestellt, ohne Status", en: "source ended by its publisher, no status", ru: `источник прекращён оператором, без статуса`, bg: `източникът е спрян от оператора, без статус`, uk: `джерело припинене оператором, без статусу`, ro: `sursă oprită de operator, fără stare`, tr: `kaynak işletmecisi tarafından sonlandırıldı, durum yok` })) : placeStatusText(p.status, language, now),
    ...(p.fromRegister ? [pick(language, { de: "laut Ladesäulenregister", en: "per charging point register", ru: `по реестру зарядных станций`, bg: `според регистъра на зарядните станции`, uk: `за реєстром зарядних станцій`, ro: `conform registrului punctelor de încărcare`, tr: `şarj noktası siciline göre` })] : []),
    ...(p.reportedLocation === undefined ? [] : [pick(language, { de: "Lage nach Anschrift", en: "located by its address", ru: `расположение по адресу`, bg: `местоположение по адрес`, uk: `розташування за адресою`, ro: `amplasare după adresă`, tr: `konum adrese göre` })]),
    // A register row's release is said once, under the list.
    ...(p.fromRegister ? [] : publishedText(s.sourceVersion, language)),
  ];
}

/** The prices of a record not folded by place, from its points. */
function recordPrices(s: T.ChargingSite, language: Language, now: Date): string[] {
  const p = pricesOfPoints(s.chargePoints ?? []);
  const text = p === null ? null : pricesText(p.prices, p, language, now);
  return text === null ? [] : [text];
}

/** A record's label: its name, else what it is and its operator; never its id (a register row's id is its point and a hash). The line states its points. */
export function siteNaming(): Naming {
  return { kind: "amenity=charging_station", told: true };
}

/** The filters an API before 2.42.0 refuses together with the place grouping, each by its own name. */
const UNGROUPED = ["group", "max_kw", "operator", "conditions"] as const;

/** The sites by place; where an API refuses the grouping with a filter, by record. A filter it refuses by itself is refused again. */
const sitesOf = (ctx: ToolContext, asked: Params): Promise<Envelope<T.ChargingSite[]>> =>
  ctx.api.get<T.ChargingSite[]>("listChargingOptions", { ...asked, group: "place" }).catch((err: unknown) => {
    if (!refusesValue(err, ...UNGROUPED)) throw err;
    return ctx.api.get<T.ChargingSite[]>("listChargingOptions", asked);
  });

/** What is not so of a site, beside TERM_WORDS. */
const termsDenied = (): Readonly<Record<keyof T.ChargeTerms, Readonly<Record<Language, string>>>> => ({
  open247: { de: "nicht rund um die Uhr", en: "not open 24/7", ru: "не круглосуточно", bg: "не е денонощно", uk: "не цілодобово", ro: "nu este non-stop", tr: "7/24 açık değil" },
  card: { de: "keine Kartenzahlung am Gerät", en: "no card payment at the charger", ru: "без оплаты картой на станции", bg: "без плащане с карта на станцията", uk: "без оплати карткою на станції", ro: "fără plată cu cardul la stație", tr: "şarj cihazında kartla ödeme yok" },
  free: { de: "kostenpflichtig", en: "not free of charge", ru: "платно", bg: "платено", uk: "платно", ro: "cu plată", tr: "ücretli" },
  public: { de: "nur für Kundschaft", en: "for customers only", ru: "только для клиентов", bg: "само за клиенти", uk: "лише для клієнтів", ro: "doar pentru clienți", tr: "yalnızca müşteriler için" },
});

/** At how many of a site's points a thing is so: nothing where it is at every one; where it is not known at which, that it is one at least. */
function atPoints(n: number, of: number, language: Language): string {
  if (n > 0 && n === of) return "";
  if (n === 0) return pick(language, { de: " an mindestens einem Ladepunkt", en: " at one or more points", ru: " как минимум на одной точке", bg: " на поне една точка", uk: " щонайменше на одній точці", ro: " la cel puțin un punct", tr: " (en az bir şarj noktasında)" });
  return pick(language, { de: ` an ${n} von ${of} Ladepunkten`, en: ` at ${n} of ${of} points`, ru: ` на ${n} из ${of} точек`, bg: ` на ${n} от ${of} точки`, uk: ` на ${n} з ${of} точок`, ro: ` la ${n} din ${of} puncte`, tr: ` (${of} şarj noktasından ${n} tanesinde)` });
}

/** The means of payment that are a bank card, as the payment of a place names them. */
export const isCard = (means: string): boolean => /^(?:cards|debit_cards|credit_cards|girocard|visa|mastercard|maestro|american_express)$/u.test(means);

/**
 * The terms of a site's use, each with the points it is stated of: the API's site takes a term from one point, or from
 * another record of the place whose points are not told apart, and that is no word about the others. None the line says
 * by itself: its opening hours, a means of payment that is a card, and beside a price that it is not free.
 */
function termsText(s: T.ChargingSite, priced: boolean, language: Language, now: Date): string[] {
  const { terms, chargePoints = [] } = s;
  if (terms === undefined) return [];
  const said: Partial<Record<keyof T.ChargeTerms, boolean>> = {
    open247: hoursSaid(s, language, now), card: [...(s.payment?.accepted ?? []), ...(s.payment?.refused ?? [])].some(isCard), free: priced && terms.free === false,
  };
  return (["open247", "card", "free", "public"] as const).flatMap((t) => {
    const so = terms[t];
    if (so === null || said[t] === true) return [];
    const stating = chargePoints.filter((p) => p.terms?.[t] === so).length;
    return [`${so ? TERM_WORDS()[language][t]! : termsDenied()[t][language]}${atPoints(stating, chargePoints.length, language)}`];
  });
}

/** For how many points a price is published, where it is not for all: the price said is then none of the others'. */
function pricedPoints(s: T.ChargingSite, language: Language): string[] {
  const points = s.chargePoints ?? [];
  const n = points.filter((p) => (p.prices ?? null) !== null).length;
  if (n === 0 || n === points.length) return [];
  return [pick(language, { de: `Preis für ${n} von ${points.length} Ladepunkten veröffentlicht`, en: `price published for ${n} of ${points.length} points`, ru: `цена опубликована для ${n} из ${points.length} точек`, bg: `цената е публикувана за ${n} от ${points.length} точки`, uk: `ціну опубліковано для ${n} з ${points.length} точок`, ro: `preț publicat pentru ${n} din ${points.length} puncte`, tr: `${points.length} şarj noktasından ${n} tanesi için fiyat yayımlandı` })];
}

const placeWhollyOutOfOrder = (p: T.ChargingPlace): boolean => p.status !== null && !p.status.stale && p.status.outOfOrder > 0 && p.status.outOfOrder === p.status.total;
const lastOne = (s: T.ChargingSite, t: Tally): number => Number(s.place === undefined ? wholeOutOfOrder(t) : placeWhollyOutOfOrder(s.place));
const placeHasUnknown = (p: T.ChargingPlace): boolean => p.status === null || p.status.total > p.status.free + p.status.occupied + p.status.outOfOrder;

/** The sentences under a list: unknown status, the register's release, the prices published, the hidden sites, the watch ids. */
function chargingNotes(rows: readonly { s: T.ChargingSite; t: Tally }[], meta: Record<string, unknown>, onlyAvailable: boolean, language: Language): string[] {
  const places = rows.map(({ s }) => s.place).filter((p): p is T.ChargingPlace => p !== undefined);
  const notes: string[] = [];
  if (rows.some(({ s, t }) => (s.place === undefined ? t.unknown > 0 : placeHasUnknown(s.place)))) {
    notes.push(pick(language, { de: 'Nur wenige Betreiber veröffentlichen Live-Belegung; "keine Statusdaten" heißt unbekannt, nicht frei.', en: 'Only a few operators publish live occupancy; "no status data" means unknown, not free.', ru: `Лишь немногие операторы публикуют загруженность в реальном времени; «нет данных о статусе» означает «неизвестно», а не «свободно».`, bg: `Само малко оператори публикуват заетостта в реално време; „няма данни за статуса“ означава неизвестно, не свободно.`, uk: `Лише небагато операторів публікують зайнятість у реальному часі; «немає даних про статус» означає «невідомо», а не «вільно».`, ro: `Doar puțini operatori publică gradul de ocupare în timp real; „fără date de stare” înseamnă necunoscut, nu liber.`, tr: `Yalnızca birkaç işletmeci anlık doluluk yayımlıyor; "durum verisi yok" bilinmiyor demektir, boş değil.` }));
  }
  // The register's release, once, where a register row is among the places shown.
  if (places.some((p) => p.fromRegister)) notes.push(registerCaveat(language, places.find((p) => p.fromRegister && p.registerReleasedOn !== null)?.registerReleasedOn ?? null));
  // How many places publish a price (meta.pricesPublished, group=place).
  const prices = meta["pricesPublished"] as { places: number; priced: number } | undefined;
  if (prices !== undefined && prices.places > 0 && prices.priced < prices.places) {
    notes.push(prices.priced === 0
      ? pick(language, { de: "Preis pro kWh: für keinen dieser Standorte veröffentlicht (in den Daten, die wir halten).", en: "Price per kWh: not published for any of these sites (in the data we hold).", ru: `Цена за кВт·ч: не опубликована ни для одной из этих станций (в имеющихся у нас данных).`, bg: `Цена за кВт·ч: не е публикувана за нито една от тези станции (в данните, с които разполагаме).`, uk: `Ціна за кВт·год: не опублікована для жодної з цих станцій (у даних, які ми маємо).`, ro: `Preț pe kWh: nepublicat pentru niciuna dintre aceste stații (în datele pe care le deținem).`, tr: `kWh fiyatı: bu noktaların hiçbiri için yayımlanmamış (elimizdeki verilerde).` })
      : pick(language, { de: `Preis pro kWh: nur für ${prices.priced} von ${prices.places} veröffentlicht; für die übrigen liegt uns kein Preis vor.`, en: `Price per kWh: published for ${prices.priced} of ${prices.places} only; for the others we hold no price.`, ru: `Цена за кВт·ч: опубликована только для ${prices.priced} из ${prices.places}; для остальных цены у нас нет.`, bg: `Цена за кВт·ч: публикувана само за ${prices.priced} от ${prices.places}; за останалите нямаме цена.`, uk: `Ціна за кВт·год: опублікована лише для ${prices.priced} з ${prices.places}; для решти ціни в нас немає.`, ro: `Preț pe kWh: publicat doar pentru ${prices.priced} din ${prices.places}; pentru celelalte nu deținem niciun preț.`, tr: `kWh fiyatı: yalnızca ${prices.places} noktanın ${prices.priced} tanesi için yayımlanmış; diğerleri için fiyatımız yok.` }));
  }
  // only_available: the examined sites left out, by reason (meta.dropped), so an unknown status is never silently hidden.
  const dropped = meta["dropped"] as { noStatus: number; notFree: number; stale: number } | undefined;
  if (onlyAvailable && dropped !== undefined && dropped.noStatus + dropped.notFree + dropped.stale > 0) {
    notes.push(pick(language, { de: `Von den nächstgelegenen Standorten wurden ${dropped.notFree} als belegt oder außer Betrieb, ${dropped.stale} wegen veralteter Statusdaten und ${dropped.noStatus} mangels Statusdaten ausgeblendet — die beiden Letzteren können frei sein.`, en: `Of the nearest sites, ${dropped.notFree} were hidden as occupied or out of order, ${dropped.stale} for an out-of-date status and ${dropped.noStatus} for having no status data — the last two may well be free.`, ru: `Из ближайших станций скрыты: ${dropped.notFree} как занятые или неработающие, ${dropped.stale} из-за устаревшего статуса и ${dropped.noStatus} из-за отсутствия данных о статусе — последние две группы вполне могут быть свободны.`, bg: `От най-близките станции са скрити: ${dropped.notFree} като заети или неработещи, ${dropped.stale} заради остарял статус и ${dropped.noStatus} поради липса на данни за статуса — последните две групи може и да са свободни.`, uk: `З найближчих станцій приховано: ${dropped.notFree} як зайняті або непрацюючі, ${dropped.stale} через застарілий статус і ${dropped.noStatus} через відсутність даних про статус — останні дві групи цілком можуть бути вільні.`, ro: `Dintre cele mai apropiate stații, ${dropped.notFree} au fost ascunse ca ocupate sau defecte, ${dropped.stale} din cauza unei stări depășite și ${dropped.noStatus} din lipsa datelor de stare — ultimele două pot fi foarte bine libere.`, tr: `En yakın noktalardan ${dropped.notFree} tanesi dolu veya arızalı olduğu için, ${dropped.stale} tanesi güncel olmayan durum nedeniyle ve ${dropped.noStatus} tanesi durum verisi olmadığı için gizlendi — son ikisi pekâlâ boş olabilir.` }));
  }
  // The id a charger watch takes, for the lines whose place reports a live status (a watch on one that never reports never fires).
  const watchable = rows.map(({ s }, i) => ({ n: i + 1, id: s.id, p: s.place })).filter((x): x is { n: number; id: string; p: T.ChargingPlace } => x.p !== undefined && canBeWatched(x.p));
  if (watchable.length > 0) notes.push(`${pick(language, { de: 'Standort-ID für watch_situation (kind "charger")', en: 'Site id for watch_situation (kind "charger")', ru: `ID станции для watch_situation (kind "charger")`, bg: `ID на станцията за watch_situation (kind "charger")`, uk: `ID станції для watch_situation (kind "charger")`, ro: `ID-ul stației pentru watch_situation (kind "charger")`, tr: `watch_situation için nokta kimliği (kind "charger")` })}: ${watchable.map((x) => `${x.n} = ${x.id}`).join("; ")}`);
  return notes;
}

export const findChargingStation: Handler = async (args, ctx): Promise<CallToolResult> => {
  const { language } = ctx;
  const pos = await position(args, ctx);
  if (isResult(pos)) return pos;
  // Today's default radius, always sent and said: the API's own default is not the one the answer names.
  const radiusKm = num(args["radius_km"]) ?? CHARGING_RADIUS_KM;
  const around = aroundText(pos.label, pos.at);
  const r = await sitesOf(ctx, {
    at: atParam(pos.at), radius_m: radiusKm * 1000, connector: str(args["connector"]), min_kw: num(args["min_power_kw"]), max_kw: num(args["max_power_kw"]), ...asArguments({ radius_m: "radius_km", min_kw: "min_power_kw", max_kw: "max_power_kw" }),
    operator: str(args["operator"]), conditions: strs(args["conditions"]), only_available: bool(args["only_available"]), limit: num(args["limit"]),
  });
  const words = filterWordsOf(args, language);
  const filterText = words.length === 0 ? "" : ` (${words.join(", ")})`;
  if (r.data.length === 0) {
    const filtered = words.length > 0 || bool(args["only_available"]) === true;
    // The sites of the circle with every filter dropped: the API's count where it gives one (meta.inRadius), else
    // one more read, on this path only.
    const inRadius = r.meta["inRadius"];
    const counted = typeof inRadius === "number";
    const all = !filtered || counted ? r : await ctx.api.get<T.ChargingSite[]>("listChargingOptions", { at: atParam(pos.at), radius_m: radiusKm * 1000, limit: 100 });
    const held = counted ? inRadius : all.data.length;
    if (held === 0 || !filtered) {
      return toolResult(pick(language, { de: `Im Umkreis von ${radiusKm} km um ${around} kenne ich keine Ladestandorte. Die Abdeckung ist bundesweit, aber nicht lückenlos — ein größerer Radius (bis ${CHARGING_MAX_RADIUS_KM} km) hilft oft.`, en: `I hold no charging sites within ${radiusKm} km of ${around}. Coverage is nationwide but not complete — a larger radius (up to ${CHARGING_MAX_RADIUS_KM} km) often helps.`, ru: `В радиусе ${radiusKm} км вокруг ${around} я не знаю зарядных станций. Охват — вся Германия, но не без пробелов — больший радиус (до ${CHARGING_MAX_RADIUS_KM} км) часто помогает.`, bg: `В радиус ${radiusKm} км около ${around} не познавам зарядни станции. Обхватът е за цялата страна, но не е пълен — по-голям радиус (до ${CHARGING_MAX_RADIUS_KM} км) често помага.`, uk: `У радіусі ${radiusKm} км навколо ${around} я не знаю зарядних станцій. Охоплення — уся Німеччина, але не без прогалин — більший радіус (до ${CHARGING_MAX_RADIUS_KM} км) часто допомагає.`, ro: `Nu cunosc nicio stație de încărcare pe o rază de ${radiusKm} km în jurul ${around}. Acoperirea este națională, dar nu completă — o rază mai mare (până la ${CHARGING_MAX_RADIUS_KM} km) ajută adesea.`, tr: `${around} çevresinde ${radiusKm} km içinde bildiğim şarj noktası yok. Kapsama ülke geneli ama eksiksiz değil — daha geniş bir yarıçap (en fazla ${CHARGING_MAX_RADIUS_KM} km) çoğu zaman işe yarar.` }), [r.meta], language);
    }
    // More than a page held: the count is a floor.
    const n = !counted && all.meta.page?.hasMore === true ? (pick(language, { de: `mindestens ${held}`, en: `at least ${held}`, ru: `не менее ${held}`, bg: `поне ${held}`, uk: `щонайменше ${held}`, ro: `cel puțin ${held}`, tr: `en az ${held}` })) : String(held);
    return toolResult(pick(language, { de: `Im Umkreis von ${radiusKm} km um ${around} kenne ich ${n} Ladestandorte, aber keinen${filterText}. Ohne Filter oder mit größerem Radius finden Sie mehr.`, en: `Within ${radiusKm} km of ${around} I know ${n} charging sites, but none${filterText}. Widen the radius or drop the filter.`, ru: `В радиусе ${radiusKm} км вокруг ${around} я знаю ${n} зарядных станций, но ни одной${filterText}. Без фильтра или с большим радиусом вы найдёте больше.`, bg: `В радиус ${radiusKm} км около ${around} познавам ${n} зарядни станции, но нито една${filterText}. Без филтъра или с по-голям радиус ще намерите повече.`, uk: `У радіусі ${radiusKm} км навколо ${around} я знаю ${n} зарядних станцій, але жодної${filterText}. Без фільтра або з більшим радіусом ви знайдете більше.`, ro: `Pe o rază de ${radiusKm} km în jurul ${around} cunosc ${n} ${roDe(held)}stații de încărcare, dar niciuna${filterText}. Fără filtru sau cu o rază mai mare găsiți mai multe.`, tr: `${around} çevresinde ${radiusKm} km içinde ${n} şarj noktası biliyorum, ama hiçbiri${filterText} değil. Filtre olmadan veya daha geniş yarıçapla daha fazlasını bulursunuz.` }), [r.meta], language);
  }
  const now = new Date();
  // A site whose every point is out of order goes last, still listed (a stable sort keeps the nearest first).
  const rows = r.data.map((s) => ({ s, t: tally(s) })).sort((a, b) => lastOne(a.s, a.t) - lastOne(b.s, b.t));
  const head = pick(language, { de: `Laden um ${around} (Umkreis ${radiusKm} km${words.length === 0 ? "" : `, ${words.join(", ")}`}), nächste zuerst, Standorte ganz außer Betrieb zuletzt:`, en: `Charging around ${around} (within ${radiusKm} km${words.length === 0 ? "" : `, ${words.join(", ")}`}), nearest first, sites wholly out of order last:`, ru: `Зарядка вокруг ${around} (радиус ${radiusKm} км${words.length === 0 ? "" : `, ${words.join(", ")}`}), сначала ближайшие, полностью неработающие станции — в конце:`, bg: `Зареждане около ${around} (радиус ${radiusKm} км${words.length === 0 ? "" : `, ${words.join(", ")}`}), първо най-близките, напълно неработещите станции — накрая:`, uk: `Заряджання навколо ${around} (радіус ${radiusKm} км${words.length === 0 ? "" : `, ${words.join(", ")}`}), спершу найближчі, повністю непрацюючі станції — наприкінці:`, ro: `Încărcare în jurul ${around} (rază ${radiusKm} km${words.length === 0 ? "" : `, ${words.join(", ")}`}), cele mai apropiate întâi, stațiile complet defecte la final:`, tr: `${around} çevresinde şarj (yarıçap ${radiusKm} km${words.length === 0 ? "" : `, ${words.join(", ")}`}), önce en yakınlar, tamamen arızalı noktalar en sonda:` });
  const lines = rows.map(({ s, t }, i) => {
    const label = placeName(s, siteNaming(), language);
    const op = s.operator?.trim() ?? "";
    const operator = s.name?.trim() && op !== "" && !label.includes(op) ? ` (${op})` : "";
    const prices = s.place === undefined ? recordPrices(s, language, now) : [];
    const facts = s.place === undefined
      ? [...(s.summary.maxPowerKw === null ? [] : [`${pick(language, { de: "bis", en: "up to", ru: `до`, bg: `до`, uk: `до`, ro: `până la`, tr: `en fazla` })} ${kw(s.summary.maxPowerKw, language)}`]), ...prices, ...(prices.length === 0 ? [] : pricedPoints(s, language)), ...termsText(s, prices.length > 0, language, now), placeStatusText(recordStatus(s, t), language, now), ...publishedText(s.sourceVersion, language)]
      : placeFacts(s, s.place, language, now);
    // The operator stands beside the name.
    const stated = statedFacts(s, { kind: "amenity=charging_station", whole: rows.length === 1, said: ["operator"] }, language, now);
    return `${i + 1}. ${label}${operator} — ${withFacts([kmText(s.distanceM ?? 0, language), ...facts].join(", "), stated)}`;
  });
  const notes = chargingNotes(rows, r.meta, bool(args["only_available"]) === true, language);
  return toolResult([head, ...lines, ...notes].join("\n"), [r.meta], language, {
    structured: {
      place: around, radiusKm,
      sites: rows.map(({ s }) => ({
        ...nameData(s, siteNaming(), language), operator: s.operator, distanceM: s.distanceM ?? null, lat: s.location.lat, lon: s.location.lon, maxPowerKw: s.summary.maxPowerKw, ...(s.terms === undefined ? {} : { terms: s.terms }), ...factsData(s),
        ...(s.place === undefined
          ? { siteId: s.id, ...feesData(pricesOfPoints(s.chargePoints ?? [])) }
          : { siteId: s.id, address: s.place.address, connectors: s.place.connectors, price: s.place.price, ...(s.place.furtherFee === undefined ? {} : { furtherFee: s.place.furtherFee }), ...feesData((s.place.priceWithFees ?? null) === null ? null : { prices: s.place.priceWithFees!, from: s.place.pricesDiffer === true, feesDiffer: s.place.feesDiffer === true }), status: s.place.status, fromRegister: s.place.fromRegister }),
        ...(publicationOf(s.sourceVersion) === undefined ? {} : { dataPublished: publicationOf(s.sourceVersion) }),
      })),
    },
  });
};
