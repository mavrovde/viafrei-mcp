/**
 * get_driving_rules, in today's server's words (content/rules/render.ts, tools/get_driving_rules.ts): a
 * headline, one bullet per rule with its citation and any open doubt, at most eleven body lines and a
 * line naming what was left out, the review date as the Stand and the disclaimer as the last line.
 * The rules, their order, the zone list's entry and the review dates are the API's; the words are ours.
 */
import { ownName } from "./place-name.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { DataMeta } from "../api/client.js";
import type * as T from "../api/types.js";
import { localDay, localeOf, toolResult, type Language, pick } from "../presentation.js";
import { atParam, isResult, num, position, str, type Handler } from "./context.js";
import { isCode, zoneHead } from "./location.js";
import { holidayName, landByCode, landBySlug, lorryBanOutlook, type BanDay, type BanOutlook } from "../rules/lorry-ban-calendar.js";
import { dateFormat } from "../formatters.js";

/**
 * The zone verdict of an asked place, in describe_location's words with the place's name (round Q56: the rules
 * were listed with no inside or outside, though the API sent the verdict). The zone is named by its published
 * row (the verdict carries its key), else by the word alone. Null where no boundary is held near it: that case
 * has its own caveat (lezNoBoundaryCaveat), which never says "outside". A verdict not known here is said as one we cannot give.
 */
export function placeZoneVerdict(v: T.ZoneVerdict | undefined, zones: readonly T.RulesZone[] | undefined, place: string, language: Language): string | null {
  if (v === undefined || v.kind === "unknown") return null;
  const row = zones?.find((z) => z.key === v.zone) ?? (v.kind === "outside" ? undefined : zones?.find((z) => z.inside));
  const name = row === undefined ? null : ownName(row) !== null && !isCode(row.name!) ? row.name : row.city.trim() === "" ? null : pick(language, { de: `Umweltzone ${row.city}`, en: `low-emission zone ${row.city}`, ru: `экологическая зона ${row.city}`, bg: `екологична зона ${row.city}`, uk: `екологічна зона ${row.city}`, ro: `zonă cu emisii reduse ${row.city}`, tr: `düşük emisyon bölgesi ${row.city}` });
  return zoneHead({ verdict: v.kind, zone: name, distanceM: v.distanceM, liftedOn: v.liftedOn ?? null }, language, place);
}

/** The nine topics, in the order the overview names them. */
export const RULE_TOPICS = ["lez", "speed", "winter", "alcohol", "toll", "truck_ban", "equipment", "emergency", "ev"] as const;

/** At most eleven lines of body; the headline stands on top. */
export const MAX_BODY_LINES = 11;

const bullet = (s: string): string => `• ${s}`;

type Line = { key: string; text: string };

export const overviewHead = (language: Language): string => pick(language, {
  de: "Autofahren in Deutschland — das Wichtigste in neun Themen (topic=… für Details):",
  en: "Driving in Germany — the essentials in nine topics (topic=… for detail):", ru: `Вождение в Германии — главное в девяти темах (topic=… для подробностей):`, bg: `Шофиране в Германия — най-важното в девет теми (topic=… за подробности):`, uk: `Водіння в Німеччині — головне в дев'яти темах (topic=… для подробиць):`, ro: `Condusul în Germania — esențialul în nouă teme (topic=… pentru detalii):`, tr: `Almanya'da araç kullanma — dokuz başlıkta en önemlileri (ayrıntı için topic=…):`,
});

/** A doubt is named, never dropped: which detail, and where to read it. */
export const unverifiedNote = (doubt: string, language: Language): string => pick<(doubt: string) => string>(language, {
  de: (doubt) => `nicht bestätigt: ${doubt} — bitte an der Quelle nachlesen`,
  en: (doubt) => `not confirmed: ${doubt} — check the source`, ru: (doubt) => `не подтверждено: ${doubt} — проверьте в источнике`, bg: (doubt) => `непотвърдено: ${doubt} — проверете в източника`, uk: (doubt) => `не підтверджено: ${doubt} — перевірте в джерелі`, ro: (doubt) => `neconfirmat: ${doubt} — verificați la sursă`, tr: (doubt) => `doğrulanmadı: ${doubt} — kaynaktan kontrol edin`,
})(doubt);

export const lezGreenPlaque = (language: Language): string => pick(language, {
  de: "Erforderlich: die grüne Plakette (Schadstoffgruppe 4). Sie gibt es bei Zulassungsstellen, TÜV/DEKRA/GTÜ/KÜS und anerkannten Werkstätten gegen Vorlage der Zulassungsbescheinigung Teil I.",
  en: "Required: the green plaque (emission group 4). You can buy it at vehicle registration offices, TÜV/DEKRA/GTÜ/KÜS and approved garages on presentation of the vehicle registration document (part I).", ru: `Требуется зелёная экологическая наклейка (Plakette, группа выбросов 4). Её можно получить в органах регистрации транспорта, в TÜV/DEKRA/GTÜ/KÜS и в признанных мастерских при предъявлении свидетельства о регистрации (часть I).`, bg: `Изисква се зеленият екологичен стикер (Plakette, група емисии 4). Получава се в службите за регистрация, в TÜV/DEKRA/GTÜ/KÜS и в признати сервизи срещу представяне на свидетелството за регистрация (част I).`, uk: `Потрібна зелена екологічна наліпка (Plakette, група викидів 4). Її можна отримати в органах реєстрації транспорту, у TÜV/DEKRA/GTÜ/KÜS і в визнаних майстернях за пред'явлення свідоцтва про реєстрацію (частина I).`, ro: `Obligatoriu: vigneta verde (Plakette, grupa de emisii 4). Se obține de la birourile de înmatriculare, TÜV/DEKRA/GTÜ/KÜS și atelierele autorizate, pe baza certificatului de înmatriculare (partea I).`, tr: `Gerekli: yeşil emisyon etiketi (Plakette, emisyon grubu 4). Ruhsat belgesinin (I. kısım) ibrazıyla tescil dairelerinden, TÜV/DEKRA/GTÜ/KÜS'ten ve yetkili servislerden alınır.`,
});

export const lezListCaveat = (language: Language): string => pick(language, {
  de: "Diese Liste ist unsere Abschrift der Liste des Umweltbundesamts, nicht das amtliche Verzeichnis: Fehlt eine Stadt hier, heißt das nicht, dass sie keine Umweltzone hat. Die maßgebliche Liste führt das Umweltbundesamt.",
  en: "This list is our copy of the Umweltbundesamt's list, not the official register: a city missing here is not a city without a zone. The authoritative list is kept by the Umweltbundesamt.", ru: `Этот список — наша копия списка Umweltbundesamt (Федерального ведомства по охране окружающей среды), а не официальный реестр: если города здесь нет, это не значит, что в нём нет экологической зоны. Обязательный список ведёт Umweltbundesamt.`, bg: `Този списък е нашето копие на списъка на Umweltbundesamt (Федералната агенция по околна среда), не официалният регистър: ако град липсва тук, това не означава, че няма екологична зона. Меродавният списък се води от Umweltbundesamt.`, uk: `Цей список — наша копія списку Umweltbundesamt (Федерального відомства з охорони довкілля), а не офіційний реєстр: якщо міста тут немає, це не означає, що в ньому немає екологічної зони. Обов'язковий список веде Umweltbundesamt.`, ro: `Această listă este copia noastră a listei Umweltbundesamt (Agenția Federală de Mediu), nu registrul oficial: un oraș care lipsește aici nu este un oraș fără zonă. Lista de referință o ține Umweltbundesamt.`, tr: `Bu liste, Umweltbundesamt (Federal Çevre Ajansı) listesinin bizdeki kopyasıdır, resmî sicil değildir: burada bulunmayan bir şehrin düşük emisyon bölgesi olmadığı anlamına gelmez. Geçerli listeyi Umweltbundesamt tutar.`,
});

/** An entry whose zone data is under a closed licence: there is a zone, and we may not say where. */
const closedLicence = (name: string, language: Language): string => pick(language, { de: `Die Zonendaten für ${name} stehen unter einer geschlossenen Lizenz, die uns die Weitergabe verbietet. Das heißt ausdrücklich nicht, dass es keine Zone gibt: ohne grüne Plakette besser nicht hineinfahren und die Angaben der Stadt ${name} sowie die Liste des Umweltbundesamts prüfen.`, en: `The zone data for ${name} is under a closed licence that forbids us to pass it on. This expressly does not mean there is no zone: without a green plaque do not drive in, and check the City of ${name}'s own information and the Umweltbundesamt list.`, ru: `Данные о зоне для ${name} распространяются по закрытой лицензии, которая запрещает нам их передавать. Это определённо не значит, что зоны нет: без зелёной наклейки лучше не въезжать и проверить сведения города ${name} и список Umweltbundesamt.`, bg: `Данните за зоната за ${name} са под затворен лиценз, който ни забранява да ги предаваме. Това изрично не означава, че няма зона: без зелен стикер по-добре не влизайте и проверете информацията на град ${name} и списъка на Umweltbundesamt.`, uk: `Дані про зону для ${name} поширюються за закритою ліцензією, яка забороняє нам їх передавати. Це однозначно не означає, що зони немає: без зеленої наліпки краще не в'їжджати й перевірити відомості міста ${name} та список Umweltbundesamt.`, ro: `Datele zonei pentru ${name} sunt sub o licență închisă, care ne interzice să le transmitem. Asta nu înseamnă în niciun caz că nu există o zonă: fără vigneta verde, mai bine nu intrați și verificați informațiile orașului ${name} și lista Umweltbundesamt.`, tr: `${name} bölge verileri, bunları aktarmamızı yasaklayan kapalı bir lisans altındadır. Bu kesinlikle bölge olmadığı anlamına gelmez: yeşil etiket olmadan girmeyin ve ${name} şehrinin kendi bilgilerini ve Umweltbundesamt listesini kontrol edin.` });

/** "19.09.2026" in German, the ISO date in English. */
export const reviewDate = (iso: string, language: Language): string => (pick(language, { de: `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`, en: iso, ru: localDay(`${iso}T12:00:00Z`, language, true), bg: localDay(`${iso}T12:00:00Z`, language, true), uk: localDay(`${iso}T12:00:00Z`, language, true), ro: localDay(`${iso}T12:00:00Z`, language, true), tr: localDay(`${iso}T12:00:00Z`, language, true) }));

export const disclaimer = (reviewedAt: string, language: Language): string => pick(language, { de: `Geprüft am ${reviewDate(reviewedAt, "de")} · Informativ, keine Rechtsberatung (informational, not legal advice).`, en: `Reviewed ${reviewDate(reviewedAt, "en")} · Informational, not legal advice.`, ru: `Проверено ${reviewDate(reviewedAt, language)} · Для информации, не юридическая консультация (informational, not legal advice).`, bg: `Проверено на ${reviewDate(reviewedAt, language)} · С информативна цел, не е правен съвет (informational, not legal advice).`, uk: `Перевірено ${reviewDate(reviewedAt, language)} · Для інформації, не юридична консультація (informational, not legal advice).`, ro: `Verificat la ${reviewDate(reviewedAt, language)} · Informativ, nu este consultanță juridică (informational, not legal advice).`, tr: `${reviewDate(reviewedAt, language)} tarihinde incelendi · Bilgi amaçlıdır, hukuki danışmanlık değildir (informational, not legal advice).` });

/** The line saying what the bound left out, and the narrower call that brings it; null when nothing was. */
export function moreLine(omitted: number, language: Language, topic: string | undefined): string | null {
  if (omitted <= 0) return null;
  const narrow = topic ? 'city="…"' : 'topic="…"';
  return pick(language, { de: `… und ${omitted} weitere ${omitted === 1 ? "Regel" : "Regeln"} ${topic ? "zu diesem Thema" : "zu den übrigen Themen"} — mit ${narrow} gezielt nachfragen.`, en: `… and ${omitted} more rule${omitted === 1 ? "" : "s"} ${topic ? "on this topic" : "on the other topics"} — ask again with ${narrow} for the rest.`, ru: `… и ещё правил: ${omitted} ${topic ? "по этой теме" : "по остальным темам"} — уточните запрос с ${narrow}.`, bg: `… и още правила: ${omitted} ${topic ? "по тази тема" : "по останалите теми"} — попитайте конкретно с ${narrow}.`, uk: `… і ще правил: ${omitted} ${topic ? "з цієї теми" : "з інших тем"} — уточніть запит із ${narrow}.`, ro: `… și încă ${omitted} ${omitted === 1 ? "regulă" : "reguli"} ${topic ? "pe această temă" : "pe celelalte teme"} — întrebați din nou cu ${narrow} pentru rest.`, tr: `… ve ${topic ? "bu konuda" : "diğer konularda"} ${omitted} kural daha — geri kalanı için ${narrow} ile yeniden sorun.` });
}

const citation = (r: T.DrivingRule, language: Language): string | null => {
  const parts = [r.legalBasis, r.unconfirmed === null ? null : unverifiedNote(r.unconfirmed, language)].filter((x): x is string => x !== null);
  return parts.length === 0 ? null : parts.join("; ");
};

const ruleLine = (r: T.DrivingRule, language: Language): Line => {
  const c = citation(r, language);
  return { key: r.id, text: bullet(c === null ? r.text : `${r.text} (${c})`) };
};

/** The zone list's entry for a city: the line, and the headline it gives the answer. */
function zoneCityLines(z: T.ZoneCity, language: Language): { head: string; line: Line } {
  if (!z.covered && z.zone === null) {
    return {
      head: pick(language, { de: `Umweltzone ${z.name}: kein Eintrag bei uns — das heißt nicht, dass es keine Zone gibt.`, en: `Low-emission zone ${z.name}: no entry with us — that does not mean there is no zone.`, ru: `Экологическая зона ${z.name}: у нас нет записи — это не значит, что зоны нет.`, bg: `Екологична зона ${z.name}: нямаме запис — това не означава, че няма зона.`, uk: `Екологічна зона ${z.name}: у нас немає запису — це не означає, що зони немає.`, ro: `Zonă cu emisii reduse ${z.name}: nicio înregistrare la noi — asta nu înseamnă că nu există zonă.`, tr: `Düşük emisyon bölgesi ${z.name}: bizde kayıt yok — bu, bölge olmadığı anlamına gelmez.` }),
      line: { key: "lez.city.unknown", text: bullet(pick(language, { de: `Zu „${z.name}“ liegt uns kein Zoneneintrag vor — das heißt nicht, dass es dort keine Umweltzone gibt. ${lezListCaveat("de")}`, en: `We have no zone entry for "${z.name}" — that does not mean the city has no low-emission zone. ${lezListCaveat("en")}`, ru: `Для «${z.name}» у нас нет записи о зоне — это не значит, что там нет экологической зоны. ${lezListCaveat("ru")}`, bg: `За „${z.name}“ нямаме запис за зона — това не означава, че там няма екологична зона. ${lezListCaveat("bg")}`, uk: `Для «${z.name}» у нас немає запису про зону — це не означає, що там немає екологічної зони. ${lezListCaveat("uk")}`, ro: `Nu avem nicio înregistrare de zonă pentru „${z.name}” — asta nu înseamnă că orașul nu are zonă cu emisii reduse. ${lezListCaveat("ro")}`, tr: `"${z.name}" için bölge kaydımız yok — bu, şehrin düşük emisyon bölgesi olmadığı anlamına gelmez. ${lezListCaveat("tr")}` })) },
    };
  }
  if (!z.covered) {
    return {
      head: pick(language, { de: `Umweltzone ${z.name}: von uns nicht abgedeckt (geschlossene Lizenz) — es gibt dort eine Zone, also nicht ohne grüne Plakette hineinfahren.`, en: `Low-emission zone ${z.name}: not covered by us (closed licence) — the city does have a zone, so do not drive in without a green plaque.`, ru: `Экологическая зона ${z.name}: нами не охвачена (закрытая лицензия) — зона там есть, поэтому не въезжайте без зелёной наклейки.`, bg: `Екологична зона ${z.name}: не е обхваната от нас (затворен лиценз) — там има зона, затова не влизайте без зелен стикер.`, uk: `Екологічна зона ${z.name}: нами не охоплена (закрита ліцензія) — зона там є, тому не в'їжджайте без зеленої наліпки.`, ro: `Zonă cu emisii reduse ${z.name}: neacoperită de noi (licență închisă) — orașul are o zonă, deci nu intrați fără vigneta verde.`, tr: `Düşük emisyon bölgesi ${z.name}: bizim kapsamımızda değil (kapalı lisans) — şehirde bölge var, bu yüzden yeşil etiket olmadan girmeyin.` }),
      line: { key: "lez.city", text: bullet(`${z.name}: ${z.zone} ${closedLicence(z.name, language)}`) },
    };
  }
  const green = z.plakette === "green";
  return {
    head: green ? pick(language, { de: `Umweltzone ${z.name}: Ja, Sie brauchen die grüne Feinstaubplakette.`, en: `Low-emission zone ${z.name}: yes, you need the green Feinstaubplakette.`, ru: `Экологическая зона ${z.name}: да, вам нужна зелёная наклейка (Feinstaubplakette).`, bg: `Екологична зона ${z.name}: да, нужен ви е зеленият стикер (Feinstaubplakette).`, uk: `Екологічна зона ${z.name}: так, вам потрібна зелена наліпка (Feinstaubplakette).`, ro: `Zonă cu emisii reduse ${z.name}: da, aveți nevoie de vigneta verde (Feinstaubplakette).`, tr: `Düşük emisyon bölgesi ${z.name}: evet, yeşil etikete (Feinstaubplakette) ihtiyacınız var.` }) : `${z.name}: ${z.zone}`,
    line: { key: "lez.city", text: bullet(`${z.name}: ${[z.zone, green ? lezGreenPlaque(language) : null].filter((x): x is string => x !== null).join(" ")}`) },
  };
}

const factJson = (r: T.DrivingRule, topic: string): Record<string, unknown> => ({
  key: r.id, topic, text: r.text, source: r.sourceUrl, sourceName: r.legalBasis, lastReviewed: r.reviewedOn, ...(r.unconfirmed === null ? {} : { toVerify: r.unconfirmed }),
});

/** A point we hold no zone boundary for: no boundary is no all-clear. */
export const lezNoBoundaryCaveat = (where: string, language: Language): string => pick(language, { de: `Achtung: Für ${where} liegt uns keine Umweltzonen-Grenze vor. Daraus folgt NICHT, dass Sie dort ohne Plakette fahren dürfen — es kann dort eine Umweltzone geben; maßgeblich ist die Beschilderung (Zeichen 270.1), die vollständige Liste der Zonen führt das Umweltbundesamt.`, en: `Caution: we hold no low-emission-zone boundary for ${where}. That does NOT mean you may drive there without a plaque — there may be a zone; the signs (sign 270.1) decide, and the Umweltbundesamt keeps the complete list of zones.`, ru: `Внимание: для ${where} у нас нет границы экологической зоны. Из этого НЕ следует, что там можно ездить без наклейки — там может быть экологическая зона; решают дорожные знаки (знак 270.1), полный список зон ведёт Umweltbundesamt.`, bg: `Внимание: за ${where} нямаме граница на екологична зона. От това НЕ следва, че там може да се кара без стикер — там може да има екологична зона; меродавни са пътните знаци (знак 270.1), пълният списък на зоните се води от Umweltbundesamt.`, uk: `Увага: для ${where} у нас немає межі екологічної зони. З цього НЕ випливає, що там можна їздити без наліпки — там може бути екологічна зона; вирішують дорожні знаки (знак 270.1), повний список зон веде Umweltbundesamt.`, ro: `Atenție: nu deținem nicio limită de zonă cu emisii reduse pentru ${where}. Asta NU înseamnă că puteți circula acolo fără vignetă — poate exista o zonă; decid indicatoarele (indicatorul 270.1), iar lista completă a zonelor o ține Umweltbundesamt.`, tr: `Dikkat: ${where} için elimizde düşük emisyon bölgesi sınırı yok. Bu, orada etiketsiz araç kullanabileceğiniz anlamına GELMEZ — orada bir bölge olabilir; trafik işaretleri (270.1 işareti) belirleyicidir, bölgelerin tam listesini Umweltbundesamt tutar.` });

/** The law the computed ban days rest on, linked as a curated rule links its sourceUrl. */
export const STVO_30_URL = "https://www.gesetze-im-internet.de/stvo_2013/__30.html";
export const FERREISEV_URL = "https://www.gesetze-im-internet.de/ferreisev_1985/";

/** "Sonntag, 29. November 2026" / "Sunday, 29 November 2026". */
export function banDate(iso: string, language: Language): string {
  const at = new Date(`${iso}T12:00:00Z`);
  const locale = localeOf(language);
  const wd = dateFormat(locale, { timeZone: "UTC", weekday: "long" }).format(at);
  const day = dateFormat(locale, { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(at);
  return `${wd}, ${day}`;
}

const landNames = (codes: readonly string[], language: Language): string => {
  const names = codes.map((c) => landByCode(c)?.[language] ?? c);
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ${pick(language, { de: "und", en: "and", ru: `и`, bg: `и`, uk: `і`, ro: `și`, tr: `ve` })} ${names.at(-1)}`;
};

/** The day with its holiday's name: "Freitag, 25. Dezember 2026 (1. Weihnachtstag)". */
const dayWords = (d: BanDay, language: Language): string =>
  d.holidays.length === 0 ? banDate(d.date, language) : `${banDate(d.date, language)} (${d.holidays.map((h) => holidayName(h.key, language)).join(", ")})`;

/**
 * The computed line of topic truck_ban: the next ban day (today, until 22:00, while it lasts), a Land-only
 * holiday before it with its Länder when no Land was asked, a Ferienreiseverordnung Saturday before it, and
 * where it comes from. Informational, as the curated rules are.
 */
export function banDayLine(o: BanOutlook, language: Language): string {
  const land = o.land === null ? undefined : landByCode(o.land);
  const where = land === undefined ? "" : ` in ${land[language]}`;
  const next = o.next.today
    ? pick(language, { de: `Lkw-Fahrverbot heute${where}: ${dayWords(o.next, language)}, bis 22:00 Uhr.`, en: `Lorry ban today${where}: ${dayWords(o.next, language)}, until 22:00.`, ru: `Запрет движения грузовиков сегодня${where}: ${dayWords(o.next, language)}, до 22:00.`, bg: `Забрана за движение на камиони днес${where}: ${dayWords(o.next, language)}, до 22:00 ч.`, uk: `Заборона руху вантажівок сьогодні${where}: ${dayWords(o.next, language)}, до 22:00.`, ro: `Interdicție de circulație pentru camioane azi${where}: ${dayWords(o.next, language)}, până la 22:00.`, tr: `Bugün kamyon trafik yasağı${where}: ${dayWords(o.next, language)}, saat 22:00'ye kadar.` })
    : pick(language, { de: `Nächster Lkw-Fahrverbotstag${where}: ${dayWords(o.next, language)}, 00:00–22:00 Uhr.`, en: `Next lorry ban day${where}: ${dayWords(o.next, language)}, 00:00–22:00.`, ru: `Ближайший день запрета движения грузовиков${where}: ${dayWords(o.next, language)}, 00:00–22:00.`, bg: `Следващ ден със забрана за камиони${where}: ${dayWords(o.next, language)}, 00:00–22:00 ч.`, uk: `Найближчий день заборони руху вантажівок${where}: ${dayWords(o.next, language)}, 00:00–22:00.`, ro: `Următoarea zi de interdicție pentru camioane${where}: ${dayWords(o.next, language)}, 00:00–22:00.`, tr: `Bir sonraki kamyon yasağı günü${where}: ${dayWords(o.next, language)}, 00:00–22:00.` });
  // A Land-only day today is its own sentence; the later ones share one "before that", each with its Länder.
  const todays = o.landOnlyBefore.filter((d) => d.today).map((d) => pick(language, { de: `Heute schon, bis 22:00 Uhr, nur in ${landNames(d.lands ?? [], language)}: ${dayWords(d, language)}.`, en: `Already today, until 22:00, only in ${landNames(d.lands ?? [], language)}: ${dayWords(d, language)}.`, ru: `Уже сегодня, до 22:00, только в землях ${landNames(d.lands ?? [], language)}: ${dayWords(d, language)}.`, bg: `Още днес, до 22:00 ч., само в ${landNames(d.lands ?? [], language)}: ${dayWords(d, language)}.`, uk: `Уже сьогодні, до 22:00, лише в землях ${landNames(d.lands ?? [], language)}: ${dayWords(d, language)}.`, ro: `Chiar azi, până la 22:00, doar în ${landNames(d.lands ?? [], language)}: ${dayWords(d, language)}.`, tr: `Bugün bile, saat 22:00'ye kadar, yalnızca şu eyaletlerde: ${landNames(d.lands ?? [], language)}: ${dayWords(d, language)}.` }));
  const later = o.landOnlyBefore.filter((d) => !d.today).map((d) => pick(language, { de: `nur in ${landNames(d.lands ?? [], language)}: ${dayWords(d, language)}, 00:00–22:00 Uhr`, en: `only in ${landNames(d.lands ?? [], language)}: ${dayWords(d, language)}, 00:00–22:00`, ru: `только в землях ${landNames(d.lands ?? [], language)}: ${dayWords(d, language)}, 00:00–22:00`, bg: `само в ${landNames(d.lands ?? [], language)}: ${dayWords(d, language)}, 00:00–22:00 ч.`, uk: `лише в землях ${landNames(d.lands ?? [], language)}: ${dayWords(d, language)}, 00:00–22:00`, ro: `doar în ${landNames(d.lands ?? [], language)}: ${dayWords(d, language)}, 00:00–22:00`, tr: `yalnızca şu eyaletlerde: ${landNames(d.lands ?? [], language)}: ${dayWords(d, language)}, 00:00–22:00` }));
  const before = [...todays, ...(later.length === 0 ? [] : [pick(language, { de: `Davor ${later.join("; und ")}.`, en: `Before that, ${later.join("; and ")}.`, ru: `Перед этим: ${later.join("; и ")}.`, bg: `Преди това: ${later.join("; и ")}.`, uk: `Перед цим: ${later.join("; і ")}.`, ro: `Înainte de aceasta: ${later.join("; și ")}.`, tr: `Bundan önce: ${later.join("; ve ")}.` })])];
  const s = o.summerSaturday;
  const summer = s === null ? [] : [pick(language, { de: `${s.today ? "Heute," : "Außerdem"} ${banDate(s.date, language)}, 07:00–20:00 Uhr: Samstagsfahrverbot der Ferienreiseverordnung auf den dort aufgeführten Autobahn- und Bundesstraßenabschnitten (${FERREISEV_URL}).`, en: `${s.today ? "Today," : "Also"} ${banDate(s.date, language)}, 07:00–20:00: the summer Saturday ban (Ferienreiseverordnung) on the motorway and federal-road sections it lists (${FERREISEV_URL}).`, ru: `${s.today ? "Сегодня," : "Также"} ${banDate(s.date, language)}, 07:00–20:00: субботний запрет по Ferienreiseverordnung (постановлению о каникулярных поездках) на перечисленных в нём участках автомагистралей и федеральных дорог (${FERREISEV_URL}).`, bg: `${s.today ? "Днес," : "Също"} ${banDate(s.date, language)}, 07:00–20:00 ч.: съботната забрана по Ferienreiseverordnung (наредбата за ваканционните пътувания) по изброените в нея участъци от магистрали и федерални пътища (${FERREISEV_URL}).`, uk: `${s.today ? "Сьогодні," : "Також"} ${banDate(s.date, language)}, 07:00–20:00: суботня заборона за Ferienreiseverordnung (постановою про канікулярні поїздки) на перелічених у ній ділянках автомагістралей і федеральних доріг (${FERREISEV_URL}).`, ro: `${s.today ? "Azi," : "De asemenea"} ${banDate(s.date, language)}, 07:00–20:00: interdicția de sâmbătă din Ferienreiseverordnung (regulamentul călătoriilor de vacanță) pe tronsoanele de autostradă și drum federal pe care le enumeră (${FERREISEV_URL}).`, tr: `${s.today ? "Bugün," : "Ayrıca"} ${banDate(s.date, language)}, 07:00–20:00: Ferienreiseverordnung'un (tatil yolculukları yönetmeliği) saydığı otoyol ve federal yol kesimlerinde cumartesi yasağı (${FERREISEV_URL}).` })];
  const basis = pick(language, { de: `(§ 30 Abs. 3 und 4 StVO, ${STVO_30_URL}; aus dem Kalender berechnet, informativ, keine Rechtsberatung)`, en: `(§ 30 Abs. 3 and 4 StVO, ${STVO_30_URL}; computed from the calendar, informational, not legal advice)`, ru: `(§ 30 Abs. 3 и 4 StVO, ${STVO_30_URL}; рассчитано по календарю, для информации, не юридическая консультация)`, bg: `(§ 30 Abs. 3 и 4 StVO, ${STVO_30_URL}; изчислено по календара, с информативна цел, не е правен съвет)`, uk: `(§ 30 Abs. 3 і 4 StVO, ${STVO_30_URL}; обчислено за календарем, для інформації, не юридична консультація)`, ro: `(§ 30 Abs. 3 și 4 StVO, ${STVO_30_URL}; calculat din calendar, informativ, nu este consultanță juridică)`, tr: `(§ 30 Abs. 3 ve 4 StVO, ${STVO_30_URL}; takvimden hesaplandı, bilgi amaçlıdır, hukuki danışmanlık değildir)` });
  return bullet([next, ...before, ...summer, basis].join(" "));
}

const banDayJson = (d: BanDay, language: Language): Record<string, unknown> => ({
  date: d.date, from: d.from, until: d.until, today: d.today, sunday: d.sunday,
  holidays: d.holidays.map((h) => ({ key: h.key, name: holidayName(h.key, language) })),
  ...(d.lands === null ? {} : { lands: d.lands.map((c) => landByCode(c)?.slug ?? c) }),
});

/** The computed ban days as structured content, beside the curated facts. */
export function banDayJsonOf(o: BanOutlook, language: Language): Record<string, unknown> {
  return {
    land: o.land === null ? null : (landByCode(o.land)?.slug ?? o.land),
    next: banDayJson(o.next, language),
    landOnlyBefore: o.landOnlyBefore.map((d) => banDayJson(d, language)),
    summerSaturday: o.summerSaturday === null ? null : { ...o.summerSaturday, legalBasis: "§ 1 FerReiseV", source: FERREISEV_URL },
    // Searched only up to `next`: null is no summer Saturday before the next ban day, never "no Saturday ban".
    summerSaturdayScope: pick(language, { de: "Nur bis zum nächsten Fahrverbotstag gesucht: null heißt, davor liegt kein Samstag der Ferienreiseverordnung (1. Juli–31. August) — nicht, dass später keiner gilt.", en: "Searched only up to the next ban day: null means no Ferienreiseverordnung Saturday (1 July–31 August) falls before it — not that none applies later.", ru: `Поиск только до ближайшего дня запрета: null означает, что до него нет субботы по Ferienreiseverordnung (1 июля–31 августа), а не то, что позже такой не будет.`, bg: `Търсено е само до следващия ден със забрана: null означава, че преди него няма събота по Ferienreiseverordnung (1 юли–31 август), а не че по-късно няма да има.`, uk: `Пошук лише до найближчого дня заборони: null означає, що до нього немає суботи за Ferienreiseverordnung (1 липня–31 серпня), а не те, що пізніше такої не буде.`, ro: `Căutat doar până la următoarea zi de interdicție: null înseamnă că nu cade nicio sâmbătă din Ferienreiseverordnung (1 iulie–31 august) înainte de ea — nu că nu se aplică niciuna mai târziu.`, tr: `Yalnızca bir sonraki yasak gününe kadar arandı: null, ondan önce Ferienreiseverordnung cumartesisi (1 Temmuz–31 Ağustos) olmadığı anlamına gelir — daha sonra hiç olmayacağı anlamına değil.` }),
    computed: true,
    legalBasis: "§ 30 Abs. 3 und 4 StVO",
    source: STVO_30_URL,
  };
}

const oldest = (dates: readonly string[]): string => [...dates].sort()[0] ?? "";

export const getDrivingRules: Handler = async (args, ctx): Promise<CallToolResult> => {
  const { language } = ctx;
  const city = str(args["city"]);
  const hasPoint = str(args["place"]) !== undefined || (num(args["lat"]) !== undefined && num(args["lon"]) !== undefined);
  const landArg = str(args["land"]);
  const land = landArg === undefined ? undefined : landBySlug(landArg);
  // A point with no topic is a zone question: the one rule that depends on where; a Land with none, the lorry ban's.
  const topic = str(args["topic"]) ?? (hasPoint ? "lez" : land !== undefined ? "truck_ban" : undefined);
  let at: string | undefined;
  let placeLabel: string | null = null;
  if (hasPoint && topic === "lez") {
    const pos = await position(args, ctx);
    if (isResult(pos)) return pos;
    at = atParam(pos.at);
    placeLabel = pos.label ?? `${pos.at.lat.toFixed(3)}, ${pos.at.lon.toFixed(3)}`;
  }
  const metas: DataMeta[] = [];
  const lines: Line[] = [];
  const used: { rule: T.DrivingRule; topic: string }[] = [];
  let head: string;
  let zoneCity: T.ZoneCity | undefined;
  let zoneVerdict: T.ZoneVerdict | undefined;
  let zoneRows: T.RulesZone[] | undefined;
  let banDays: BanOutlook | undefined;
  if (topic === undefined) {
    // The overview: the first rule of every topic, under the topic's title.
    const reads = await Promise.all(RULE_TOPICS.map((t) => ctx.api.get<T.DrivingRulesData>("getDrivingRules", { topic: t, city: t === "lez" ? city : undefined })));
    for (const r of reads) {
      metas.push(r.meta);
      const first = r.data.rules[0];
      if (first === undefined) continue;
      used.push({ rule: first, topic: r.data.topic });
      const c = citation({ ...first, unconfirmed: null }, language);
      lines.push({ key: first.id, text: bullet(`${r.data.title} (topic="${r.data.topic}"): ${first.text}${c === null ? "" : ` (${c})`}`) });
    }
    zoneCity = reads[0]?.data.zoneCity;
    if (city !== undefined && zoneCity !== undefined) lines.unshift(zoneCityLines(zoneCity, language).line);
    head = overviewHead(language);
  } else {
    const r = await ctx.api.get<T.DrivingRulesData>("getDrivingRules", { topic, city, at });
    metas.push(r.meta);
    const d = r.data;
    zoneCity = d.zoneCity;
    zoneVerdict = d.zoneVerdict;
    zoneRows = d.zones;
    const z = topic === "lez" && city !== undefined && zoneCity !== undefined ? zoneCityLines(zoneCity, language) : null;
    if (z !== null) lines.push(z.line);
    lines.push(...d.rules.map((x) => ruleLine(x, language)));
    used.push(...d.rules.map((rule) => ({ rule, topic: d.topic })));
    if (topic === "lez") lines.push({ key: "lez.list_caveat", text: bullet(lezListCaveat(language)) });
    // First: "when is the next ban day" is the question, and the computed date must survive the bound.
    if (topic === "truck_ban") {
      banDays = lorryBanOutlook(new Date(), land?.code);
      lines.unshift({ key: "truck_ban.next_day", text: banDayLine(banDays, language) });
    }
    // First, not last: "may I park free with an E plate" is the question, and "the city decides" must survive the bound.
    if (topic === "ev" && city !== undefined) {
      lines.unshift({ key: "ev.city_caveat", text: bullet(pick(language, { de: `Für ${city} gilt: Ob und wo dort mit E-Kennzeichen kostenlos oder ermäßigt geparkt werden darf, entscheidet die Stadt selbst — es zählt das Zusatzzeichen am Parkplatz, nicht das Kennzeichen allein.`, en: `For ${city}: whether and where an E plate parks free or at a reduced rate is the city's own decision — the supplementary sign at the parking space decides, not the plate.`, ru: `Для ${city}: можно ли и где парковаться с номером E (электромобиль) бесплатно или со скидкой, решает сам город — значение имеет дополнительная табличка у парковки, а не только номер.`, bg: `За ${city}: дали и къде с регистрационен номер E (електромобил) се паркира безплатно или с намаление, решава самият град — меродавна е допълнителната табела на паркинга, не само номерът.`, uk: `Для ${city}: чи можна і де паркуватися з номером E (електромобіль) безкоштовно або зі знижкою, вирішує саме місто — значення має додаткова табличка біля парковки, а не лише номер.`, ro: `Pentru ${city}: dacă și unde un număr E (vehicul electric) parchează gratuit sau cu reducere decide orașul însuși — contează indicatorul suplimentar de la locul de parcare, nu doar numărul.`, tr: `${city} için: E plakalı (elektrikli) araçların nerede ücretsiz veya indirimli park edebileceğine şehir kendisi karar verir — belirleyici olan yalnızca plaka değil, park yerindeki ek levhadır.` })) });
    }
    if (topic !== "lez" && topic !== "ev" && city !== undefined) {
      lines.push({ key: "city.no_local_rule", text: bullet(pick(language, { de: `Für ${city} gelten dieselben bundesweiten Regeln; stadtspezifisch ist hier nur die Umweltzone (topic="lez").`, en: `The same nationwide rules apply in ${city}; the only city-specific topic here is the low-emission zone (topic="lez").`, ru: `В ${city} действуют те же общегерманские правила; специфична для города здесь только экологическая зона (topic="lez").`, bg: `В ${city} важат същите правила за цялата страна; специфична за града тук е само екологичната зона (topic="lez").`, uk: `У ${city} діють ті самі загальнонімецькі правила; специфічна для міста тут лише екологічна зона (topic="lez").`, ro: `În ${city} se aplică aceleași reguli naționale; singurul subiect specific orașului este aici zona cu emisii reduse (topic="lez").`, tr: `${city} için de aynı ülke geneli kurallar geçerlidir; burada şehre özgü tek konu düşük emisyon bölgesidir (topic="lez").` })) });
    }
    head = placeLabel !== null ? pick(language, { de: `Umweltzone und Plakette — ${placeLabel}:`, en: `Low-emission zone and plaque — ${placeLabel}:`, ru: `Экологическая зона и наклейка — ${placeLabel}:`, bg: `Екологична зона и стикер — ${placeLabel}:`, uk: `Екологічна зона й наліпка — ${placeLabel}:`, ro: `Zonă cu emisii reduse și vignetă — ${placeLabel}:`, tr: `Düşük emisyon bölgesi ve etiket — ${placeLabel}:` })
      : z !== null ? z.head
        : pick(language, { de: `Regeln in Deutschland — ${d.title}:`, en: `Driving in Germany — ${d.title}:`, ru: `Правила в Германии — ${d.title}:`, bg: `Правила в Германия — ${d.title}:`, uk: `Правила в Німеччині — ${d.title}:`, ro: `Reguli în Germania — ${d.title}:`, tr: `Almanya'da kurallar — ${d.title}:` });
  }
  const kept = lines.slice(0, MAX_BODY_LINES);
  const omitted = lines.length - kept.length;
  const keptKeys = new Set(kept.map((l) => l.key));
  const usedFacts = used.filter((u) => keptKeys.has(u.rule.id));
  const reviewedAt = oldest(usedFacts.length > 0 ? usedFacts.map((u) => u.rule.reviewedOn) : used.map((u) => u.rule.reviewedOn));
  const pointNote = hasPoint && topic !== "lez" ? pick(language, { de: "Hinweis: Ein Ort (place oder lat/lon) wird nur für Umweltzonen geprüft (topic=lez); diese Regeln gelten bundesweit.", en: "Note: a place (place or lat/lon) is checked for low-emission zones only (topic=lez); these rules apply across Germany.", ru: `Примечание: место (place или lat/lon) проверяется только на экологические зоны (topic=lez); эти правила действуют по всей Германии.`, bg: `Бележка: място (place или lat/lon) се проверява само за екологични зони (topic=lez); тези правила важат за цяла Германия.`, uk: `Примітка: місце (place або lat/lon) перевіряється лише на екологічні зони (topic=lez); ці правила діють по всій Німеччині.`, ro: `Notă: un loc (place sau lat/lon) este verificat doar pentru zone cu emisii reduse (topic=lez); aceste reguli se aplică în toată Germania.`, tr: `Not: bir yer (place veya lat/lon) yalnızca düşük emisyon bölgeleri için kontrol edilir (topic=lez); bu kurallar tüm Almanya'da geçerlidir.` }) : null;
  const more = moreLine(omitted, language, topic);
  // No boundary held for the point: the caveat leads the answer and rides as its condition, since a late, soft
  // sentence was read as "no plaque needed"; the zone block is then empty, a blank line before the rules.
  const verdict = zoneVerdict;
  const caveat = placeLabel !== null && verdict?.kind === "unknown" ? lezNoBoundaryCaveat(placeLabel, language) : null;
  const zoneLines = placeLabel === null ? [] : [""];
  // A held verdict opens the answer, as the caveat does where none is held: inside or outside is the question.
  const said = placeLabel === null ? null : placeZoneVerdict(verdict, zoneRows, placeLabel, language);
  const text = [...(said === null ? [] : [said]), head, ...(pointNote === null ? [] : [pointNote]), ...zoneLines, ...kept.map((l) => l.text), ...(more === null ? [] : [more])].join("\n");
  const structured: Record<string, unknown> = {
    topic: topic ?? null,
    city: city ?? null,
    language,
    reviewedAt,
    omittedLines: omitted,
    facts: usedFacts.map((u) => factJson(u.rule, u.topic)),
    lines: kept,
    ...(city !== undefined && zoneCity !== undefined
      ? { lezCity: { name: zoneCity.name, ...(zoneCity.zone === null ? {} : { zone: zoneCity.zone }), ...(zoneCity.plakette === null ? {} : { plakette: zoneCity.plakette }), covered: zoneCity.covered } }
      : {}),
    ...(pointNote === null ? {} : { pointNote }),
    ...(banDays === undefined ? {} : { banDays: banDayJsonOf(banDays, language) }),
    ...(said === null ? {} : { zoneVerdict: { kind: verdict!.kind, text: said } }),
    toVerify: usedFacts.flatMap((u) => (u.rule.unconfirmed === null ? [] : [{ key: u.rule.id, note: u.rule.unconfirmed }])),
    disclaimer: disclaimer(reviewedAt, language),
  };
  return toolResult(text, metas, language, {
    structured,
    asOf: new Date(`${reviewedAt}T00:00:00Z`).toISOString(),
    asOfLabel: pick(language, { de: `Stand ${reviewDate(reviewedAt, "de")}`, en: `As of ${reviewDate(reviewedAt, "en")}`, ru: `По состоянию на ${reviewDate(reviewedAt, language)}`, bg: `Към ${reviewDate(reviewedAt, language)}`, uk: `Станом на ${reviewDate(reviewedAt, language)}`, ro: `Situația la ${reviewDate(reviewedAt, language)}`, tr: `Veri zamanı ${reviewDate(reviewedAt, language)}` }),
    note: disclaimer(reviewedAt, language),
    ...(caveat === null ? {} : { conditionNote: caveat }),
  });
};
