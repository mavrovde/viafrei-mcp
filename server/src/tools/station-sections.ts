/**
 * describe_station from the station page the API builds (getStationPage): today's server read the page's
 * sections from the database by the page's own rules (the rail lamp, step-free now, the lifts, the platforms, the
 * board, the alerts, parking) and said them in these words (describe_station). Here the API returns
 * those sections and the MCP only says them; the rules stay in one place, the API's, so the page and the tool agree.
 */
import type { Attribution } from "../api/client.js";
import type * as T from "../api/types.js";
import { standTime, type Language, pick } from "../presentation.js";
import { alsoNamed, liveShareAlikeSubject, namesList } from "./departure-words.js";
import { placeData, unitPlace } from "./facilities.js";
import { alertHead } from "./transit-words.js";
import { byMachine, machineNote } from "./translations.js";
import { wordOf } from "./closed-list.js";

/** Today's LIST_SHOWN: lines a list shows before it counts the rest. */
export const LIST_SHOWN = 20;
/** Today's RAIL_AMPEL_RULE.lateOverMin. */
export const LATE_OVER_MIN = 5;

type Lamp = T.RailLamp;

/** Today's W. */
function W() {
  return {
  de: {
    page: "Bahnhofsseite",
    category: (c: number) => `Bahnhofskategorie ${String(c)}`,
    stepFree: "Stufenfrei jetzt",
    stepFreeNeutral: "Stufenfreier Zugang",
    reachable: "stufenfrei erreichbar",
    reachableUnknown: "stufenfrei laut Inventar, Aufzugzustand unbekannt",
    blocked: "derzeit nicht stufenfrei, Aufzug außer Betrieb",
    stepless: { yes: "Stufenfreier Zugang laut DB: ja", partial: "Stufenfreier Zugang laut DB: teilweise", no: "Stufenfreier Zugang laut DB: nein" },
    lifts: "Aufzüge und Fahrtreppen",
    kind: { elevator: "Aufzug", escalator: "Fahrtreppe", travelator: "Fahrsteig", other: "Anlage" },
    noLocation: "keine Ortsangabe",
    state: { inactive: "außer Betrieb", active: "in Betrieb", unknown: "Zustand unbekannt" },
    reason: "Grund",
    back: "zurück voraussichtlich",
    platforms: "Bahnsteige",
    track: "Gleis",
    facts: { yes: "stufenfrei", partial: "teilweise stufenfrei", no: "nicht stufenfrei", unknown: "Stufenfreiheit unbekannt" },
    height: (h: { readonly min: number; readonly max: number }) => `Bahnsteighöhe ${h.min === h.max ? String(h.min) : `${String(h.min)}–${String(h.max)}`} cm`,
    departures: "Abfahrten",
    cancelled: "fällt aus",
    onTime: "pünktlich",
    noForecast: "ohne Verspätungsangabe",
    plan: "nach Fahrplan",
    instead: "statt",
    replacement: "Ersatzverkehr",
    alerts: "Störungsmeldungen",
    here: "am Bahnhof",
    until: "bis",
    linesWord: "Linien",
    more: (n: number) => `… und ${String(n)} weitere`,
    ampel: "Bahn-Ampel",
    lamp: { red: "Rot", yellow: "Gelb", green: "Grün", unknown: "Grau" } as Record<Lamp, string>,
    ampelWhy: {
      late: (m: number, n: number, of: number) => `Mehr als ${String(m)} Min. verspätet: ${String(n)} von ${String(of)}`,
      cancelled: (n: number, of: number) => `Ausfälle: ${String(n)} von ${String(of)}`,
      median: (m: number) => `Mittlere Verspätung: ${String(m)} Min.`,
      platform: (n: number) => `Gleiswechsel: ${String(n)}`,
      alert: (n: number) => `Störungsmeldungen: ${String(n)}`,
      sight: "Sicht eingeschränkt: Echtzeitdaten möglicherweise veraltet",
      line: (l: string, lamp: string) => `Linie ${l}: ${lamp}`,
      dep: "Abfahrten",
      arr: "Ankünfte",
      green: "Nach unseren Quellen nichts gemeldet – keine Garantie",
      few: "Zu wenige Fahrten für eine Aussage",
      lines: "Ampel je Linie",
      long: "Fernverkehr",
    },
    parking: "Parken und Laden",
    flags: { has_parking: "Parkplatz", has_bicycle_parking: "Fahrradstellplätze", has_car_rental: "Mietwagen", has_taxi_rank: "Taxistand" } as Record<string, string>,
    perDb: "laut DB",
    nearby: (lat: string, lon: string) => `Parkhäuser und Ladesäulen in der Nähe: find_parking bzw. find_charging_station mit lat ${lat}, lon ${lon}.`,
    asOf: "Stand",
  },
  en: {
    page: "Station page",
    category: (c: number) => `station category ${String(c)} (Bahnhofskategorie)`,
    stepFree: "Step-free now",
    stepFreeNeutral: "Step-free access",
    reachable: "step-free",
    reachableUnknown: "step-free per inventory, lift state unknown",
    blocked: "not step-free right now, lift out of service",
    stepless: { yes: "Step-free access per DB: yes", partial: "Step-free access per DB: partly", no: "Step-free access per DB: no" },
    lifts: "Lifts and escalators",
    kind: { elevator: "Lift", escalator: "Escalator", travelator: "Moving walkway", other: "Unit" },
    noLocation: "no location given",
    state: { inactive: "out of service", active: "working", unknown: "state unknown" },
    reason: "reason",
    back: "expected back",
    platforms: "Platforms",
    track: "Platform",
    facts: { yes: "step-free", partial: "partly step-free", no: "not step-free", unknown: "step-free access unknown" },
    height: (h: { readonly min: number; readonly max: number }) => `platform height ${h.min === h.max ? String(h.min) : `${String(h.min)}–${String(h.max)}`} cm`,
    departures: "Departures",
    cancelled: "cancelled",
    onTime: "on time",
    noForecast: "no delay figure",
    plan: "timetable only",
    instead: "instead of",
    replacement: "rail replacement",
    alerts: "Service alerts",
    here: "at the station",
    until: "until",
    linesWord: "lines",
    more: (n: number) => `… and ${String(n)} more`,
    ampel: "Rail lamp",
    lamp: { red: "Red", yellow: "Amber", green: "Green", unknown: "Grey" } as Record<Lamp, string>,
    ampelWhy: {
      late: (m: number, n: number, of: number) => `More than ${String(m)} min late: ${String(n)} of ${String(of)}`,
      cancelled: (n: number, of: number) => `Cancelled: ${String(n)} of ${String(of)}`,
      median: (m: number) => `Median delay: ${String(m)} min`,
      platform: (n: number) => `Platform changes: ${String(n)}`,
      alert: (n: number) => `Disruption notices: ${String(n)}`,
      sight: "Limited view: real-time data may be out of date",
      line: (l: string, lamp: string) => `Line ${l}: ${lamp}`,
      dep: "departures",
      arr: "arrivals",
      green: "Nothing reported by our sources – no guarantee",
      few: "Too few trips to judge",
      lines: "Lamp per line",
      long: "Long-distance",
    },
    parking: "Parking and charging",
    flags: { has_parking: "car park", has_bicycle_parking: "bicycle parking", has_car_rental: "car rental", has_taxi_rank: "taxi rank" } as Record<string, string>,
    perDb: "per DB",
    nearby: (lat: string, lon: string) => `Car parks and charging points nearby: find_parking or find_charging_station with lat ${lat}, lon ${lon}.`,
    asOf: "As of",
  }, ru: { page: "Страница вокзала", category: (c: number) => `категория вокзала ${String(c)} (Bahnhofskategorie)`, stepFree: "Без ступеней сейчас", stepFreeNeutral: "Доступ без ступеней", reachable: "доступно без ступеней", reachableUnknown: "без ступеней по реестру, состояние лифта неизвестно", blocked: "сейчас не без ступеней, лифт не работает", stepless: { yes: "Доступ без ступеней по данным DB: да", partial: "Доступ без ступеней по данным DB: частично", no: "Доступ без ступеней по данным DB: нет" }, lifts: "Лифты и эскалаторы", kind: { elevator: "Лифт", escalator: "Эскалатор", travelator: "Траволатор", other: "Оборудование" }, noLocation: "место не указано", state: { inactive: "не работает", active: "работает", unknown: "состояние неизвестно" }, reason: "причина", back: "ожидается снова", platforms: "Платформы", track: "Путь", facts: { yes: "без ступеней", partial: "частично без ступеней", no: "со ступенями", unknown: "доступ без ступеней неизвестен" }, height: (h: { readonly min: number; readonly max: number }) => `высота платформы ${h.min === h.max ? String(h.min) : `${String(h.min)}–${String(h.max)}`} см`, departures: "Отправления", cancelled: "отменён", onTime: "вовремя", noForecast: "без данных о задержке", plan: "только по расписанию", instead: "вместо", replacement: "замещающий транспорт", alerts: "Сообщения о сбоях", here: "на вокзале", until: "до", linesWord: "линии", more: (n: number) => `… и ещё ${String(n)}`, ampel: "Светофор железной дороги (Bahn-Ampel)", lamp: { red: "Красный", yellow: "Жёлтый", green: "Зелёный", unknown: "Серый" } as Record<Lamp, string>, ampelWhy: { late: (m: number, n: number, of: number) => `Опоздание более ${String(m)} мин: ${String(n)} из ${String(of)}`, cancelled: (n: number, of: number) => `Отменено: ${String(n)} из ${String(of)}`, median: (m: number) => `Медианная задержка: ${String(m)} мин`, platform: (n: number) => `Смена пути: ${String(n)}`, alert: (n: number) => `Сообщения о сбоях: ${String(n)}`, sight: "Обзор ограничен: данные реального времени могут быть устаревшими", line: (l: string, lamp: string) => `Линия ${l}: ${lamp}`, dep: "отправления", arr: "прибытия", green: "Наши источники ничего не сообщают — без гарантии", few: "Слишком мало поездок для вывода", lines: "Светофор по линиям", long: "Дальнее сообщение", }, parking: "Парковка и зарядка", flags: { has_parking: "парковка", has_bicycle_parking: "велопарковка", has_car_rental: "прокат автомобилей", has_taxi_rank: "стоянка такси" } as Record<string, string>, perDb: "по данным DB", nearby: (lat: string, lon: string) => `Паркинги и зарядные станции поблизости: find_parking или find_charging_station с lat ${lat}, lon ${lon}.`, asOf: "По состоянию на", }, bg: { page: "Страница на гарата", category: (c: number) => `категория на гарата ${String(c)} (Bahnhofskategorie)`, stepFree: "Без стъпала сега", stepFreeNeutral: "Достъп без стъпала", reachable: "достъпно без стъпала", reachableUnknown: "без стъпала според регистъра, състоянието на асансьора е неизвестно", blocked: "в момента не е без стъпала, асансьорът не работи", stepless: { yes: "Достъп без стъпала според DB: да", partial: "Достъп без стъпала според DB: частично", no: "Достъп без стъпала според DB: не" }, lifts: "Асансьори и ескалатори", kind: { elevator: "Асансьор", escalator: "Ескалатор", travelator: "Движеща се пътека", other: "Съоръжение" }, noLocation: "не е посочено място", state: { inactive: "не работи", active: "работи", unknown: "състоянието е неизвестно" }, reason: "причина", back: "очаква се отново", platforms: "Перони", track: "Коловоз", facts: { yes: "без стъпала", partial: "частично без стъпала", no: "със стъпала", unknown: "достъпът без стъпала е неизвестен" }, height: (h: { readonly min: number; readonly max: number }) => `височина на перона ${h.min === h.max ? String(h.min) : `${String(h.min)}–${String(h.max)}`} см`, departures: "Заминавания", cancelled: "отменен", onTime: "навреме", noForecast: "без данни за закъснение", plan: "само по разписание", instead: "вместо", replacement: "заместващ транспорт", alerts: "Съобщения за смущения", here: "на гарата", until: "до", linesWord: "линии", more: (n: number) => `… и още ${String(n)}`, ampel: "Светофар на железницата (Bahn-Ampel)", lamp: { red: "Червено", yellow: "Жълто", green: "Зелено", unknown: "Сиво" } as Record<Lamp, string>, ampelWhy: { late: (m: number, n: number, of: number) => `Закъснение над ${String(m)} мин: ${String(n)} от ${String(of)}`, cancelled: (n: number, of: number) => `Отменени: ${String(n)} от ${String(of)}`, median: (m: number) => `Медианно закъснение: ${String(m)} мин`, platform: (n: number) => `Смяна на коловоз: ${String(n)}`, alert: (n: number) => `Съобщения за смущения: ${String(n)}`, sight: "Ограничена видимост: данните в реално време може да са остарели", line: (l: string, lamp: string) => `Линия ${l}: ${lamp}`, dep: "заминавания", arr: "пристигания", green: "Нашите източници не съобщават нищо — без гаранция", few: "Твърде малко пътувания за оценка", lines: "Светофар по линии", long: "Далечни разстояния", }, parking: "Паркиране и зареждане", flags: { has_parking: "паркинг", has_bicycle_parking: "паркинг за велосипеди", has_car_rental: "коли под наем", has_taxi_rank: "стоянка за таксита" } as Record<string, string>, perDb: "според DB", nearby: (lat: string, lon: string) => `Паркинги и зарядни станции наблизо: find_parking или find_charging_station с lat ${lat}, lon ${lon}.`, asOf: "Към", }, uk: { page: "Сторінка вокзалу", category: (c: number) => `категорія вокзалу ${String(c)} (Bahnhofskategorie)`, stepFree: "Без сходинок зараз", stepFreeNeutral: "Доступ без сходинок", reachable: "доступно без сходинок", reachableUnknown: "без сходинок за реєстром, стан ліфта невідомий", blocked: "зараз не без сходинок, ліфт не працює", stepless: { yes: "Доступ без сходинок за даними DB: так", partial: "Доступ без сходинок за даними DB: частково", no: "Доступ без сходинок за даними DB: ні" }, lifts: "Ліфти й ескалатори", kind: { elevator: "Ліфт", escalator: "Ескалатор", travelator: "Траволатор", other: "Обладнання" }, noLocation: "місце не вказано", state: { inactive: "не працює", active: "працює", unknown: "стан невідомий" }, reason: "причина", back: "очікується знову", platforms: "Платформи", track: "Колія", facts: { yes: "без сходинок", partial: "частково без сходинок", no: "зі сходинками", unknown: "доступ без сходинок невідомий" }, height: (h: { readonly min: number; readonly max: number }) => `висота платформи ${h.min === h.max ? String(h.min) : `${String(h.min)}–${String(h.max)}`} см`, departures: "Відправлення", cancelled: "скасовано", onTime: "вчасно", noForecast: "без даних про затримку", plan: "лише за розкладом", instead: "замість", replacement: "замісний транспорт", alerts: "Повідомлення про збої", here: "на вокзалі", until: "до", linesWord: "лінії", more: (n: number) => `… і ще ${String(n)}`, ampel: "Світлофор залізниці (Bahn-Ampel)", lamp: { red: "Червоний", yellow: "Жовтий", green: "Зелений", unknown: "Сірий" } as Record<Lamp, string>, ampelWhy: { late: (m: number, n: number, of: number) => `Запізнення понад ${String(m)} хв: ${String(n)} з ${String(of)}`, cancelled: (n: number, of: number) => `Скасовано: ${String(n)} з ${String(of)}`, median: (m: number) => `Медіанна затримка: ${String(m)} хв`, platform: (n: number) => `Зміна колії: ${String(n)}`, alert: (n: number) => `Повідомлення про збої: ${String(n)}`, sight: "Огляд обмежений: дані реального часу можуть бути застарілими", line: (l: string, lamp: string) => `Лінія ${l}: ${lamp}`, dep: "відправлення", arr: "прибуття", green: "Наші джерела нічого не повідомляють — без гарантії", few: "Замало поїздок для висновку", lines: "Світлофор за лініями", long: "Далеке сполучення", }, parking: "Паркування й зарядка", flags: { has_parking: "парковка", has_bicycle_parking: "велопарковка", has_car_rental: "прокат автомобілів", has_taxi_rank: "стоянка таксі" } as Record<string, string>, perDb: "за даними DB", nearby: (lat: string, lon: string) => `Паркінги й зарядні станції поблизу: find_parking або find_charging_station з lat ${lat}, lon ${lon}.`, asOf: "Станом на", }, ro: { page: "Pagina gării", category: (c: number) => `categoria gării ${String(c)} (Bahnhofskategorie)`, stepFree: "Fără trepte acum", stepFreeNeutral: "Acces fără trepte", reachable: "fără trepte", reachableUnknown: "fără trepte conform inventarului, starea liftului necunoscută", blocked: "momentan nu fără trepte, lift defect", stepless: { yes: "Acces fără trepte conform DB: da", partial: "Acces fără trepte conform DB: parțial", no: "Acces fără trepte conform DB: nu" }, lifts: "Lifturi și scări rulante", kind: { elevator: "Lift", escalator: "Scară rulantă", travelator: "Bandă rulantă", other: "Echipament" }, noLocation: "loc neindicat", state: { inactive: "defect", active: "funcționează", unknown: "stare necunoscută" }, reason: "motiv", back: "revine probabil", platforms: "Peroane", track: "Linia", facts: { yes: "fără trepte", partial: "parțial fără trepte", no: "cu trepte", unknown: "acces fără trepte necunoscut" }, height: (h: { readonly min: number; readonly max: number }) => `înălțimea peronului ${h.min === h.max ? String(h.min) : `${String(h.min)}–${String(h.max)}`} cm`, departures: "Plecări", cancelled: "anulat", onTime: "la timp", noForecast: "fără cifră de întârziere", plan: "doar după orar", instead: "în loc de", replacement: "transport înlocuitor", alerts: "Avertizări de serviciu", here: "în gară", until: "până la", linesWord: "linii", more: (n: number) => `… și încă ${String(n)}`, ampel: "Semaforul feroviar (Bahn-Ampel)", lamp: { red: "Roșu", yellow: "Galben", green: "Verde", unknown: "Gri" } as Record<Lamp, string>, ampelWhy: { late: (m: number, n: number, of: number) => `Peste ${String(m)} min întârziere: ${String(n)} din ${String(of)}`, cancelled: (n: number, of: number) => `Anulate: ${String(n)} din ${String(of)}`, median: (m: number) => `Întârziere mediană: ${String(m)} min`, platform: (n: number) => `Schimbări de linie: ${String(n)}`, alert: (n: number) => `Avertizări de perturbare: ${String(n)}`, sight: "Vizibilitate limitată: datele în timp real pot fi învechite", line: (l: string, lamp: string) => `Linia ${l}: ${lamp}`, dep: "plecări", arr: "sosiri", green: "Nimic raportat de sursele noastre — fără garanție", few: "Prea puține curse pentru o evaluare", lines: "Semafor pe linie", long: "Lung parcurs", }, parking: "Parcare și încărcare", flags: { has_parking: "parcare", has_bicycle_parking: "parcare de biciclete", has_car_rental: "închirieri auto", has_taxi_rank: "stație de taxi" } as Record<string, string>, perDb: "conform DB", nearby: (lat: string, lon: string) => `Parcări și stații de încărcare în apropiere: find_parking sau find_charging_station cu lat ${lat}, lon ${lon}.`, asOf: "Situația la", }, tr: { page: "İstasyon sayfası", category: (c: number) => `istasyon kategorisi ${String(c)} (Bahnhofskategorie)`, stepFree: "Şu anda basamaksız", stepFreeNeutral: "Basamaksız erişim", reachable: "basamaksız", reachableUnknown: "envantere göre basamaksız, asansör durumu bilinmiyor", blocked: "şu anda basamaksız değil, asansör arızalı", stepless: { yes: "DB'ye göre basamaksız erişim: evet", partial: "DB'ye göre basamaksız erişim: kısmen", no: "DB'ye göre basamaksız erişim: hayır" }, lifts: "Asansörler ve yürüyen merdivenler", kind: { elevator: "Asansör", escalator: "Yürüyen merdiven", travelator: "Yürüyen bant", other: "Donanım" }, noLocation: "konum belirtilmemiş", state: { inactive: "arızalı", active: "çalışıyor", unknown: "durum bilinmiyor" }, reason: "neden", back: "beklenen dönüş", platforms: "Peronlar", track: "Peron", facts: { yes: "basamaksız", partial: "kısmen basamaksız", no: "basamaklı", unknown: "basamaksız erişim bilinmiyor" }, height: (h: { readonly min: number; readonly max: number }) => `peron yüksekliği ${h.min === h.max ? String(h.min) : `${String(h.min)}–${String(h.max)}`} cm`, departures: "Kalkışlar", cancelled: "iptal", onTime: "zamanında", noForecast: "gecikme bilgisi yok", plan: "yalnızca tarife", instead: "yerine", replacement: "yerine servis", alerts: "Aksaklık bildirimleri", here: "istasyonda", until: "bitiş:", linesWord: "hatlar", more: (n: number) => `… ve ${String(n)} tane daha`, ampel: "Demiryolu lambası (Bahn-Ampel)", lamp: { red: "Kırmızı", yellow: "Sarı", green: "Yeşil", unknown: "Gri" } as Record<Lamp, string>, ampelWhy: { late: (m: number, n: number, of: number) => `${String(m)} dk'dan fazla gecikmeli: ${String(of)} seferden ${String(n)}`, cancelled: (n: number, of: number) => `İptal: ${String(of)} seferden ${String(n)}`, median: (m: number) => `Medyan gecikme: ${String(m)} dk`, platform: (n: number) => `Peron değişikliği: ${String(n)}`, alert: (n: number) => `Aksaklık bildirimleri: ${String(n)}`, sight: "Sınırlı görüş: anlık veriler güncel olmayabilir", line: (l: string, lamp: string) => `Hat ${l}: ${lamp}`, dep: "kalkışlar", arr: "varışlar", green: "Kaynaklarımız bir şey bildirmiyor — garanti değildir", few: "Değerlendirme için çok az sefer", lines: "Hat başına lamba", long: "Uzun mesafe", }, parking: "Park ve şarj", flags: { has_parking: "otopark", has_bicycle_parking: "bisiklet parkı", has_car_rental: "araç kiralama", has_taxi_rank: "taksi durağı" } as Record<string, string>, perDb: "DB'ye göre", nearby: (lat: string, lon: string) => `Yakındaki otoparklar ve şarj noktaları: lat ${lat}, lon ${lon} ile find_parking veya find_charging_station.`, asOf: "Veri zamanı", },
} as const;
}

/** The alerts' share-alike subject (describe_station's), after the board's and alone. */
function SUBJECT() {
  return {
  alerts: { de: "die DELFI-Störungsmeldungen", en: "the DELFI service alerts", ru: `сообщения DELFI о сбоях`, bg: `съобщенията за смущения на DELFI`, uk: `повідомлення DELFI про збої`, ro: `avertizările de serviciu DELFI`, tr: `DELFI aksaklık bildirimleri` },
  alertsAlone: { de: "Die DELFI-Störungsmeldungen", en: "The DELFI service alerts", ru: `Сообщения DELFI о сбоях`, bg: `Съобщенията за смущения на DELFI`, uk: `Повідомлення DELFI про збої`, ro: `Avertizările de serviciu DELFI`, tr: `DELFI aksaklık bildirimleri` },
} as const;
}

const stamp = (iso: string, language: Language, now: Date): string => `${W()[language].asOf} ${standTime(iso, language, now)}`;
/** A section's " (As of …)": nothing where the API gives the section no time of its own (never another time in its place). */
const dated = (iso: string | null, language: Language, now: Date): string => (iso === null ? "" : ` (${stamp(iso, language, now)})`);

/** Today's platformLabel: the tracks a platform serves ("Platform 4/5"), else the inventory's name. */
export function platformLabel(p: { readonly tracks: readonly string[]; readonly name: string | null }, language: Language): string {
  return p.tracks.length > 0 ? `${W()[language].track} ${p.tracks.join("/")}` : (p.name ?? W()[language].track);
}

/** Today's liftLabel: DB's German words on a German answer, else the kind and tracks, else DB's words (in English where the glossary finishes them, else quoted), "no location given" only where DB gives none. */
export function liftLabel(u: T.StationPageLift, language: Language): string {
  const kinds: Readonly<Record<string, string>> = W()[language].kind;
  const kind = kinds[u.kind] ?? W()[language].kind.other;
  if (language === "de" && u.description !== null && u.description !== "") return `${kind} ${u.description}`;
  if (u.tracks.length > 0) return `${kind} (${W()[language].track} ${u.tracks.join("/")})`;
  // No tracks, but DB's position words: those translated, else in English where the glossary finishes them, else quoted.
  if (u.description !== null && u.description !== "") return `${kind} ${unitPlace(language, u.description, u.descriptionTranslation)}`;
  return `${kind} (${W()[language].noLocation})`;
}

/** Today's departureLine. */
export function departureLine(r: T.StationPageDeparture, now: Date, language: Language): string {
  const w = W()[language];
  const state = r.cancelled ? w.cancelled : r.delayMin !== null && r.delayMin !== 0 ? `${r.delayMin > 0 ? "+" : ""}${String(r.delayMin)} min` : r.delayMin === 0 ? w.onTime : r.noForecast ? w.noForecast : w.plan;
  const platform = r.platform === null ? "" : `, ${w.track} ${r.platform}${r.plannedPlatform === null ? "" : ` (${w.instead} ${r.plannedPlatform})`}`;
  const line = `${r.replacementBus ? `${w.replacement} ` : ""}${r.line ?? ""}`.trim();
  return `- ${standTime(r.planned, language, now)} ${line}${alsoNamed(r, language)}${r.destination === null ? "" : ` → ${r.destination}`}${platform}: ${state}`;
}

/** A lamp's colour; one not known here as none. */
const lampWord = (lamp: string | undefined, language: Language): string => wordOf(W()[language].lamp, lamp) ?? W()[language].lamp.unknown;

/** Today's railReasonLine; "" for a kind of reason not known here. */
export function railReasonLine(r: T.RailReason, language: Language): string {
  const w = W()[language].ampelWhy;
  const side = (s: "dep" | "arr" | "both" | undefined): string => (s === undefined || s === "both" ? "" : ` (${s === "dep" ? w.dep : w.arr})`);
  switch (r.kind) {
    case "late": return w.late(LATE_OVER_MIN, r.n ?? 0, r.of ?? 0) + side(r.side);
    case "cancelled": return w.cancelled(r.n ?? 0, r.of ?? 0) + side(r.side);
    case "median": return w.median(r.min ?? 0);
    case "platform": return w.platform(r.n ?? 0);
    case "alert": return w.alert(r.n ?? 0);
    case "sight": return w.sight;
    case "line": return w.line(r.long === true ? w.long : (r.line ?? ""), lampWord(r.lamp, language));
    default: return "";
  }
}

function listed<X>(items: readonly X[], line: (x: X) => string, language: Language): string[] {
  const shown = items.slice(0, LIST_SHOWN).map(line);
  return items.length > LIST_SHOWN ? [...shown, W()[language].more(items.length - LIST_SHOWN)] : shown;
}

/** Exactly the share-alike sections shown: the board's live figures (the realtime sources credited so), the alerts, or both. */
export function shareAlikeSubjectOf(page: NonNullable<T.StationPage>, language: Language, credits: readonly Attribution[]): string | undefined {
  const board = new Set(page.sections.find((s) => s.id === "departures")?.sources ?? []);
  const alerts = page.sections.some((s) => s.id === "service_alerts" && (s.alerts ?? []).length > 0);
  const live = liveShareAlikeSubject(language, credits, board);
  if (live === undefined) return alerts ? SUBJECT().alertsAlone[language] : undefined;
  return alerts ? namesList([live, SUBJECT().alerts[language]], language) : live;
}

/**
 * The page as the API sends it (StationPageEnvelope.data, each section's content under its own key) in the
 * sections' words above. The API carries no lift reason, return time or tracks and no rail-replacement flag: those
 * parts are left out, never guessed. A planned platform is said only where the API says the platform changed. A
 * section without its own time (asOf null) keeps none: it is said undated, or left out where it holds nothing.
 */
export function pageFromApi(page: NonNullable<T.ApiStationPage>, stationName: string): NonNullable<T.StationPage> {
  const sections = page.sections.map((s): T.StationPageSection => {
    const base = { id: s.id, asOf: s.asOf, sources: s.sources };
    switch (s.id) {
      case "header": {
        const h = s.header;
        return h === undefined ? base : { ...base, name: h.name, street: h.street, zipcode: h.zipcode, city: h.city, land: h.land, category: h.category, evaNo: h.eva };
      }
      case "rail_ampel": return s.railAmpel === undefined ? base : { ...base, lamp: s.railAmpel.lamp, reasons: s.railAmpel.reasons, lines: s.railAmpel.lines };
      case "step_free_now": {
        const f = s.stepFreeNow;
        const access = f?.steplessAccess;
        return f === undefined ? base : { ...base, platforms: f.platforms, blocked: f.blocked, steplessAccess: access === "yes" || access === "partial" || access === "no" || access === "unknown" ? access : null };
      }
      case "lifts": return { ...base, units: (s.lifts ?? []).map((u) => ({ kind: u.kind, description: u.position, ...(u.positionTranslation === undefined ? {} : { descriptionTranslation: u.positionTranslation }), tracks: [], state: u.state, reason: null, resumeAt: null })) };
      case "platforms": return { ...base, platforms: (s.platforms?.stations ?? []).flatMap((st) => st.list.map((p) => ({ tracks: p.tracks, name: p.name, stepFree: p.stated ? p.facts.stepFree : "unknown", heightCm: p.heightCm }))) };
      case "departures": return { ...base, rows: (s.departures ?? []).map((d) => ({ planned: d.plannedAt, line: d.line, destination: d.destination, platform: d.platform, plannedPlatform: d.platformChanged ? d.plannedPlatform : null, delayMin: d.delayMin, cancelled: d.cancelled, noForecast: d.noForecast, replacementBus: false, ...(d.otherNames === undefined ? {} : { otherNames: d.otherNames }) })) };
      case "service_alerts": return { ...base, alerts: s.alerts ?? [] };
      case "parking_charging": return { ...base, facilities: s.facilities?.flags ?? [], point: s.facilities?.location ?? null };
      default: return base;
    }
  });
  return { station: { name: sections.find((x) => x.id === "header")?.name ?? stationName }, pageUrl: page.pageUrl, sections };
}

/** The page's sections in today's words, in the page's order. */
/** The lifts the text lists, as data; nothing where the page has none. */
export function liftsData(page: NonNullable<T.StationPage>, language: Language): { structured?: Record<string, unknown> } {
  const units = page.sections.flatMap((s) => (s.id === "lifts" ? s.units ?? [] : []));
  if (units.length === 0) return {};
  return { structured: { lifts: units.slice(0, LIST_SHOWN).map((u) => ({ kind: u.kind, ...placeData(language, u.description, u.descriptionTranslation), state: u.state })), moreLifts: units.length > LIST_SHOWN } };
}

export function stationPageSectionsText(page: NonNullable<T.StationPage>, language: Language, now: Date): string {
  const w = W()[language];
  const out: string[] = [];
  for (const s of page.sections) {
    switch (s.id) {
      case "header": {
        // A stop no station page lists has no page (pageUrl null): its name alone, never "null" as an address.
        out.push(page.pageUrl === null ? (s.name ?? page.station.name) : `${s.name ?? page.station.name} — ${w.page}: ${page.pageUrl}`);
        const address = [s.street ?? null, [s.zipcode ?? null, s.city ?? null].filter((x) => x !== null && x !== "").join(" ")].filter((x) => x !== null && x !== "").join(", ");
        const facts = [address, s.land ?? null, s.category === undefined || s.category === null ? null : w.category(s.category), s.evaNo === undefined || s.evaNo === null ? null : `EVA ${s.evaNo}`]
          .filter((x): x is string => x !== null && x !== "");
        if (facts.length > 0) out.push(facts.join(" · "));
        break;
      }
      case "rail_ampel": {
        // No time and nothing held: no lamp was read, so none is said (never "too few trips").
        if (s.asOf === null && (s.reasons ?? []).length === 0 && (s.lines ?? []).length === 0 && (s.lamp ?? "unknown") === "unknown") break;
        const reasons = (s.reasons ?? []).map((x) => railReasonLine(x, language)).filter((x) => x !== "");
        const lamp = s.lamp ?? "unknown";
        const sentence = reasons.length > 0 ? reasons.join(" · ") : (s.reasons ?? []).length > 0 ? undefined : wordOf({ green: w.ampelWhy.green, yellow: w.ampelWhy.few, red: w.ampelWhy.few, unknown: w.ampelWhy.few }, lamp);
        out.push("", `${w.ampel}: ${lampWord(lamp, language)}${sentence === undefined ? "" : ` — ${sentence}`}${dated(s.asOf, language, now)}`);
        const lines = s.lines ?? [];
        if (lines.length > 0) out.push(`${w.ampelWhy.lines}: ${lines.map((l) => `${l.long ? w.ampelWhy.long : l.line} ${lampWord(l.lamp, language)}`).join(", ")}`);
        break;
      }
      case "step_free_now": {
        const ok = s.platforms ?? [];
        const blocked = s.blocked ?? [];
        if (s.asOf === null && ok.length === 0 && blocked.length === 0 && wordOf<string>(w.stepless, s.steplessAccess) === undefined) break;
        // "out" stands among the blocked ones; any other word than these does not confirm the lift
        const works = (p: T.StationPagePlatform): boolean => p.lift === undefined || p.lift === "ok" || p.lift === "none";
        const confirmed = ok.filter(works);
        const unknownLift = ok.filter((p) => !works(p));
        const label = (p: T.StationPagePlatform): string => platformLabel(p, language);
        out.push("", `${confirmed.length > 0 ? w.stepFree : w.stepFreeNeutral}${dated(s.asOf, language, now)}:`);
        if (confirmed.length > 0) out.push(`- ${w.reachable}: ${confirmed.map(label).join(", ")}`);
        if (unknownLift.length > 0) out.push(`- ${w.reachableUnknown}: ${unknownLift.map(label).join(", ")}`);
        if (blocked.length > 0) out.push(`- ${w.blocked}: ${blocked.map(label).join(", ")}`);
        const stepless = s.steplessAccess ?? null;
        const access = wordOf<string>(w.stepless, stepless);
        if (ok.length === 0 && blocked.length === 0 && access !== undefined) out.push(`- ${access}`);
        break;
      }
      case "lifts": {
        const units = s.units ?? [];
        if (units.length === 0) break;
        const liftLine = (u: T.StationPageLift): string => {
          const extra = [u.reason === null ? null : `${w.reason}: ${u.reason}`, u.resumeAt === null ? null : `${w.back} ${standTime(u.resumeAt, language, now)}`].filter((x): x is string => x !== null);
          return `- ${liftLabel(u, language)}: ${wordOf<string>(w.state, u.state) ?? w.state.unknown}${extra.length === 0 ? "" : ` (${extra.join("; ")})`}`;
        };
        out.push("", `${w.lifts}${dated(s.asOf, language, now)}:`, ...listed(units, liftLine, language), ...machineNote(units.slice(0, LIST_SHOWN).some((u) => u.description !== null && u.tracks.length === 0 && byMachine(u.descriptionTranslation, language)), language));
        break;
      }
      case "platforms": {
        const platforms = s.platforms ?? [];
        if (platforms.length === 0) break;
        out.push("", `${w.platforms}${dated(s.asOf, language, now)}:`);
        out.push(...listed(platforms, (p) => `- ${platformLabel(p, language)}: ${w.facts[p.stepFree ?? "unknown"]}${p.heightCm === undefined || p.heightCm === null ? "" : `, ${w.height(p.heightCm)}`}`, language));
        break;
      }
      case "departures": {
        const rows = s.rows ?? [];
        if (rows.length === 0) break;
        out.push("", `${w.departures}${dated(s.asOf, language, now)}:`, ...rows.map((r) => departureLine(r, now, language)));
        break;
      }
      case "service_alerts": {
        const alerts = s.alerts ?? [];
        if (alerts.length === 0) break;
        const line = (m: T.StationPageAlert): string => {
          const where = m.atStation ? `${w.here}: ` : m.lines.length > 0 ? `${w.linesWord} ${m.lines.join(", ")}: ` : "";
          return `- ${where}${alertHead(m, language)}${m.until === null ? "" : ` (${w.until} ${standTime(m.until, language, now)})`}`;
        };
        out.push("", `${w.alerts}${dated(s.asOf, language, now)}:`, ...listed(alerts, line, language), ...machineNote(alerts.slice(0, LIST_SHOWN).some((m) => byMachine(m.headerTranslation, language)), language));
        break;
      }
      case "parking_charging": {
        const flags = s.facilities ?? [];
        const point = s.point ?? null;
        if (flags.length === 0 && point === null) break;
        out.push("", `${w.parking}:`);
        if (flags.length > 0) out.push(`- ${w.perDb}: ${flags.map((f) => w.flags[f] ?? f).join(", ")}`);
        if (point !== null) out.push(`- ${w.nearby(point.lat.toFixed(5), point.lon.toFixed(5))}`);
        break;
      }
      default:
        break;
    }
  }
  return out.join("\n");
}
