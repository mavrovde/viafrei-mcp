/**
 * A car park in words, one place for every tool that names one: who may park there and with what (beside its name, so
 * it is never named without its rule), and the facts its publisher states. A value of the API's lists this server does
 * not know is said as a rule we do not know, never as public; what is not stated is never said as free or public.
 */
import type * as T from "../api/types.js";
import { addressLine, excerpt, pick, roDe, type Language, type Words } from "../presentation.js";
import { wordOf } from "./closed-list.js";
import { namesList } from "./departure-words.js";
import { openingSaid, publisherWords } from "./opening-words.js";

/** The rules that name no group of people. */
type Unnamed = "public" | "private" | "not_public" | "other";

/** The groups a car park may be for, as they stand after "for". */
function GROUPS(): Record<Exclude<T.WhoMayPark, Unnamed>, Words> {
  return {
    visitors: { de: "Besucher", en: "visitors", ru: "посетителей", bg: "посетители", uk: "відвідувачів", ro: "vizitatori", tr: "ziyaretçiler" },
    customers: { de: "Kunden", en: "customers", ru: "клиентов", bg: "клиенти", uk: "клієнтів", ro: "clienți", tr: "müşteriler" },
    permit: { de: "Inhaber einer Parkberechtigung", en: "permit holders", ru: "владельцев разрешения на парковку", bg: "притежатели на разрешително за паркиране", uk: "власників дозволу на паркування", ro: "titulari ai unui permis de parcare", tr: "park izni sahipleri" },
    residents: { de: "Anwohner", en: "residents", ru: "местных жителей", bg: "местни жители", uk: "місцевих мешканців", ro: "riverani", tr: "bölge sakinleri" },
    employees: { de: "Beschäftigte", en: "staff", ru: "сотрудников", bg: "служители", uk: "працівників", ro: "angajați", tr: "çalışanlar" },
    disabled: { de: "Inhaber eines Behindertenparkausweises", en: "holders of a disabled parking permit", ru: "владельцев парковочного удостоверения инвалида", bg: "притежатели на карта за паркиране за хора с увреждания", uk: "власників паркувальної картки для осіб з інвалідністю", ro: "titulari ai unui card de parcare pentru persoane cu dizabilități", tr: "engelli park kartı sahipleri" },
    delivery: { de: "Lieferverkehr", en: "deliveries", ru: "доставки", bg: "доставки", uk: "доставки", ro: "livrări", tr: "teslimat araçları" },
    emergency_services: { de: "Einsatzkräfte (Feuerwehr, Polizei)", en: "emergency services (fire brigade, police)", ru: "экстренных служб (пожарные, полиция)", bg: "спешни служби (пожарна, полиция)", uk: "екстрених служб (пожежники, поліція)", ro: "servicii de urgență (pompieri, poliție)", tr: "acil durum ekipleri (itfaiye, polis)" },
  };
}

/** Who has business at a place, as a road's access word "destination" lets in: wider than its visitors. */
const DESTINATION = (): Words => ({ de: "Anlieger", en: "residents, visitors and deliveries of the place", ru: "тех, кто едет в это место (жители, посетители, доставка)", bg: "хора, които отиват на това място (жители, посетители, доставки)", uk: "тих, хто їде до цього місця (мешканці, відвідувачі, доставка)", ro: "cei care merg în acel loc (locatari, vizitatori, livrări)", tr: "oraya gidenler (sakinler, ziyaretçiler, teslimat)" });

function RULES(): Record<Unnamed, Words> {
  return {
    public: { de: "öffentlich", en: "public", ru: "для всех", bg: "за всички", uk: "для всіх", ro: "pentru toți", tr: "herkese açık" },
    private: { de: "privat, nur mit Erlaubnis des Eigentümers", en: "private, only with the owner's permission", ru: "частная территория, только с разрешения владельца", bg: "частен имот, само с разрешение на собственика", uk: "приватна територія, лише з дозволу власника", ro: "privat, numai cu acordul proprietarului", tr: "özel, yalnızca sahibinin izniyle" },
    not_public: { de: "nicht öffentlich", en: "not public", ru: "не для общего пользования", bg: "не е за обществено ползване", uk: "не для загального користування", ro: "fără acces public", tr: "halka açık değil" },
    other: { de: "nur für eine andere Gruppe", en: "only for another group", ru: "только для другой группы", bg: "само за друга група", uk: "лише для іншої групи", ro: "numai pentru alt grup", tr: "yalnızca başka bir grup için" },
  };
}

/** The vehicles, as they stand after "for". */
function VEHICLES(): Record<T.ParkingVehicle, Words> {
  return {
    car: { de: "Pkw", en: "cars", ru: "легковых автомобилей", bg: "леки автомобили", uk: "легкових автомобілів", ro: "autoturisme", tr: "otomobiller" },
    electric_car: { de: "Elektroautos", en: "electric cars", ru: "электромобилей", bg: "електромобили", uk: "електромобілів", ro: "mașini electrice", tr: "elektrikli otomobiller" },
    shared_car: { de: "Carsharing-Autos", en: "shared cars", ru: "автомобилей каршеринга", bg: "споделени автомобили", uk: "автомобілів каршерингу", ro: "mașini de car sharing", tr: "paylaşımlı otomobiller" },
    taxi: { de: "Taxis", en: "taxis", ru: "такси", bg: "таксита", uk: "таксі", ro: "taxiuri", tr: "taksiler" },
    service_vehicle: { de: "Dienstfahrzeuge", en: "service vehicles", ru: "служебных автомобилей", bg: "служебни автомобили", uk: "службових автомобілів", ro: "vehicule de serviciu", tr: "hizmet araçları" },
    lorry: { de: "Lkw", en: "lorries", ru: "грузовиков", bg: "камиони", uk: "вантажівок", ro: "camioane", tr: "kamyonlar" },
    coach: { de: "Reisebusse", en: "coaches", ru: "туристических автобусов", bg: "туристически автобуси", uk: "туристичних автобусів", ro: "autocare", tr: "tur otobüsleri" },
    motorhome: { de: "Wohnmobile", en: "motorhomes", ru: "автодомов", bg: "кемпери", uk: "автодомів", ro: "autorulote", tr: "motokaravanlar" },
    bicycle: { de: "Fahrräder", en: "bicycles", ru: "велосипедов", bg: "велосипеди", uk: "велосипедів", ro: "biciclete", tr: "bisikletler" },
  };
}

function onlyFor(names: readonly string[], language: Language): string {
  const list = namesList(names, language);
  return pick(language, { de: `nur für ${list}`, en: `only for ${list}`, ru: `только для ${list}`, bg: `само за ${list}`, uk: `лише для ${list}`, ro: `numai pentru ${list}`, tr: `yalnızca ${list} için` });
}
function alsoFor(names: readonly string[], language: Language): string {
  const list = namesList(names, language);
  return pick(language, { de: `auch für ${list}`, en: `also for ${list}`, ru: `также для ${list}`, bg: `също за ${list}`, uk: `також для ${list}`, ro: `și pentru ${list}`, tr: `${list} için de` });
}

/** Vehicles a place states itself open or closed to, beside its rule: "also for lorries", "not for coaches". */
export function vehiclesText(how: "also" | "not", vehicles: readonly string[], language: Language): string {
  const words = saidOf(vehicles, VEHICLES(), language);
  if (how === "also") return alsoFor(words, language);
  const list = namesList(words, language);
  return pick(language, { de: `nicht für ${list}`, en: `not for ${list}`, ru: `не для ${list}`, bg: `не е за ${list}`, uk: `не для ${list}`, ro: `nu pentru ${list}`, tr: `${list} için değil` });
}

/** The words a map holds for the values, in the API's order. */
const saidOf = (values: readonly string[], words: Readonly<Record<string, Words>>, language: Language): string[] =>
  values.flatMap((v) => wordOf(words, v)?.[language] ?? []);

/**
 * Who may park and with what: "only for customers, by its name". A rule read from the car park's name alone is said as
 * that, not as its operator's. The API's "visitors" are those with business there where the access alone states it; where a
 * name has a part in it ("Besucherparkplatz"), or nothing says who stated it, they are
 * visitors. Null where nothing is stated, which is not that everybody may (rulesNote says so).
 */
export function ruleText(r: T.CarParkRule, language: Language): string | null {
  const who = r.whoMayPark ?? [];
  const vehicles = r.forVehicles ?? [];
  const by = r.ruleStatedBy ?? [];
  const allBy = (source: string): boolean => by.length > 0 && by.every((v) => v === source);
  const groups = saidOf(who, allBy("access") ? { ...GROUPS(), visitors: DESTINATION() } : GROUPS(), language);
  const unknown = saidOf(who, { ...GROUPS(), ...RULES() }, language).length < who.length;
  // Beside a rule not known here "public" would promise too much.
  const everybody = who.includes("public") && !unknown;
  const kinds = saidOf(vehicles, VEHICLES(), language);
  const parts = [
    ...(everybody ? [RULES().public[language]] : []),
    ...(groups.length === 0 ? [] : [everybody ? alsoFor(groups, language) : onlyFor(groups, language)]),
    ...saidOf(who.filter((v) => v !== "public" && !(v === "private" && groups.length > 0)), RULES(), language),
    // Beside a group "only with the owner's permission" would contradict it.
    ...(who.includes("private") && groups.length > 0 ? [pick(language, { de: "auf Privatgrund", en: "on private ground", ru: "на частной территории", bg: "на частен терен", uk: "на приватній території", ro: "pe teren privat", tr: "özel arazide" })] : []),
    ...(unknown ? [pick(language, { de: "mit einer Regel, die wir nicht kennen", en: "has a rule we do not know", ru: "есть правило, которое нам неизвестно", bg: "има правило, което не познаваме", uk: "є правило, яке нам невідоме", ro: "are o regulă pe care nu o cunoaștem", tr: "bilmediğimiz bir kuralı var" })] : []),
    ...(kinds.length === 0 ? [] : [onlyFor(kinds, language)]),
    ...(kinds.length === vehicles.length ? [] : [pick(language, { de: "für eine Fahrzeugart, die wir nicht kennen", en: "for a kind of vehicle we do not know", ru: "для вида транспорта, который нам неизвестен", bg: "за вид превозно средство, който не познаваме", uk: "для виду транспорту, який нам невідомий", ro: "pentru un tip de vehicul pe care nu îl cunoaștem", tr: "bilmediğimiz bir araç türü için" })]),
  ];
  if (parts.length === 0) return null;
  return [...parts, ...(allBy("name") ? [pick(language, { de: "dem Namen nach", en: "by its name", ru: "судя по названию", bg: "според името", uk: "судячи з назви", ro: "după nume", tr: "adına göre" })] : [])].join(", ");
}

/** A car park's name with its rule beside it: "Rewe, only for customers"; the name alone where nothing is stated. */
export function withRule(name: string, r: T.CarParkRule, language: Language): string {
  const rule = ruleText(r, language);
  return rule === null ? name : `${name}, ${rule}`;
}

/** Said once under a list where the API states of a car park that its rule is not known; undefined before the release that states it. */
export function rulesNote(parks: readonly T.CarParkRule[], language: Language): string | undefined {
  if (!parks.some((p) => p.whoMayPark !== undefined && (p.whoMayPark ?? []).length === 0)) return undefined;
  return pick(language, {
    de: "Steht neben einem Namen nicht, wer dort parken darf, ist es nicht angegeben.",
    en: "Where it is not said beside a name who may park there, it is not stated.",
    ru: "Если рядом с названием не сказано, кому можно там парковаться, это не указано.",
    bg: "Където до името не пише кой може да паркира там, това не е посочено.",
    uk: "Якщо поруч із назвою не сказано, кому можна там паркуватися, це не вказано.",
    ro: "Unde lângă nume nu scrie cine poate parca acolo, acest lucru nu este precizat.",
    tr: "Adın yanında kimin park edebileceği yazmıyorsa, bu belirtilmemiştir.",
  });
}

/**
 * One sentence under a list of an API that states none of these facts of any car park (before 2.39 the members are
 * missing, not null); undefined once it states them, and where no car park is listed.
 */
export function factsNotKnown(sites: readonly T.ParkingFacts[], mapped: readonly T.CarParkRule[], language: Language): string | undefined {
  if (sites.length + mapped.length === 0 || sites.some((p) => p.openingState !== undefined || p.fee !== undefined) || mapped.some((p) => p.whoMayPark !== undefined)) return undefined;
  return pick(language, {
    de: "Gebühren, Öffnungszeiten und wer dort parken darf, sind hier nicht bekannt.",
    en: "Fees, opening hours and who may park there are not known here.",
    ru: "Стоимость, часы работы и то, кому можно там парковаться, здесь неизвестны.",
    bg: "Таксите, работното време и кой може да паркира там, не са известни тук.",
    uk: "Вартість, години роботи та те, кому можна там паркуватися, тут невідомі.",
    ro: "Taxele, programul și cine poate parca acolo nu sunt cunoscute aici.",
    tr: "Ücretler, çalışma saatleri ve orada kimin park edebileceği burada bilinmiyor.",
  });
}

/** Beside a car park the API names without any rule (an address's objects). */
export const whoNotKnown = (language: Language): string => pick(language, {
  de: "wer dort parken darf, ist hier nicht bekannt", en: "who may park there is not known here", ru: "кому можно там парковаться, здесь неизвестно", bg: "кой може да паркира там, не е известно тук",
  uk: "кому можна там паркуватися, тут невідомо", ro: "cine poate parca acolo nu este cunoscut aici", tr: "orada kimin park edebileceği burada bilinmiyor",
});

/** Said beside a car park whose name stands for several there, each with a rule of its own. */
export const severalRules = (language: Language): string => pick(language, {
  de: "mehrere Parkplätze dieses Namens mit verschiedenen Regeln, die Schilder dort entscheiden", en: "several car parks of this name with different rules, the signs there decide", ru: "несколько парковок с этим названием и разными правилами, решают знаки на месте",
  bg: "няколко паркинга с това име и различни правила, важат знаците на място", uk: "кілька парковок із цією назвою та різними правилами, вирішують знаки на місці", ro: "mai multe parcări cu acest nume și reguli diferite, sunt valabile indicatoarele de acolo",
  tr: "bu adda, kuralları farklı birden fazla otopark var, oradaki levhalar geçerlidir",
});

/** The rule as data, as the API states it; no key before the release that states it. */
export const ruleData = (r: T.CarParkRule): Record<string, unknown> =>
  (r.whoMayPark === undefined ? {} : { whoMayPark: r.whoMayPark, forVehicles: r.forVehicles ?? null, ruleStatedBy: r.ruleStatedBy ?? null });
