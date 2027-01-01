/**
 * find_sharing: the bike-sharing stations and free-floating bikes around a position, in today's server's
 * words (packages/mcp find_sharing.ts, COPY, verbatim). The station rules (current, available) are the API's.
 * One sentence is not given: today's "no station within 100 km either" needs a read past the API's 5 km
 * radius; within 5 km the nearest station is named as today names it.
 */
import { nameData, ownName, placeName, type Callable, type Naming } from "./place-name.js";
import { asArguments } from "../api/client.js";
import { cityListLines, cityListsStructured, readCityLists } from "./city-lists.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Attribution } from "../api/client.js";
import type * as T from "../api/types.js";
import { decimalMark, localeOf, pick, standTime, toolResult, type Language } from "../presentation.js";
import { publisherIn, sourceList } from "../sources.js";
import { atParam, bool, isResult, num, position, type Handler, type ToolContext } from "./context.js";
import { namesList } from "./departure-words.js";
import { kmText } from "./nearby.js";
import { collator, pluralRules } from "../formatters.js";

/** Today's default radius and its ceiling, in kilometres (find_sharing.schema.ts). */
export const DEFAULT_RADIUS_KM = 1;
export const MAX_RADIUS_KM = 5;

const kmWord = (km: number, language: Language): string => String(km).replace(".", decimalMark(language));
/** The count word by the language's plural rule (Intl): one, few, many; other where a form is not given. */
const pl = (language: Language, n: number, forms: Readonly<Record<string, string>>): string => forms[pluralRules(localeOf(language)).select(n)] ?? forms["other"]!;
const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

/** Verbatim from today's server (find_sharing.ts COPY). */
export const SHARING_WORDS = {
  de: {
    head: (where: string, km: number) => `Leihräder nahe ${where} (Umkreis ${kmWord(km, "de")} km):`,
    none: (where: string, km: number, systems: string) => `Keine Leihräder im Umkreis von ${kmWord(km, "de")} km um ${where} gefunden — weder an einer Station noch frei abgestellt. Radius bis ${MAX_RADIUS_KM} km möglich. Abgedeckt sind ${systems || "Verleihsysteme mit offener Lizenz"}; E-Scooter und Anbieter ohne offene Lizenz nicht.`,
    nearest: (km: string, name: string) => `Die nächste Leihrad-Station in unseren Daten ist ${km} entfernt: ${name}.`,
    noneAvailable: (n: number) => `${n} ${plural(n, "Station", "Stationen")} im Umkreis, aber ${plural(n, "ohne ausleihbares Rad", "keine mit einem ausleihbaren Rad")} laut aktueller Zählung; ohne die Einschränkung auf ausleihbare Räder gefragt, nenne ich ${plural(n, "sie", "sie alle")}.`,
    bikes: (n: number, e: number | null) => `${n} ${plural(n, "Rad", "Räder")} frei${e !== null && e > 0 ? `, davon ${e} E-${plural(e, "Rad", "Räder")}` : ""}`,
    docks: (n: number) => `${n} freie Plätze`,
    stale: (n: number, at: string) => `zuletzt ${n} ${plural(n, "Rad", "Räder")} gemeldet (Stand ${at})`,
    noCount: "keine aktuelle Zählung",
    notRenting: "verleiht gerade nicht",
    docksVirtual: (n: number, of: number) => `Freie Plätze: ${n === of ? "keine Angabe" : `für ${n} von ${of} Stationen keine Angabe`} — ${plural(n, "das ist eine virtuelle Station", "das sind virtuelle Stationen")} ohne Docks (eine Abstellzone), dort gibt es keine Dock-Zählung.`,
    docksUnpublished: (n: number) => `Freie Plätze: für ${n} ${plural(n, "Station", "Stationen")} meldet der Betreiber keine Zahl.`,
    floating: (n: number, more: boolean, nearest: string, e: number) => `Ohne Station: ${more ? "mindestens " : ""}${n} frei abgestellte${plural(n, "s Rad", " Räder")} im Umkreis, das nächste ${nearest} entfernt${e > 0 ? ` (davon ${e} E-${plural(e, "Rad", "Räder")})` : ""}.`,
  },
  en: {
    head: (where: string, km: number) => `Shared bikes near ${where} (within ${km} km):`,
    none: (where: string, km: number, systems: string) => `No shared bikes found within ${km} km of ${where} — neither at a station nor free-floating. Radius up to ${MAX_RADIUS_KM} km possible. Covered are ${systems || "sharing systems with an open licence"}; e-scooters and operators without an open licence are not.`,
    nearest: (km: string, name: string) => `The nearest shared-bike station in our data is ${km} away: ${name}.`,
    noneAvailable: (n: number) => `${n} ${plural(n, "station", "stations")} within the radius, but ${plural(n, "it has no", "none with a")} bike to rent by the current count; asked without the available-only filter, I list ${plural(n, "it", "them")}.`,
    bikes: (n: number, e: number | null) => `${n} ${plural(n, "bike", "bikes")} available${e !== null && e > 0 ? `, ${e} of them e-bikes` : ""}`,
    docks: (n: number) => `${n} free docks`,
    stale: (n: number, at: string) => `last reported ${n} ${plural(n, "bike", "bikes")} (as of ${at})`,
    noCount: "no current count",
    notRenting: "not renting right now",
    docksVirtual: (n: number, of: number) => `Free docks: ${n === of ? "no count" : `no count for ${n} of ${of} stations`} — ${plural(n, "it is a virtual station", "they are virtual stations")} without docks (a parking zone), so there is no dock count to give.`,
    docksUnpublished: (n: number) => `Free docks: the operator publishes no count for ${n} ${plural(n, "station", "stations")}.`,
    floating: (n: number, more: boolean, nearest: string, e: number) => `Free-floating: ${more ? "at least " : ""}${n} ${plural(n, "bike", "bikes")} parked within the radius, the nearest ${nearest} away${e > 0 ? ` (${e} of them e-bikes)` : ""}.`,
  },
  ru: {
    head: (where: string, km: number) => `Прокатные велосипеды рядом с ${where} (радиус ${kmWord(km, "ru")} км):`,
    none: (where: string, km: number, systems: string) => `В радиусе ${kmWord(km, "ru")} км от ${where} прокатных велосипедов не найдено — ни на станции, ни свободно припаркованных. Радиус возможен до ${MAX_RADIUS_KM} км. Охвачены ${systems || "системы проката с открытой лицензией"}; электросамокаты и операторы без открытой лицензии — нет.`,
    nearest: (km: string, name: string) => `Ближайшая станция проката велосипедов в наших данных — в ${km}: ${name}.`,
    noneAvailable: (n: number) => `${n} ${pl("ru", n, { one: "станция", few: "станции", many: "станций", other: "станции" })} в радиусе, но по текущему подсчёту ${n === 1 ? "на ней нет" : "ни на одной нет"} велосипеда для проката; если спросить без ограничения на доступные велосипеды, я ${n === 1 ? "назову её" : "назову их все"}.`,
    bikes: (n: number, e: number | null) => `свободно ${n} ${pl("ru", n, { one: "велосипед", few: "велосипеда", many: "велосипедов", other: "велосипеда" })}${e !== null && e > 0 ? `, из них электровелосипедов: ${e}` : ""}`,
    docks: (n: number) => `свободных мест: ${n}`,
    stale: (n: number, at: string) => `последнее сообщение: ${n} ${pl("ru", n, { one: "велосипед", few: "велосипеда", many: "велосипедов", other: "велосипеда" })} (на ${at})`,
    noCount: "нет текущего подсчёта",
    notRenting: "сейчас не выдаёт",
    docksVirtual: (n: number, of: number) => `Свободные места: ${n === of ? "нет данных" : `нет данных для ${n} из ${of} станций`} — ${n === 1 ? "это виртуальная станция" : "это виртуальные станции"} без доков (зона парковки), подсчёта мест там нет.`,
    docksUnpublished: (n: number) => `Свободные места: для ${n} ${pl("ru", n, { one: "станции", other: "станций" })} оператор не публикует числа.`,
    floating: (n: number, more: boolean, nearest: string, e: number) => `Без станции: ${more ? "не менее " : ""}${n} свободно припаркованных ${pl("ru", n, { one: "велосипед", other: "велосипедов" })} в радиусе, ближайший в ${nearest}${e > 0 ? ` (из них электровелосипедов: ${e})` : ""}.`,
  },
  bg: {
    head: (where: string, km: number) => `Велосипеди под наем близо до ${where} (радиус ${kmWord(km, "bg")} км):`,
    none: (where: string, km: number, systems: string) => `В радиус от ${kmWord(km, "bg")} км около ${where} не са намерени велосипеди под наем — нито на станция, нито свободно паркирани. Възможен е радиус до ${MAX_RADIUS_KM} км. Обхванати са ${systems || "системите с отворен лиценз"}; електрическите тротинетки и операторите без отворен лиценз — не.`,
    nearest: (km: string, name: string) => `Най-близката станция за велосипеди под наем в нашите данни е на ${km}: ${name}.`,
    noneAvailable: (n: number) => `${n} ${n === 1 ? "станция" : "станции"} в радиуса, но ${n === 1 ? "без велосипед" : "нито една с велосипед"} за наемане според текущото преброяване; ако питате без ограничението за свободни велосипеди, ще ${n === 1 ? "я посоча" : "ги посоча всички"}.`,
    bikes: (n: number, e: number | null) => `${n} ${n === 1 ? "свободен велосипед" : "свободни велосипеда"}${e !== null && e > 0 ? `, от тях ${e} електрически` : ""}`,
    docks: (n: number) => `${n} свободни места`,
    stale: (n: number, at: string) => `последно съобщени ${n} ${n === 1 ? "велосипед" : "велосипеда"} (към ${at})`,
    noCount: "няма текущо преброяване",
    notRenting: "в момента не отдава",
    docksVirtual: (n: number, of: number) => `Свободни места: ${n === of ? "няма данни" : `няма данни за ${n} от ${of} станции`} — ${n === 1 ? "това е виртуална станция" : "това са виртуални станции"} без докове (зона за паркиране), там няма преброяване на местата.`,
    docksUnpublished: (n: number) => `Свободни места: за ${n} ${n === 1 ? "станция" : "станции"} операторът не публикува число.`,
    floating: (n: number, more: boolean, nearest: string, e: number) => `Без станция: ${more ? "поне " : ""}${n} свободно ${n === 1 ? "паркиран велосипед" : "паркирани велосипеда"} в радиуса, най-близкият на ${nearest}${e > 0 ? ` (от тях ${e} електрически)` : ""}.`,
  },
  uk: {
    head: (where: string, km: number) => `Прокатні велосипеди поблизу ${where} (радіус ${kmWord(km, "uk")} км):`,
    none: (where: string, km: number, systems: string) => `У радіусі ${kmWord(km, "uk")} км від ${where} прокатних велосипедів не знайдено — ні на станції, ні вільно припаркованих. Радіус можливий до ${MAX_RADIUS_KM} км. Охоплено ${systems || "системи прокату з відкритою ліцензією"}; електросамокати й операторів без відкритої ліцензії — ні.`,
    nearest: (km: string, name: string) => `Найближча станція прокату велосипедів у наших даних — за ${km}: ${name}.`,
    noneAvailable: (n: number) => `${n} ${pl("uk", n, { one: "станція", few: "станції", many: "станцій", other: "станції" })} в радіусі, але за поточним підрахунком ${n === 1 ? "на ній немає" : "на жодній немає"} велосипеда для прокату; якщо запитати без обмеження на доступні велосипеди, я ${n === 1 ? "назву її" : "назву їх усі"}.`,
    bikes: (n: number, e: number | null) => `вільно ${n} ${pl("uk", n, { one: "велосипед", few: "велосипеди", many: "велосипедів", other: "велосипеда" })}${e !== null && e > 0 ? `, з них електровелосипедів: ${e}` : ""}`,
    docks: (n: number) => `вільних місць: ${n}`,
    stale: (n: number, at: string) => `останнє повідомлення: ${n} ${pl("uk", n, { one: "велосипед", few: "велосипеди", many: "велосипедів", other: "велосипеда" })} (на ${at})`,
    noCount: "немає поточного підрахунку",
    notRenting: "зараз не видає",
    docksVirtual: (n: number, of: number) => `Вільні місця: ${n === of ? "немає даних" : `немає даних для ${n} з ${of} станцій`} — ${n === 1 ? "це віртуальна станція" : "це віртуальні станції"} без доків (зона паркування), підрахунку місць там немає.`,
    docksUnpublished: (n: number) => `Вільні місця: для ${n} ${pl("uk", n, { one: "станції", other: "станцій" })} оператор не публікує числа.`,
    floating: (n: number, more: boolean, nearest: string, e: number) => `Без станції: ${more ? "щонайменше " : ""}${n} вільно припаркованих ${pl("uk", n, { one: "велосипед", other: "велосипедів" })} у радіусі, найближчий за ${nearest}${e > 0 ? ` (з них електровелосипедів: ${e})` : ""}.`,
  },
  ro: {
    head: (where: string, km: number) => `Biciclete de închiriat lângă ${where} (pe o rază de ${kmWord(km, "ro")} km):`,
    none: (where: string, km: number, systems: string) => `Nu s-au găsit biciclete de închiriat pe o rază de ${kmWord(km, "ro")} km de ${where} — nici la o stație, nici parcate liber. Raza poate fi de până la ${MAX_RADIUS_KM} km. Sunt acoperite ${systems || "sistemele cu licență deschisă"}; trotinetele electrice și operatorii fără licență deschisă nu.`,
    nearest: (km: string, name: string) => `Cea mai apropiată stație de biciclete de închiriat din datele noastre este la ${km}: ${name}.`,
    noneAvailable: (n: number) => `${n} ${n === 1 ? "stație" : "stații"} pe rază, dar ${n === 1 ? "fără nicio" : "niciuna cu vreo"} bicicletă de închiriat după numărarea curentă; întrebat fără filtrul doar-disponibile, ${n === 1 ? "o enumăr" : "le enumăr pe toate"}.`,
    bikes: (n: number, e: number | null) => `${n} ${n === 1 ? "bicicletă disponibilă" : "biciclete disponibile"}${e !== null && e > 0 ? `, dintre care ${e} electrice` : ""}`,
    docks: (n: number) => `${n} locuri libere`,
    stale: (n: number, at: string) => `ultima raportare: ${n} ${n === 1 ? "bicicletă" : "biciclete"} (la ${at})`,
    noCount: "nicio numărare curentă",
    notRenting: "nu închiriază acum",
    docksVirtual: (n: number, of: number) => `Locuri libere: ${n === of ? "fără date" : `fără date pentru ${n} din ${of} stații`} — ${n === 1 ? "este o stație virtuală" : "sunt stații virtuale"} fără docuri (o zonă de parcare), deci nu există o numărare a locurilor.`,
    docksUnpublished: (n: number) => `Locuri libere: operatorul nu publică un număr pentru ${n} ${n === 1 ? "stație" : "stații"}.`,
    floating: (n: number, more: boolean, nearest: string, e: number) => `Fără stație: ${more ? "cel puțin " : ""}${n} ${n === 1 ? "bicicletă parcată" : "biciclete parcate"} liber pe rază, cea mai apropiată la ${nearest}${e > 0 ? ` (dintre care ${e} electrice)` : ""}.`,
  },
  tr: {
    head: (where: string, km: number) => `${where} yakınında kiralık bisikletler (${kmWord(km, "tr")} km yarıçap):`,
    none: (where: string, km: number, systems: string) => `${where} çevresinde ${kmWord(km, "tr")} km içinde kiralık bisiklet bulunamadı — ne bir istasyonda ne de serbest park edilmiş. Yarıçap en fazla ${MAX_RADIUS_KM} km olabilir. Kapsananlar ${systems || "açık lisanslı paylaşım sistemleri"}; elektrikli scooterlar ve açık lisansı olmayan işletmeciler kapsanmaz.`,
    nearest: (km: string, name: string) => `Verilerimizdeki en yakın kiralık bisiklet istasyonu ${km} uzaklıkta: ${name}.`,
    noneAvailable: (n: number) => `Yarıçap içinde ${n} istasyon var, ancak güncel sayıma göre ${n === 1 ? "orada" : "hiçbirinde"} kiralanabilir bisiklet yok; yalnızca-müsait filtresi olmadan sorulursa ${n === 1 ? "onu" : "hepsini"} listelerim.`,
    bikes: (n: number, e: number | null) => `${n} bisiklet müsait${e !== null && e > 0 ? `, bunların ${e} tanesi elektrikli` : ""}`,
    docks: (n: number) => `${n} boş yer`,
    stale: (n: number, at: string) => `en son ${n} bisiklet bildirildi (${at} itibarıyla)`,
    noCount: "güncel sayım yok",
    notRenting: "şu anda kiralamıyor",
    docksVirtual: (n: number, of: number) => `Boş yerler: ${n === of ? "veri yok" : `${of} istasyondan ${n} tanesi için veri yok`} — ${n === 1 ? "bu, sanal bir istasyon" : "bunlar sanal istasyonlar"} (park alanı, yuva yok), bu yüzden yer sayımı yok.`,
    docksUnpublished: (n: number) => `Boş yerler: işletmeci ${n} istasyon için sayı yayımlamıyor.`,
    floating: (n: number, more: boolean, nearest: string, e: number) => `İstasyonsuz: yarıçap içinde ${more ? "en az " : ""}${n} serbest park edilmiş bisiklet, en yakını ${nearest} uzaklıkta${e > 0 ? ` (bunların ${e} tanesi elektrikli)` : ""}.`,
  },
} as const;

/** A station without a name is called by what it is and its system, never by its id. */
function naming(s: T.SharingStation, language: Language): [Callable, Naming] {
  const words = pick(language, { de: "Leihrad-Station", en: "Shared-bike station", ru: "Станция проката велосипедов", bg: "Станция за велосипеди под наем", uk: "Станція прокату велосипедів", ro: "Stație de biciclete de închiriat", tr: "Kiralık bisiklet istasyonu" });
  return [{ name: s.name, operator: s.systemLabel }, { kind: null, words, told: s.bikes !== null || s.freeDocks !== null }];
}

const label = (s: T.SharingStation, language: Language): string => `${placeName(...naming(s, language), language)}${s.systemLabel === null || ownName(s) === null ? "" : ` (${s.systemLabel})`}`;

function stationLine(s: T.SharingStation, language: Language): string {
  const c = SHARING_WORDS[language];
  const parts: string[] = [];
  if (s.bikes === null) parts.push(c.noCount);
  else if (!s.current) parts.push(c.stale(s.bikes, standTime(s.countedAt ?? s.reportedAt ?? new Date().toISOString(), language)));
  else {
    parts.push(s.renting === false ? c.notRenting : c.bikes(s.bikes, s.electricBikes));
    if (s.freeDocks !== null && s.virtual !== true) parts.push(c.docks(s.freeDocks));
  }
  parts.push(kmText(s.distanceM, language));
  return `- ${label(s, language)} — ${parts.join(" · ")}`;
}

/**
 * The sharing systems held, as the API's list of sources credits them ("Bikesharing: nextbike GmbH (GBFS), …" is
 * nextbike), in reverse order of name. Empty while that list was never read: then no system is claimed.
 */
async function coveredSystems(ctx: ToolContext): Promise<string[]> {
  const rows = (await sourceList(ctx.api)) ?? [];
  const names = rows.filter((x) => /^[\p{L}-]*sharing: /iu.test(x.attribution)).map((x) => publisherIn(x.attribution).replace(/ (?:GmbH|AG|SE|UG|e\. ?V\.)$/u, ""));
  return [...new Set(names)].sort((a, b) => collator("de").compare(b, a));
}

const MOBILITY = "mobility_station";

export const findSharing: Handler = async (args, ctx): Promise<CallToolResult> => {
  const { language } = ctx;
  const c = SHARING_WORDS[language];
  const pos = await position(args, ctx);
  if (isResult(pos)) return pos;
  const radiusKm = num(args["radius_km"]) ?? DEFAULT_RADIUS_KM;
  const only = bool(args["only_available"]);
  const where = pos.label ?? `${pos.at.lat.toFixed(3)}, ${pos.at.lon.toFixed(3)}`;
  // The cities' mobility stations, where bikes and cars are shared at one place, stand beside the stations of the systems.
  const [r, mobility] = await Promise.all([ctx.api.get<T.SharingData>("listSharingOptions", {
    at: atParam(pos.at), radius_m: args["radius_km"] === undefined ? undefined : Math.round(radiusKm * 1000), limit: num(args["limit"]), ...asArguments({ radius_m: "radius_km" }),
    only_available: only === undefined ? undefined : String(only),
  }), readCityLists(pos.at, [MOBILITY], ctx)]);
  const { stations, vehicles, stationsInRadius } = r.data;
  // Nothing listed is nothing credited (today's server): only the place search, and the nearest station's publisher.
  const metas = stations.length === 0 && vehicles.count === 0 ? [] : [r.meta];
  const counted = stations.filter((s) => s.current && s.renting !== false);
  const docksVirtual = counted.filter((s) => s.virtual === true).length;
  const docksUnpublished = counted.filter((s) => s.virtual !== true && s.freeDocks === null).length;
  const availableOnly = only !== false;
  const text: string[] = [];
  if (stations.length === 0 && vehicles.count === 0) {
    text.push(c.none(where, radiusKm, namesList(await coveredSystems(ctx), language)));
    if (availableOnly && stationsInRadius > 0) text.push(c.noneAvailable(stationsInRadius));
    if (stationsInRadius === 0 && radiusKm < MAX_RADIUS_KM) {
      // The nearest station past the radius, as far as the API reads (5 km): the nearest there is the nearest.
      const wide = await ctx.api.get<T.SharingData>("listSharingOptions", { at: atParam(pos.at), radius_m: MAX_RADIUS_KM * 1000, limit: 1, only_available: "false" });
      const nearest = wide.data.stations[0];
      if (nearest !== undefined) {
        text.push(c.nearest(kmText(nearest.distanceM, language), label(nearest, language)));
        metas.push({ ...wide.meta, attribution: (wide.meta.attribution ?? []).filter((a: Attribution) => a.family === nearest.sourceFamily) });
      }
    }
  } else {
    text.push(c.head(where, radiusKm), ...stations.map((s) => stationLine(s, language)));
    if (docksVirtual > 0) text.push(c.docksVirtual(docksVirtual, counted.length));
    if (docksUnpublished > 0) text.push(c.docksUnpublished(docksUnpublished));
    if (stations.length === 0 && stationsInRadius > 0 && availableOnly) text.push(c.noneAvailable(stationsInRadius));
    if (vehicles.count > 0) text.push(c.floating(vehicles.count, vehicles.atLeast, kmText(vehicles.nearest[0]?.distanceM ?? 0, language), vehicles.electric));
  }
  const stationsHeld = mobility !== undefined && mobility.data.kinds.length > 0;
  const asOf = metas.length === 0 ? { asOf: r.meta.generatedAt } : stationsHeld ? { asOf: r.meta.asOf ?? r.meta.generatedAt } : {};
  if (stationsHeld) {
    text.push("", ...cityListLines([MOBILITY], mobility, language));
    metas.push(mobility.meta);
  }
  const credit = (family: string): string | null => r.meta.attribution?.find((a: Attribution) => a.family === family)?.text ?? null;
  return toolResult(text.join("\n"), metas, language, {
    ...asOf,
    structured: {
      place: where,
      radiusKm,
      stations: stations.map((s) => ({
        ...nameData(...naming(s, language), language), system: s.systemLabel, distanceM: s.distanceM, lat: s.location.lat, lon: s.location.lon,
        vehiclesAvailable: s.bikes, electricAvailable: s.electricBikes, docksAvailable: s.virtual === true ? null : s.freeDocks,
        isVirtual: s.virtual === true, isRenting: s.renting, countedAt: s.countedAt === null ? null : new Date(s.countedAt).toISOString(),
        stale: s.bikes === null ? null : !s.current, attribution: credit(s.sourceFamily),
      })),
      ...(stationsHeld ? { cityLists: cityListsStructured([MOBILITY], mobility) } : {}),
      freeFloating: {
        count: vehicles.count, atLeast: vehicles.atLeast, electric: vehicles.electric,
        nearest: vehicles.nearest.map((v) => ({ distanceM: v.distanceM, formFactor: v.vehicleType, propulsion: v.propulsion, rangeM: v.rangeLeftM, attribution: credit(v.sourceFamily) })),
      },
    },
  });
};
