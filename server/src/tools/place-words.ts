/**
 * What today's server says when a tool is given no place, or a place it cannot find: per tool and
 * language, verbatim (captured from its answers in the MCP parity run, #120 A1, 3.3), with the error
 * code its `_meta` carries. A tool listed with ignorePlace takes no `place` (its own argument is
 * another), so a place given to it is answered as no place at all.
 */
import type { Language } from "../presentation.js";

/** The § 23 notice in its German original: legal text, said verbatim in every language that is not English. */
const SPEED_NOTICE_DE = `Hinweis zur Nutzung (§ 23 Abs. 1c StVO): Wer ein Fahrzeug führt, darf während der Fahrt kein technisches Gerät und keine App-Funktion betreiben oder nutzen, die Verkehrsüberwachungsmaßnahmen anzeigt oder stört. Das gilt auch für das Smartphone eines Beifahrers, wenn der Fahrer davon profitiert (OLG Karlsruhe). Verstöße kosten 75 € und einen Punkt in Flensburg. Diese Angaben sind nur zur Planung vor Fahrtantritt oder während eines Halts bestimmt. Die Standorte stammen aus amtlichen und offenen Quellen und können unvollständig oder veraltet sein; mobile Kontrollen sind jederzeit und überall möglich. Halten Sie sich immer an die geltende Höchstgeschwindigkeit. Keine Rechtsberatung.`;

export type PlaceWords = {
  readonly missing: Readonly<Record<Language, string>>;
  readonly unknown?: Readonly<Record<Language, (q: string) => string>>;
  readonly ignorePlace?: true;
};

/** get_driving_rules's words. */
function getDrivingRulesWords(): PlaceWords {
  return {
    // A place is optional here: only a place given and not found is answered.
    missing: { de: "Bitte einen Ort (place) oder Koordinaten (lat und lon) angeben.", en: "Please give a place (place) or coordinates (lat and lon).", ru: `Укажите место (place) или координаты (lat и lon).`, bg: `Моля, посочете място (place) или координати (lat и lon).`, uk: `Вкажіть місце (place) або координати (lat і lon).`, ro: `Vă rugăm să indicați un loc (place) sau coordonate (lat și lon).`, tr: `Lütfen bir yer (place) veya koordinat (lat ve lon) verin.` },
    unknown: {
      de: (q) => `„${q}“ habe ich als Ort nicht gefunden.`,
      en: (q) => `I could not find "${q}" as a place.`, ru: (q) => `«${q}» как место я не нашёл.`, bg: (q) => `Не намерих „${q}“ като място.`, uk: (q) => `«${q}» як місце я не знайшов.`, ro: (q) => `Nu am găsit „${q}” ca loc.`, tr: (q) => `"${q}" yer olarak bulunamadı.`,
    },
  };
}

/** check_autobahn_traffic's words. */
function checkAutobahnTrafficWords(): PlaceWords {
  return {
    missing: {
      de: "Bitte roads (Autobahnnummern, z. B. [\"A9\"]) oder land (ein Bundesland, z. B. \"bayern\") angeben. Hat die Person nichts davon genannt, bitte fragen, welche Autobahn oder welches Bundesland; für den Verkehr in einer Stadt check_road_status. Zum Beispiel {\"roads\": [\"A9\"]} oder {\"land\": \"bayern\"}.",
      en: "Give roads (motorway numbers, e.g. [\"A9\"]) or land (one Bundesland, e.g. \"bayern\"). If the person named neither, ask which motorway or which Land; for a town's own traffic use check_road_status. For example {\"roads\": [\"A9\"]} or {\"land\": \"bayern\"}.", ru: `Укажите roads (номера автомагистралей, напр. [\"A9\"]) или land (одну федеральную землю, напр. \"bayern\"). Если человек не назвал ни того, ни другого, спросите, какая автомагистраль или какая земля; для движения в городе — check_road_status. Например {\"roads\": [\"A9\"]} или {\"land\": \"bayern\"}.`, bg: `Посочете roads (номера на магистрали, напр. [\"A9\"]) или land (една федерална провинция, напр. \"bayern\"). Ако човекът не е посочил нищо от това, попитайте коя магистрала или коя провинция; за движението в град — check_road_status. Например {\"roads\": [\"A9\"]} или {\"land\": \"bayern\"}.`, uk: `Вкажіть roads (номери автомагістралей, напр. [\"A9\"]) або land (одну федеральну землю, напр. \"bayern\"). Якщо людина не назвала ні того, ні іншого, запитайте, яка автомагістраль або яка земля; для руху в місті — check_road_status. Наприклад {\"roads\": [\"A9\"]} або {\"land\": \"bayern\"}.`, ro: `Indicați roads (numere de autostradă, de ex. [\"A9\"]) sau land (un land, de ex. \"bayern\"). Dacă persoana nu a numit niciuna, întrebați ce autostradă sau ce land; pentru traficul dintr-un oraș folosiți check_road_status. De exemplu {\"roads\": [\"A9\"]} sau {\"land\": \"bayern\"}.`, tr: `roads (otoyol numaraları, örn. [\"A9\"]) veya land (bir eyalet, örn. \"bayern\") verin. Kişi ikisini de söylemediyse hangi otoyol veya hangi eyalet olduğunu sorun; bir şehrin kendi trafiği için check_road_status. Örneğin {\"roads\": [\"A9\"]} veya {\"land\": \"bayern\"}.`,
    },
    ignorePlace: true,
  };
}

/** check_road_status's words. */
function checkRoadStatusWords(): PlaceWords {
  return {
    missing: {
      de: "Bitte road (\"A8\"), place (\"Kassel\") oder lat+lon angeben. Hat die Person nichts davon genannt, bitte fragen, welche Straße oder wo: eine Stadt, eine Postleitzahl oder ihren Standort. Zum Beispiel {\"place\": \"Kassel\"} oder {\"road\": \"A8\"}.",
      en: "Give a road (\"A8\"), a place (\"Kassel\"), or lat+lon. If the person named none, ask which road, or where: a town, a postcode or their position. For example {\"place\": \"Kassel\"} or {\"road\": \"A8\"}.", ru: `Укажите road (\"A8\"), place (\"Kassel\") или lat+lon. Если человек ничего из этого не назвал, спросите, какая дорога или где: город, почтовый индекс или его местоположение. Например {\"place\": \"Kassel\"} или {\"road\": \"A8\"}.`, bg: `Посочете road (\"A8\"), place (\"Kassel\") или lat+lon. Ако човекът не е посочил нищо от това, попитайте кой път или къде: град, пощенски код или местоположението му. Например {\"place\": \"Kassel\"} или {\"road\": \"A8\"}.`, uk: `Вкажіть road (\"A8\"), place (\"Kassel\") або lat+lon. Якщо людина нічого з цього не назвала, запитайте, яка дорога або де: місто, поштовий індекс або її місцезнаходження. Наприклад {\"place\": \"Kassel\"} або {\"road\": \"A8\"}.`, ro: `Indicați un drum (\"A8\"), un loc (\"Kassel\") sau lat+lon. Dacă persoana nu a numit nimic, întrebați ce drum sau unde: un oraș, un cod poștal sau poziția ei. De exemplu {\"place\": \"Kassel\"} sau {\"road\": \"A8\"}.`, tr: `road (\"A8\"), place (\"Kassel\") veya lat+lon verin. Kişi hiçbirini söylemediyse hangi yol ya da nerede olduğunu sorun: bir şehir, posta kodu veya konumu. Örneğin {\"place\": \"Kassel\"} veya {\"road\": \"A8\"}.`,
    },
    unknown: {
      de: (q) => `"${q}" kenne ich nicht. Bitte eine Stadt, einen Kreis — oder die Straße selbst (z. B. "A8") nennen.`,
      en: (q) => `I do not know "${q}". Name a town, a district — or the road itself (e.g. "A8").`, ru: (q) => `«${q}» мне не известно. Назовите город, район — или саму дорогу (напр. \"A8\").`, bg: (q) => `Не познавам „${q}“. Посочете град, окръг — или самия път (напр. \"A8\").`, uk: (q) => `«${q}» мені не відоме. Назвіть місто, район — або саму дорогу (напр. \"A8\").`, ro: (q) => `Nu cunosc „${q}”. Numiți un oraș, un district — sau drumul însuși (de ex. \"A8\").`, tr: (q) => `"${q}" bilmiyorum. Bir şehir, bir ilçe — ya da yolun kendisini (örn. \"A8\") söyleyin.`,
    },
  };
}

/** check_transit_disruption's words. */
function checkTransitDisruptionWords(): PlaceWords {
  return {
    missing: {
      de: "Kein Ort angegeben. Bitte die Person fragen, wo: eine Stadt, eine Postleitzahl oder ihren Standort. Dann die Stadt (oder Postleitzahl und Stadt, \"36037 Fulda\") als region übergeben oder den Standort als lat+lon — zum Beispiel {\"region\": \"Fulda\"} oder {\"lat\": 50.55, \"lon\": 9.68}.",
      en: "No place given. Ask the person where: a town, a postcode or their position. Then pass the town (or postcode and town, \"36037 Fulda\") as region, or their position as lat+lon — for example {\"region\": \"Fulda\"} or {\"lat\": 50.55, \"lon\": 9.68}.", ru: `Место не указано. Спросите человека, где: город, почтовый индекс или его местоположение. Затем передайте город (или индекс и город, \"36037 Fulda\") как region или местоположение как lat+lon — например {\"region\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, bg: `Не е посочено място. Попитайте човека къде: град, пощенски код или местоположението му. След това подайте града (или пощенски код и град, \"36037 Fulda\") като region или местоположението като lat+lon — например {\"region\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, uk: `Місце не вказано. Запитайте людину, де: місто, поштовий індекс або її місцезнаходження. Потім передайте місто (або індекс і місто, \"36037 Fulda\") як region або місцезнаходження як lat+lon — наприклад {\"region\": \"Fulda\"} або {\"lat\": 50.55, \"lon\": 9.68}.`, ro: `Niciun loc indicat. Întrebați persoana unde: un oraș, un cod poștal sau poziția ei. Apoi transmiteți orașul (sau codul poștal și orașul, \"36037 Fulda\") ca region sau poziția ca lat+lon — de exemplu {\"region\": \"Fulda\"} sau {\"lat\": 50.55, \"lon\": 9.68}.`, tr: `Yer verilmedi. Kişiye nerede olduğunu sorun: bir şehir, posta kodu veya konumu. Ardından şehri (veya posta kodu ve şehri, \"36037 Fulda\") region olarak ya da konumu lat+lon olarak verin — örneğin {\"region\": \"Fulda\"} veya {\"lat\": 50.55, \"lon\": 9.68}.`,
    },
    ignorePlace: true,
  };
}

/** check_weather_warnings's words. */
function checkWeatherWarningsWords(): PlaceWords {
  return {
    missing: {
      de: "Kein Ort angegeben. Bitte die Person fragen, wo: eine Stadt, eine Postleitzahl oder ihren Standort. Dann die Stadt (oder Postleitzahl und Stadt, \"36037 Fulda\") als place übergeben oder den Standort als lat+lon — zum Beispiel {\"place\": \"Fulda\"} oder {\"lat\": 50.55, \"lon\": 9.68}.",
      en: "No place given. Ask the person where: a town, a postcode or their position. Then pass the town (or postcode and town, \"36037 Fulda\") as place, or their position as lat+lon — for example {\"place\": \"Fulda\"} or {\"lat\": 50.55, \"lon\": 9.68}.", ru: `Место не указано. Спросите человека, где: город, почтовый индекс или его местоположение. Затем передайте город (или индекс и город, \"36037 Fulda\") как place или местоположение как lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, bg: `Не е посочено място. Попитайте човека къде: град, пощенски код или местоположението му. След това подайте града (или пощенски код и град, \"36037 Fulda\") като place или местоположението като lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, uk: `Місце не вказано. Запитайте людину, де: місто, поштовий індекс або її місцезнаходження. Потім передайте місто (або індекс і місто, \"36037 Fulda\") як place або місцезнаходження як lat+lon — наприклад {\"place\": \"Fulda\"} або {\"lat\": 50.55, \"lon\": 9.68}.`, ro: `Niciun loc indicat. Întrebați persoana unde: un oraș, un cod poștal sau poziția ei. Apoi transmiteți orașul (sau codul poștal și orașul, \"36037 Fulda\") ca place sau poziția ca lat+lon — de exemplu {\"place\": \"Fulda\"} sau {\"lat\": 50.55, \"lon\": 9.68}.`, tr: `Yer verilmedi. Kişiye nerede olduğunu sorun: bir şehir, posta kodu veya konumu. Ardından şehri (veya posta kodu ve şehri, \"36037 Fulda\") place olarak ya da konumu lat+lon olarak verin — örneğin {\"place\": \"Fulda\"} veya {\"lat\": 50.55, \"lon\": 9.68}.`,
    },
    unknown: {
      de: (q) => `"${q}" kenne ich nicht. Bitte eine Stadt, einen Kreis oder eine Haltestelle nennen — oder lat/lon angeben.`,
      en: (q) => `I do not know "${q}". Name a town, a district or a stop — or pass lat/lon.`, ru: (q) => `«${q}» мне не известно. Назовите город, район или остановку — или укажите lat/lon.`, bg: (q) => `Не познавам „${q}“. Посочете град, окръг или спирка — или подайте lat/lon.`, uk: (q) => `«${q}» мені не відоме. Назвіть місто, район або зупинку — або вкажіть lat/lon.`, ro: (q) => `Nu cunosc „${q}”. Numiți un oraș, un district sau o stație — ori transmiteți lat/lon.`, tr: (q) => `"${q}" bilmiyorum. Bir şehir, ilçe veya durak söyleyin — ya da lat/lon verin.`,
    },
  };
}

/** find_charging_station's words. */
function findChargingStationWords(): PlaceWords {
  return {
    missing: {
      de: "Kein Ort angegeben. Bitte die Person fragen, wo: eine Stadt, eine Postleitzahl oder ihren Standort. Dann die Stadt (oder Postleitzahl und Stadt, \"36037 Fulda\") als place übergeben oder den Standort als lat+lon — zum Beispiel {\"place\": \"Fulda\"} oder {\"lat\": 50.55, \"lon\": 9.68}.",
      en: "No place given. Ask the person where: a town, a postcode or their position. Then pass the town (or postcode and town, \"36037 Fulda\") as place, or their position as lat+lon — for example {\"place\": \"Fulda\"} or {\"lat\": 50.55, \"lon\": 9.68}.", ru: `Место не указано. Спросите человека, где: город, почтовый индекс или его местоположение. Затем передайте город (или индекс и город, \"36037 Fulda\") как place или местоположение как lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, bg: `Не е посочено място. Попитайте човека къде: град, пощенски код или местоположението му. След това подайте града (или пощенски код и град, \"36037 Fulda\") като place или местоположението като lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, uk: `Місце не вказано. Запитайте людину, де: місто, поштовий індекс або її місцезнаходження. Потім передайте місто (або індекс і місто, \"36037 Fulda\") як place або місцезнаходження як lat+lon — наприклад {\"place\": \"Fulda\"} або {\"lat\": 50.55, \"lon\": 9.68}.`, ro: `Niciun loc indicat. Întrebați persoana unde: un oraș, un cod poștal sau poziția ei. Apoi transmiteți orașul (sau codul poștal și orașul, \"36037 Fulda\") ca place sau poziția ca lat+lon — de exemplu {\"place\": \"Fulda\"} sau {\"lat\": 50.55, \"lon\": 9.68}.`, tr: `Yer verilmedi. Kişiye nerede olduğunu sorun: bir şehir, posta kodu veya konumu. Ardından şehri (veya posta kodu ve şehri, \"36037 Fulda\") place olarak ya da konumu lat+lon olarak verin — örneğin {\"place\": \"Fulda\"} veya {\"lat\": 50.55, \"lon\": 9.68}.`,
    },
    unknown: {
      de: (q) => `"${q}" kenne ich nicht. Bitte eine Stadt, einen Kreis oder eine Haltestelle nennen — oder lat/lon angeben.`,
      en: (q) => `I do not know "${q}". Name a town, a district or a stop — or pass lat/lon.`, ru: (q) => `«${q}» мне не известно. Назовите город, район или остановку — или укажите lat/lon.`, bg: (q) => `Не познавам „${q}“. Посочете град, окръг или спирка — или подайте lat/lon.`, uk: (q) => `«${q}» мені не відоме. Назвіть місто, район або зупинку — або вкажіть lat/lon.`, ro: (q) => `Nu cunosc „${q}”. Numiți un oraș, un district sau o stație — ori transmiteți lat/lon.`, tr: (q) => `"${q}" bilmiyorum. Bir şehir, ilçe veya durak söyleyin — ya da lat/lon verin.`,
    },
  };
}

/** find_cheapest_fuel's words. */
function findCheapestFuelWords(): PlaceWords {
  return {
    missing: {
      de: "Kein Ort angegeben. Bitte die Person fragen, wo: eine Stadt, eine Postleitzahl oder ihren Standort. Dann die Stadt (oder Postleitzahl und Stadt, \"36037 Fulda\") als place übergeben oder den Standort als lat+lon — zum Beispiel {\"place\": \"Fulda\"} oder {\"lat\": 50.55, \"lon\": 9.68}.",
      en: "No place given. Ask the person where: a town, a postcode or their position. Then pass the town (or postcode and town, \"36037 Fulda\") as place, or their position as lat+lon — for example {\"place\": \"Fulda\"} or {\"lat\": 50.55, \"lon\": 9.68}.", ru: `Место не указано. Спросите человека, где: город, почтовый индекс или его местоположение. Затем передайте город (или индекс и город, \"36037 Fulda\") как place или местоположение как lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, bg: `Не е посочено място. Попитайте човека къде: град, пощенски код или местоположението му. След това подайте града (или пощенски код и град, \"36037 Fulda\") като place или местоположението като lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, uk: `Місце не вказано. Запитайте людину, де: місто, поштовий індекс або її місцезнаходження. Потім передайте місто (або індекс і місто, \"36037 Fulda\") як place або місцезнаходження як lat+lon — наприклад {\"place\": \"Fulda\"} або {\"lat\": 50.55, \"lon\": 9.68}.`, ro: `Niciun loc indicat. Întrebați persoana unde: un oraș, un cod poștal sau poziția ei. Apoi transmiteți orașul (sau codul poștal și orașul, \"36037 Fulda\") ca place sau poziția ca lat+lon — de exemplu {\"place\": \"Fulda\"} sau {\"lat\": 50.55, \"lon\": 9.68}.`, tr: `Yer verilmedi. Kişiye nerede olduğunu sorun: bir şehir, posta kodu veya konumu. Ardından şehri (veya posta kodu ve şehri, \"36037 Fulda\") place olarak ya da konumu lat+lon olarak verin — örneğin {\"place\": \"Fulda\"} veya {\"lat\": 50.55, \"lon\": 9.68}.`,
    },
    unknown: {
      de: (q) => `"${q}" kenne ich nicht. Bitte eine Stadt, einen Kreis oder eine Haltestelle nennen — oder lat/lon angeben.`,
      en: (q) => `I do not know "${q}". Name a town, a district or a stop — or pass lat/lon.`, ru: (q) => `«${q}» мне не известно. Назовите город, район или остановку — или укажите lat/lon.`, bg: (q) => `Не познавам „${q}“. Посочете град, окръг или спирка — или подайте lat/lon.`, uk: (q) => `«${q}» мені не відоме. Назвіть місто, район або зупинку — або вкажіть lat/lon.`, ro: (q) => `Nu cunosc „${q}”. Numiți un oraș, un district sau o stație — ori transmiteți lat/lon.`, tr: (q) => `"${q}" bilmiyorum. Bir şehir, ilçe veya durak söyleyin — ya da lat/lon verin.`,
    },
  };
}

/** find_fuel_station's words. */
function findFuelStationWords(): PlaceWords {
  return {
    missing: {
      de: "Kein Ort angegeben. Bitte die Person fragen, wo: eine Stadt, eine Postleitzahl oder ihren Standort. Dann die Stadt (oder Postleitzahl und Stadt, \"36037 Fulda\") als place übergeben oder den Standort als lat+lon — zum Beispiel {\"place\": \"Fulda\"} oder {\"lat\": 50.55, \"lon\": 9.68}.",
      en: "No place given. Ask the person where: a town, a postcode or their position. Then pass the town (or postcode and town, \"36037 Fulda\") as place, or their position as lat+lon — for example {\"place\": \"Fulda\"} or {\"lat\": 50.55, \"lon\": 9.68}.", ru: `Место не указано. Спросите человека, где: город, почтовый индекс или его местоположение. Затем передайте город (или индекс и город, \"36037 Fulda\") как place или местоположение как lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, bg: `Не е посочено място. Попитайте човека къде: град, пощенски код или местоположението му. След това подайте града (или пощенски код и град, \"36037 Fulda\") като place или местоположението като lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, uk: `Місце не вказано. Запитайте людину, де: місто, поштовий індекс або її місцезнаходження. Потім передайте місто (або індекс і місто, \"36037 Fulda\") як place або місцезнаходження як lat+lon — наприклад {\"place\": \"Fulda\"} або {\"lat\": 50.55, \"lon\": 9.68}.`, ro: `Niciun loc indicat. Întrebați persoana unde: un oraș, un cod poștal sau poziția ei. Apoi transmiteți orașul (sau codul poștal și orașul, \"36037 Fulda\") ca place sau poziția ca lat+lon — de exemplu {\"place\": \"Fulda\"} sau {\"lat\": 50.55, \"lon\": 9.68}.`, tr: `Yer verilmedi. Kişiye nerede olduğunu sorun: bir şehir, posta kodu veya konumu. Ardından şehri (veya posta kodu ve şehri, \"36037 Fulda\") place olarak ya da konumu lat+lon olarak verin — örneğin {\"place\": \"Fulda\"} veya {\"lat\": 50.55, \"lon\": 9.68}.`,
    },
    unknown: {
      de: (q) => `"${q}" kenne ich nicht. Bitte eine Stadt, einen Kreis oder eine Haltestelle nennen — oder lat/lon angeben.`,
      en: (q) => `I do not know "${q}". Name a town, a district or a stop — or pass lat/lon.`, ru: (q) => `«${q}» мне не известно. Назовите город, район или остановку — или укажите lat/lon.`, bg: (q) => `Не познавам „${q}“. Посочете град, окръг или спирка — или подайте lat/lon.`, uk: (q) => `«${q}» мені не відоме. Назвіть місто, район або зупинку — або вкажіть lat/lon.`, ro: (q) => `Nu cunosc „${q}”. Numiți un oraș, un district sau o stație — ori transmiteți lat/lon.`, tr: (q) => `"${q}" bilmiyorum. Bir şehir, ilçe veya durak söyleyin — ya da lat/lon verin.`,
    },
  };
}

/** find_hydrogen_station's words. */
function findHydrogenStationWords(): PlaceWords {
  return {
    missing: {
      de: "Kein Ort angegeben. Bitte die Person fragen, wo: eine Stadt, eine Postleitzahl oder ihren Standort. Dann die Stadt (oder Postleitzahl und Stadt, \"36037 Fulda\") als place übergeben oder den Standort als lat+lon — zum Beispiel {\"place\": \"Fulda\"} oder {\"lat\": 50.55, \"lon\": 9.68}.",
      en: "No place given. Ask the person where: a town, a postcode or their position. Then pass the town (or postcode and town, \"36037 Fulda\") as place, or their position as lat+lon — for example {\"place\": \"Fulda\"} or {\"lat\": 50.55, \"lon\": 9.68}.", ru: `Место не указано. Спросите человека, где: город, почтовый индекс или его местоположение. Затем передайте город (или индекс и город, \"36037 Fulda\") как place или местоположение как lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, bg: `Не е посочено място. Попитайте човека къде: град, пощенски код или местоположението му. След това подайте града (или пощенски код и град, \"36037 Fulda\") като place или местоположението като lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, uk: `Місце не вказано. Запитайте людину, де: місто, поштовий індекс або її місцезнаходження. Потім передайте місто (або індекс і місто, \"36037 Fulda\") як place або місцезнаходження як lat+lon — наприклад {\"place\": \"Fulda\"} або {\"lat\": 50.55, \"lon\": 9.68}.`, ro: `Niciun loc indicat. Întrebați persoana unde: un oraș, un cod poștal sau poziția ei. Apoi transmiteți orașul (sau codul poștal și orașul, \"36037 Fulda\") ca place sau poziția ca lat+lon — de exemplu {\"place\": \"Fulda\"} sau {\"lat\": 50.55, \"lon\": 9.68}.`, tr: `Yer verilmedi. Kişiye nerede olduğunu sorun: bir şehir, posta kodu veya konumu. Ardından şehri (veya posta kodu ve şehri, \"36037 Fulda\") place olarak ya da konumu lat+lon olarak verin — örneğin {\"place\": \"Fulda\"} veya {\"lat\": 50.55, \"lon\": 9.68}.`,
    },
    unknown: {
      de: (q) => `"${q}" kenne ich nicht. Bitte eine Stadt, eine Haltestelle oder eine Adresse nennen — oder lat/lon angeben.`,
      en: (q) => `I do not know "${q}". Name a town, a stop or an address — or pass lat/lon.`, ru: (q) => `«${q}» мне не известно. Назовите город, остановку или адрес — или укажите lat/lon.`, bg: (q) => `Не познавам „${q}“. Посочете град, спирка или адрес — или подайте lat/lon.`, uk: (q) => `«${q}» мені не відоме. Назвіть місто, зупинку або адресу — або вкажіть lat/lon.`, ro: (q) => `Nu cunosc „${q}”. Numiți un oraș, o stație sau o adresă — ori transmiteți lat/lon.`, tr: (q) => `"${q}" bilmiyorum. Bir şehir, durak veya adres söyleyin — ya da lat/lon verin.`,
    },
  };
}

/** find_nearby's words. */
function findNearbyWords(): PlaceWords {
  return {
    missing: {
      de: "Kein Ort angegeben. Bitte die Person fragen, wo: eine Stadt, eine Postleitzahl oder ihren Standort. Dann die Stadt (oder Postleitzahl und Stadt, \"36037 Fulda\") als place übergeben oder den Standort als lat+lon — zum Beispiel {\"place\": \"Fulda\"} oder {\"lat\": 50.55, \"lon\": 9.68}.",
      en: "No place given. Ask the person where: a town, a postcode or their position. Then pass the town (or postcode and town, \"36037 Fulda\") as place, or their position as lat+lon — for example {\"place\": \"Fulda\"} or {\"lat\": 50.55, \"lon\": 9.68}.", ru: `Место не указано. Спросите человека, где: город, почтовый индекс или его местоположение. Затем передайте город (или индекс и город, \"36037 Fulda\") как place или местоположение как lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, bg: `Не е посочено място. Попитайте човека къде: град, пощенски код или местоположението му. След това подайте града (или пощенски код и град, \"36037 Fulda\") като place или местоположението като lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, uk: `Місце не вказано. Запитайте людину, де: місто, поштовий індекс або її місцезнаходження. Потім передайте місто (або індекс і місто, \"36037 Fulda\") як place або місцезнаходження як lat+lon — наприклад {\"place\": \"Fulda\"} або {\"lat\": 50.55, \"lon\": 9.68}.`, ro: `Niciun loc indicat. Întrebați persoana unde: un oraș, un cod poștal sau poziția ei. Apoi transmiteți orașul (sau codul poștal și orașul, \"36037 Fulda\") ca place sau poziția ca lat+lon — de exemplu {\"place\": \"Fulda\"} sau {\"lat\": 50.55, \"lon\": 9.68}.`, tr: `Yer verilmedi. Kişiye nerede olduğunu sorun: bir şehir, posta kodu veya konumu. Ardından şehri (veya posta kodu ve şehri, \"36037 Fulda\") place olarak ya da konumu lat+lon olarak verin — örneğin {\"place\": \"Fulda\"} veya {\"lat\": 50.55, \"lon\": 9.68}.`,
    },
    unknown: {
      de: (q) => `"${q}" kenne ich nicht. Bitte eine Stadt, einen Kreis oder eine Haltestelle nennen — oder lat/lon angeben.`,
      en: (q) => `I do not know "${q}". Name a town, a district or a stop — or pass lat/lon.`, ru: (q) => `«${q}» мне не известно. Назовите город, район или остановку — или укажите lat/lon.`, bg: (q) => `Не познавам „${q}“. Посочете град, окръг или спирка — или подайте lat/lon.`, uk: (q) => `«${q}» мені не відоме. Назвіть місто, район або зупинку — або вкажіть lat/lon.`, ro: (q) => `Nu cunosc „${q}”. Numiți un oraș, un district sau o stație — ori transmiteți lat/lon.`, tr: (q) => `"${q}" bilmiyorum. Bir şehir, ilçe veya durak söyleyin — ya da lat/lon verin.`,
    },
  };
}

/** find_parking's words. */
function findParkingWords(): PlaceWords {
  return {
    missing: {
      de: "Bitte place (Freitext), lat+lon oder road (z. B. \"A3\") angeben. Hat die Person nichts davon genannt, bitte fragen, wo: eine Stadt, eine Postleitzahl, ihren Standort oder die Autobahn. Zum Beispiel {\"place\": \"Fulda\"} oder {\"road\": \"A3\"}.",
      en: "Give a place (free text), or lat+lon, or a road like \"A3\". If the person named none, ask where: a town, a postcode, their position or the motorway. For example {\"place\": \"Fulda\"} or {\"road\": \"A3\"}.", ru: `Укажите place (свободный текст), lat+lon или road (напр. \"A3\"). Если человек ничего из этого не назвал, спросите, где: город, почтовый индекс, его местоположение или автомагистраль. Например {\"place\": \"Fulda\"} или {\"road\": \"A3\"}.`, bg: `Посочете place (свободен текст), lat+lon или road (напр. \"A3\"). Ако човекът не е посочил нищо от това, попитайте къде: град, пощенски код, местоположението му или магистралата. Например {\"place\": \"Fulda\"} или {\"road\": \"A3\"}.`, uk: `Вкажіть place (довільний текст), lat+lon або road (напр. \"A3\"). Якщо людина нічого з цього не назвала, запитайте, де: місто, поштовий індекс, її місцезнаходження або автомагістраль. Наприклад {\"place\": \"Fulda\"} або {\"road\": \"A3\"}.`, ro: `Indicați un loc (text liber), lat+lon sau un drum precum \"A3\". Dacă persoana nu a numit nimic, întrebați unde: un oraș, un cod poștal, poziția ei sau autostrada. De exemplu {\"place\": \"Fulda\"} sau {\"road\": \"A3\"}.`, tr: `place (serbest metin), lat+lon veya road (örn. \"A3\") verin. Kişi hiçbirini söylemediyse nerede olduğunu sorun: bir şehir, posta kodu, konumu veya otoyol. Örneğin {\"place\": \"Fulda\"} veya {\"road\": \"A3\"}.`,
    },
    unknown: {
      de: (q) => `"${q}" kenne ich nicht. Bitte eine Stadt, einen Kreis oder eine Haltestelle nennen — oder lat/lon angeben.`,
      en: (q) => `I do not know "${q}". Name a town, a district or a stop — or pass lat/lon.`, ru: (q) => `«${q}» мне не известно. Назовите город, район или остановку — или укажите lat/lon.`, bg: (q) => `Не познавам „${q}“. Посочете град, окръг или спирка — или подайте lat/lon.`, uk: (q) => `«${q}» мені не відоме. Назвіть місто, район або зупинку — або вкажіть lat/lon.`, ro: (q) => `Nu cunosc „${q}”. Numiți un oraș, un district sau o stație — ori transmiteți lat/lon.`, tr: (q) => `"${q}" bilmiyorum. Bir şehir, ilçe veya durak söyleyin — ya da lat/lon verin.`,
    },
  };
}

/** find_roadworks_ahead's words. */
function findRoadworksAheadWords(): PlaceWords {
  return {
    missing: {
      de: "Bitte road (\"A7\") oder einen Ort (place, \"Hamburg-Altona\") angeben. Hat die Person keins von beiden genannt, bitte fragen, welche Straße oder wo: eine Stadt, eine Postleitzahl oder ihren Standort. Zum Beispiel {\"road\": \"A7\"} oder {\"place\": \"Hamburg-Altona\"}.",
      en: "Give a road (\"A7\") or a place (\"Hamburg-Altona\"). If the person named neither, ask which road, or where: a town, a postcode or their position. For example {\"road\": \"A7\"} or {\"place\": \"Hamburg-Altona\"}.", ru: `Укажите road (\"A7\") или место (place, \"Hamburg-Altona\"). Если человек не назвал ни того, ни другого, спросите, какая дорога или где: город, почтовый индекс или его местоположение. Например {\"road\": \"A7\"} или {\"place\": \"Hamburg-Altona\"}.`, bg: `Посочете road (\"A7\") или място (place, \"Hamburg-Altona\"). Ако човекът не е посочил нито едното, попитайте кой път или къде: град, пощенски код или местоположението му. Например {\"road\": \"A7\"} или {\"place\": \"Hamburg-Altona\"}.`, uk: `Вкажіть road (\"A7\") або місце (place, \"Hamburg-Altona\"). Якщо людина не назвала ні того, ні іншого, запитайте, яка дорога або де: місто, поштовий індекс або її місцезнаходження. Наприклад {\"road\": \"A7\"} або {\"place\": \"Hamburg-Altona\"}.`, ro: `Indicați un drum (\"A7\") sau un loc (\"Hamburg-Altona\"). Dacă persoana nu a numit niciunul, întrebați ce drum sau unde: un oraș, un cod poștal sau poziția ei. De exemplu {\"road\": \"A7\"} sau {\"place\": \"Hamburg-Altona\"}.`, tr: `road (\"A7\") veya bir yer (place, \"Hamburg-Altona\") verin. Kişi ikisini de söylemediyse hangi yol ya da nerede olduğunu sorun: bir şehir, posta kodu veya konumu. Örneğin {\"road\": \"A7\"} veya {\"place\": \"Hamburg-Altona\"}.`,
    },
    unknown: {
      de: (q) => `„${q}“ habe ich als Ort nicht gefunden.`,
      en: (q) => `I could not find "${q}" as a place.`, ru: (q) => `«${q}» как место я не нашёл.`, bg: (q) => `Не намерих „${q}“ като място.`, uk: (q) => `«${q}» як місце я не знайшов.`, ro: (q) => `Nu am găsit „${q}” ca loc.`, tr: (q) => `"${q}" yer olarak bulunamadı.`,
    },
  };
}

/** find_sharing's words. */
function findSharingWords(): PlaceWords {
  return {
    missing: {
      de: "Kein Ort angegeben. Bitte die Person fragen, wo: eine Stadt, eine Postleitzahl oder ihren Standort. Dann die Stadt (oder Postleitzahl und Stadt, \"36037 Fulda\") als place übergeben oder den Standort als lat+lon — zum Beispiel {\"place\": \"Fulda\"} oder {\"lat\": 50.55, \"lon\": 9.68}.",
      en: "No place given. Ask the person where: a town, a postcode or their position. Then pass the town (or postcode and town, \"36037 Fulda\") as place, or their position as lat+lon — for example {\"place\": \"Fulda\"} or {\"lat\": 50.55, \"lon\": 9.68}.", ru: `Место не указано. Спросите человека, где: город, почтовый индекс или его местоположение. Затем передайте город (или индекс и город, \"36037 Fulda\") как place или местоположение как lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, bg: `Не е посочено място. Попитайте човека къде: град, пощенски код или местоположението му. След това подайте града (или пощенски код и град, \"36037 Fulda\") като place или местоположението като lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, uk: `Місце не вказано. Запитайте людину, де: місто, поштовий індекс або її місцезнаходження. Потім передайте місто (або індекс і місто, \"36037 Fulda\") як place або місцезнаходження як lat+lon — наприклад {\"place\": \"Fulda\"} або {\"lat\": 50.55, \"lon\": 9.68}.`, ro: `Niciun loc indicat. Întrebați persoana unde: un oraș, un cod poștal sau poziția ei. Apoi transmiteți orașul (sau codul poștal și orașul, \"36037 Fulda\") ca place sau poziția ca lat+lon — de exemplu {\"place\": \"Fulda\"} sau {\"lat\": 50.55, \"lon\": 9.68}.`, tr: `Yer verilmedi. Kişiye nerede olduğunu sorun: bir şehir, posta kodu veya konumu. Ardından şehri (veya posta kodu ve şehri, \"36037 Fulda\") place olarak ya da konumu lat+lon olarak verin — örneğin {\"place\": \"Fulda\"} veya {\"lat\": 50.55, \"lon\": 9.68}.`,
    },
    unknown: {
      de: (q) => `"${q}" kenne ich nicht. Bitte eine Stadt, eine Haltestelle oder eine Adresse nennen — oder lat/lon angeben.`,
      en: (q) => `I do not know "${q}". Name a town, a stop or an address — or pass lat/lon.`, ru: (q) => `«${q}» мне не известно. Назовите город, остановку или адрес — или укажите lat/lon.`, bg: (q) => `Не познавам „${q}“. Посочете град, спирка или адрес — или подайте lat/lon.`, uk: (q) => `«${q}» мені не відоме. Назвіть місто, зупинку або адресу — або вкажіть lat/lon.`, ro: (q) => `Nu cunosc „${q}”. Numiți un oraș, o stație sau o adresă — ori transmiteți lat/lon.`, tr: (q) => `"${q}" bilmiyorum. Bir şehir, durak veya adres söyleyin — ya da lat/lon verin.`,
    },
  };
}

/** find_speed_cameras's words. */
function findSpeedCamerasWords(): PlaceWords {
  return {
    missing: {
      de: "Kein Ort angegeben. Bitte die Person fragen, wo: eine Stadt, eine Postleitzahl oder ihren Standort. Dann die Stadt (oder Postleitzahl und Stadt, \"36037 Fulda\") als place übergeben oder den Standort als lat+lon — zum Beispiel {\"place\": \"Fulda\"} oder {\"lat\": 50.55, \"lon\": 9.68}.",
      en: "No place given. Ask the person where: a town, a postcode or their position. Then pass the town (or postcode and town, \"36037 Fulda\") as place, or their position as lat+lon — for example {\"place\": \"Fulda\"} or {\"lat\": 50.55, \"lon\": 9.68}.", ru: `Место не указано. Спросите человека, где: город, почтовый индекс или его местоположение. Затем передайте город (или индекс и город, \"36037 Fulda\") как place или местоположение как lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, bg: `Не е посочено място. Попитайте човека къде: град, пощенски код или местоположението му. След това подайте града (или пощенски код и град, \"36037 Fulda\") като place или местоположението като lat+lon — например {\"place\": \"Fulda\"} или {\"lat\": 50.55, \"lon\": 9.68}.`, uk: `Місце не вказано. Запитайте людину, де: місто, поштовий індекс або її місцезнаходження. Потім передайте місто (або індекс і місто, \"36037 Fulda\") як place або місцезнаходження як lat+lon — наприклад {\"place\": \"Fulda\"} або {\"lat\": 50.55, \"lon\": 9.68}.`, ro: `Niciun loc indicat. Întrebați persoana unde: un oraș, un cod poștal sau poziția ei. Apoi transmiteți orașul (sau codul poștal și orașul, \"36037 Fulda\") ca place sau poziția ca lat+lon — de exemplu {\"place\": \"Fulda\"} sau {\"lat\": 50.55, \"lon\": 9.68}.`, tr: `Yer verilmedi. Kişiye nerede olduğunu sorun: bir şehir, posta kodu veya konumu. Ardından şehri (veya posta kodu ve şehri, \"36037 Fulda\") place olarak ya da konumu lat+lon olarak verin — örneğin {\"place\": \"Fulda\"} veya {\"lat\": 50.55, \"lon\": 9.68}.`,
    },
    unknown: {
      de: (q) => `${SPEED_NOTICE_DE}

  "${q}" kenne ich nicht. Bitte eine Stadt oder eine Adresse nennen — oder lat/lon angeben.`,
      en: (q) => `Note on use (§ 23 Abs. 1c StVO): a person driving a vehicle may not, while driving, operate or use any technical device or app function that shows or disrupts traffic enforcement. This also applies to a passenger's smartphone if the driver benefits from it (OLG Karlsruhe). A violation costs €75 and one point in Flensburg. This information is meant only for planning before setting off or during a stop. The locations come from official and open sources and may be incomplete or out of date; mobile checks are possible at any time and anywhere. Always keep to the speed limit in force. Not legal advice.
  The notice in its original wording (German):
  ${SPEED_NOTICE_DE}


  I do not know "${q}". Name a town or an address — or pass lat/lon.`,
      ru: (q) => `Примечание об использовании (§ 23 Abs. 1c StVO) — в оригинальной редакции (на немецком):
  ${SPEED_NOTICE_DE}

  «${q}» мне не известно. Назовите город или адрес — или укажите lat/lon.`,
      bg: (q) => `Бележка за използването (§ 23 Abs. 1c StVO) — в оригиналната редакция (на немски):
  ${SPEED_NOTICE_DE}

  Не познавам „${q}“. Посочете град или адрес — или подайте lat/lon.`,
      uk: (q) => `Примітка щодо використання (§ 23 Abs. 1c StVO) — в оригінальній редакції (німецькою):
  ${SPEED_NOTICE_DE}

  «${q}» мені не відоме. Назвіть місто або адресу — або вкажіть lat/lon.`,
      ro: (q) => `Notă privind utilizarea (§ 23 Abs. 1c StVO) — în formularea originală (germană):
  ${SPEED_NOTICE_DE}

  Nu cunosc „${q}”. Numiți un oraș sau o adresă — ori transmiteți lat/lon.`,
      tr: (q) => `Kullanım notu (§ 23 Abs. 1c StVO) — özgün metniyle (Almanca):
  ${SPEED_NOTICE_DE}

  "${q}" bilmiyorum. Bir şehir veya adres söyleyin — ya da lat/lon verin.`,
    },
  };
}

/** get_departures's words. */
function getDeparturesWords(): PlaceWords {
  return {
    missing: {
      de: "Bitte stop (Haltestellenname als Freitext) oder stop_id aus einem früheren Ergebnis angeben — oder place (oder lat+lon) für die nächsten Haltestellen dort. Hat die Person nichts davon genannt, bitte fragen, welche Haltestelle oder wo: eine Stadt oder ihren Standort. Zum Beispiel {\"stop\": \"Köln Hbf\"} oder {\"place\": \"Fulda\"}.",
      en: "Give a stop name (free text) or a stop_id from an earlier result — or a place (or lat+lon) for the nearest stops around it. If the person named none, ask which stop, or where: a town or their position. For example {\"stop\": \"Köln Hbf\"} or {\"place\": \"Fulda\"}.", ru: `Укажите stop (название остановки свободным текстом) или stop_id из прежнего результата — или place (или lat+lon) для ближайших остановок там. Если человек ничего из этого не назвал, спросите, какая остановка или где: город или его местоположение. Например {\"stop\": \"Köln Hbf\"} или {\"place\": \"Fulda\"}.`, bg: `Посочете stop (име на спирка като свободен текст) или stop_id от предишен резултат — или place (или lat+lon) за най-близките спирки там. Ако човекът не е посочил нищо от това, попитайте коя спирка или къде: град или местоположението му. Например {\"stop\": \"Köln Hbf\"} или {\"place\": \"Fulda\"}.`, uk: `Вкажіть stop (назву зупинки довільним текстом) або stop_id з попереднього результату — або place (або lat+lon) для найближчих зупинок там. Якщо людина нічого з цього не назвала, запитайте, яка зупинка або де: місто або її місцезнаходження. Наприклад {\"stop\": \"Köln Hbf\"} або {\"place\": \"Fulda\"}.`, ro: `Indicați numele unei stații (text liber) sau un stop_id dintr-un rezultat anterior — ori un loc (sau lat+lon) pentru cele mai apropiate stații din jur. Dacă persoana nu a numit nimic, întrebați ce stație sau unde: un oraș sau poziția ei. De exemplu {\"stop\": \"Köln Hbf\"} sau {\"place\": \"Fulda\"}.`, tr: `stop (serbest metin durak adı) veya önceki bir sonuçtan stop_id verin — ya da oradaki en yakın duraklar için place (veya lat+lon). Kişi hiçbirini söylemediyse hangi durak ya da nerede olduğunu sorun: bir şehir veya konumu. Örneğin {\"stop\": \"Köln Hbf\"} veya {\"place\": \"Fulda\"}.`,
    },
    unknown: {
      de: (q) => `"${q}" kenne ich nicht. Bitte eine Stadt, einen Stadtteil oder eine Adresse nennen — oder lat/lon angeben, oder mit stop nach einer Haltestelle fragen.`,
      en: (q) => `I do not know "${q}". Name a town, a district or an address — or pass lat/lon, or ask about one stop with stop.`, ru: (q) => `«${q}» мне не известно. Назовите город, район или адрес — или укажите lat/lon, или спросите об одной остановке через stop.`, bg: (q) => `Не познавам „${q}“. Посочете град, окръг или адрес — или подайте lat/lon, или попитайте за една спирка със stop.`, uk: (q) => `«${q}» мені не відоме. Назвіть місто, район або адресу — або вкажіть lat/lon, або запитайте про одну зупинку через stop.`, ro: (q) => `Nu cunosc „${q}”. Numiți un oraș, un district sau o adresă — ori transmiteți lat/lon, sau întrebați despre o stație cu stop.`, tr: (q) => `"${q}" bilmiyorum. Bir şehir, ilçe veya adres söyleyin — ya da lat/lon verin veya stop ile tek bir durağı sorun.`,
    },
  };
}

/** Each tool's words by its name; built per call, never held at module level, so Stryker mutates them per test. */
function builders(): Readonly<Record<string, () => PlaceWords>> {
  return {
    get_driving_rules: getDrivingRulesWords,
    check_autobahn_traffic: checkAutobahnTrafficWords,
    check_road_status: checkRoadStatusWords,
    check_transit_disruption: checkTransitDisruptionWords,
    check_weather_warnings: checkWeatherWarningsWords,
    find_charging_station: findChargingStationWords,
    find_cheapest_fuel: findCheapestFuelWords,
    find_fuel_station: findFuelStationWords,
    find_hydrogen_station: findHydrogenStationWords,
    find_nearby: findNearbyWords,
    find_parking: findParkingWords,
    find_roadworks_ahead: findRoadworksAheadWords,
    find_sharing: findSharingWords,
    find_speed_cameras: findSpeedCamerasWords,
    get_departures: getDeparturesWords,
  };
}

/**
 * One tool's words, built alone, or undefined for a tool with none. Only the asked tool's builder runs, so a mutant
 * in one tool's words is covered by that tool's tests alone (the mutation shards, not every place test, run it).
 */
export function placeWordsOf(tool: string): PlaceWords | undefined {
  const words = Object.hasOwn(builders(), tool) ? builders()[tool] : undefined;
  return words === undefined ? undefined : words();
}

/** Every tool's words, by tool name (the parity pin reads them all). */
export function placeWords(): Readonly<Record<string, PlaceWords>> {
  return Object.fromEntries(Object.entries(builders()).map(([tool, words]) => [tool, words()]));
}
