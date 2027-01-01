/**
 * describe_station's answer, in today's server's words and sections (main tools/describe_station.ts): the station
 * and its facts, the lifts and escalators (out of service first), the next departures, and where to look for parking
 * and charging, each section after a blank line and with its own "Stand".
 *
 * Not in the contract, so not said (scratchpad api-gap.md, lane A): the station page's address (its slug), the
 * street address and DB's station category, the rail Ampel, step-free access and platforms, the service alerts,
 * and DB's own parking facts ("laut DB: Parkplatz, Taxistand").
 */
import { stopName } from "./place-name.js";
import { unitCalled } from "./facilities.js";
import type { DataMeta } from "../api/client.js";
import type * as T from "../api/types.js";
import { berlinTime, standTime, type Language } from "../presentation.js";
import { alsoNamed, shownDestination, trainName } from "./departure-words.js";
import { LAENDER as PLACE_LAENDER } from "./find-place.js";
import { collator } from "../formatters.js";

function W() {
  return {
  de: {
    lifts: "Aufzüge und Fahrtreppen", kind: { elevator: "Aufzug", escalator: "Fahrtreppe", travelator: "Fahrsteig", other: "Anlage" } as Record<string, string>,
    track: "Gleis", noLocation: "keine Ortsangabe", state: { inactive: "außer Betrieb", active: "in Betrieb", unknown: "Zustand unbekannt" } as Record<string, string>,
    departures: "Abfahrten", cancelled: "fällt aus", onTime: "pünktlich", plan: "nach Fahrplan", instead: "statt",
    parking: "Parken und Laden",
    nearby: (lat: string, lon: string) => `Parkhäuser und Ladesäulen in der Nähe: find_parking bzw. find_charging_station mit lat ${lat}, lon ${lon}.`,
    stand: (t: string) => `Stand ${t}`, more: (n: number) => `… und ${n} weitere`,
  },
  en: {
    lifts: "Lifts and escalators", kind: { elevator: "Lift", escalator: "Escalator", travelator: "Moving walkway", other: "Unit" } as Record<string, string>,
    track: "Platform", noLocation: "no location given", state: { inactive: "out of service", active: "in service", unknown: "state unknown" } as Record<string, string>,
    departures: "Departures", cancelled: "cancelled", onTime: "on time", plan: "timetable only", instead: "instead of",
    parking: "Parking and charging",
    nearby: (lat: string, lon: string) => `Car parks and charging points nearby: find_parking or find_charging_station with lat ${lat}, lon ${lon}.`,
    stand: (t: string) => `As of ${t}`, more: (n: number) => `… and ${n} more`,
  },
  ru: {
    lifts: "Лифты и эскалаторы", kind: { elevator: "Лифт", escalator: "Эскалатор", travelator: "Траволатор", other: "Установка" } as Record<string, string>,
    track: "путь", noLocation: "место не указано", state: { inactive: "не работает", active: "работает", unknown: "состояние неизвестно" } as Record<string, string>,
    departures: "Отправления", cancelled: "отменён", onTime: "вовремя", plan: "только по расписанию", instead: "вместо",
    parking: "Парковка и зарядка",
    nearby: (lat: string, lon: string) => `Парковки и зарядные станции поблизости: find_parking или find_charging_station с lat ${lat}, lon ${lon}.`,
    stand: (t: string) => `По состоянию на ${t}`, more: (n: number) => `… и ещё ${n}`,
  },
  bg: {
    lifts: "Асансьори и ескалатори", kind: { elevator: "Асансьор", escalator: "Ескалатор", travelator: "Подвижна пътека", other: "Съоръжение" } as Record<string, string>,
    track: "коловоз", noLocation: "без посочено място", state: { inactive: "не работи", active: "работи", unknown: "състояние неизвестно" } as Record<string, string>,
    departures: "Заминаващи", cancelled: "отменен", onTime: "навреме", plan: "само по разписание", instead: "вместо",
    parking: "Паркиране и зареждане",
    nearby: (lat: string, lon: string) => `Паркинги и зарядни станции наблизо: find_parking или find_charging_station с lat ${lat}, lon ${lon}.`,
    stand: (t: string) => `Към ${t}`, more: (n: number) => `… и още ${n}`,
  },
  uk: {
    lifts: "Ліфти та ескалатори", kind: { elevator: "Ліфт", escalator: "Ескалатор", travelator: "Траволатор", other: "Установка" } as Record<string, string>,
    track: "колія", noLocation: "місце не вказано", state: { inactive: "не працює", active: "працює", unknown: "стан невідомий" } as Record<string, string>,
    departures: "Відправлення", cancelled: "скасовано", onTime: "вчасно", plan: "лише за розкладом", instead: "замість",
    parking: "Паркування та заряджання",
    nearby: (lat: string, lon: string) => `Паркінги й зарядні станції поблизу: find_parking або find_charging_station з lat ${lat}, lon ${lon}.`,
    stand: (t: string) => `Станом на ${t}`, more: (n: number) => `… і ще ${n}`,
  },
  ro: {
    lifts: "Lifturi și scări rulante", kind: { elevator: "Lift", escalator: "Scară rulantă", travelator: "Bandă rulantă", other: "Instalație" } as Record<string, string>,
    track: "linia", noLocation: "fără loc indicat", state: { inactive: "scos din funcțiune", active: "în funcțiune", unknown: "stare necunoscută" } as Record<string, string>,
    departures: "Plecări", cancelled: "anulat", onTime: "la timp", plan: "doar după orar", instead: "în loc de",
    parking: "Parcare și încărcare",
    nearby: (lat: string, lon: string) => `Parcări și puncte de încărcare în apropiere: find_parking sau find_charging_station cu lat ${lat}, lon ${lon}.`,
    stand: (t: string) => `La ${t}`, more: (n: number) => `… și încă ${n}`,
  },
  tr: {
    lifts: "Asansörler ve yürüyen merdivenler", kind: { elevator: "Asansör", escalator: "Yürüyen merdiven", travelator: "Yürüyen bant", other: "Tesis" } as Record<string, string>,
    track: "peron", noLocation: "konum belirtilmemiş", state: { inactive: "hizmet dışı", active: "hizmette", unknown: "durum bilinmiyor" } as Record<string, string>,
    departures: "Kalkışlar", cancelled: "iptal", onTime: "zamanında", plan: "yalnızca tarifeye göre", instead: "yerine",
    parking: "Park ve şarj",
    nearby: (lat: string, lon: string) => `Yakındaki otoparklar ve şarj noktaları: lat ${lat}, lon ${lon} ile find_parking veya find_charging_station.`,
    stand: (t: string) => `${t} itibarıyla`, more: (n: number) => `… ve ${n} tane daha`,
  },
} as const;
}

/** At most this many lifts are listed (today's LIST_SHOWN). */
const LIST_SHOWN = 20;

/** The Land by the first two digits of the official district code (main AGS_LAENDER); built per call, so Stryker mutates it per test. */
export function LAENDER(): Readonly<Record<string, readonly [string, string]>> {
  return {
    "01": ["Schleswig-Holstein", "Schleswig-Holstein"], "02": ["Hamburg", "Hamburg"], "03": ["Niedersachsen", "Lower Saxony"], "04": ["Bremen", "Bremen"],
    "05": ["Nordrhein-Westfalen", "North Rhine-Westphalia"], "06": ["Hessen", "Hesse"], "07": ["Rheinland-Pfalz", "Rhineland-Palatinate"],
    "08": ["Baden-Württemberg", "Baden-Württemberg"], "09": ["Bayern", "Bavaria"], "10": ["Saarland", "Saarland"], "11": ["Berlin", "Berlin"],
    "12": ["Brandenburg", "Brandenburg"], "13": ["Mecklenburg-Vorpommern", "Mecklenburg-Western Pomerania"], "14": ["Sachsen", "Saxony"],
    "15": ["Sachsen-Anhalt", "Saxony-Anhalt"], "16": ["Thüringen", "Thuringia"],
  };
}

/** The tracks a unit's description names ("zu Gleis 4/5" → ["4", "5"], "Gleis 1-3" → ["1", "2", "3"]; main unitTracksOf). */
export function unitTracksOf(description: string | null): string[] {
  const m = description === null ? null : /\bGleis(?:e|en)?\s+(\d{1,3}[a-z]?(?:\s*(?:\/|-|,|und|u\.)\s*\d{1,3}[a-z]?)*)/iu.exec(description);
  if (m === null || m === undefined) return [];
  const out: string[] = [];
  for (const part of m[1]!.replace(/\s*(?:und|u\.)\s*/giu, "/").replace(/\s+/gu, "").split(/[/,]/u)) {
    const range = /^(\d{1,3})-(\d{1,3})$/u.exec(part);
    if (range !== null) {
      const a = Number(range[1]);
      const b = Number(range[2]);
      if (b >= a && b - a <= 12) for (let t = a; t <= b; t++) out.push(String(t));
      continue;
    }
    if (/^\d{1,3}[a-z]?$/iu.test(part)) out.push(part.toLowerCase());
  }
  return [...new Set(out)];
}

type Unit = T.StationFacilitiesData["facilities"][number] & { tracks: string[] };
function KINDS() {
  return ["elevator", "escalator", "travelator", "other"];
}
const rank = (u: Unit): number => (u.state === "inactive" ? 0 : u.state === "active" ? 2 : 1);
const firstTrack = (u: Unit): number => (u.tracks.length === 0 ? Number.POSITIVE_INFINITY : Number.parseInt(u.tracks[0]!, 10));
const kindIndex = (k: string): number => {
  const kinds = KINDS();
  return kinds.includes(k) ? kinds.indexOf(k) : kinds.length - 1;
};
/** Out of service first, then by kind, first track and name (main liftOrder). */
const liftOrder = (a: Unit, b: Unit): number => rank(a) - rank(b) || kindIndex(a.kind) - kindIndex(b.kind) || firstTrack(a) - firstTrack(b)
  || collator("de", { numeric: true }).compare(a.position ?? "", b.position ?? "") || a.id.localeCompare(b.id);

/** The unit by its kind and place as the API gives them; before it did, a German answer names it by DB's words, another by its kind and tracks. */
function liftLabel(u: Unit, language: Language): string {
  const w = W()[language];
  const kind = w.kind[u.kind] ?? w.kind["other"]!;
  if (u.position !== null && u.position !== "" && (language === "de" || u.place !== undefined || u.descriptionShown === false)) return unitCalled(language, kind, u);
  if (u.tracks.length > 0) return `${kind} (${w.track} ${u.tracks.join("/")})`;
  return `${kind} (${w.noLocation})`;
}

function departureLine(d: T.Departure, language: Language): string {
  const w = W()[language];
  const state = d.cancelled ? w.cancelled : d.delayMin !== null && d.delayMin !== 0 ? `${d.delayMin > 0 ? "+" : ""}${d.delayMin} min` : d.delayMin === 0 ? w.onTime : w.plan;
  const moved = d.platformChanged && typeof d.plannedPlatform === "string" && d.plannedPlatform !== d.platform ? ` (${w.instead} ${d.plannedPlatform})` : "";
  const platform = d.platform === null ? "" : `, ${w.track} ${d.platform}${moved}`;
  // A row without a live figure is the timetable's ("nach Fahrplan"); the contract does not tell a live row without a forecast apart.
  return `- ${[berlinTime(d.plannedAt), trainName(d) ?? d.line ?? ""].filter((x) => x !== "").join(" ")}${alsoNamed(d, language)} → ${shownDestination(d.destination, language)}${platform}: ${state}`;
}

const standOf = (meta: DataMeta, language: Language, now: Date): string => standTime(meta.asOf ?? meta.generatedAt, language, now);

export function stationPageText(language: Language, station: T.Station & { districtCode?: string | null },
  fac: { data: T.StationFacilitiesData; meta: DataMeta } | null, board: { data: T.Board; meta: DataMeta } | null, now: Date = new Date()): string {
  const w = W()[language];
  const text: string[] = [stopName(station, language, "station")];
  const land = station.districtCode === null || station.districtCode === undefined ? undefined : LAENDER()[station.districtCode.slice(0, 2)];
  // German and English by this table; the five further languages say the Land as find_place does.
  const landName = land === undefined ? null : language === "de" ? land[0] : language === "en" ? land[1] : PLACE_LAENDER()[station.districtCode!.slice(0, 2)]?.[language] ?? land[0];
  const facts = [landName, station.eva === null ? null : `EVA ${station.eva}`].filter((x): x is string => x !== null);
  if (facts.length > 0) text.push(facts.join(" · "));
  const units = (fac?.data.facilities ?? []).map((f) => ({ ...f, tracks: unitTracksOf(f.position) })).sort(liftOrder);
  if (fac !== null && units.length > 0) {
    const shown = units.slice(0, LIST_SHOWN).map((u) => `- ${liftLabel(u, language)}: ${w.state[u.state] ?? w.state["unknown"]!}`);
    text.push("", `${w.lifts} (${w.stand(standOf(fac.meta, language, now))}):`, ...shown, ...(units.length > LIST_SHOWN ? [w.more(units.length - LIST_SHOWN)] : []));
  }
  if (board !== null && board.data.departures.length > 0) {
    text.push("", `${w.departures} (${w.stand(standOf(board.meta, language, now))}):`, ...board.data.departures.map((d) => departureLine(d, language)));
  }
  text.push("", `${w.parking}:`, `- ${w.nearby(station.location.lat.toFixed(5), station.location.lon.toFixed(5))}`);
  return text.join("\n");
}
