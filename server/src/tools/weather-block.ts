/**
 * One official DWD warning as today's server lists it (main packages/mcp/src/presentation/dwd.ts `oneWarning`,
 * `levelLabel`, `windowLabel`, `areaLabel`; ingest analysis/dwd-text `dwdHazardLabel`, `dwdDrivingNote`; COPY):
 * the level in the DWD's own name, the hazard, the area with its warn cell, the window, and what it means for the
 * drive in our words; then, when the API gives the official text (its next release), the DWD's own words verbatim:
 * the German original, or in English the DWD's own English text, or where it gave none the German original under
 * an English label (today's translation of it from the template table is not ported, so not shown); and the CAP
 * fields. Whether the level was derived is not in the contract and is not said. An API without the text gets the
 * block before it: the headline quoted, our words, the summary credit.
 */
import { ownName } from "./place-name.js";
import type * as T from "../api/types.js";
import { datedTime, sameBerlinDay, standTime, type Language, pick } from "../presentation.js";

/** The DWD's own level names, and our English gloss, marked as ours. */
const LEVEL_WORD: Record<number, { de: string; gloss: string }> = {
  0: { de: "Vorabinformation Unwetter", gloss: "advance notice of severe weather" },
  1: { de: "Wetterwarnung", gloss: "weather warning" },
  2: { de: "Markante Wetterwarnung", gloss: "marked weather warning" },
  3: { de: "Unwetterwarnung", gloss: "severe weather warning" },
  4: { de: "Warnung vor extremem Unwetter", gloss: "warning of extreme severe weather" },
};

export function levelLabel(language: Language, level: number): string {
  const word = LEVEL_WORD[level] ?? { de: "Warnung", gloss: "warning" };
  if (level === 0) return pick(language, { de: `${word.de} (noch keine Warnstufe)`, en: `${word.de} — the DWD's own term for an advance notice; not yet a Warnstufe`, ru: `${word.de} — собственный термин DWD для предварительной информации; ещё не уровень предупреждения (Warnstufe)`, bg: `${word.de} — терминът на DWD за предварителна информация; още не е степен на предупреждение (Warnstufe)`, uk: `${word.de} — власний термін DWD для попередньої інформації; ще не рівень попередження (Warnstufe)`, ro: `${word.de} — termenul DWD pentru o informare prealabilă; încă nu este un nivel de avertizare (Warnstufe)`, tr: `${word.de} — DWD'nin ön bilgilendirme için kendi terimi; henüz bir uyarı seviyesi (Warnstufe) değil` });
  return pick(language, { de: `Stufe ${level} von 4 — ${word.de}`, en: `Level ${level} of 4 — ${word.de} (the DWD's own name; our translation: ${word.gloss})`, ru: `Уровень ${level} из 4 — ${word.de} (собственное название DWD на немецком)`, bg: `Ниво ${level} от 4 — ${word.de} (наименованието на DWD на немски)`, uk: `Рівень ${level} з 4 — ${word.de} (власна назва DWD німецькою)`, ro: `Nivelul ${level} din 4 — ${word.de} (denumirea DWD, în germană)`, tr: `Seviye ${level} / 4 — ${word.de} (DWD'nin Almanca adı)` });
}

/**
 * The DWD's event words (folded) and their names in the other answer languages: the English ones are dwd-text's
 * (events.ts and packs/en.ts), and where the site has a word for a hazard (its copy's `hazards`) the name is that word,
 * so the site and an answer say the same. Built per call, so Stryker mutates it per test.
 */
export function EVENT_NAMES(): Record<string, Record<Exclude<Language, "de">, string>> {
  return {
    "BÖEN": { en: "Gusts", ru: "Порывы ветра", bg: "Пориви на вятъра", uk: "Пориви вітру", ro: "Rafale de vânt", tr: "Rüzgâr hamleleri" },
    "WIND": { en: "Wind", ru: "Ветер", bg: "Вятър", uk: "Вітер", ro: "Vânt", tr: "Rüzgâr" },
    "STURM": { en: "Gale", ru: "Шторм", bg: "Буря", uk: "Буря", ro: "Furtună", tr: "Fırtına" },
    "STARKWIND": { en: "Strong wind", ru: "Сильный ветер", bg: "Силен вятър", uk: "Сильний вітер", ro: "Vânt puternic", tr: "Kuvvetli rüzgâr" },
    "SCHWERER STURM": { en: "Severe gale", ru: "Сильный шторм", bg: "Силна буря", uk: "Сильна буря", ro: "Furtună puternică", tr: "Şiddetli fırtına" },
    "FROST": { en: "Frost", ru: "Мороз", bg: "Слана и студ", uk: "Мороз", ro: "Îngheț", tr: "Don" },
    "GLÄTTE": { en: "Slippery roads", ru: "Гололедица", bg: "Поледица", uk: "Ожеледиця", ro: "Polei", tr: "Buzlanma" },
    "STRENGER FROST": { en: "Severe frost", ru: "Сильный мороз", bg: "Силен студ", uk: "Сильний мороз", ro: "Îngheț puternic", tr: "Şiddetli don" },
    "GLATTEIS": { en: "Black ice", ru: "Гололёд", bg: "Черен лед", uk: "Ожеледь", ro: "Gheață transparentă pe carosabil", tr: "Gizli buzlanma" },
    "TAUWETTER": { en: "Thaw", ru: "Оттепель", bg: "Топене на снега", uk: "Відлига", ro: "Dezgheț", tr: "Kar erimesi" },
    "STARKES TAUWETTER": { en: "Strong thaw", ru: "Сильная оттепель", bg: "Силно топене на снега", uk: "Сильна відлига", ro: "Dezgheț puternic", tr: "Şiddetli kar erimesi" },
    "GEWITTER": { en: "Thunderstorms", ru: "Гроза", bg: "Гръмотевична буря", uk: "Гроза", ro: "Furtună cu descărcări electrice", tr: "Gök gürültülü fırtına" },
    "STARKES GEWITTER": { en: "Strong thunderstorms", ru: "Сильная гроза", bg: "Силна гръмотевична буря", uk: "Сильна гроза", ro: "Furtună puternică cu descărcări electrice", tr: "Kuvvetli gök gürültülü fırtına" },
    "SCHWERES GEWITTER": { en: "Severe thunderstorms", ru: "Очень сильная гроза", bg: "Много силна гръмотевична буря", uk: "Дуже сильна гроза", ro: "Furtună foarte puternică cu descărcări electrice", tr: "Şiddetli gök gürültülü fırtına" },
    "EXTREMES GEWITTER": { en: "Extreme thunderstorms", ru: "Экстремальная гроза", bg: "Екстремна гръмотевична буря", uk: "Екстремальна гроза", ro: "Furtună extremă cu descărcări electrice", tr: "Aşırı şiddetli gök gürültülü fırtına" },
    "SCHWERES GEWITTER MIT ORKANBÖEN": { en: "Severe thunderstorms with hurricane-force gusts", ru: "Очень сильная гроза с ураганными порывами ветра", bg: "Много силна гръмотевична буря с ураганни пориви на вятъра", uk: "Дуже сильна гроза з ураганними поривами вітру", ro: "Furtună foarte puternică cu descărcări electrice cu rafale cu intensitate de uragan", tr: "Şiddetli gök gürültülü fırtına: kasırga şiddetinde rüzgâr hamleleri" },
    "SCHWERES GEWITTER MIT EXTREMEN ORKANBÖEN": { en: "Severe thunderstorms with extreme hurricane-force gusts", ru: "Очень сильная гроза с экстремальными ураганными порывами ветра", bg: "Много силна гръмотевична буря с екстремни ураганни пориви на вятъра", uk: "Дуже сильна гроза з екстремальними ураганними поривами вітру", ro: "Furtună foarte puternică cu descărcări electrice cu rafale extreme cu intensitate de uragan", tr: "Şiddetli gök gürültülü fırtına: aşırı kasırga şiddetinde rüzgâr hamleleri" },
    "SCHWERES GEWITTER MIT HEFTIGEM STARKREGEN": { en: "Severe thunderstorms with very heavy rain", ru: "Очень сильная гроза с очень сильным дождём", bg: "Много силна гръмотевична буря с много силен дъжд", uk: "Дуже сильна гроза з дуже сильним дощем", ro: "Furtună foarte puternică cu descărcări electrice cu ploaie foarte puternică", tr: "Şiddetli gök gürültülü fırtına: çok şiddetli yağmur" },
    "SCHWERES GEWITTER MIT ORKANBÖEN UND HEFTIGEM STARKREGEN": { en: "Severe thunderstorms with hurricane-force gusts and very heavy rain", ru: "Очень сильная гроза с ураганными порывами ветра и очень сильным дождём", bg: "Много силна гръмотевична буря с ураганни пориви на вятъра и много силен дъжд", uk: "Дуже сильна гроза з ураганними поривами вітру та дуже сильним дощем", ro: "Furtună foarte puternică cu descărcări electrice cu rafale cu intensitate de uragan și ploaie foarte puternică", tr: "Şiddetli gök gürültülü fırtına: kasırga şiddetinde rüzgâr hamleleri ve çok şiddetli yağmur" },
    "SCHWERES GEWITTER MIT EXTREMEN ORKANBÖEN UND HEFTIGEM STARKREGEN": { en: "Severe thunderstorms with extreme hurricane-force gusts and very heavy rain", ru: "Очень сильная гроза с экстремальными ураганными порывами ветра и очень сильным дождём", bg: "Много силна гръмотевична буря с екстремни ураганни пориви на вятъра и много силен дъжд", uk: "Дуже сильна гроза з екстремальними ураганними поривами вітру та дуже сильним дощем", ro: "Furtună foarte puternică cu descărcări electrice cu rafale extreme cu intensitate de uragan și ploaie foarte puternică", tr: "Şiddetli gök gürültülü fırtına: aşırı kasırga şiddetinde rüzgâr hamleleri ve çok şiddetli yağmur" },
    "SCHWERES GEWITTER MIT HEFTIGEM STARKREGEN UND HAGEL": { en: "Severe thunderstorms with very heavy rain and hail", ru: "Очень сильная гроза с очень сильным дождём и градом", bg: "Много силна гръмотевична буря с много силен дъжд и градушка", uk: "Дуже сильна гроза з дуже сильним дощем та градом", ro: "Furtună foarte puternică cu descărcări electrice cu ploaie foarte puternică și grindină", tr: "Şiddetli gök gürültülü fırtına: çok şiddetli yağmur ve dolu" },
    "SCHWERES GEWITTER MIT ORKANBÖEN, HEFTIGEM STARKREGEN UND HAGEL": { en: "Severe thunderstorms with hurricane-force gusts, very heavy rain and hail", ru: "Очень сильная гроза с ураганными порывами ветра, очень сильным дождём и градом", bg: "Много силна гръмотевична буря с ураганни пориви на вятъра, много силен дъжд и градушка", uk: "Дуже сильна гроза з ураганними поривами вітру, дуже сильним дощем та градом", ro: "Furtună foarte puternică cu descărcări electrice cu rafale cu intensitate de uragan, ploaie foarte puternică și grindină", tr: "Şiddetli gök gürültülü fırtına: kasırga şiddetinde rüzgâr hamleleri, çok şiddetli yağmur ve dolu" },
    "SCHWERES GEWITTER MIT EXTREMEN ORKANBÖEN, HEFTIGEM STARKREGEN UND HAGEL": { en: "Severe thunderstorms with extreme hurricane-force gusts, very heavy rain and hail", ru: "Очень сильная гроза с экстремальными ураганными порывами ветра, очень сильным дождём и градом", bg: "Много силна гръмотевична буря с екстремни ураганни пориви на вятъра, много силен дъжд и градушка", uk: "Дуже сильна гроза з екстремальними ураганними поривами вітру, дуже сильним дощем та градом", ro: "Furtună foarte puternică cu descărcări electrice cu rafale extreme cu intensitate de uragan, ploaie foarte puternică și grindină", tr: "Şiddetli gök gürültülü fırtına: aşırı kasırga şiddetinde rüzgâr hamleleri, çok şiddetli yağmur ve dolu" },
    "SCHWERES GEWITTER MIT EXTREM HEFTIGEM STARKREGEN UND HAGEL": { en: "Severe thunderstorms with extremely heavy rain and hail", ru: "Очень сильная гроза с чрезвычайно сильным дождём и градом", bg: "Много силна гръмотевична буря с изключително силен дъжд и градушка", uk: "Дуже сильна гроза з надзвичайно сильним дощем та градом", ro: "Furtună foarte puternică cu descărcări electrice cu ploaie extrem de puternică și grindină", tr: "Şiddetli gök gürültülü fırtına: aşırı şiddetli yağmur ve dolu" },
    "EXTREMES GEWITTER MIT ORKANBÖEN, EXTREM HEFTIGEM STARKREGEN UND HAGEL": { en: "Extreme thunderstorms with hurricane-force gusts, extremely heavy rain and hail", ru: "Экстремальная гроза с ураганными порывами ветра, чрезвычайно сильным дождём и градом", bg: "Екстремна гръмотевична буря с ураганни пориви на вятъра, изключително силен дъжд и градушка", uk: "Екстремальна гроза з ураганними поривами вітру, надзвичайно сильним дощем та градом", ro: "Furtună extremă cu descărcări electrice cu rafale cu intensitate de uragan, ploaie extrem de puternică și grindină", tr: "Aşırı şiddetli gök gürültülü fırtına: kasırga şiddetinde rüzgâr hamleleri, aşırı şiddetli yağmur ve dolu" },
    "WINDBÖEN": { en: "Wind gusts", ru: "Порывы ветра", bg: "Пориви на вятъра", uk: "Пориви вітру", ro: "Rafale de vânt", tr: "Rüzgâr hamleleri" },
    "STURMBÖEN": { en: "Storm gusts", ru: "Штормовые порывы ветра", bg: "Бурни пориви на вятъра", uk: "Штормові пориви вітру", ro: "Rafale de furtună", tr: "Fırtına hamleleri" },
    "SCHWERE STURMBÖEN": { en: "Severe storm gusts", ru: "Сильные штормовые порывы ветра", bg: "Силни бурни пориви на вятъра", uk: "Сильні штормові пориви вітру", ro: "Rafale puternice de furtună", tr: "Şiddetli fırtına hamleleri" },
    "ORKANARTIGE BÖEN": { en: "Violent storm gusts", ru: "Порывы ветра почти ураганной силы", bg: "Пориви на вятъра с почти ураганна сила", uk: "Пориви вітру майже ураганної сили", ro: "Rafale aproape de intensitatea unui uragan", tr: "Kasırgaya yakın şiddette rüzgâr hamleleri" },
    "ORKANBÖEN": { en: "Hurricane-force gusts", ru: "Ураганные порывы ветра", bg: "Ураганни пориви на вятъра", uk: "Ураганні пориви вітру", ro: "Rafale cu intensitate de uragan", tr: "Kasırga şiddetinde rüzgâr hamleleri" },
    "EXTREME ORKANBÖEN": { en: "Extreme hurricane-force gusts", ru: "Экстремальные ураганные порывы ветра", bg: "Екстремни ураганни пориви на вятъра", uk: "Екстремальні ураганні пориви вітру", ro: "Rafale extreme cu intensitate de uragan", tr: "Aşırı kasırga şiddetinde rüzgâr hamleleri" },
    "NEBEL": { en: "Fog", ru: "Туман", bg: "Мъгла", uk: "Туман", ro: "Ceață", tr: "Sis" },
    "STARKREGEN": { en: "Heavy rain", ru: "Сильный дождь", bg: "Силен дъжд", uk: "Сильний дощ", ro: "Ploaie puternică", tr: "Şiddetli yağmur" },
    "HEFTIGER STARKREGEN": { en: "Very heavy rain", ru: "Очень сильный дождь", bg: "Много силен дъжд", uk: "Дуже сильний дощ", ro: "Ploaie foarte puternică", tr: "Çok şiddetli yağmur" },
    "DAUERREGEN": { en: "Persistent rain", ru: "Затяжной дождь", bg: "Продължителен дъжд", uk: "Затяжний дощ", ro: "Ploaie persistentă", tr: "Sürekli yağmur" },
    "ERGIEBIGER DAUERREGEN": { en: "Heavy persistent rain", ru: "Сильный затяжной дождь", bg: "Обилен продължителен дъжд", uk: "Сильний затяжний дощ", ro: "Ploaie persistentă abundentă", tr: "Bol miktarda sürekli yağmur" },
    "EXTREM ERGIEBIGER DAUERREGEN": { en: "Extremely heavy persistent rain", ru: "Чрезвычайно сильный затяжной дождь", bg: "Изключително обилен продължителен дъжд", uk: "Надзвичайно сильний затяжний дощ", ro: "Ploaie persistentă extrem de abundentă", tr: "Aşırı miktarda sürekli yağmur" },
    "EXTREM HEFTIGER STARKREGEN": { en: "Extremely heavy rain", ru: "Чрезвычайно сильный дождь", bg: "Изключително силен дъжд", uk: "Надзвичайно сильний дощ", ro: "Ploaie extrem de puternică", tr: "Aşırı şiddetli yağmur" },
    "LEICHTER SCHNEEFALL": { en: "Light snowfall", ru: "Небольшой снегопад", bg: "Слаб снеговалеж", uk: "Невеликий снігопад", ro: "Ninsoare slabă", tr: "Hafif kar yağışı" },
    "SCHNEEFALL": { en: "Snowfall", ru: "Снегопад", bg: "Снеговалеж", uk: "Снігопад", ro: "Ninsoare", tr: "Kar yağışı" },
    "STARKER SCHNEEFALL": { en: "Heavy snowfall", ru: "Сильный снегопад", bg: "Силен снеговалеж", uk: "Сильний снігопад", ro: "Ninsoare puternică", tr: "Yoğun kar yağışı" },
    "EXTREM STARKER SCHNEEFALL": { en: "Extremely heavy snowfall", ru: "Чрезвычайно сильный снегопад", bg: "Изключително силен снеговалеж", uk: "Надзвичайно сильний снігопад", ro: "Ninsoare extrem de puternică", tr: "Aşırı yoğun kar yağışı" },
    "SCHNEEVERWEHUNG": { en: "Snow drifts", ru: "Снежные заносы", bg: "Снежни навявания", uk: "Снігові замети", ro: "Zăpadă viscolită", tr: "Rüzgârla savrulan kar yığınları" },
    "STARKE SCHNEEVERWEHUNG": { en: "Heavy snow drifts", ru: "Сильные снежные заносы", bg: "Силни снежни навявания", uk: "Сильні снігові замети", ro: "Zăpadă puternic viscolită", tr: "Rüzgârla savrulan büyük kar yığınları" },
    "EXTREM STARKE SCHNEEVERWEHUNG": { en: "Extreme snow drifts", ru: "Чрезвычайно сильные снежные заносы", bg: "Изключително силни снежни навявания", uk: "Надзвичайно сильні снігові замети", ro: "Zăpadă extrem de puternic viscolită", tr: "Rüzgârla savrulan aşırı büyük kar yığınları" },
    "LEITERSEILSCHWINGUNGEN": { en: "Power-line oscillation", ru: "Раскачивание проводов линий электропередачи", bg: "Люлеене на електропроводи", uk: "Розгойдування проводів ліній електропередачі", ro: "Oscilații ale liniilor electrice", tr: "Elektrik hatlarında salınım" },
    "TEST-WARNUNG": { en: "Test warning", ru: "Тестовое предупреждение", bg: "Тестово предупреждение", uk: "Тестове попередження", ro: "Avertizare de test", tr: "Deneme uyarısı" },
    "TEST-UNWETTERWARNUNG": { en: "Test severe weather warning", ru: "Тестовое предупреждение о непогоде", bg: "Тестово предупреждение за опасно време", uk: "Тестове попередження про негоду", ro: "Avertizare de test de vreme severă", tr: "Şiddetli hava için deneme uyarısı" },
    "UV-INDEX": { en: "UV index", ru: "УФ-индекс", bg: "UV индекс", uk: "УФ-індекс", ro: "Indice UV", tr: "UV indeksi" },
    "STARKE HITZE": { en: "Strong heat", ru: "Сильная жара", bg: "Силни горещини", uk: "Сильна спека", ro: "Caniculă puternică", tr: "Şiddetli sıcak" },
    "EXTREME HITZE": { en: "Extreme heat", ru: "Экстремальная жара", bg: "Екстремни горещини", uk: "Екстремальна спека", ro: "Caniculă extremă", tr: "Aşırı sıcak" },
    "VORABINFORMATION SCHWERES GEWITTER": { en: "Advance information: severe thunderstorms", ru: "Предварительная информация: очень сильная гроза", bg: "Предварителна информация: много силна гръмотевична буря", uk: "Попередня інформація: дуже сильна гроза", ro: "Informare prealabilă: furtună foarte puternică cu descărcări electrice", tr: "Ön bilgi: şiddetli gök gürültülü fırtına" },
    "VORABINFORMATION ORKANBÖEN": { en: "Advance information: hurricane-force gusts", ru: "Предварительная информация: ураганные порывы ветра", bg: "Предварителна информация: ураганни пориви на вятъра", uk: "Попередня інформація: ураганні пориви вітру", ro: "Informare prealabilă: rafale cu intensitate de uragan", tr: "Ön bilgi: kasırga şiddetinde rüzgâr hamleleri" },
    "VORABINFORMATION HEFTIGER / ERGIEBIGER REGEN": { en: "Advance information: very heavy or persistent rain", ru: "Предварительная информация: очень сильный или затяжной дождь", bg: "Предварителна информация: много силен или продължителен дъжд", uk: "Попередня інформація: дуже сильний або затяжний дощ", ro: "Informare prealabilă: ploaie foarte puternică sau persistentă", tr: "Ön bilgi: çok şiddetli veya sürekli yağmur" },
    "VORABINFORMATION STARKER SCHNEEFALL / SCHNEEVERWEHUNG": { en: "Advance information: heavy snowfall or snow drifts", ru: "Предварительная информация: сильный снегопад или снежные заносы", bg: "Предварителна информация: силен снеговалеж или снежни навявания", uk: "Попередня інформація: сильний снігопад або снігові замети", ro: "Informare prealabilă: ninsoare puternică sau zăpadă viscolită", tr: "Ön bilgi: yoğun kar yağışı veya rüzgârla savrulan kar yığınları" },
    "VORABINFORMATION GLATTEIS": { en: "Advance information: black ice", ru: "Предварительная информация: гололёд", bg: "Предварителна информация: черен лед", uk: "Попередня інформація: ожеледь", ro: "Informare prealabilă: gheață transparentă pe carosabil", tr: "Ön bilgi: gizli buzlanma" },
    "VORABINFORMATION STARKES TAUWETTER": { en: "Advance information: strong thaw", ru: "Предварительная информация: сильная оттепель", bg: "Предварителна информация: силно топене на снега", uk: "Попередня інформація: сильна відлига", ro: "Informare prealabilă: dezgheț puternic", tr: "Ön bilgi: şiddetli kar erimesi" },
    "TEST-VORABINFORMATION UNWETTER": { en: "Test advance information of severe weather", ru: "Тестовая предварительная информация о непогоде", bg: "Тестова предварителна информация за опасно време", uk: "Тестова попередня інформація про негоду", ro: "Informare prealabilă de test privind vremea severă", tr: "Şiddetli hava için deneme ön bilgisi" },
  };
}

const foldEventWord = (word: string): string => word.toLocaleUpperCase("de-DE").replace(/\s*\/\s*/gu, " / ").replace(/\s+/gu, " ").trim();

/** "Frost (FROST)" in English, the name in the answer's language before the DWD's own word; the DWD's word alone in German and for a word the table does not hold. */
export function hazardLabel(language: Language, event: string | null | undefined): string | null {
  if (event === null || event === undefined || event.trim() === "") return null;
  const word = event.trim();
  if (language === "de") return word;
  const name = EVENT_NAMES()[foldEventWord(word)]?.[language];
  return name === undefined ? word : `${name} (${word})`;
}

function DRIVE() {
  return {
  de: {
    gusts: "Böen können Fahrzeuge versetzen; auf Brücken, in Waldstücken und beim Überholen von Lkw besonders vorsichtig fahren.",
    ice: "Mit Glätte und deutlich längeren Bremswegen rechnen; Winterausrüstung ist bei diesen Verhältnissen Pflicht (§ 2 Abs. 3a StVO).",
    rain: "Aquaplaning und überflutete Fahrbahnen sind möglich; Tempo deutlich zurücknehmen.",
    thunder: "Blitzschlag, Hagelschlag und plötzliche Sichtverluste sind möglich; eine sichere Unterstellmöglichkeit einplanen.",
    fog: "Bei Sicht unter 50 m durch Nebel, Schneefall oder Regen gilt höchstens 50 km/h (§ 3 Abs. 1 StVO); die Nebelschlussleuchte nur bei Nebel mit Sicht unter 50 m (§ 17 Abs. 3 StVO).",
    heat: "Lange Fahrten in der Mittagshitze meiden, ausreichend Wasser mitnehmen.",
    level4: "Bei dieser Stufe rät der DWD dringend von nicht notwendigen Fahrten ab.",
    level3: "Fahrten möglichst verschieben oder zusätzliche Zeit einplanen.",
    level0: "Vorabinformation des DWD: Unwetter ist wahrscheinlich, die eigentliche Warnung folgt. Vor der Abfahrt erneut prüfen.",
    generic: "Auf die amtlichen Hinweise achten und die Fahrweise den Verhältnissen anpassen.",
  },
  en: {
    gusts: "Gusts can push vehicles sideways; take particular care on bridges, in woodland and when overtaking lorries.",
    ice: "Expect ice and much longer braking distances; winter tyres are mandatory in these conditions (§ 2 (3a) StVO).",
    rain: "Aquaplaning and flooded carriageways are possible; reduce speed substantially.",
    thunder: "Lightning, hail and sudden loss of visibility are possible; plan a safe place to stop.",
    fog: "With visibility below 50 m in fog, snow or rain the limit is 50 km/h (§ 3 (1) StVO); the rear fog light only in fog with visibility below 50 m (§ 17 (3) StVO).",
    heat: "Avoid long drives in the midday heat and carry enough water.",
    level4: "At this level the DWD strongly advises against journeys that are not necessary.",
    level3: "Postpone the drive where possible, or allow extra time.",
    level0: "A DWD advance notice: severe weather is likely and the warning itself is still to come. Check again before setting off.",
    generic: "Follow the official advice and adapt your driving to the conditions.",
  }, ru: { gusts: "Порывы ветра могут сносить транспорт; будьте особенно осторожны на мостах, в лесных массивах и при обгоне грузовиков.", ice: "Ожидайте гололёд и значительно больший тормозной путь; при таких условиях зимнее оснащение обязательно (§ 2 Abs. 3a StVO).", rain: "Возможны аквапланирование и затопленные проезжие части; значительно снизьте скорость.", thunder: "Возможны удары молнии, град и внезапная потеря видимости; запланируйте безопасное укрытие.", fog: "При видимости менее 50 м из-за тумана, снегопада или дождя скорость не более 50 км/ч (§ 3 Abs. 1 StVO); задний противотуманный фонарь — только в тумане при видимости менее 50 м (§ 17 Abs. 3 StVO).", heat: "Избегайте долгих поездок в полуденную жару, возьмите с собой достаточно воды.", level4: "На этом уровне DWD настоятельно не рекомендует необязательные поездки.", level3: "По возможности отложите поездку или заложите дополнительное время.", level0: "Предварительная информация DWD: непогода вероятна, само предупреждение последует. Проверьте ещё раз перед выездом.", generic: "Следите за официальными указаниями и адаптируйте манеру вождения к условиям.", }, bg: { gusts: "Поривите могат да отместят превозните средства; карайте особено внимателно по мостове, в горски участъци и при изпреварване на камиони.", ice: "Очаквайте поледица и значително по-дълъг спирачен път; при такива условия зимното оборудване е задължително (§ 2 Abs. 3a StVO).", rain: "Възможни са аквапланинг и наводнени пътища; намалете значително скоростта.", thunder: "Възможни са мълнии, градушка и внезапна загуба на видимост; планирайте безопасно място за спиране.", fog: "При видимост под 50 м поради мъгла, снеговалеж или дъжд скоростта е най-много 50 км/ч (§ 3 Abs. 1 StVO); задният фар за мъгла — само при мъгла с видимост под 50 м (§ 17 Abs. 3 StVO).", heat: "Избягвайте дълги пътувания в обедната жега, вземете достатъчно вода.", level4: "При тази степен DWD настоятелно съветва да се откажете от ненужни пътувания.", level3: "Отложете пътуването, ако е възможно, или планирайте допълнително време.", level0: "Предварителна информация на DWD: вероятна е буря, самото предупреждение следва. Проверете отново преди тръгване.", generic: "Следете официалните указания и съобразете начина на шофиране с условията.", }, uk: { gusts: "Пориви вітру можуть зносити транспорт; будьте особливо обережні на мостах, у лісових масивах і під час обгону вантажівок.", ice: "Очікуйте ожеледицю та значно довший гальмівний шлях; за таких умов зимове оснащення обов'язкове (§ 2 Abs. 3a StVO).", rain: "Можливі аквапланування й затоплені проїжджі частини; значно знизьте швидкість.", thunder: "Можливі удари блискавки, град і раптова втрата видимості; заплануйте безпечне укриття.", fog: "За видимості менше 50 м через туман, снігопад або дощ швидкість не більше 50 км/год (§ 3 Abs. 1 StVO); задній протитуманний ліхтар — лише в тумані за видимості менше 50 м (§ 17 Abs. 3 StVO).", heat: "Уникайте довгих поїздок в обідню спеку, візьміть достатньо води.", level4: "На цьому рівні DWD наполегливо не радить необов'язкових поїздок.", level3: "За можливості відкладіть поїздку або закладіть додатковий час.", level0: "Попередня інформація DWD: негода ймовірна, саме попередження надійде пізніше. Перевірте ще раз перед виїздом.", generic: "Стежте за офіційними вказівками й пристосуйте манеру водіння до умов.", }, ro: { gusts: "Rafalele pot deplasa vehiculele lateral; fiți foarte atenți pe poduri, în zone împădurite și la depășirea camioanelor.", ice: "Așteptați-vă la polei și distanțe de frânare mult mai lungi; echipamentul de iarnă este obligatoriu în aceste condiții (§ 2 Abs. 3a StVO).", rain: "Sunt posibile acvaplanare și carosabil inundat; reduceți substanțial viteza.", thunder: "Sunt posibile fulgere, grindină și pierderi bruște de vizibilitate; planificați un loc sigur de oprire.", fog: "La vizibilitate sub 50 m din cauza ceții, ninsorii sau ploii limita este de 50 km/h (§ 3 Abs. 1 StVO); lampa de ceață spate doar pe ceață cu vizibilitate sub 50 m (§ 17 Abs. 3 StVO).", heat: "Evitați drumurile lungi în arșița amiezii și luați suficientă apă.", level4: "La acest nivel DWD recomandă insistent să renunțați la deplasările care nu sunt necesare.", level3: "Amânați drumul dacă e posibil sau planificați timp suplimentar.", level0: "Informare prealabilă DWD: vremea severă este probabilă, avertizarea propriu-zisă urmează. Verificați din nou înainte de plecare.", generic: "Urmați indicațiile oficiale și adaptați-vă stilul de condus la condiții.", }, tr: { gusts: "Rüzgâr hamleleri araçları yana itebilir; köprülerde, ormanlık kesimlerde ve kamyon sollarken özellikle dikkatli olun.", ice: "Buzlanma ve çok daha uzun fren mesafeleri bekleyin; bu koşullarda kış donanımı zorunludur (§ 2 Abs. 3a StVO).", rain: "Su kızağı ve su basmış yollar mümkündür; hızı belirgin şekilde düşürün.", thunder: "Yıldırım, dolu ve ani görüş kaybı mümkündür; güvenli bir mola yeri planlayın.", fog: "Sis, kar veya yağmur nedeniyle görüş 50 m'nin altındaysa azami hız 50 km/sa'tir (§ 3 Abs. 1 StVO); arka sis lambası yalnızca görüşün 50 m'nin altında olduğu siste (§ 17 Abs. 3 StVO).", heat: "Öğle sıcağında uzun yolculuklardan kaçının, yeterli su alın.", level4: "Bu seviyede DWD gerekli olmayan yolculuklardan kesinlikle kaçınılmasını tavsiye ediyor.", level3: "Mümkünse yolculuğu erteleyin veya ek süre planlayın.", level0: "DWD ön bilgilendirmesi: şiddetli hava olası, asıl uyarı ardından gelecek. Yola çıkmadan önce yeniden kontrol edin.", generic: "Resmî uyarıları takip edin ve sürüşünüzü koşullara uyarlayın.", },
} as const;
}
type DriveKey = keyof (ReturnType<typeof DRIVE>)["en"];

/**
 * Which driving sentences an event word and level call for, in today's order (dwd-text drivingKeys). A plain FROST
 * warning earns the winter-tyre line only with a slippery road-surface forecast near the point.
 */
export function drivingKeys(level: number, event: string | null | undefined, forecastSlippery = false): DriveKey[] {
  const e = (event ?? "").toUpperCase();
  const keys: DriveKey[] = [];
  if (/STURM|ORKAN|BÖEN|BOEEN/u.test(e)) keys.push("gusts");
  // A FROST warning (air temperature) earns the winter-tyre line only when a road-weather station near the point
  // forecasts a slippery class (today's gate).
  if (/SCHNEE|GLÄTTE|GLAETTE|EIS|GLATTEIS/u.test(e) || (forecastSlippery && /FROST/u.test(e))) keys.push("ice");
  if (/REGEN|NIEDERSCHLAG|HOCHWASSER/u.test(e)) keys.push("rain");
  if (/GEWITTER|HAGEL/u.test(e)) keys.push("thunder");
  if (/NEBEL|SICHT/u.test(e)) keys.push("fog");
  if (/HITZE|UV/u.test(e)) keys.push("heat");
  if (level >= 4) keys.push("level4");
  else if (level === 3) keys.push("level3");
  else if (level === 0) keys.push("level0");
  if (keys.length === 0) keys.push("generic");
  return keys;
}

export const drivingNote = (language: Language, level: number, event: string | null | undefined, forecastSlippery = false): string =>
  drivingKeys(level, event, forecastSlippery).map((k) => DRIVE()[language][k]).join(" ");

/** "until 2026-11-25 12:00 (since 16:00)"; a warning not yet in force "from … until …". */
export function windowText(language: Language, w: Pick<T.WeatherWarning, "validity" | "inForce">, now: Date, asOf?: string): string {
  const from = w.validity.from;
  // Today's windowLabel: when the answer's Stand is another Berlin day than now, every time of the window
  // carries its date, so a bare "12:00" is never read as the Stand's day.
  const dated = asOf !== undefined && !sameBerlinDay(new Date(asOf), now);
  const at = (iso: string): string => (dated ? datedTime(iso, language, now) : standTime(iso, language, now));
  const start = from === null ? null : at(from);
  const end = w.validity.until === null ? null : at(w.validity.until);
  const future = w.inForce === false || (from !== null && new Date(from).getTime() > now.getTime());
  if (start === null) return end === null ? (pick(language, { de: "Ende offen", en: "no end given", ru: `окончание не указано`, bg: `краят не е посочен`, uk: `закінчення не вказано`, ro: `fără sfârșit indicat`, tr: `bitiş belirtilmemiş` })) : pick(language, { de: `bis ${end}`, en: `until ${end}`, ru: `до ${end}`, bg: `до ${end}`, uk: `до ${end}`, ro: `până la ${end}`, tr: `${end} saatine kadar` });
  if (end === null) return pick(language, { de: (future ? `ab ${start}, Ende offen` : `seit ${start}, Ende offen`), en: future ? `from ${start}, no end given` : `since ${start}, no end given`, ru: (future ? `с ${start}, окончание не указано` : `с ${start}, окончание не указано`), bg: (future ? `от ${start}, краят не е посочен` : `от ${start}, краят не е посочен`), uk: (future ? `з ${start}, закінчення не вказано` : `з ${start}, закінчення не вказано`), ro: (future ? `de la ${start}, fără sfârșit indicat` : `din ${start}, fără sfârșit indicat`), tr: (future ? `${start} itibarıyla, bitiş belirtilmemiş` : `${start} saatinden beri, bitiş belirtilmemiş`) });
  return pick(language, { de: (future ? `von ${start} bis ${end}` : `bis ${end} (seit ${start})`), en: future ? `from ${start} until ${end}` : `until ${end} (since ${start})`, ru: (future ? `с ${start} до ${end}` : `до ${end} (с ${start})`), bg: (future ? `от ${start} до ${end}` : `до ${end} (от ${start})`), uk: (future ? `з ${start} до ${end}` : `до ${end} (з ${start})`), ro: (future ? `de la ${start} până la ${end}` : `până la ${end} (din ${start})`), tr: (future ? `${start} – ${end}` : `${end} saatine kadar (${start} saatinden beri)`) });
}

function areaText(language: Language, a: T.WeatherWarning["area"]): string {
  const name = ownName(a ?? {}) ?? (pick(language, { de: "Warnzelle", en: "warn cell", ru: `ячейка предупреждений`, bg: `клетка за предупреждения`, uk: `комірка попереджень`, ro: `celulă de avertizare`, tr: `uyarı hücresi` }));
  const cell = a?.cellId ?? null;
  return cell === null ? name : pick(language, { de: `${name} (Warnzelle ${cell})`, en: `${name} (warn cell ${cell})`, ru: `${name} (ячейка предупреждений ${cell})`, bg: `${name} (клетка за предупреждения ${cell})`, uk: `${name} (комірка попереджень ${cell})`, ro: `${name} (celula de avertizare ${cell})`, tr: `${name} (uyarı hücresi ${cell})` });
}

/** How a list is rendered: the DWD's own words (verbatim), our words only (summary), or the block before the API gave the text (legacy). */
export type WarningMode = "verbatim" | "summary" | "legacy";

/** Today's VERBATIM_BUDGET_CHARS: the official text of the whole list must fit, or the list is a summary. */
export const VERBATIM_BUDGET_CHARS = 6_500;

const quoted = (x: string | null | undefined): string[] => (x === null || x === undefined || x === "" ? [] : [`   „${x}“`]);

/** The DWD's own English text is used when the API says it is the DWD's as published (english.unaltered) and it says anything. */
export const hasEnglish = (w: T.WeatherWarning): boolean =>
  w.english !== null && w.english !== undefined && w.english.unaltered === true && [w.english.headline, w.english.description, w.english.instruction].some((x) => x !== null && x !== "");

/** The DWD's CAP fields, as published, under our label (today's capLine). */
function capLine(language: Language, w: T.WeatherWarning): string | null {
  const parts: string[] = [];
  if (w.urgency) parts.push(`urgency=${w.urgency}`);
  if (w.certainty) parts.push(`certainty=${w.certainty}`);
  return parts.length === 0 ? null : `   ${pick(language, { de: "CAP-Angaben des DWD", en: "The DWD's own CAP fields", ru: `Собственные поля CAP DWD`, bg: `Полетата CAP на DWD`, uk: `Власні поля CAP DWD`, ro: `Câmpurile CAP ale DWD`, tr: `DWD'nin kendi CAP alanları` })}: ${parts.join(", ")}`;
}

/** The official words: the German original, the DWD's English, or the German original under an English label. */
function officialLines(language: Language, w: T.WeatherWarning): string[] {
  if (language === "en" && hasEnglish(w)) {
    return ["   Official DWD wording in English (the DWD's own text), reproduced unaltered:", ...quoted(w.english?.headline), ...quoted(w.english?.description), ...quoted(w.english?.instruction)];
  }
  const label = pick(language, { de: "Amtlicher Wortlaut des DWD, unverändert:", en: "Official text of the DWD (German original, binding), reproduced unaltered:", ru: `Официальный текст DWD (немецкий оригинал, имеет обязательную силу), воспроизведён без изменений:`, bg: `Официалният текст на DWD (немски оригинал, задължителен), възпроизведен без промени:`, uk: `Офіційний текст DWD (німецький оригінал, має обов'язкову силу), відтворено без змін:`, ro: `Textul oficial al DWD (original german, obligatoriu), reprodus nemodificat:`, tr: `DWD'nin resmî metni (Almanca özgün metin, bağlayıcı), değiştirilmeden aktarılmıştır:` });
  return [`   ${label}`, ...quoted(w.headline), ...quoted(w.description), ...quoted(w.instruction)];
}

/** Whether the API gave the official text (its next release): the description key is there, null or not. */
export const carriesText = (ws: readonly T.WeatherWarning[]): boolean => ws.length > 0 && ws.every((w) => w.description !== undefined);

/** One warning, numbered, as today's block: head, area, window, the CAP fields, the official words (verbatim), the drive. */
export function warningBlock(language: Language, w: T.WeatherWarning, index: number, now: Date, mode: WarningMode = "legacy", forecastSlippery = false, asOf?: string): string {
  const hazard = hazardLabel(language, w.event);
  const lines = [
    `${index}. ${levelLabel(language, w.level)}${hazard === null ? "" : ` — ${hazard}`}`,
    `   ${pick(language, { de: "Gebiet", en: "Area", ru: `Территория`, bg: `Район`, uk: `Територія`, ro: `Zona`, tr: `Bölge` })}: ${areaText(language, w.area)}`,
    `   ${pick(language, { de: "Gültig", en: "Valid", ru: `Действует`, bg: `Валидно`, uk: `Діє`, ro: `Valabil`, tr: `Geçerli` })}: ${windowText(language, w, now, asOf)}`,
  ];
  // Today's derivedLevelNote: a level mapped from the DWD's CAP severity word is said to be our mapping.
  if (w.levelSource === "derived_from_severity") {
    lines.push(pick(language, { de: "   Diese Stufe hat der DWD nicht als Zahl veröffentlicht; sie stammt aus seinem eigenen Severity-Wort (CAP-Zuordnung, unsere Ableitung).", en: "   The DWD did not publish this level as a number; it comes from its own CAP severity word (our mapping).", ru: ` Этот уровень DWD не опубликовал числом; он взят из его собственного слова серьёзности (сопоставление CAP, наш вывод).`, bg: ` DWD не е публикувал тази степен като число; тя идва от собствената му дума за сериозност (съпоставка CAP, наш извод).`, uk: ` Цей рівень DWD не опублікував числом; його взято з власного слова серйозності (зіставлення CAP, наш висновок).`, ro: ` DWD nu a publicat acest nivel ca număr; provine din propriul său cuvânt de gravitate CAP (corespondența noastră).`, tr: ` DWD bu seviyeyi sayı olarak yayımlamadı; kendi CAP şiddet sözcüğünden gelir (bizim eşlememiz).` }));
  }
  if (mode === "legacy") {
    if (w.headline.trim() !== "") lines.push(`   „${w.headline}“`);
  } else {
    const cap = capLine(language, w);
    if (cap !== null) lines.push(cap);
    if (mode === "verbatim") lines.push(...officialLines(language, w));
  }
  lines.push(`   ${pick(language, { de: "Für die Fahrt", en: "For the drive", ru: `Для поездки`, bg: `За пътуването`, uk: `Для поїздки`, ro: `Pentru drum`, tr: `Yolculuk için` })}: ${drivingNote(language, w.level, w.event, forecastSlippery)}`);
  return ofIssuer(lines, w.issuer).join("\n");
}

/** Our lines name the DWD, whose warnings they were written for; another issuer's warning is said to be that issuer's. A quoted line stays as published. */
function ofIssuer(lines: readonly string[], issuer: string | undefined): readonly string[] {
  if (issuer === undefined || issuer.trim() === "" || /wetterdienst|dwd/iu.test(issuer)) return lines;
  return lines.map((l) => (l.startsWith("   „") ? l : l.replace(/DWD/gu, () => issuer.trim())));
}

/** Today's sentence a summary carries in place of the quotation. */
export function summaryNotice(language: Language, given: string): string {
  const where = "https://www.dwd.de/warnungen";
  // The reason in the answer's language for the five further languages (German and English say it as before).
  const reasons: Readonly<Record<string, Readonly<Record<"ru" | "bg" | "uk" | "ro" | "tr", string>>>> = {
    "the stored wording no longer matches the text as published": { ru: "сохранённая формулировка больше не совпадает с опубликованным текстом", bg: "съхраненият текст вече не съвпада с публикувания", uk: "збережене формулювання більше не збігається з опублікованим текстом", ro: "formularea stocată nu mai corespunde textului publicat", tr: "saklanan metin artık yayımlanan metinle eşleşmiyor" },
    "the official wording does not fit in one answer": { ru: "официальная формулировка не помещается в один ответ", bg: "официалният текст не се побира в един отговор", uk: "офіційне формулювання не вміщується в одну відповідь", ro: "formularea oficială nu încape într-un singur răspuns", tr: "resmî metin tek bir yanıta sığmıyor" },
  };
  const reason = language === "de" || language === "en" ? given : reasons[given]?.[language] ?? given;
  return pick(language, { de: `Der amtliche Wortlaut wird hier nicht wiedergegeben (${reason}). Eine veränderte amtliche Warnung darf den Quellenvermerk des DWD nicht tragen — die Warnungen im Wortlaut stehen unter ${where}.`, en: `The official wording is not reproduced here (${reason}). An altered official warning may not carry the DWD source note — the warnings in full are at ${where}.`, ru: `Официальная формулировка здесь не воспроизводится (${reason}). Изменённое официальное предупреждение не может нести ссылку на источник DWD — полные тексты предупреждений находятся на ${where}.`, bg: `Официалният текст не се възпроизвежда тук (${reason}). Променено официално предупреждение не може да носи бележката за източник на DWD — пълните текстове на предупрежденията са на ${where}.`, uk: `Офіційне формулювання тут не відтворюється (${reason}). Змінене офіційне попередження не може мати посилання на джерело DWD — повні тексти попереджень розміщено на ${where}.`, ro: `Formularea oficială nu este reprodusă aici (${reason}). O avertizare oficială modificată nu poate purta mențiunea de sursă DWD — avertizările complete sunt la ${where}.`, tr: `Resmî metin burada aktarılmıyor (${reason}). Değiştirilmiş bir resmî uyarı DWD kaynak notunu taşıyamaz — uyarıların tam metinleri ${where} adresindedir.` });
}

/** The list in one mode for the whole answer (one credit line): verbatim when the API gave the text and it fits. */
export function warningsList(language: Language, shown: readonly T.WeatherWarning[], now: Date, o: { budgetChars?: number; forecastSlippery?: boolean; asOf?: string } = {}): { mode: WarningMode; text: string; notice: string | null } {
  const render = (mode: WarningMode): string => shown.map((w, i) => warningBlock(language, w, i + 1, now, mode, o.forecastSlippery ?? false, o.asOf)).join("\n\n");
  if (!carriesText(shown)) return { mode: "legacy", text: render("legacy"), notice: null };
  // Today's gate: a warning is quoted only in the DWD's English (en, english.unaltered) or its German as published
  // (unaltered); one that is neither makes the whole list a summary, said with today's reason.
  const altered = shown.filter((w) => !(language === "en" && hasEnglish(w)) && w.unaltered !== true);
  if (altered.length > 0) return { mode: "summary", text: render("summary"), notice: summaryNotice(language, "the stored wording no longer matches the text as published") };
  const text = render("verbatim");
  if (text.length <= (o.budgetChars ?? VERBATIM_BUDGET_CHARS)) return { mode: "verbatim", text, notice: null };
  return { mode: "summary", text: render("summary"), notice: summaryNotice(language, "the official wording does not fit in one answer") };
}
