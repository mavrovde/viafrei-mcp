/**
 * find_parking {kind: "disabled_badge"}: the on-street bays reserved for a disabled parking permit, read from
 * listParkingBays (kind=disabled). Every sentence is today's server's, verbatim (find_parking.bays.ts): a bay is
 * not a car park, so it is its own answer, never part of "any".
 */
import { asArguments } from "../api/client.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type * as T from "../api/types.js";
import { toolError, toolResult, type Language, pick } from "../presentation.js";
import { atParam, bool, isResult, num, position, type Args, type ToolContext } from "./context.js";
import { clock, kmText } from "./nearby.js";


/** The publishers' time words for a reserved bay, in English. */
const RESERVED_WHEN_EN: Readonly<Record<string, string>> = {
  durchgehend: "at all times",
  "rund um die uhr": "around the clock",
  ganztägig: "all day",
  immer: "at all times",
  werktags: "on working days",
};

/** A publisher's German words in an English answer: quoted and labelled, unless they hold no word at all. */
function providerTextEn(words: string): string {
  const w = words.trim().replace(/\s+/gu, " ");
  if (w === "") return "";
  return /\p{L}{2,}/u.test(w) ? `Provider text (German): "${w}"` : w;
}

/** The bay's address as published: the number not twice, then postcode and town. */
export function bayAddress(b: Pick<T.ParkingBay, "street" | "houseNumber" | "postcode" | "city">): string {
  const street = b.street ?? "";
  const withNo = b.houseNumber !== null && !street.endsWith(` ${b.houseNumber}`) ? `${street} ${b.houseNumber}`.trim() : street;
  const town = [b.postcode, b.city].filter((x): x is string => x !== null && x !== "").join(" ");
  return [withNo, town].filter((x) => x !== "").join(", ");
}

/** A sensor-less site in words: the publisher's count, its times, and that no sensor reports it. */
function staticBayText(language: Language, b: Pick<T.ParkingBay, "spaces" | "reservedWhen">): string {
  const n = String(b.spaces ?? 1);
  const known = b.reservedWhen === null ? undefined : RESERVED_WHEN_EN[b.reservedWhen.trim().toLowerCase()];
  const when = b.reservedWhen === null ? "" : pick(language, { de: `, reserviert: ${b.reservedWhen}`, en: `, reserved: ${known ?? providerTextEn(b.reservedWhen)}`, ru: `, зарезервировано (текст поставщика на немецком): «${b.reservedWhen}»`, bg: `, резервирано (текст на доставчика на немски): „${b.reservedWhen}“`, uk: `, зарезервовано (текст постачальника німецькою): «${b.reservedWhen}»`, ro: `, rezervat (textul furnizorului în germană): „${b.reservedWhen}”`, tr: `, ayrılmış (Almanca sağlayıcı metni): "${b.reservedWhen}"` });
  return pick(language, { de: `reservierte Plätze: ${n}${when} (kein Sensor, keine Belegung veröffentlicht)`, en: `reserved spaces: ${n}${when} (no sensor, no occupancy published)`, ru: `зарезервированных мест: ${n}${when} (без датчика, занятость не публикуется)`, bg: `резервирани места: ${n}${when} (без сензор, заетостта не се публикува)`, uk: `зарезервованих місць: ${n}${when} (без датчика, зайнятість не публікується)`, ro: `locuri rezervate: ${n}${when} (fără senzor, gradul de ocupare nu este publicat)`, tr: `ayrılmış yer: ${n}${when} (sensör yok, doluluk yayımlanmıyor)` });
}

/** One bay's state: free/occupied with the sensor's time, or unknown with the last time known. */
export function bayStateText(language: Language, b: T.ParkingBay, now: Date): string {
  if (!b.sensor) return staticBayText(language, b);
  const at = b.messageAt === null ? null : clock(b.messageAt, language, now);
  if (b.state === "free") return pick(language, { de: `frei (Sensor, ${at ?? "?"})`, en: `free (sensor, ${at ?? "?"})`, ru: `свободно (датчик, ${at ?? "?"})`, bg: `свободно (сензор, ${at ?? "?"})`, uk: `вільно (датчик, ${at ?? "?"})`, ro: `liber (senzor, ${at ?? "?"})`, tr: `boş (sensör, ${at ?? "?"})` });
  if (b.state === "occupied") return pick(language, { de: `belegt (Sensor, ${at ?? "?"})`, en: `occupied (sensor, ${at ?? "?"})`, ru: `занято (датчик, ${at ?? "?"})`, bg: `заето (сензор, ${at ?? "?"})`, uk: `зайнято (датчик, ${at ?? "?"})`, ro: `ocupat (senzor, ${at ?? "?"})`, tr: `dolu (sensör, ${at ?? "?"})` });
  if (at !== null) return pick(language, { de: `keine aktuelle Sensormeldung (zuletzt ${at})`, en: `no current sensor reading (last ${at})`, ru: `нет актуального сигнала датчика (последний ${at})`, bg: `няма актуален сигнал от сензора (последен ${at})`, uk: `немає актуального сигналу датчика (останній ${at})`, ro: `nicio citire actuală a senzorului (ultima ${at})`, tr: `güncel sensör bildirimi yok (son ${at})` });
  return pick(language, { de: "keine Sensormeldung", en: "no sensor reading", ru: `нет сигнала датчика`, bg: `няма сигнал от сензора`, uk: `немає сигналу датчика`, ro: `nicio citire a senzorului`, tr: `sensör bildirimi yok` });
}

const grouped = (language: Language, n: number): string => String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/gu, pick(language, { de: ".", en: ",", ru: " ", bg: " ", uk: " ", ro: ".", tr: "." }));
const sites = (language: Language, n: number): string => `${grouped(language, n)} ${n === 1 ? pick(language, { de: "Standort", en: "site", ru: `место`, bg: `място`, uk: `місце`, ro: `amplasament`, tr: `yer` }) : pick(language, { de: "Standorte", en: "sites", ru: `мест`, bg: `места`, uk: `місць`, ro: `amplasamente`, tr: `yer` })}`;

export async function findDisabledBays(args: Args, ctx: ToolContext): Promise<CallToolResult> {
  const { language } = ctx;
  if (args["road"] !== undefined) {
    return toolError(pick(language, { de: "Behindertenparkplätze am Straßenrand liegen in Orten, nicht an einer Autobahn: bitte place oder lat/lon statt road angeben.", en: "Disabled-badge bays are on town streets, not along a motorway: pass place or lat/lon instead of road.", ru: `Парковочные места для инвалидов у обочины находятся в населённых пунктах, а не на автомагистрали: укажите place или lat/lon вместо road.`, bg: `Местата за хора с увреждания край тротоара са в населените места, не по магистрала: посочете place или lat/lon вместо road.`, uk: `Паркувальні місця для людей з інвалідністю біля узбіччя розташовані в населених пунктах, а не на автомагістралі: вкажіть place або lat/lon замість road.`, ro: `Locurile pentru persoane cu dizabilități de pe stradă sunt în localități, nu de-a lungul unei autostrăzi: indicați place sau lat/lon în loc de road.`, tr: `Engelli park yerleri otoyol boyunca değil, şehir sokaklarındadır: road yerine place veya lat/lon verin.` }), "invalid_input", "road_not_point");
  }
  const pos = await position(args, ctx);
  if (isResult(pos)) return pos;
  const radiusKm = num(args["radius_km"]) ?? 10;
  const onlyFree = bool(args["only_with_free_spaces"]) === true;
  const label = pos.label ?? `${pos.at.lat.toFixed(3)}, ${pos.at.lon.toFixed(3)}`;
  const r = await ctx.api.get<T.ParkingBaysData>("listParkingBays", {
    at: atParam(pos.at), kind: "disabled", radius_m: Math.round(radiusKm * 1000), limit: num(args["limit"]) ?? 5, ...(onlyFree ? { only_free: "true" } : {}), ...asArguments({ radius_m: "radius_km", only_free: "only_with_free_spaces" }),
  });
  const now = new Date(r.meta.generatedAt);
  const { bays, counts } = r.data;
  if (bays.length === 0) {
    // Nothing listed, so nothing is credited but the place search.
    const text = onlyFree
      ? pick(language, { de: `Im Umkreis von ${radiusKm} km um ${label} meldet gerade kein Sensor einen freien Behindertenparkplatz am Straßenrand.`, en: `No sensor reports a free disabled-badge bay on the street within ${radiusKm} km of ${label} right now.`, ru: `В радиусе ${radiusKm} км вокруг ${label} сейчас ни один датчик не сообщает о свободном месте для инвалидов у обочины.`, bg: `В радиус от ${radiusKm} км около ${label} в момента нито един сензор не съобщава за свободно място за хора с увреждания край тротоара.`, uk: `У радіусі ${radiusKm} км навколо ${label} зараз жоден датчик не повідомляє про вільне місце для людей з інвалідністю біля узбіччя.`, ro: `Niciun senzor nu raportează acum un loc liber pentru persoane cu dizabilități pe stradă pe o rază de ${radiusKm} km în jurul ${label}.`, tr: `${label} çevresinde ${radiusKm} km yarıçapta şu anda hiçbir sensör sokakta boş engelli park yeri bildirmiyor.` })
      : pick(language, { de: `Im Umkreis von ${radiusKm} km um ${label} kenne ich keine Behindertenparkplätze am Straßenrand. Ich halte sie nur, wo eine Kommune sie als offene Daten veröffentlicht; Parkhäuser mit Behindertenplätzen nennt find_parking ohne kind.`, en: `I hold no disabled-badge bays on the street within ${radiusKm} km of ${label}. I hold them only where a municipality publishes them as open data; car parks with disabled spaces are listed by find_parking without a kind.`, ru: `В радиусе ${radiusKm} км вокруг ${label} мне не известны места для инвалидов у обочины. Они есть у меня только там, где община публикует их как открытые данные; паркинги с местами для инвалидов называет find_parking без kind.`, bg: `В радиус от ${radiusKm} км около ${label} не познавам места за хора с увреждания край тротоара. Имам ги само където общината ги публикува като отворени данни; паркингите с места за хора с увреждания посочва find_parking без kind.`, uk: `У радіусі ${radiusKm} км навколо ${label} мені не відомі місця для людей з інвалідністю біля узбіччя. Вони є в мене лише там, де громада публікує їх як відкриті дані; паркінги з місцями для людей з інвалідністю називає find_parking без kind.`, ro: `Nu dețin locuri pentru persoane cu dizabilități pe stradă pe o rază de ${radiusKm} km în jurul ${label}. Le dețin doar acolo unde o comună le publică drept date deschise; parcările cu locuri pentru persoane cu dizabilități sunt listate de find_parking fără kind.`, tr: `${label} çevresinde ${radiusKm} km yarıçapta sokakta engelli park yeri bilmiyorum. Bunları yalnızca bir belediyenin açık veri olarak yayımladığı yerlerde tutuyorum; engelli yerleri olan otoparkları kind olmadan find_parking listeler.` });
    return toolResult(text, [], language, {
      asOf: r.meta.generatedAt,
      structured: { place: label, radiusKm, kind: "disabled_badge", bays: [], bayCounts: { total: 0, sensors: 0, free: 0, occupied: 0, unknown: 0, staticSites: 0, staticSpaces: 0 } },
    });
  }
  const head = pick(language, { de: `Behindertenparkplätze am Straßenrand um ${label} (Umkreis ${radiusKm} km${onlyFree ? ", nur freie" : ""}), nächste zuerst:`, en: `Disabled-badge bays on the street around ${label} (within ${radiusKm} km${onlyFree ? ", free only" : ""}), nearest first:`, ru: `Места для инвалидов у обочины вокруг ${label} (радиус ${radiusKm} км${onlyFree ? ", только свободные" : ""}), сначала ближайшие:`, bg: `Места за хора с увреждания край тротоара около ${label} (радиус ${radiusKm} км${onlyFree ? ", само свободни" : ""}), най-близките първо:`, uk: `Місця для людей з інвалідністю біля узбіччя навколо ${label} (радіус ${radiusKm} км${onlyFree ? ", лише вільні" : ""}), спочатку найближчі:`, ro: `Locuri pentru persoane cu dizabilități pe stradă în jurul ${label} (rază ${radiusKm} km${onlyFree ? ", doar libere" : ""}), cele mai apropiate primele:`, tr: `${label} çevresinde sokaktaki engelli park yerleri (yarıçap ${radiusKm} km${onlyFree ? ", yalnızca boş" : ""}), en yakını önce:` });
  const lines = bays.map((b, i) => `${String(i + 1)}. ${bayAddress(b) || b.id} — ${kmText(b.distanceM, language)}, ${bayStateText(language, b, now)}`);
  const sensorCount = counts.sensors === 0 ? "" : pick(language, { de: `\nIm Umkreis: ${counts.sensors} Behindertenparkplätze mit Sensor, davon ${counts.free} frei und ${counts.occupied} belegt gemeldet; die übrigen ohne aktuelle Meldung.`, en: `\nWithin the radius: ${counts.sensors} disabled-badge bays with a sensor, ${counts.free} reported free and ${counts.occupied} occupied; the rest have no current reading.`, ru: `\nВ радиусе: мест для инвалидов с датчиком — ${counts.sensors}, из них свободными заявлены ${counts.free}, занятыми ${counts.occupied}; остальные без актуального сигнала.`, bg: `\nВ радиуса: ${counts.sensors} места за хора с увреждания със сензор, от тях ${counts.free} съобщени като свободни и ${counts.occupied} като заети; останалите без актуален сигнал.`, uk: `\nУ радіусі: місць для людей з інвалідністю з датчиком — ${counts.sensors}, з них вільними заявлено ${counts.free}, зайнятими ${counts.occupied}; решта без актуального сигналу.`, ro: `\nÎn rază: ${counts.sensors} locuri pentru persoane cu dizabilități cu senzor, ${counts.free} raportate libere și ${counts.occupied} ocupate; restul fără citire actuală.`, tr: `\nYarıçapta: sensörlü ${counts.sensors} engelli park yeri, ${counts.free} tanesi boş ve ${counts.occupied} tanesi dolu bildirildi; diğerlerinin güncel bildirimi yok.` });
  const staticCount = counts.staticSites === 0 ? "" : pick(language, { de: `\nOhne Sensor im Umkreis: ${sites(language, counts.staticSites)} mit ${counts.staticSites === 1 ? "" : "zusammen "}${counts.staticSpaces} reservierten Plätzen — ob ein Platz frei ist, wird nicht veröffentlicht.`, en: `\nWithout a sensor within the radius: ${sites(language, counts.staticSites)} with ${counts.staticSpaces} reserved spaces${counts.staticSites === 1 ? "" : " between them"} — whether a space is free is not published.`, ru: `\nБез датчика в радиусе: ${sites(language, counts.staticSites)}, всего зарезервированных мест: ${counts.staticSpaces} — свободно ли место, не публикуется.`, bg: `\nБез сензор в радиуса: ${sites(language, counts.staticSites)} с общо ${counts.staticSpaces} резервирани места — дали място е свободно, не се публикува.`, uk: `\nБез датчика в радіусі: ${sites(language, counts.staticSites)}, усього зарезервованих місць: ${counts.staticSpaces} — чи вільне місце, не публікується.`, ro: `\nFără senzor în rază: ${sites(language, counts.staticSites)} cu ${counts.staticSpaces} locuri rezervate${counts.staticSites === 1 ? "" : " în total"} — dacă un loc este liber nu se publică.`, tr: `\nYarıçapta sensörsüz: toplam ${counts.staticSpaces} ayrılmış yerli ${sites(language, counts.staticSites)} — bir yerin boş olup olmadığı yayımlanmıyor.` });
  const caveat = pick(language, { de: "\nNur mit gültigem Parkausweis für Menschen mit Behinderung.", en: "\nFor holders of a disabled parking permit only.", ru: `\nТолько для владельцев действующего парковочного удостоверения для людей с инвалидностью.`, bg: `\nСамо с валидна карта за паркиране за хора с увреждания.`, uk: `\nЛише для власників чинного паркувального посвідчення для людей з інвалідністю.`, ro: `\nDoar pentru titularii unui card de parcare valabil pentru persoane cu dizabilități.`, tr: `\nYalnızca geçerli engelli park kartı sahipleri için.` })
    + (counts.sensors === 0 ? "" : pick(language, { de: " \"Keine aktuelle Sensormeldung\" heißt unbekannt, nicht frei.", en: " \"No current sensor reading\" means unknown, not free.", ru: ` «Нет актуального сигнала датчика» означает «неизвестно», а не «свободно».`, bg: ` „Няма актуален сигнал от сензора“ означава неизвестно, а не свободно.`, uk: ` «Немає актуального сигналу датчика» означає «невідомо», а не «вільно».`, ro: ` „Nicio citire actuală a senzorului” înseamnă necunoscut, nu liber.`, tr: ` "Güncel sensör bildirimi yok" bilinmiyor demektir, boş değil.` }));
  return toolResult(`${head}\n${lines.join("\n")}${onlyFree ? "" : `${sensorCount}${staticCount}`}${caveat}`, [r.meta], language, {
    structured: {
      place: label, radiusKm, kind: "disabled_badge", onlyWithFreeSpaces: onlyFree,
      bayCounts: { total: counts.total, sensors: counts.sensors, free: counts.free, occupied: counts.occupied, unknown: counts.unknown, staticSites: counts.staticSites, staticSpaces: counts.staticSpaces },
      bays: bays.map((b) => ({
        bayId: b.id, kind: "disabled_badge", publisherKind: b.publisherKind,
        address: { street: b.street, houseNumber: b.houseNumber, postcode: b.postcode, city: b.city },
        lat: b.lat, lon: b.lon, distanceKm: Math.round((b.distanceM / 1000) * 100) / 100,
        state: b.sensor ? (b.state ?? "unknown") : "no_sensor", sensor: b.sensor, spaces: b.spaces, reservedWhen: b.reservedWhen,
        messageAt: b.messageAt, source: b.sourceFamily,
      })),
    },
  });
}
