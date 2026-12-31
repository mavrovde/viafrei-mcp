/**
 * What charging costs beside the price per kWh (API 2.28.0's `prices`, viafrei-api #545): the start fee, the price per
 * minute, the blocking fee with its cap and the moment its minutes count from. Every amount is said as published, with
 * its tax as the operator states it; a fee not published is not said, and never as nought. No total is worked out.
 */
import type * as T from "../api/types.js";
import { berlinDateTime, decimalMark, localeOf, pick, type Language } from "../presentation.js";
import { translated } from "./translations.js";
import { wordOf } from "./closed-list.js";
import { dateFormat } from "../formatters.js";

/** "0,10 €": as published, to its six decimals, trailing zeros past the cents trimmed. */
function money(amount: number, currency: string, language: Language): string {
  const [whole, digits] = amount.toFixed(6).split(".") as [string, string];
  const cents = digits.replace(/0{1,4}$/u, "");
  return `${whole}${cents === "00" ? "" : `${decimalMark(language)}${cents}`} ${currency === "EUR" ? "€" : currency}`;
}

export const taxNotStated = (language: Language): string => pick(language, { de: "Steuer nicht angegeben", en: "tax not stated", ru: "налог не указан", bg: "данъкът не е посочен", uk: "податок не вказано", ro: "taxa nu este indicată", tr: "vergi belirtilmemiş" });

function taxText(tax: string, language: Language): string {
  if (tax === "included") return pick(language, { de: "inkl. USt", en: "incl. VAT", ru: "вкл. НДС", bg: "с ДДС", uk: "з ПДВ", ro: "cu TVA", tr: "KDV dâhil" });
  if (tax === "excluded") return pick(language, { de: "zzgl. USt", en: "plus VAT", ru: "без НДС", bg: "без ДДС", uk: "без ПДВ", ro: "fără TVA", tr: "KDV hariç" });
  return taxNotStated(language);
}

/** From and until which minute a fee runs, and what the minutes count from only where the operator says it. */
function minutesText(f: T.TimeFee, language: Language): string | null {
  const { fromMinute: a, toMinute: b } = f;
  if (f.countsFrom === "end_of_charging" || f.countsFrom === "start_of_charging") {
    const after = f.countsFrom === "end_of_charging"
      ? pick(language, { de: "nach Ladeende", en: "after charging ends", ru: "после окончания зарядки", bg: "след края на зареждането", uk: "після завершення заряджання", ro: "după terminarea încărcării", tr: "şarj bittikten sonra" })
      : pick(language, { de: "nach Ladebeginn", en: "after charging starts", ru: "после начала зарядки", bg: "след началото на зареждането", uk: "після початку заряджання", ro: "după începerea încărcării", tr: "şarj başladıktan sonra" });
    if (a === null && b === null) return after;
    const span = a !== null && b !== null
      ? pick(language, { de: `ab ${a} bis ${b} Minuten`, en: `from ${a} to ${b} minutes`, ru: `с ${a}-й по ${b}-ю минуту`, bg: `от ${a} до ${b} минути`, uk: `з ${a}-ї по ${b}-ту хвилину`, ro: `de la ${a} la ${b} minute`, tr: `${a}–${b} dakika arasında` })
      : a !== null ? pick(language, { de: `ab ${a} Minuten`, en: `from ${a} minutes`, ru: `начиная с ${a} минут`, bg: `от ${a} минути`, uk: `починаючи з ${a} хвилин`, ro: `de la ${a} minute`, tr: `${a} dakikadan itibaren` })
        : pick(language, { de: `bis ${b!} Minuten`, en: `until ${b!} minutes`, ru: `до ${b!} минут`, bg: `до ${b!} минути`, uk: `до ${b!} хвилин`, ro: `până la ${b!} minute`, tr: `${b!} dakikaya kadar` });
    return language === "tr" ? `${after} ${span}` : `${span} ${after}`;
  }
  if (a !== null && b !== null) return pick(language, { de: `ab Minute ${a} bis Minute ${b}`, en: `from minute ${a} to minute ${b}`, ru: `с ${a}-й по ${b}-ю минуту`, bg: `от минута ${a} до минута ${b}`, uk: `з ${a}-ї по ${b}-ту хвилину`, ro: `de la minutul ${a} la minutul ${b}`, tr: `${a}. dakikadan ${b}. dakikaya kadar` });
  if (a !== null) return pick(language, { de: `ab Minute ${a}`, en: `from minute ${a}`, ru: `с ${a}-й минуты`, bg: `от минута ${a}`, uk: `з ${a}-ї хвилини`, ro: `din minutul ${a}`, tr: `${a}. dakikadan itibaren` });
  if (b !== null) return pick(language, { de: `bis Minute ${b}`, en: `until minute ${b}`, ru: `до ${b}-й минуты`, bg: `до минута ${b}`, uk: `до ${b}-ї хвилини`, ro: `până la minutul ${b}`, tr: `${b}. dakikaya kadar` });
  return null;
}

/** The times of day a fee applies at: "Mo, Di 08:00–20:00"; hours the operator marked UTC are said to be its own. */
function hoursText(hours: T.TimeFee["hours"], language: Language): string | null {
  if (hours.length === 0) return null;
  const codes = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  // 1 January 2024 was a Monday
  const name = (d: string): string => (codes.includes(d) ? dateFormat(localeOf(language), { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + codes.indexOf(d)))) : pick(language, { de: "andere Tage", en: "other days", ru: "другие дни", bg: "други дни", uk: "інші дні", ro: "alte zile", tr: "diğer günler" }));
  return hours.map((h) => {
    const on = h.days.map(name).join(", ");
    const zones: Record<T.FeeZone, string> = { local: "", utc: pick(language, { de: " UTC laut Betreiber", en: " UTC as the operator states", ru: " UTC по данным оператора", bg: " UTC според оператора", uk: " UTC за даними оператора", ro: " UTC conform operatorului", tr: " UTC, işletmeciye göre" }) };
    const zone = wordOf(zones, h.zone) ?? pick(language, { de: " (Zeitzone nicht bekannt)", en: " (time zone not known)", ru: " (часовой пояс неизвестен)", bg: " (часовата зона не е известна)", uk: " (часовий пояс невідомий)", ro: " (fus orar necunoscut)", tr: " (saat dilimi bilinmiyor)" });
    return `${on === "" ? "" : `${on} `}${h.from}–${h.to}${zone}`;
  }).join("; ");
}

/** One time-based fee: "0,10 € je Minute ab 120 Minuten nach Ladeende, höchstens 20 €". */
function timeFeeText(f: T.TimeFee, tax: (a: T.ChargingAmount) => string, language: Language, now: Date): string {
  const per = perMinute(f.perMinute, tax, language);
  const { currency } = f.perMinute;
  const when = minutesText(f, language);
  const cap = f.capAmount === null ? null : pick(language, { de: `höchstens ${money(f.capAmount, currency, language)}`, en: `at most ${money(f.capAmount, currency, language)}`, ru: `не более ${money(f.capAmount, currency, language)}`, bg: `най-много ${money(f.capAmount, currency, language)}`, uk: `не більше ${money(f.capAmount, currency, language)}`, ro: `cel mult ${money(f.capAmount, currency, language)}`, tr: `en fazla ${money(f.capAmount, currency, language)}` });
  const from = f.validFrom === null || Date.parse(f.validFrom) <= now.getTime() ? null : berlinDateTime(f.validFrom, language);
  const until = f.validUntil === null ? null : berlinDateTime(f.validUntil, language);
  // What the minutes count from is the operator's to say: where its sentence leaves it open, the sentence itself is said.
  const own = f.countsFrom === "not_stated" ? operatorText(f, language) : null;
  return [
    when === null ? per : `${per} ${when}`, cap, hoursText(f.hours, language),
    from === null ? null : pick(language, { de: `gilt ab ${from}`, en: `applies from ${from}`, ru: `действует с ${from}`, bg: `важи от ${from}`, uk: `діє з ${from}`, ro: `valabil din ${from}`, tr: `${from} itibarıyla geçerli` }),
    until === null ? null : pick(language, { de: `gilt bis ${until}`, en: `applies until ${until}`, ru: `действует до ${until}`, bg: `важи до ${until}`, uk: `діє до ${until}`, ro: `valabil până la ${until}`, tr: `${until} tarihine kadar geçerli` }),
    own === null ? null : `${pick(language, { de: "laut Betreiber", en: "the operator's words", ru: "по словам оператора", bg: "според оператора", uk: "за словами оператора", ro: "conform operatorului", tr: "işletmecinin ifadesi" })}: "${own}"`,
  ].filter((x) => x !== null).join(", ");
}

/** The operator's own sentence in the language asked, else its translation, else its German; null where it wrote none. */
function operatorText(f: T.TimeFee, language: Language): string | null {
  const said = f.texts.find((x) => x.language === language)?.text ?? translated(f.textTranslation, language) ?? f.texts.find((x) => x.language === "de")?.text ?? f.texts[0]?.text ?? "";
  const clean = said.replace(/["„“”‟«»]/gu, "'").replace(/\s+/gu, " ").trim();
  return clean === "" ? null : clean;
}

const perMinute = (a: T.ChargingAmount, tax: (a: T.ChargingAmount) => string, language: Language): string =>
  `${money(a.amount, a.currency, language)} ${pick(language, { de: "je Minute", en: "per minute", ru: "за минуту", bg: "на минута", uk: "за хвилину", ro: "pe minut", tr: "dakika başına" })}${tax(a)}`;

/**
 * Every published price of one charge point in one text: "0,62 €/kWh inkl. USt, dazu 0,10 € je Minute ab 120 Minuten
 * nach Ladeende, höchstens 20 € (Preisstand 23.12.2026, 03:21)". `from`: other points of the place cost another price per
 * kWh; `feesDiffer`: their further fees differ; `further`: a fee is charged beside the price per kWh, said to exist where
 * none is named; `otherKinds`: other points' prices state the tax in another way, so which is lower is not known. The tax
 * stands with each amount that states another than the one before.
 */
export function pricesText(p: T.ChargingPrices, o: { from: boolean; feesDiffer: boolean; further?: boolean; otherKinds?: boolean }, language: Language, now: Date): string | null {
  let last: string | null = null;
  const tax = (a: T.ChargingAmount): string => {
    if (a.tax === last) return "";
    last = a.tax;
    return ["included", "excluded"].includes(a.tax) ? ` ${taxText(a.tax, language)}` : ` (${taxText(a.tax, language)})`;
  };
  const kwh = p.perKwh === null ? null
    : `${o.from ? pick(language, { de: "ab ", en: "from ", ru: "от ", bg: "от ", uk: "від ", ro: "de la ", tr: "en az " }) : ""}${money(p.perKwh.amount, p.perKwh.currency, language)}/kWh${tax(p.perKwh)}`;
  const fees = [
    ...(p.perSession === null ? [] : [`${pick(language, { de: "Startgebühr", en: "start fee", ru: "плата за начало зарядки", bg: "начална такса", uk: "плата за початок заряджання", ro: "taxă de pornire", tr: "başlangıç ücreti" })} ${money(p.perSession.amount, p.perSession.currency, language)}${tax(p.perSession)}`]),
    ...(p.perMinute === null ? [] : [perMinute(p.perMinute, tax, language)]),
    // a fee whose time is over is charged no more
    ...p.timeFees.filter((f) => !(Date.parse(f.validUntil ?? "") <= now.getTime())).map((f) => timeFeeText(f, tax, language, now)),
  ];
  if (kwh === null && fees.length === 0) return null;
  const plus = pick(language, { de: "dazu", en: "plus", ru: "плюс", bg: "плюс", uk: "плюс", ro: "plus", tr: "ayrıca" });
  const differ = o.feesDiffer ? pick(language, { de: "; an anderen Ladepunkten andere Gebühren", en: "; other charge points have other fees", ru: "; на других точках другие сборы", bg: "; на други точки таксите са различни", uk: "; на інших точках інші збори", ro: "; la alte puncte taxele diferă", tr: "; diğer noktalarda ücretler farklı" }) : "";
  const others = o.otherKinds === true ? pick(language, {
    de: "; an anderen Ladepunkten Preise mit anderer Steuerangabe, nicht direkt vergleichbar", en: "; other charge points state prices with other tax terms, not directly comparable", ru: "; на других точках цены с другим указанием налога, напрямую не сравнимы",
    bg: "; на други точки цените са с друго указание за данъка и не са пряко сравними", uk: "; на інших точках ціни з іншою вказівкою податку, напряму не порівнянні", ro: "; la alte puncte prețuri cu altă mențiune a taxei, nu direct comparabile", tr: "; diğer noktalarda fiyatların vergi bilgisi farklı, doğrudan karşılaştırılamaz",
  }) : "";
  const at = p.updatedAt === null ? pick(language, { de: "Preisstand nicht angegeben", en: "date of the price not stated", ru: "дата цены не указана", bg: "датата на цената не е посочена", uk: "дату ціни не вказано", ro: "data prețului nu este indicată", tr: "fiyat tarihi belirtilmemiş" })
    : `${pick(language, { de: "Preisstand", en: "price as of", ru: "цена на", bg: "цена към", uk: "ціна на", ro: "preț la", tr: "fiyat tarihi" })} ${berlinDateTime(p.updatedAt, language)}`;
  const beside = fees.length > 0 ? [`${plus} ${fees.join("; ")}`] : o.further === true ? [feesUnread(language)] : [];
  return `${kwh === null ? fees.join("; ") : [kwh, ...beside].join(", ")}${others}${differ} (${at})`;
}

/** That further fees are charged, where the answer knows it and names none: a price per kWh never stands alone then. */
export const feesUnread = (language: Language): string => pick(language, {
  de: "dazu weitere Gebühren des Betreibers", en: "plus further fees of the operator", ru: "плюс другие сборы оператора", bg: "плюс други такси на оператора", uk: "плюс інші збори оператора", ro: "plus alte taxe ale operatorului", tr: "ayrıca işletmecinin başka ücretleri",
});

/** The prices of a record's points: one point's whole, whether others of its kind cost another price per kWh, whether others' fees differ, and whether others state theirs with another word on the tax (none where the API folded the points and does not say). */
export type PointPrices = { prices: T.ChargingPrices; from: boolean; feesDiffer: boolean; otherKinds?: boolean };

/**
 * Of a record's points (an answer not folded by place): all prices of the one with the lowest price per kWh, and whether
 * others differ. The lowest is the lowest of one kind, as the API takes a place's: among the prices with the tax, else
 * among those without it, else among those whose source does not say. Prices of two kinds are never compared.
 */
export function pricesOfPoints(points: readonly { prices?: T.ChargingPrices | null }[]): PointPrices | null {
  const priced = points.flatMap((x) => (x.prices === undefined || x.prices === null ? [] : [x.prices]));
  const kind = (p: T.ChargingPrices): number => (p.perKwh === null ? 3 : wordOf({ included: 0, excluded: 1 }, p.perKwh.tax) ?? 2);
  const amount = (p: T.ChargingPrices): number => p.perKwh?.amount ?? 0;
  const [first] = [...priced].sort((a, b) => kind(a) - kind(b) || amount(a) - amount(b));
  if (first === undefined) return null;
  const perKwh = priced.filter((p) => p.perKwh !== null);
  const fees = (p: T.ChargingPrices): string => JSON.stringify([p.perMinute, p.perSession, p.timeFees]);
  return { prices: first, from: perKwh.some((p) => kind(p) === kind(first) && amount(p) !== amount(first)), feesDiffer: new Set(priced.map(fees)).size > 1, otherKinds: perKwh.some((p) => kind(p) !== kind(first)) };
}

/** The prices as data, amounts and the operator's sentences as published; nothing where none is. */
export const feesData = (p: PointPrices | null): Record<string, unknown> => (p === null ? {} : { prices: p.prices, pricesDiffer: p.from || p.otherKinds === true, feesDiffer: p.feesDiffer });
