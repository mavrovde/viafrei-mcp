/**
 * find_speed_cameras, in today's server's words (tools/find_speed_cameras.ts): the planning notice first (the
 * API's condition note; in English also its German original), then the official lists by kind, OpenStreetMap's
 * cameras in a block of their own, each with its own "more" count, and one Stand line per source: when it was
 * read, and the publication's own date. The rows, their order and the counts are the API's; the words are ours.
 */
import { asArguments } from "../api/client.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { DataMeta } from "../api/client.js";
import type * as T from "../api/types.js";
import { decimalMark, pick, toolResult, type Language } from "../presentation.js";
import { calendarDay } from "./calendar-day.js";
import { atParam, isResult, num, position, str, type Handler } from "./context.js";
import { countsText, reasonText, rowPage, speedListNotes } from "./speed-facts.js";
import { dateFormat } from "../formatters.js";

export const DEFAULT_RADIUS_KM = 5;

/** The notice in German, which an English answer also shows in its original wording. */
export const SPEED_NOTICE_DE = "Hinweis zur Nutzung (§ 23 Abs. 1c StVO): Wer ein Fahrzeug führt, darf während der Fahrt kein technisches Gerät und keine App-Funktion betreiben oder nutzen, die Verkehrsüberwachungsmaßnahmen anzeigt oder stört. Das gilt auch für das Smartphone eines Beifahrers, wenn der Fahrer davon profitiert (OLG Karlsruhe). Verstöße kosten 75 € und einen Punkt in Flensburg. Diese Angaben sind nur zur Planung vor Fahrtantritt oder während eines Halts bestimmt. Die Standorte stammen aus amtlichen und offenen Quellen und können unvollständig oder veraltet sein; mobile Kontrollen sind jederzeit und überall möglich. Halten Sie sich immer an die geltende Höchstgeschwindigkeit. Keine Rechtsberatung.";

function KIND_WORDS(): Record<Language, Record<string, string>> {
  return {
  de: { fixed: "Feste Anlagen", section_control: "Abschnittskontrollen", mobile_announced: "Angekündigte mobile Kontrollen", measuring_site: "Messstellen aus der Standorttabelle der Stadt" },
  en: { fixed: "Fixed cameras", section_control: "Section control", mobile_announced: "Announced mobile checks", measuring_site: "Measuring sites from the city's site table" }, ru: { fixed: "Стационарные камеры", section_control: "Контроль средней скорости на участке", mobile_announced: "Объявленные мобильные проверки", measuring_site: "Пункты измерения из перечня мест города" }, bg: { fixed: "Стационарни камери", section_control: "Контрол на средната скорост в участък", mobile_announced: "Обявени мобилни проверки", measuring_site: "Пунктове за измерване от списъка на места на града" }, uk: { fixed: "Стаціонарні камери", section_control: "Контроль середньої швидкості на ділянці", mobile_announced: "Оголошені мобільні перевірки", measuring_site: "Пункти вимірювання з переліку місць міста" }, ro: { fixed: "Radare fixe", section_control: "Control al vitezei medii pe tronson", mobile_announced: "Controale mobile anunțate", measuring_site: "Puncte de măsurare din lista de amplasamente a orașului" }, tr: { fixed: "Sabit radarlar", section_control: "Ortalama hız koridoru", mobile_announced: "Duyurulan mobil denetimler", measuring_site: "Şehrin yer listesindeki ölçüm noktaları" },
};
}
const ENFORCES_WORDS = (): Record<Language, Record<string, string>> => ({
  de: { speed: "Geschwindigkeit", red_light: "Rotlicht", speed_red_light: "Geschwindigkeit und Rotlicht" },
  en: { speed: "speed", red_light: "red light", speed_red_light: "speed and red light" }, ru: { speed: "скорость", red_light: "красный свет", speed_red_light: "скорость и красный свет" }, bg: { speed: "скорост", red_light: "червен сигнал", speed_red_light: "скорост и червен сигнал" }, uk: { speed: "швидкість", red_light: "червоне світло", speed_red_light: "швидкість і червоне світло" }, ro: { speed: "viteză", red_light: "culoarea roșie a semaforului", speed_red_light: "viteză și culoarea roșie a semaforului" }, tr: { speed: "hız", red_light: "kırmızı ışık", speed_red_light: "hız ve kırmızı ışık" },
});

const radiusText = (km: number, language: Language): string => String(km).replace(".", decimalMark(language));

const COPY = {
  de: {
    head: (where: string, km: string) => `Geschwindigkeitsüberwachung — veröffentlichte Standorte für ${where} (Umkreis ${km} km), nach Art und Straße:`,
    none: (where: string, km: string) => `Für ${where} (Umkreis ${km} km) ist in unseren Quellen kein Standort veröffentlicht. Das heißt nicht, dass dort nicht kontrolliert wird.`,
    more: (n: number) => `… und ${n} weitere Standorte in diesem Gebiet.`,
    moreOsm: (n: number) => `… und ${n} weitere in OpenStreetMap eingetragene Anlagen in diesem Gebiet.`,
    hgv: (kmh: number) => `Lkw ${kmh} km/h`,
    direction: "Richtung",
    dates: (from: string | null, to: string | null) => (from !== null && to !== null && from !== to ? `${from} bis ${to}` : `am ${from ?? to ?? ""}`),
    stand: (src: string, read: string, published: string | null) => `Stand ${src}: gelesen ${read}${published === null ? "" : `, Datenstand ${published}`}`,
    stale: (year: number) => `Datenstand ${year}, älter als ein Jahr`,
    unnamed: "Ort ohne Straßenangabe",
    original: [] as string[],
  },
  en: {
    head: (where: string, km: string) => `Speed enforcement — published locations for ${where} (radius ${km} km), by kind and street:`,
    none: (where: string, km: string) => `No location is published in our sources for ${where} (radius ${km} km). That does not mean there are no checks there.`,
    more: (n: number) => `… and ${n} more locations in this area.`,
    moreOsm: (n: number) => `… and ${n} more cameras mapped in OpenStreetMap in this area.`,
    hgv: (kmh: number) => `HGV ${kmh} km/h`,
    direction: "direction",
    dates: (from: string | null, to: string | null) => (from !== null && to !== null && from !== to ? `${from} to ${to}` : `on ${from ?? to ?? ""}`),
    stand: (src: string, read: string, published: string | null) => `Stand ${src}: read ${read}${published === null ? "" : `, data as of ${published}`}`,
    stale: (year: number) => `data from ${year}, over a year old`,
    unnamed: "place without a street",
    original: ["The notice in its original wording (German):", SPEED_NOTICE_DE, ""],
  },
  // The five other languages read the API's condition note in German, the notice's original: no second copy.
  ru: {
    head: (where: string, km: string) => `Контроль скорости — опубликованные места для ${where} (радиус ${km} км), по виду и улице:`,
    none: (where: string, km: string) => `Для ${where} (радиус ${km} км) в наших источниках не опубликовано ни одного места. Это не значит, что там не проверяют.`,
    more: (n: number) => `… и ещё ${n} мест в этом районе.`,
    moreOsm: (n: number) => `… и ещё ${n} камер, внесённых в OpenStreetMap, в этом районе.`,
    hgv: (kmh: number) => `грузовики ${kmh} км/ч`,
    direction: "направление",
    dates: (from: string | null, to: string | null) => (from !== null && to !== null && from !== to ? `с ${from} по ${to}` : `${from ?? to ?? ""}`),
    stand: (src: string, read: string, published: string | null) => `Stand ${src}: прочитано ${read}${published === null ? "" : `, данные по состоянию на ${published}`}`,
    stale: (year: number) => `данные ${year} года, старше одного года`,
    unnamed: "место без указания улицы",
    original: [] as string[],
  },
  bg: {
    head: (where: string, km: string) => `Контрол на скоростта — публикувани места за ${where} (радиус ${km} км), по вид и улица:`,
    none: (where: string, km: string) => `За ${where} (радиус ${km} км) в нашите източници не е публикувано нито едно място. Това не означава, че там не се контролира.`,
    more: (n: number) => `… и още ${n} места в този район.`,
    moreOsm: (n: number) => `… и още ${n} камери, вписани в OpenStreetMap, в този район.`,
    hgv: (kmh: number) => `камиони ${kmh} км/ч`,
    direction: "посока",
    dates: (from: string | null, to: string | null) => (from !== null && to !== null && from !== to ? `от ${from} до ${to}` : `на ${from ?? to ?? ""}`),
    stand: (src: string, read: string, published: string | null) => `Stand ${src}: прочетено ${read}${published === null ? "" : `, данни към ${published}`}`,
    stale: (year: number) => `данни от ${year} г., по-стари от една година`,
    unnamed: "място без посочена улица",
    original: [] as string[],
  },
  uk: {
    head: (where: string, km: string) => `Контроль швидкості — опубліковані місця для ${where} (радіус ${km} км), за видом і вулицею:`,
    none: (where: string, km: string) => `Для ${where} (радіус ${km} км) у наших джерелах не опубліковано жодного місця. Це не означає, що там не перевіряють.`,
    more: (n: number) => `… і ще ${n} місць у цьому районі.`,
    moreOsm: (n: number) => `… і ще ${n} камер, внесених до OpenStreetMap, у цьому районі.`,
    hgv: (kmh: number) => `вантажівки ${kmh} км/год`,
    direction: "напрямок",
    dates: (from: string | null, to: string | null) => (from !== null && to !== null && from !== to ? `з ${from} по ${to}` : `${from ?? to ?? ""}`),
    stand: (src: string, read: string, published: string | null) => `Stand ${src}: прочитано ${read}${published === null ? "" : `, дані станом на ${published}`}`,
    stale: (year: number) => `дані ${year} року, старші за один рік`,
    unnamed: "місце без зазначення вулиці",
    original: [] as string[],
  },
  ro: {
    head: (where: string, km: string) => `Controlul vitezei — amplasamente publicate pentru ${where} (rază ${km} km), după tip și stradă:`,
    none: (where: string, km: string) => `Pentru ${where} (rază ${km} km) sursele noastre nu publică niciun amplasament. Asta nu înseamnă că acolo nu se fac controale.`,
    more: (n: number) => `… și încă ${n} amplasamente în această zonă.`,
    moreOsm: (n: number) => `… și încă ${n} radare înregistrate în OpenStreetMap în această zonă.`,
    hgv: (kmh: number) => `camioane ${kmh} km/h`,
    direction: "direcția",
    dates: (from: string | null, to: string | null) => (from !== null && to !== null && from !== to ? `${from} – ${to}` : `pe ${from ?? to ?? ""}`),
    stand: (src: string, read: string, published: string | null) => `Stand ${src}: citit ${read}${published === null ? "" : `, date din ${published}`}`,
    stale: (year: number) => `date din ${year}, mai vechi de un an`,
    unnamed: "loc fără stradă indicată",
    original: [] as string[],
  },
  tr: {
    head: (where: string, km: string) => `Hız denetimi — ${where} için yayımlanmış yerler (yarıçap ${km} km), türe ve sokağa göre:`,
    none: (where: string, km: string) => `Kaynaklarımızda ${where} (yarıçap ${km} km) için yayımlanmış bir yer yok. Bu, orada denetim yapılmadığı anlamına gelmez.`,
    more: (n: number) => `… ve bu bölgede ${n} yer daha.`,
    moreOsm: (n: number) => `… ve bu bölgede OpenStreetMap'e girilmiş ${n} radar daha.`,
    hgv: (kmh: number) => `kamyon ${kmh} km/sa`,
    direction: "yön",
    dates: (from: string | null, to: string | null) => (from !== null && to !== null && from !== to ? `${from} – ${to}` : `${from ?? to ?? ""}`),
    stand: (src: string, read: string, published: string | null) => `Stand ${src}: okundu ${read}${published === null ? "" : `, veri tarihi ${published}`}`,
    stale: (year: number) => `${year} verisi, bir yıldan eski`,
    unnamed: "sokak bilgisi olmayan yer",
    original: [] as string[],
  },
} as const;

/** The Berlin calendar day of an instant, as `calendarDay` says it. */
const berlinDay = (iso: string, language: Language): string =>
  calendarDay(dateFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso)), language);

/** The source's own name: its credit line before the colon ("Blitzer (OpenStreetMap)"). */
const sourceName = (meta: DataMeta, family: string): string => {
  const text = meta.attribution?.find((a) => a.family === family)?.text;
  return text === undefined ? family : (text.split(":")[0] ?? text).trim();
};

const coordText = (c: T.SpeedCamera): string | null => (c.location === null ? null : `${c.location.lat.toFixed(5)}, ${c.location.lon.toFixed(5)}`);

/**
 * The sentence a list without announced mobile checks ends with (round Q49 "mobile Blitzer in Bielefeld" listed
 * fixed cameras and never said that no source announces a mobile check there). Built per call, so its words are
 * no module-level table.
 */
export function noMobileLine(language: Language): string {
  return pick(language, { de: "Angekündigte mobile Kontrollen: Für dieses Gebiet kündigt keine unserer Quellen eine an. Mobile Kontrollen sind trotzdem jederzeit und überall möglich.", en: "Announced mobile checks: none of our sources announces one for this area. Mobile checks are still possible anywhere at any time.", ru: `Объявленные мобильные проверки: ни один из наших источников не объявляет их для этого района. Мобильные проверки тем не менее возможны везде и в любое время.`, bg: `Обявени мобилни проверки: никой от нашите източници не обявява такава за този район. Мобилни проверки въпреки това са възможни навсякъде и по всяко време.`, uk: `Оголошені мобільні перевірки: жодне з наших джерел не оголошує їх для цього району. Мобільні перевірки однаково можливі будь-де й будь-коли.`, ro: `Controale mobile anunțate: niciuna dintre sursele noastre nu anunță vreunul pentru această zonă. Controalele mobile sunt totuși posibile oriunde și oricând.`, tr: `Duyurulan mobil denetimler: kaynaklarımızın hiçbiri bu bölge için denetim duyurmuyor. Mobil denetimler yine de her yerde ve her zaman mümkündür.` });
}

/** The same where only a part of the lists is shown: another part may announce one, so the sentence is about this part. */
export function noMobileHereLine(language: Language): string {
  return pick(language, {
    de: "Angekündigte mobile Kontrollen: In diesem Teil der Liste steht keine. Mobile Kontrollen sind trotzdem jederzeit und überall möglich.",
    en: "Announced mobile checks: none in this part of the list. Mobile checks are still possible anywhere at any time.",
    ru: "Объявленные мобильные проверки: в этой части списка их нет. Мобильные проверки тем не менее возможны везде и в любое время.",
    bg: "Обявени мобилни проверки: в тази част от списъка няма такива. Мобилни проверки въпреки това са възможни навсякъде и по всяко време.",
    uk: "Оголошені мобільні перевірки: у цій частині списку їх немає. Мобільні перевірки однаково можливі будь-де й будь-коли.",
    ro: "Controale mobile anunțate: niciunul în această parte a listei. Controalele mobile sunt totuși posibile oriunde și oricând.",
    tr: "Duyurulan mobil denetimler: listenin bu bölümünde yok. Mobil denetimler yine de her yerde ve her zaman mümkündür.",
  });
}

/** That the official lists go on on the next page, or, with `total`, that this page was their last. */
export function pageLine(language: Language, total: number | null): string {
  return total === null
    ? pick(language, { de: "Die Liste geht auf der nächsten Seite weiter.", en: "The list goes on on the next page.", ru: "Список продолжается на следующей странице.", bg: "Списъкът продължава на следващата страница.", uk: "Список продовжується на наступній сторінці.", ro: "Lista continuă pe pagina următoare.", tr: "Liste sonraki sayfada devam ediyor." })
    : pick(language, { de: `Das war die letzte Seite; die Liste hat insgesamt ${total} Standorte.`, en: `That was the last page; the list has ${total} locations in all.`, ru: `Это последняя страница; всего мест в списке: ${total}.`, bg: `Това беше последната страница; общо места в списъка: ${total}.`, uk: `Це остання сторінка; усього місць у списку: ${total}.`, ro: `Aceasta a fost ultima pagină; amplasamente în listă, în total: ${total}.`, tr: `Bu son sayfaydı; listede toplam ${total} yer var.` });
}

/** What a town's list gives by street alone: such an entry is the town's, wherever in it the street lies. */
export function noPointLine(language: Language, n: number): string {
  return pick(language, {
    de: `${n} dieser Einträge ${n === 1 ? "nennt" : "nennen"} nur die Straße, ohne Punkt auf der Karte; das gilt für die ganze Gemeinde, auch außerhalb des Umkreises.`,
    en: `${n} of these entries ${n === 1 ? "names" : "name"} only the street, with no point on the map; that covers the whole municipality, beyond the radius too.`,
    ru: `Записей только с названием улицы, без точки на карте: ${n}. Они относятся ко всему муниципалитету, в том числе за пределами радиуса.`,
    bg: `Записи само с името на улицата, без точка на картата: ${n}. Те се отнасят за цялата община, включително извън радиуса.`,
    uk: `Записів лише з назвою вулиці, без точки на мапі: ${n}. Вони стосуються всього муніципалітету, зокрема поза радіусом.`,
    ro: `Înregistrări doar cu numele străzii, fără punct pe hartă: ${n}. Ele sunt valabile pentru întreaga comună, și în afara razei.`,
    tr: `Yalnızca sokak adı veren, haritada noktası olmayan kayıt sayısı: ${n}. Bunlar yarıçapın dışı da dahil tüm belediye için geçerlidir.`,
  });
}

/** The notice in English, as the API's English condition note and place-words' unknown-place sentence say it. */
export function speedNoticeEn(): string {
  return "Note on use (§ 23 Abs. 1c StVO): a person driving a vehicle may not, while driving, operate or use any technical device or app function that shows or disrupts traffic enforcement. This also applies to a passenger's smartphone if the driver benefits from it (OLG Karlsruhe). A violation costs €75 and one point in Flensburg. This information is meant only for planning before setting off or during a stop. The locations come from official and open sources and may be incomplete or out of date; mobile checks are possible at any time and anywhere. Always keep to the speed limit in force. Not legal advice.";
}

/** The planning notice an answer opens with: German, or English followed by its German original. */
export function speedNotice(language: Language): string {
  return pick(language, { de: SPEED_NOTICE_DE, en: `${speedNoticeEn()}\nThe notice in its original wording (German):\n${SPEED_NOTICE_DE}`, ru: `Примечание в оригинальной редакции (на немецком языке):\n${SPEED_NOTICE_DE}`, bg: `Бележката в оригиналната ѝ редакция (на немски език):\n${SPEED_NOTICE_DE}`, uk: `Примітка в оригінальній редакції (німецькою мовою):\n${SPEED_NOTICE_DE}`, ro: `Nota în formularea originală (în limba germană):\n${SPEED_NOTICE_DE}`, tr: `Notun özgün metni (Almanca):\n${SPEED_NOTICE_DE}` });
}

/**
 * A place answer that is not a camera list (the candidates of a shared town name, a refusal) still opens with the
 * notice, in its text and, where it has structured content, as the list's planningOnly and noticeDe (mcp #291:
 * the "Neustadt" candidates came without it). An answer that already says it (the unknown place) is left as is.
 */
export function withSpeedNotice(r: CallToolResult, language: Language): CallToolResult {
  const [first, ...rest] = r.content;
  const text = first?.type === "text" ? first.text : "";
  if (text.includes("§ 23 Abs. 1c StVO")) return r;
  return {
    ...r,
    content: [{ type: "text", text: `${speedNotice(language)}\n\n${text}` }, ...(first?.type === "text" ? rest : r.content)],
    ...(r.structuredContent === undefined ? {} : { structuredContent: { ...r.structuredContent, planningOnly: true, noticeDe: SPEED_NOTICE_DE } }),
  };
}

export const findSpeedCameras: Handler = async (args, ctx): Promise<CallToolResult> => {
  const { language } = ctx;
  const c = COPY[language];
  const pos = await position(args, ctx);
  if (isResult(pos)) return withSpeedNotice(pos, language);
  const radiusKm = num(args["radius_km"]) ?? DEFAULT_RADIUS_KM;
  // A town's official key also reads the streets of its own list that state no point; without one only what lies in the radius.
  const ags = /^\d{8}$/u.test(pos.code ?? "") ? (pos.code ?? undefined) : undefined;
  const cursor = str(args["cursor"]);
  const r = await ctx.api.get<T.SpeedData>("listSpeedCameras", { at: atParam(pos.at), radius_m: Math.round(radiusKm * 1000), limit: num(args["limit"]), ags, cursor, ...asArguments({ radius_m: "radius_km" }) });
  const next = r.meta.page?.nextCursor ?? null;
  const where = pos.label ?? `${pos.at.lat.toFixed(3)}, ${pos.at.lon.toFixed(3)}`;
  const km = radiusText(radiusKm, language);
  const pageOf = rowPage(r.data.official);
  const line = (x: T.SpeedCamera): string => {
    const place = [x.street ?? x.locationLabel ?? coordText(x) ?? c.unnamed, ...(x.municipality === null ? [] : [x.municipality])].join(", ");
    const parts = [
      ...(x.enforces === null ? [] : [ENFORCES_WORDS()[language][x.enforces] ?? x.enforces]),
      ...(x.limitKmh === null ? [] : [`${x.limitKmh} km/h`]),
      ...(x.lorryLimitKmh === null ? [] : [c.hgv(x.lorryLimitKmh)]),
      ...(x.direction === null ? [] : [`${c.direction} ${x.direction}`]),
      ...(x.kind === "mobile_announced" && (x.firstDay !== null || x.lastDay !== null) ? [c.dates(x.firstDay, x.lastDay)] : []),
      ...(x.staleYear === null ? [] : [c.stale(x.staleYear)]),
      ...[countsText(x.counts, language), reasonText(x.reason, language), pageOf(x, language)].filter((p) => p !== null),
    ];
    return `- ${place} — ${parts.join(" · ")}`;
  };
  const { official } = r.data;
  // A cursor moves the official lists alone: OpenStreetMap's block stands on the first page and is not repeated.
  const osm = cursor === undefined ? r.data.osm : [];
  const whole = cursor === undefined && r.data.officialTotal <= official.length;
  const text: string[] = [...c.original];
  if (cursor === undefined && official.length + osm.length === 0) {
    text.push(c.none(where, km));
  } else {
    text.push(c.head(where, km));
    let group: string | null = null;
    for (const x of official) {
      if (x.kind !== group) { group = x.kind; text.push(`${KIND_WORDS()[language][x.kind] ?? x.kind}:`); }
      text.push(line(x));
    }
    const unplaced = official.filter((x) => x.location === null).length;
    if (unplaced > 0) text.push(noPointLine(language, unplaced));
    text.push(...speedListNotes(official, language));
    // How many are left is known on the first page only: a cursor's place in the list is the API's.
    if (cursor === undefined && !whole) text.push(c.more(r.data.officialTotal - official.length));
    if (next !== null || cursor !== undefined) text.push(pageLine(language, next === null ? r.data.officialTotal : null));
    if (osm.length > 0) {
      text.push(`${KIND_WORDS()[language]["fixed"]} (OpenStreetMap):`);
      for (const x of osm) text.push(line(x));
      if (r.data.osmTotal > osm.length) text.push(c.moreOsm(r.data.osmTotal - osm.length));
    }
    if (!official.some((x) => x.kind === "mobile_announced")) text.push(whole ? noMobileLine(language) : noMobileHereLine(language));
  }
  // One Stand per source of the rows shown, in the order they first appear: when it was read, its newest own date.
  const rows = [...official, ...osm];
  const families = [...new Set(rows.map((x) => x.sourceFamily))];
  const stands = families.map((family) => {
    const readAt = r.meta.freshness?.find((f) => f.family === family)?.dataAsOf ?? r.meta.generatedAt;
    const published = rows.filter((x) => x.sourceFamily === family && x.dataAsOf !== null).map((x) => x.dataAsOf as string).sort().at(-1) ?? null;
    return { source: family, name: sourceName(r.meta, family), readAt, dataAsOf: published };
  });
  for (const s of stands) text.push(c.stand(s.name, berlinDay(s.readAt, language), s.dataAsOf === null ? null : calendarDay(s.dataAsOf, language)));
  const locations = rows.map((x) => ({
    kind: x.kind,
    kindLabel: KIND_WORDS()[language][x.kind] ?? x.kind,
    enforces: x.enforces,
    enforcesLabel: x.enforces === null ? null : (ENFORCES_WORDS()[language][x.enforces] ?? x.enforces),
    street: x.street,
    locationText: x.locationLabel,
    municipality: x.municipality,
    direction: x.direction,
    maxSpeedKmh: x.limitKmh,
    maxSpeedHgvKmh: x.lorryLimitKmh,
    validFrom: x.firstDay,
    validTo: x.lastDay,
    dataAsOf: x.dataAsOf,
    staleYear: x.staleYear,
    basis: x.basis ?? null,
    reason: x.reason ?? null,
    counts: x.counts ?? null,
    office: x.office ?? null,
    publisherUrl: x.publisherUrl ?? null,
    lat: x.location?.lat ?? null,
    lon: x.location?.lon ?? null,
    source: x.sourceFamily,
  }));
  // Nothing shown: the time we looked, as today's server says it.
  const asOf = stands.length === 0 ? r.meta.generatedAt : [...stands.map((s) => s.readAt)].sort().at(-1);
  return toolResult(text.join("\n"), [r.meta], language, {
    ...(asOf === undefined ? {} : { asOf }),
    nextCursor: next,
    structured: {
      place: where,
      radiusKm,
      locations,
      total: r.data.officialTotal,
      osmTotal: r.data.osmTotal,
      stand: stands,
      planningOnly: true,
      noticeDe: SPEED_NOTICE_DE,
    },
  });
};
