/**
 * describe_location: a coordinate in words, in today's server's words (packages/mcp describe_location.ts COPY,
 * verbatim, and the low-emission head lines of lez-answer-text.ts). The API names one nearest municipality, the
 * nearest district and its Land; today's server also names the Gemeinde the point lies in by its key (and so a
 * kreisfreie Stadt), the nearest junction and the border notes, which the API does not carry yet. The answer
 * therefore takes today's shape for a point without a Gemeinde: the place, the district, the Land, each place
 * with its distance as today measures it (a sphere from the asked point to the place's point).
 */
import { junctionName, ownName } from "./place-name.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type * as T from "../api/types.js";
import { decimalMark, toolError, toolResult, type Language, pick } from "../presentation.js";
import { oneWayHere, readCityLists } from "./city-lists.js";
import { atParam, num, type Handler } from "./context.js";
import { kmText } from "./nearby.js";
import { LANDS } from "./region.js";
import { dateFormat } from "../formatters.js";


/** Verbatim from today's server (describe_location.ts COPY, KIND_LABEL, LAND_LABEL). */
export function LOCATION_WORDS() {
  return {
  de: {
    head: (lat: number, lon: number): string => `Beschreibung für ${lat.toFixed(4)}, ${lon.toFixed(4)}:`,
    address: (a: string, km: string): string => `Nächste Adresse: ${a} (${km})`,
    addressNone: "Keine Adresse in der Nähe bekannt.",
    addressNotLoaded: "Für diese Installation sind keine OpenStreetMap-Adressdaten geladen.",
    abroad: "Dieser Punkt liegt möglicherweise außerhalb Deutschlands, vor der Küste oder nahe der Grenze: die deutschen Adressen in der Nähe liegen alle auf einer Seite. Die Angaben unten sind die nächsten Punkte in Deutschland und beschreiben den Punkt selbst womöglich nicht.",
    stand: (d: string): string => `Adressdaten Stand: ${d}`,
    zone: "Umweltzone",
    here: "Der Punkt",
    city: "Ort",
    district: "Kreis",
    land: "Bundesland",
    gemeinde: "Gemeinde",
    nearestGemeinde: (name: string): string => `Gemeinde (nächster Gemeindepunkt): ${name}`,
    bezirk: "Regierungsbezirk",
    kreisfrei: "kreisfreie Stadt",
    junction: "Anschlussstelle",
    interchange: "Autobahnkreuz/-dreieck",
    junctionFar: "Das Verzeichnis kennt nur Anschlussstellen, die in aktuellen Verkehrsmeldungen genannt wurden — eine nähere kann fehlen.",
    unverified: (doubt: string): string => `nicht bestätigt: ${doubt} — bitte an der Quelle nachlesen`,
  },
  en: {
    head: (lat: number, lon: number): string => `Description of ${lat.toFixed(4)}, ${lon.toFixed(4)}:`,
    address: (a: string, km: string): string => `Nearest address: ${a} (${km})`,
    addressNone: "No address known nearby.",
    addressNotLoaded: "This installation holds no OpenStreetMap address data.",
    abroad: "This point may lie outside Germany, off the coast or near the border: the German addresses near it all lie to one side. The facts below are the nearest points in Germany and may not describe the point itself.",
    stand: (d: string): string => `Address data as of ${d}`,
    zone: "Low-emission zone",
    here: "The point",
    city: "Settlement",
    district: "District",
    land: "State (Land)",
    gemeinde: "Municipality",
    nearestGemeinde: (name: string): string => `Municipality (nearest municipality point): ${name}`,
    bezirk: "Government region",
    kreisfrei: "independent city",
    junction: "Junction",
    interchange: "Interchange",
    junctionFar: "The index holds only junctions named in recent traffic messages — a closer one may be missing.",
    unverified: (doubt: string): string => `not confirmed: ${doubt} — check the source`,
  }, ru: { head: (lat: number, lon: number): string => `Описание точки ${lat.toFixed(4)}, ${lon.toFixed(4)}:`, address: (a: string, km: string): string => `Ближайший адрес: ${a} (${km})`, addressNone: "Поблизости адрес не известен.", addressNotLoaded: "Для этой установки адресные данные OpenStreetMap не загружены.", abroad: "Эта точка, возможно, находится за пределами Германии, у побережья или у границы: все ближайшие немецкие адреса лежат по одну сторону. Сведения ниже — ближайшие точки в Германии, и они могут не описывать саму точку.", stand: (d: string): string => `Адресные данные по состоянию на ${d}`, zone: "Экологическая зона", here: "Точка", city: "Населённый пункт", district: "Район (Kreis)", land: "Федеральная земля (Land)", gemeinde: "Община", nearestGemeinde: (name: string): string => `Община (ближайшая точка общины): ${name}`, bezirk: "Административный округ", kreisfrei: "город земельного подчинения", junction: "Развязка", interchange: "Автомагистральная развязка", junctionFar: "Справочник знает только развязки, упомянутые в текущих дорожных сообщениях — более близкой может не быть.", unverified: (doubt: string): string => `не подтверждено: ${doubt} — проверьте в источнике`, }, bg: { head: (lat: number, lon: number): string => `Описание на ${lat.toFixed(4)}, ${lon.toFixed(4)}:`, address: (a: string, km: string): string => `Най-близък адрес: ${a} (${km})`, addressNone: "Не е известен адрес наблизо.", addressNotLoaded: "За тази инсталация не са заредени адресни данни от OpenStreetMap.", abroad: "Тази точка може да е извън Германия, край брега или близо до границата: всички близки германски адреси са от едната страна. Данните по-долу са най-близките точки в Германия и може да не описват самата точка.", stand: (d: string): string => `Адресни данни към ${d}`, zone: "Екологична зона", here: "Точката", city: "Населено място", district: "Окръг (Kreis)", land: "Федерална провинция (Land)", gemeinde: "Община", nearestGemeinde: (name: string): string => `Община (най-близка точка на общината): ${name}`, bezirk: "Административен окръг", kreisfrei: "самостоятелен град", junction: "Пътен възел", interchange: "Магистрален възел", junctionFar: "Справочникът познава само възли, споменати в актуални пътни съобщения — по-близък може да липсва.", unverified: (doubt: string): string => `непотвърдено: ${doubt} — проверете в източника`, }, uk: { head: (lat: number, lon: number): string => `Опис точки ${lat.toFixed(4)}, ${lon.toFixed(4)}:`, address: (a: string, km: string): string => `Найближча адреса: ${a} (${km})`, addressNone: "Поблизу адреса не відома.", addressNotLoaded: "Для цієї інсталяції адресні дані OpenStreetMap не завантажено.", abroad: "Ця точка, можливо, розташована за межами Німеччини, біля узбережжя або біля кордону: усі найближчі німецькі адреси лежать з одного боку. Відомості нижче — найближчі точки в Німеччині, і вони можуть не описувати саму точку.", stand: (d: string): string => `Адресні дані станом на ${d}`, zone: "Екологічна зона", here: "Точка", city: "Населений пункт", district: "Район (Kreis)", land: "Федеральна земля (Land)", gemeinde: "Громада", nearestGemeinde: (name: string): string => `Громада (найближча точка громади): ${name}`, bezirk: "Адміністративний округ", kreisfrei: "місто земельного підпорядкування", junction: "Розв'язка", interchange: "Автомагістральна розв'язка", junctionFar: "Довідник знає лише розв'язки, згадані в поточних дорожніх повідомленнях — ближчої може не бути.", unverified: (doubt: string): string => `не підтверджено: ${doubt} — перевірте в джерелі`, }, ro: { head: (lat: number, lon: number): string => `Descrierea punctului ${lat.toFixed(4)}, ${lon.toFixed(4)}:`, address: (a: string, km: string): string => `Cea mai apropiată adresă: ${a} (${km})`, addressNone: "Nicio adresă cunoscută în apropiere.", addressNotLoaded: "Această instalare nu deține date de adresă OpenStreetMap.", abroad: "Acest punct se poate afla în afara Germaniei, în larg sau lângă graniță: adresele germane din apropiere sunt toate de o singură parte. Datele de mai jos sunt cele mai apropiate puncte din Germania și pot să nu descrie punctul însuși.", stand: (d: string): string => `Date de adresă la ${d}`, zone: "Zonă cu emisii reduse", here: "Punctul", city: "Localitate", district: "District (Kreis)", land: "Land", gemeinde: "Comună", nearestGemeinde: (name: string): string => `Comună (cel mai apropiat punct de comună): ${name}`, bezirk: "Regiune administrativă", kreisfrei: "oraș independent", junction: "Nod rutier", interchange: "Nod de autostrăzi", junctionFar: "Indexul conține doar nodurile numite în informările recente de trafic — unul mai apropiat poate lipsi.", unverified: (doubt: string): string => `neconfirmat: ${doubt} — verificați la sursă`, }, tr: { head: (lat: number, lon: number): string => `${lat.toFixed(4)}, ${lon.toFixed(4)} noktasının tanımı:`, address: (a: string, km: string): string => `En yakın adres: ${a} (${km})`, addressNone: "Yakında bilinen adres yok.", addressNotLoaded: "Bu kurulumda OpenStreetMap adres verisi yüklü değil.", abroad: "Bu nokta Almanya dışında, kıyı açığında veya sınıra yakın olabilir: yakındaki Alman adreslerinin tümü bir tarafta. Aşağıdaki bilgiler Almanya'daki en yakın noktalardır ve noktanın kendisini tanımlamayabilir.", stand: (d: string): string => `Adres verisi tarihi: ${d}`, zone: "Düşük emisyon bölgesi", here: "Nokta", city: "Yerleşim", district: "İlçe (Kreis)", land: "Eyalet (Land)", gemeinde: "Belediye", nearestGemeinde: (name: string): string => `Belediye (en yakın belediye noktası): ${name}`, bezirk: "İdari bölge", kreisfrei: "bağımsız şehir", junction: "Kavşak", interchange: "Otoyol kavşağı", junctionFar: "Dizin yalnızca güncel trafik bildirimlerinde adı geçen kavşakları içerir — daha yakın bir kavşak eksik olabilir.", unverified: (doubt: string): string => `doğrulanmadı: ${doubt} — kaynaktan kontrol edin`, },
} as const;
}

/** Today's distance (geo/distance.ts haversineM): a sphere of the mean Earth radius. */
export function haversineM(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6_371_008.8;
  const rad = (d: number): number => (d * Math.PI) / 180;
  const h = Math.sin(rad(bLat - aLat) / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLon - aLon) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Today's zone distance (lez-answer-text.ts lezDistance): tens of metres under 1 km, at least 10 m. */
const lezDistance = (m: number, language: Language): string => {
  if (m < 1000) return `${String(Math.max(10, Math.round(m / 10) * 10))} m`;
  const k = (Math.round(m / 100) / 10).toFixed(1);
  return `${pick(language, { de: k.replace(".", ","), en: k, ru: k.replace(".", decimalMark(language)), bg: k.replace(".", decimalMark(language)), uk: k.replace(".", decimalMark(language)), ro: k.replace(".", decimalMark(language)), tr: k.replace(".", decimalMark(language)) })} km`;
};

/** A register's own key where a name should stand ("DE_NW_23"): it names nothing to a person. */
export const isCode = (name: string): boolean => /^[A-Z0-9]+(?:_[A-Z0-9]+)+$/u.test(name.trim());

/** The zone's head line, as today's lezAnswerLines opens it for "the point". */
export function zoneHead(z: T.LowEmissionZone, language: Language, place?: string): string {
  const zone = typeof z.zone === "string" && !isCode(z.zone) ? z.zone : null;
  const area = (open: string, close: string): string => (zone === null ? "" : ` ${open}${zone}${close}`);
  const where = place ?? LOCATION_WORDS()[language].here;
  if (z.liftedOn !== null && z.liftedOn !== undefined) {
    return pick(language, { de: `${where}: Die ${zone ?? "Umweltzone"} wurde laut Umweltbundesamt am ${z.liftedOn} aufgehoben; eine Plakette ist dort nicht mehr nötig — maßgeblich bleibt die Beschilderung vor Ort.`, en: `${where}: the ${zone ?? "low-emission zone"} was lifted on ${z.liftedOn} according to the Umweltbundesamt; no plaque is needed there any more — the signs on the spot still decide.`, ru: `${where}: ${zone ?? "экологическая зона"} отменена ${z.liftedOn} по данным Umweltbundesamt; наклейка там больше не нужна — решают знаки на месте.`, bg: `${where}: ${zone ?? "екологичната зона"} е отменена на ${z.liftedOn} според Umweltbundesamt; стикер там вече не е нужен — меродавни остават знаците на място.`, uk: `${where}: ${zone ?? "екологічну зону"} скасовано ${z.liftedOn} за даними Umweltbundesamt; наліпка там більше не потрібна — вирішують знаки на місці.`, ro: `${where}: ${zone ?? "zona cu emisii reduse"} a fost ridicată la ${z.liftedOn} conform Umweltbundesamt; vigneta nu mai este necesară acolo — decid în continuare indicatoarele de la fața locului.`, tr: `${where}: Umweltbundesamt'a göre ${zone ?? "düşük emisyon bölgesi"} ${z.liftedOn} tarihinde kaldırıldı; orada artık etiket gerekmiyor — yerindeki işaretler yine belirleyicidir.` });
  }
  switch (z.verdict) {
    case "inside":
      return pick(language, { de: `${where} liegt in der ${zone ?? "Umweltzone"}.`, en: `${where} lies inside the ${zone ?? "low-emission zone"} (Umweltzone).`, ru: `${where} находится внутри зоны ${zone ?? "экологическая зона"} (Umweltzone).`, bg: `${where} е в ${zone ?? "екологичната зона"} (Umweltzone).`, uk: `${where} розташована всередині зони ${zone ?? "екологічна зона"} (Umweltzone).`, ro: `${where} se află în ${zone ?? "zona cu emisii reduse"} (Umweltzone).`, tr: `${where}, ${zone ?? "düşük emisyon bölgesi"} (Umweltzone) içinde.` });
    case "transfer":
      return pick(language, { de: `${where} liegt in der freigegebenen Fläche${area("„", "“")} am Rand der Umweltzone.`, en: `${where} lies in the released area${area("“", "”")} at the edge of the low-emission zone.`, ru: `${where} находится на разрешённой территории${area("«", "»")} на краю экологической зоны.`, bg: `${where} е в освободената площ${area("„", "“")} на края на екологичната зона.`, uk: `${where} розташована на дозволеній території${area("«", "»")} на краю екологічної зони.`, ro: `${where} se află în zona exceptată${area("„", "”")} de la marginea zonei cu emisii reduse.`, tr: `${where}, düşük emisyon bölgesinin kenarındaki serbest bırakılmış${area("\"", "\"")} alanında.` });
    case "outside":
      return pick(language, { de: `${where} liegt außerhalb der ${zone ?? "Umweltzone"}; ihre Grenze ist ${lezDistance(z.distanceM ?? 0, language)} entfernt.`, en: `${where} lies outside the ${zone ?? "low-emission zone"}; its boundary is ${lezDistance(z.distanceM ?? 0, language)} away.`, ru: `${where} находится вне зоны ${zone ?? "экологическая зона"}; её граница в ${lezDistance(z.distanceM ?? 0, language)}.`, bg: `${where} е извън ${zone ?? "екологичната зона"}; границата ѝ е на ${lezDistance(z.distanceM ?? 0, language)}.`, uk: `${where} розташована поза зоною ${zone ?? "екологічна зона"}; її межа за ${lezDistance(z.distanceM ?? 0, language)}.`, ro: `${where} se află în afara ${zone ?? "zonei cu emisii reduse"}; limita ei este la ${lezDistance(z.distanceM ?? 0, language)}.`, tr: `${where}, ${zone ?? "düşük emisyon bölgesi"} dışında; sınırı ${lezDistance(z.distanceM ?? 0, language)} uzaklıkta.` });
    case "unknown":
      return pick(language, { de: "In der Nähe liegt uns keine Umweltzonen-Grenze vor — das heißt nicht, dass es dort keine Zone gibt; maßgeblich ist die Beschilderung (Zeichen 270.1).", en: "We hold no low-emission-zone boundary nearby — that does not mean there is no zone; the signs (sign 270.1) decide.", ru: `Поблизости у нас нет границы экологической зоны — это не значит, что зоны нет; решают дорожные знаки (знак 270.1).`, bg: `Наблизо нямаме граница на екологична зона — това не означава, че няма зона; меродавни са знаците (знак 270.1).`, uk: `Поблизу в нас немає межі екологічної зони — це не означає, що зони немає; вирішують дорожні знаки (знак 270.1).`, ro: `Nu deținem nicio limită de zonă cu emisii reduse în apropiere — asta nu înseamnă că nu există zonă; decid indicatoarele (indicatorul 270.1).`, tr: `Yakında elimizde düşük emisyon bölgesi sınırı yok — bu, bölge olmadığı anlamına gelmez; işaretler (270.1 işareti) belirleyicidir.` });
    // A verdict not known here: neither in, nor out, nor "no boundary held".
    default:
      return pick(language, {
        de: `Ob ${where} in einer Umweltzone liegt, kann ich nicht sagen; maßgeblich ist die Beschilderung (Zeichen 270.1).`, en: `I cannot say whether ${where} lies in a low-emission zone (Umweltzone); the signs on site decide (sign 270.1).`,
        ru: `Не могу сказать, находится ли ${where} в экологической зоне (Umweltzone); решают знаки на месте (знак 270.1).`, bg: `Не мога да кажа дали ${where} е в екологична зона (Umweltzone); меродавни са знаците на място (знак 270.1).`,
        uk: `Не можу сказати, чи ${where} в екологічній зоні (Umweltzone); вирішують знаки на місці (знак 270.1).`, ro: `Nu pot spune dacă ${where} se află într-o zonă cu emisii reduse (Umweltzone); decid indicatoarele de la fața locului (indicatorul 270.1).`,
        tr: `${where} bir düşük emisyon bölgesinde (Umweltzone) mi, söyleyemem; yerindeki işaretler belirleyicidir (270.1 işareti).`,
      });
  }
}

/** Who needs no plaque, in the words of the API's rule (35. BImSchV, Annex 3): said wherever this server says that one is needed. */
export const plaqueExempt = (language: Language): string => pick(language, {
  de: "ausgenommen sind unter anderem Fahrzeuge mit E-Kennzeichen oder E-Plakette",
  en: "exempt are, among others, vehicles with an E plate or E sticker",
  ru: "исключение составляют, в частности, автомобили с номерным знаком E (E-Kennzeichen) или наклейкой E (E-Plakette)",
  bg: "изключение са, наред с други, автомобилите с номер E (E-Kennzeichen) или стикер E (E-Plakette)",
  uk: "виняток становлять, зокрема, автомобілі з номерним знаком E (E-Kennzeichen) або наліпкою E (E-Plakette)",
  ro: "sunt exceptate, printre altele, vehiculele cu număr E (E-Kennzeichen) sau autocolant E (E-Plakette)",
  tr: "diğerlerinin yanı sıra E plakası (E-Kennzeichen) veya E etiketi (E-Plakette) bulunan araçlar muaftır",
});

/** What a zone asks for and where the plaque is to be had, for an answer that lists no rules of the API beside it. */
export const lezGreenPlaque = (language: Language): string => pick(language, {
  de: `Erforderlich: die grüne Plakette (Schadstoffgruppe 4); ${plaqueExempt("de")}. Die Plakette gibt es bei Zulassungsstellen, TÜV/DEKRA/GTÜ/KÜS und anerkannten Werkstätten gegen Vorlage der Zulassungsbescheinigung Teil I.`,
  en: `Required: the green plaque (emission group 4); ${plaqueExempt("en")}. You can buy the plaque at vehicle registration offices, TÜV/DEKRA/GTÜ/KÜS and approved garages on presentation of the vehicle registration document (part I).`,
  ru: `Требуется зелёная экологическая наклейка (Plakette, группа выбросов 4); ${plaqueExempt("ru")}. Зелёную наклейку можно получить в органах регистрации транспорта, в TÜV/DEKRA/GTÜ/KÜS и в признанных мастерских при предъявлении свидетельства о регистрации (часть I).`,
  bg: `Изисква се зеленият екологичен стикер (Plakette, група емисии 4); ${plaqueExempt("bg")}. Зеленият стикер се получава в службите за регистрация, в TÜV/DEKRA/GTÜ/KÜS и в признати сервизи срещу представяне на свидетелството за регистрация (част I).`,
  uk: `Потрібна зелена екологічна наліпка (Plakette, група викидів 4); ${plaqueExempt("uk")}. Зелену наліпку можна отримати в органах реєстрації транспорту, у TÜV/DEKRA/GTÜ/KÜS і в визнаних майстернях за пред'явлення свідоцтва про реєстрацію (частина I).`,
  ro: `Obligatoriu: vigneta verde (Plakette, grupa de emisii 4); ${plaqueExempt("ro")}. Vigneta verde se obține de la birourile de înmatriculare, TÜV/DEKRA/GTÜ/KÜS și atelierele autorizate, pe baza certificatului de înmatriculare (partea I).`,
  tr: `Gerekli: yeşil emisyon etiketi (Plakette, emisyon grubu 4); ${plaqueExempt("tr")}. Yeşil etiket, ruhsat belgesinin (I. kısım) ibrazıyla tescil dairelerinden, TÜV/DEKRA/GTÜ/KÜS'ten ve yetkili servislerden alınır.`,
});

/** Said of a zone no entry speaks for (ZonePlaque.from national_fact). */
const nationalPlaque = (language: Language): string => pick(language, {
  de: `Praktisch alle ausgeschilderten Umweltzonen verlangen heute die grüne Plakette (Schadstoffgruppe 4); ${plaqueExempt("de")}. Das Zusatzzeichen unter dem Schild sagt verbindlich, welche Plakette gilt. (Umweltbundesamt, Umweltzonen in Deutschland; nicht bestätigt: ob irgendwo noch eine einzelne Zone gelbe oder rote Plaketten zulässt — im Zweifel gilt das Zusatzzeichen — bitte an der Quelle nachlesen)`,
  en: `In practice every signposted Umweltzone today requires the green plaque (emission group 4); ${plaqueExempt("en")}. The supplementary sign under the zone sign is what actually decides which plaque applies. (Umweltbundesamt, Umweltzonen in Deutschland; not confirmed: whether any single zone still admits yellow or red plaques — if in doubt, the supplementary sign decides — check the source)`, ru: `На практике все обозначенные знаками экологические зоны (Umweltzone) сегодня требуют зелёную наклейку (группа выбросов 4); ${plaqueExempt("ru")}. Какая наклейка действует, обязательно указывает дополнительная табличка под знаком. (Umweltbundesamt, Umweltzonen in Deutschland; не подтверждено: допускает ли ещё какая-либо отдельная зона жёлтые или красные наклейки — в сомнении решает дополнительная табличка — проверьте в источнике)`, bg: `На практика всички обозначени екологични зони (Umweltzone) днес изискват зеления стикер (група емисии 4); ${plaqueExempt("bg")}. Кой стикер важи, задължително казва допълнителната табела под знака. (Umweltbundesamt, Umweltzonen in Deutschland; непотвърдено: дали някоя отделна зона още допуска жълти или червени стикери — при съмнение решава допълнителната табела — проверете в източника)`, uk: `На практиці всі позначені знаками екологічні зони (Umweltzone) сьогодні вимагають зелену наліпку (група викидів 4); ${plaqueExempt("uk")}. Яка наліпка діє, обов'язково вказує додаткова табличка під знаком. (Umweltbundesamt, Umweltzonen in Deutschland; не підтверджено: чи допускає ще якась окрема зона жовті або червоні наліпки — у разі сумніву вирішує додаткова табличка — перевірте в джерелі)`, ro: `În practică, toate zonele cu emisii reduse semnalizate (Umweltzone) cer azi vigneta verde (grupa de emisii 4); ${plaqueExempt("ro")}. Indicatorul suplimentar de sub semn decide obligatoriu ce vignetă se aplică. (Umweltbundesamt, Umweltzonen in Deutschland; neconfirmat: dacă vreo zonă mai admite vignete galbene sau roșii — în caz de îndoială decide indicatorul suplimentar — verificați la sursă)`, tr: `Uygulamada işaretle belirtilmiş tüm düşük emisyon bölgeleri (Umweltzone) bugün yeşil etiket (emisyon grubu 4) istiyor; ${plaqueExempt("tr")}. Hangi etiketin geçerli olduğunu bağlayıcı olarak işaretin altındaki ek levha söyler. (Umweltbundesamt, Umweltzonen in Deutschland; doğrulanmadı: herhangi bir bölgenin hâlâ sarı veya kırmızı etikete izin verip vermediği — şüphede ek levha belirleyicidir — kaynaktan kontrol edin)`,
});

/** Today's lezZoneSentence source part: " (source; not confirmed: doubt — check the source)", nothing without the proposed source. */
export function plaqueSource(p: T.ZonePlaque, language: Language): string {
  const source = p.sourceName ?? null;
  if (source === null) return "";
  return ` (${p.toVerify === undefined || p.toVerify === null ? source : `${source}; ${LOCATION_WORDS()[language].unverified(p.toVerify)}`})`;
}

/** Today's JUNCTION_HONEST_M: past this a junction from the traffic reports' index is said to be a floor. */
const JUNCTION_HONEST_M = 15_000;
/** Today's INTERCHANGE_NAME. */
const INTERCHANGE_NAME = /^(autobahn)?(kreuz|dreieck)\b|^a[kd]\s/iu;

/** Today's junction line: the label (an interchange said as one), the name with its road, the distance; the floor note for a far index row. */
export function junctionLines(j: NonNullable<T.LocationData["junction"]>, lat: number, lon: number, language: Language): string[] {
  const c = LOCATION_WORDS()[language];
  const m = haversineM(lat, lon, j.location.lat, j.location.lon);
  const name = ownName(j), called = junctionName({ name: j.name, road: j.road, number: j.number ?? null }, language);
  // One without a name is called a junction already.
  const out = [`- ${name === null ? "" : `${INTERCHANGE_NAME.test(name) ? c.interchange : c.junction}: `}${called} (${kmText(m, language)})`];
  if (j.from === "gazetteer" && m > JUNCTION_HONEST_M) out.push(`  ${c.junctionFar}`);
  return out;
}

/** Today's areas for a point with its Gemeinde by key: the Gemeinde (no distance), its Kreis (a kreisfreie Stadt said so; a city-state none), the Regierungsbezirk. */
export function gemeindeLines(g: NonNullable<T.LocationData["gemeinde"]>, language: Language): string[] {
  const c = LOCATION_WORDS()[language];
  const out = [`- ${g.inside ? `${c.gemeinde}: ${g.name!}` : c.nearestGemeinde(g.name!)}`];
  if (g.code.slice(2) !== "000000" && g.kreis !== null) out.push(`- ${c.district}: ${g.code.endsWith("000") ? `${g.kreis} (${c.kreisfrei})` : g.kreis}`);
  if (g.bezirk !== null) out.push(`- ${c.bezirk}: ${g.bezirk}`);
  return out;
}

/** A calendar day in Berlin: "2026-11-18" / "18.11.2026" (lez-answer-text.ts lezDay). */
function zoneDay(iso: string, language: Language): string {
  const day = /^\d{4}-\d{2}-\d{2}$/u.test(iso) ? iso : dateFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  if (language === "en") return day;
  const [y, m, d] = day.split("-");
  return `${d ?? ""}.${m ?? ""}.${y ?? ""}`;
}

/**
 * The lines today's lezAnswerLines adds under the head for a zone in force: the exempt road and the released area
 * inside it, the plaque, and the data's date. A curated entry's own source name and open doubt are not in the
 * contract, so its plaque sentence stands without them.
 */
export function zoneDetail(z: T.LowEmissionZone, language: Language): string[] {
  if (z.liftedOn !== null && z.liftedOn !== undefined) return [];
  const out: string[] = [];
  if (z.verdict === "inside") {
    if (z.exemptRoad) out.push(pick(language, { de: `Der Punkt liegt auf der ${z.exemptRoad}, die laut Herausgeber nicht zur Umweltzone gehört.`, en: `The point is on the ${z.exemptRoad}, which the publisher lists as not part of the zone.`, ru: `Точка находится на ${z.exemptRoad}, которая по данным издателя не входит в экологическую зону.`, bg: `Точката е на ${z.exemptRoad}, която според издателя не е част от зоната.`, uk: `Точка розташована на ${z.exemptRoad}, яка за даними видавця не входить до екологічної зони.`, ro: `Punctul se află pe ${z.exemptRoad}, pe care editorul o indică drept exclusă din zonă.`, tr: `Nokta, yayıncıya göre bölgeye dahil olmayan ${z.exemptRoad} üzerinde.` }));
    if (z.releasedArea) out.push(pick(language, { de: `Er liegt in der freigegebenen Fläche „${z.releasedArea}“.`, en: `It lies in the released area “${z.releasedArea}”.`, ru: `Она находится на разрешённой территории «${z.releasedArea}».`, bg: `Тя е в освободената площ „${z.releasedArea}“.`, uk: `Вона розташована на дозволеній території «${z.releasedArea}».`, ro: `Se află în zona exceptată „${z.releasedArea}”.`, tr: `Serbest bırakılmış "${z.releasedArea}" alanında.` }));
  }
  const p = z.plaque ?? null;
  if (p !== null) {
    if (p.from === "national_fact") out.push(nationalPlaque(language));
    else if (p.plakette === "green") out.push(`${lezGreenPlaque(language)}${plaqueSource(p, language)}`);
  }
  if (z.dataDate) out.push(pick(language, { de: `Stand der Zonendaten: ${zoneDay(z.dataDate, language)} (Angabe des Herausgebers).`, en: `Zone data as of ${zoneDay(z.dataDate, language)} (the publisher's date).`, ru: `Данные зоны по состоянию на ${zoneDay(z.dataDate, language)} (дата издателя).`, bg: `Данни за зоната към ${zoneDay(z.dataDate, language)} (дата на издателя).`, uk: `Дані зони станом на ${zoneDay(z.dataDate, language)} (дата видавця).`, ro: `Datele zonei la ${zoneDay(z.dataDate, language)} (data editorului).`, tr: `Bölge verisi tarihi: ${zoneDay(z.dataDate, language)} (yayıncının tarihi).` }));
  else if (z.boundaryReadAt) out.push(pick(language, { de: `Zonengrenze zuletzt abgerufen am ${zoneDay(z.boundaryReadAt, language)}.`, en: `Zone boundary last read on ${zoneDay(z.boundaryReadAt, language)}.`, ru: `Граница зоны последний раз прочитана ${zoneDay(z.boundaryReadAt, language)}.`, bg: `Границата на зоната е прочетена последно на ${zoneDay(z.boundaryReadAt, language)}.`, uk: `Межу зони востаннє прочитано ${zoneDay(z.boundaryReadAt, language)}.`, ro: `Limita zonei citită ultima dată la ${zoneDay(z.boundaryReadAt, language)}.`, tr: `Bölge sınırı en son ${zoneDay(z.boundaryReadAt, language)} tarihinde okundu.` }));
  return out;
}

/** The Land of a district by its key's first two digits, in the answer's language; else the API's Land row. */
function landName(d: T.LocationData, language: Language): string | null {
  const key = d.district?.code ?? d.state?.code ?? null;
  const land = key === null ? undefined : LANDS().find((l) => l.code === key.slice(0, 2));
  return land?.[language] ?? d.state?.name ?? null;
}

const addressText = (a: T.LocationAddress): string =>
  [[a.street, a.number].filter((x) => x !== null && x !== "").join(" "), [a.postcode, a.place].filter((x) => x !== null && x !== "").join(" ")].filter((x) => x !== "").join(", ");

export const describeLocation: Handler = async (args, ctx): Promise<CallToolResult> => {
  const { language } = ctx;
  const c = LOCATION_WORDS()[language];
  const lat = num(args["lat"]);
  const lon = num(args["lon"]);
  // The schema asks for both; a call that reaches the handler without them is refused here, never read as a point.
  if (lat === undefined || lon === undefined) {
    return toolError(pick(language, { de: "Bitte lat und lon angeben (eine Koordinate, z. B. lat 52.52, lon 13.405).", en: "Give lat and lon (a coordinate, e.g. lat 52.52, lon 13.405).", ru: `Укажите lat и lon (координату, например lat 52.52, lon 13.405).`, bg: `Посочете lat и lon (координата, напр. lat 52.52, lon 13.405).`, uk: `Вкажіть lat і lon (координату, наприклад lat 52.52, lon 13.405).`, ro: `Indicați lat și lon (o coordonată, de ex. lat 52.52, lon 13.405).`, tr: `lat ve lon verin (bir koordinat, örn. lat 52.52, lon 13.405).` }), "invalid_input", lat === undefined && lon === undefined ? "place_missing" : "half_coordinate");
  }
  const [r, streets] = await Promise.all([ctx.api.get<T.LocationData>("describeLocation", { at: atParam({ lat, lon }) }), readCityLists({ lat, lon }, ["one_way_street"], ctx)]);
  const d = r.data;
  // Today's server first asks whether any address is loaded at all (the contract's coverage names the Länder
  // they cover), and says a point may lie abroad only from loaded addresses: with none, every side is empty.
  const loaded = d.address !== null || (await ctx.api.get<T.PlacesCoverageData>("getPlacesCoverage", {})).data.addresses.length > 0;
  const abroad = loaded && d.mayLieOutsideGermany;
  const lines: string[] = [c.head(lat, lon)];
  if (abroad) lines.push(`- ${c.abroad}`);
  if (d.address !== null) lines.push(`- ${c.address(addressText(d.address), kmText(d.address.distanceM, language))}`);
  else lines.push(`- ${loaded ? c.addressNone : c.addressNotLoaded}`);
  const oneWay = oneWayHere(streets, d.address?.street, language);
  if (oneWay !== undefined) lines.push(oneWay.line);
  const away = (p: T.LocationPlace): string => kmText(haversineM(lat, lon, p.location.lat, p.location.lon), language);
  if (d.municipality !== null && ownName(d.municipality) !== null) lines.push(`- ${c.city}: ${d.municipality.name} (${away(d.municipality)})`);
  const g = d.gemeinde ?? null;
  if (g !== null && ownName(g) !== null) lines.push(...gemeindeLines(g, language));
  else if (d.district !== null && ownName(d.district) !== null) lines.push(`- ${c.district}: ${d.district.name} (${away(d.district)})`);
  const land = landName(d, language);
  if (land !== null) lines.push(`- ${c.land}: ${land}`);
  if (d.junction !== undefined && d.junction !== null) lines.push(...junctionLines(d.junction, lat, lon, language));
  if (d.lowEmissionZone !== null && !abroad) lines.push(`- ${c.zone}: ${zoneHead(d.lowEmissionZone, language)}`, ...zoneDetail(d.lowEmissionZone, language).map((l) => `  ${l}`));
  if (d.address !== null && d.address.dataAsOf !== null) lines.push("", c.stand(d.address.dataAsOf));
  if (oneWay === undefined) return toolResult(lines.join("\n"), [r.meta], language);
  // The street's entry carries its own dates: the answer's time stays the address's.
  return toolResult(lines.join("\n"), [r.meta, oneWay.meta], language, { asOf: r.meta.asOf ?? r.meta.generatedAt, structured: { oneWayStreet: oneWay.entry } });
};
