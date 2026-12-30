/**
 * What DB's register states of a station's services, in words: the facilities it has and those it has not, its service
 * telephone, how help with boarding is ordered, and its staffed desks with their hours. A facility or a service not
 * known here is left out; one the register does not name is not said to be missing.
 */
import type * as T from "../api/types.js";
import { pick, type Language, type Words } from "../presentation.js";
import { wordOf } from "./closed-list.js";
import { openingSaid, publisherWords } from "./opening-words.js";

function FACILITIES(): Record<T.StationFacility, Words> {
  return {
    parking: { de: "Parkplatz", en: "car park", ru: "парковка", bg: "паркинг", uk: "парковка", ro: "parcare", tr: "otopark" },
    bicycleParking: { de: "Fahrradstellplätze", en: "bicycle parking", ru: "велопарковка", bg: "велопаркинг", uk: "велопарковка", ro: "parcare pentru biciclete", tr: "bisiklet parkı" },
    localPublicTransport: { de: "Bus oder Straßenbahn am Bahnhof", en: "buses or trams at the station", ru: "автобус или трамвай у вокзала", bg: "автобус или трамвай при гарата", uk: "автобус або трамвай біля вокзалу", ro: "autobuz sau tramvai la gară", tr: "istasyonda otobüs veya tramvay" },
    publicFacilities: { de: "Toiletten", en: "toilets", ru: "туалеты", bg: "тоалетни", uk: "туалети", ro: "toalete", tr: "tuvaletler" },
    lockerSystem: { de: "Schließfächer", en: "luggage lockers", ru: "камеры хранения", bg: "шкафчета за багаж", uk: "камери схову", ro: "dulapuri pentru bagaje", tr: "bagaj dolapları" },
    taxiRank: { de: "Taxistand", en: "taxi rank", ru: "стоянка такси", bg: "стоянка за таксита", uk: "стоянка таксі", ro: "stație de taxi", tr: "taksi durağı" },
    travelNecessities: { de: "Laden für Reisebedarf", en: "shop for the journey", ru: "магазин товаров в дорогу", bg: "магазин за пътуването", uk: "магазин товарів у дорогу", ro: "magazin pentru călătorie", tr: "yolculuk ihtiyaçları için dükkân" },
    wifi: { de: "WLAN", en: "Wi-Fi", ru: "Wi-Fi", bg: "Wi-Fi", uk: "Wi-Fi", ro: "Wi-Fi", tr: "Wi-Fi" },
    travelCentre: { de: "DB Reisezentrum", en: "DB travel centre", ru: "билетный центр DB", bg: "пътнически център на DB", uk: "квитковий центр DB", ro: "centru de călătorii DB", tr: "DB seyahat merkezi" },
    railwayMission: { de: "Bahnhofsmission", en: "railway mission (help for travellers)", ru: "помощь пассажирам (Bahnhofsmission)", bg: "помощ за пътници (Bahnhofsmission)", uk: "допомога пасажирам (Bahnhofsmission)", ro: "ajutor pentru călători (Bahnhofsmission)", tr: "yolculara yardım (Bahnhofsmission)" },
    dbLounge: { de: "DB Lounge", en: "DB lounge", ru: "зал ожидания DB Lounge", bg: "салон DB Lounge", uk: "зал очікування DB Lounge", ro: "salonul DB Lounge", tr: "DB Lounge salonu" },
    lostAndFound: { de: "Fundbüro", en: "lost property office", ru: "бюро находок", bg: "бюро за изгубени вещи", uk: "бюро знахідок", ro: "birou de obiecte pierdute", tr: "kayıp eşya bürosu" },
    carRental: { de: "Mietwagen", en: "car rental", ru: "прокат автомобилей", bg: "автомобили под наем", uk: "прокат автомобілів", ro: "închirieri auto", tr: "araç kiralama" },
  };
}

function DESKS(): Record<T.StationService, Words> {
  return {
    information_desk: { de: "DB Information", en: "DB information desk", ru: "справочное бюро DB", bg: "информация на DB", uk: "довідкове бюро DB", ro: "biroul de informații DB", tr: "DB danışma" },
    local_service: { de: "Servicepersonal am Bahnhof", en: "station service staff", ru: "персонал вокзала", bg: "персонал на гарата", uk: "персонал вокзалу", ro: "personalul gării", tr: "istasyon personeli" },
    mobility_service: { de: "Hilfe beim Ein- und Aussteigen", en: "help with getting on and off", ru: "помощь при посадке и высадке", bg: "помощ при качване и слизане", uk: "допомога при посадці та висадці", ro: "ajutor la urcare și coborâre", tr: "biniş ve iniş yardımı" },
  };
}

/** "DB information desk: open until 22:00 (Mon–Fri 06:00–22:00)"; without hours, whether its staff are there and where they are met. */
function deskLine(s: T.StationStaff, language: Language, now: Date): string[] {
  const desk = wordOf(DESKS(), s.service);
  if (desk === undefined) return [];
  const point = publisherWords(s.meetingPoint, language);
  const facts = [
    openingSaid(s, language, now),
    s.onSite === true ? pick(language, { de: "Personal am Bahnhof", en: "staff at the station", ru: "персонал на вокзале", bg: "персонал на гарата", uk: "персонал на вокзалі", ro: "personal în gară", tr: "personel istasyonda" }) : undefined,
    s.onSite === false ? pick(language, { de: "Personal kommt zum Bahnhof", en: "staff come to the station", ru: "персонал приезжает на вокзал", bg: "персоналът идва на гарата", uk: "персонал приїздить на вокзал", ro: "personalul vine la gară", tr: "personel istasyona gelir" }) : undefined,
    point === undefined ? undefined : pick(language, { de: `Treffpunkt: ${point}`, en: `meeting point: ${point}`, ru: `место встречи: ${point}`, bg: `място на среща: ${point}`, uk: `місце зустрічі: ${point}`, ro: `punct de întâlnire: ${point}`, tr: `buluşma noktası: ${point}` }),
  ].filter((x) => x !== undefined);
  return [facts.length === 0 ? desk[language] : `${desk[language]}: ${facts.join("; ")}`];
}

/** The lines of a station's services. `flags`: the facilities it has, all an API before 2.39 states. */
export function serviceLines(flags: readonly string[], services: T.StationServices, language: Language, now: Date): string[] {
  const stated = services.facilities ?? flags.map((facility) => ({ facility, present: true }));
  const names = (present: boolean): string => stated.filter((f) => f.present === present).flatMap((f) => wordOf(FACILITIES(), f.facility)?.[language] ?? []).join(", ");
  const help = publisherWords(services.mobilityService, language);
  const phone = services.servicePhone?.trim() ?? "";
  return [
    ...(names(true) === "" ? [] : [`${pick(language, { de: "laut DB", en: "according to Deutsche Bahn", ru: "по данным DB", bg: "според DB", uk: "за даними DB", ro: "conform DB", tr: "DB'ye göre" })}: ${names(true)}`]),
    ...(names(false) === "" ? [] : [`${pick(language, { de: "laut DB nicht vorhanden", en: "not available, according to Deutsche Bahn", ru: "по данным DB нет", bg: "според DB няма", uk: "за даними DB немає", ro: "conform DB lipsesc", tr: "DB'ye göre yok" })}: ${names(false)}`]),
    ...(phone === "" ? [] : [`${pick(language, { de: "Servicetelefon", en: "service telephone", ru: "телефон сервисной службы", bg: "телефон за обслужване", uk: "телефон сервісної служби", ro: "telefon de serviciu", tr: "hizmet telefonu" })}: ${phone}`]),
    ...(help === undefined ? [] : [`${DESKS().mobility_service[language]}: ${help}`]),
    ...(services.staff ?? []).flatMap((s) => deskLine(s, language, now)),
  ];
}
