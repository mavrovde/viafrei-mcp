/**
 * The tool handlers: each maps its catalogue arguments to one API operation (or a few), and renders the
 * envelope. No handler reads a database or calls a provider; get_train_departures (in `trains.ts`) asks the
 * API's live refresher for a fresh board. A tool whose operation the API contract lacks answers `notAvailable` and is listed in GAPS.
 */
import { departuresRefusal } from "./departures-input.js";
import { anyLive, BOARD, boardLine, boardNote, LIVE_SHARE_ALIKE_SUBJECT, timeBeside } from "./departure-words.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { ApiError, type DataMeta, type Envelope, type LatLon } from "../api/client.js";
import type * as T from "../api/types.js";
import { apiFailure, berlinDateTime, berlinTime, checkedStamp, creditPlace, datedTime, eur, km, standTime, toolError, toolResult, type Language } from "../presentation.js";
import { SID_CONDITION_NOTE, type ConsentOutcome } from "../sid-consent.js";
import { atParam, bool, isResult, looksLikeHouseNumber, num, placeMissing, placeUnknown, position, radiusM, str, strs, townCentre, type Args, type Handler, type ToolContext } from "./context.js";
import { getDrivingRules } from "./driving-rules.js";
import { landBySlug } from "../rules/lorry-ban-calendar.js";
import { findNearby, kmText, nearestFirst } from "./nearby.js";
import { roadStatusOf, roadStatusText } from "./road-status-words.js";
import { findPlace, LAENDER } from "./find-place.js";
import { flixBlock } from "./flix-words.js";
import { findCheapestFuel, findFuelStation } from "./fuel.js";
import { findChargingStation } from "./charging.js";
import { findHydrogenStation } from "./hydrogen.js";
import { facilitiesText } from "./facilities.js";
import { stationPageText } from "./station-page.js";
import { pageFromApi, shareAlikeSubjectOf, stationPageSectionsText } from "./station-sections.js";
import { stopWatchHandler } from "./stop-watch.js";
import { MAX_WATCHES, watchKeyError, watchOpened, type Resolved } from "./watch-words.js";
import { aroundText, asSummary, byLevel, DWD_SUMMARY_CREDIT, LOOKAHEAD_HOURS, MIN_LEVEL, noWarning, warningsHead } from "./weather-words.js";
import { findSpeedCameras } from "./speed-cameras.js";
import { getTrainDepartures } from "./trains.js";
import { landOf, regionOf } from "./region.js";
import { checkTransitDisruption } from "./transit.js";
import { findSharing } from "./sharing.js";
import { describeLocation } from "./location.js";
import { findDisabledBays } from "./parking-bays.js";
import { isStale, NOT_FULL_NOTE, osmCarParkBlock, osmCarParkFacility, parkingHead, parkingLine } from "./parking-words.js";
import { poiCategoryWord } from "./osm-words.js";
import { addressAnswer, normalizeName } from "./address-words.js";
import { hasEnglish, VERBATIM_BUDGET_CHARS, warningsList } from "./weather-block.js";
import { roadFamilies, roadForecastAnswer } from "./road-forecast.js";

const L = (language: Language, de: string, en: string): string => (language === "de" ? de : en);

function none(language: Language, metas: readonly DataMeta[], what: string, structured?: Record<string, unknown>): CallToolResult {
  return toolResult(L(language, `Keine ${what} gefunden.`, `No ${what} found.`), metas, language, structured === undefined ? {} : { structured });
}

/** Today's server's refusals of a station, stop or region it cannot find (#120 A1, 3.3): errors, verbatim. */
const NOT_KNOWN = {
  facilityStation: (q: string, language: Language) => toolError(L(language,
    `Einen Bahnhof oder eine Haltestelle "${q}" kenne ich nicht. Bitte den Namen so nennen, wie er am Bahnhof oder an der Haltestelle steht, mit der Stadt (z. B. "Köln Hbf", "Stuttgart Charlottenplatz").`,
    `I do not know a station or stop called "${q}". Please give the name as it appears at the station or stop, with the city (e.g. "Köln Hbf", "Stuttgart Charlottenplatz").`), "not_found"),
  station: (q: string, language: Language) => toolError(L(language,
    `Den Bahnhof "${q}" kenne ich nicht. Bitte den Namen so nennen, wie er am Bahnhof steht (z. B. "Köln Hbf").`,
    `I do not know a station called "${q}". Please give the name as it appears at the station (e.g. "Köln Hbf").`), "not_found"),
  eva: (eva: string, language: Language) => toolError(L(language,
    `Zu EVA ${eva} halten wir keinen Bahnhofseintrag. Aufzüge: check_station_facilities; Abfahrten: get_train_departures.`,
    `We hold no station record for EVA ${eva}. Lifts: check_station_facilities; departures: get_train_departures.`), "not_found"),
  stop: (q: string, language: Language) => toolError(stopUnknown(q, language), "not_found"),
};

function stopUnknown(q: string, language: Language): string {
  return L(language,
    `Die Haltestelle "${q}" kenne ich nicht. Bitte den Namen so nennen, wie er am Schild steht, am besten mit Ort (z. B. "Fulda Bahnhof", "München, Marienplatz").`,
    `I do not know a stop called "${q}". Please give the name as it appears on the sign, ideally with its town (e.g. "Fulda Bahnhof", "München, Marienplatz").`);
}

/** A session holds at most this many open watches, as today's server does. */
export { MAX_WATCHES };

export function situationLine(s: T.RoadSituation, language: Language): string {
  const until = s.validity.until === null ? "" : L(language, ` bis ${berlinDateTime(s.validity.until, language)}`, ` until ${berlinDateTime(s.validity.until, language)}`);
  const delay = s.delayMin === null ? "" : L(language, ` (+${s.delayMin} min)`, ` (+${s.delayMin} min)`);
  const where = [s.road ?? "", s.directionText ?? ""].filter((x) => x.trim() !== "").join(" ");
  // A provider code ("constructionWorks") is said by its kind; a situation with no road starts with its words.
  const what = isCode(s.headline) ? KIND[language][s.kind] ?? s.kind : s.headline;
  return `- ${where === "" ? "" : `${where}: `}${what} · ${streetOf(s, language)}${delay}${until}${s.distanceM === undefined ? "" : ` · ${km(s.distanceM, language)}`}`;
}

/**
 * Where a place's entry is (#290 A1, round Q9 "Stau in Köln": "Straßensperrung until 23/12/2026 · 400 m" named no
 * street): the publisher's subtitle, else the first line of its text, else its stretch on the road; "place not
 * given" where the source has none. A bare point is no street and is not read out.
 */
export function streetOf(s: T.RoadSituation, language: Language): string {
  const text = [s.subtitle ?? "", (s.descriptionShown ?? s.description ?? "").split("\n")[0] ?? ""].map((x) => x.trim()).find((x) => x !== "" && x !== s.headline.trim());
  if (text !== undefined) return excerpt(text, 100);
  return (s.position === undefined || s.position === null ? null : roadPlace({ ...s, location: null }, language)) ?? L(language, "Ort nicht angegeben", "place not given");
}

/**
 * A lorry rule's layer in words: the code is never read out. Built per call in a function declaration: a
 * module-level table (or arrow) is mutated statically, each mutant against the whole suite (STATIC_MAX in
 * scripts/mutation.mjs); in a function only the tests that read it run.
 */
function lorryLayer(language: Language): Record<string, string> {
  const words: Record<Language, Record<string, string>> = {
    de: { long_lorry: "Lang-Lkw-Positivnetz", restriction: "Beschränkung", priority_route: "Lkw-Vorrangroute", zone: "Lkw-Zone" },
    en: { long_lorry: "long-lorry positive network (Lang-Lkw-Positivnetz)", restriction: "restriction", priority_route: "lorry priority route (Lkw-Vorrangroute)", zone: "lorry zone" },
  };
  return words[language];
}

/** What a lorry restriction limits, in words; a kind not listed is said as published (open enumeration). Built per call, as lorryLayer. */
function lorryKind(language: Language): Record<string, string> {
  const words: Record<Language, Record<string, string>> = {
    de: { height: "Höhe", weight: "Gewicht", width: "Breite", length: "Länge", axle_load: "Achslast", ban: "Durchfahrtverbot" },
    en: { height: "height limit", weight: "weight limit", width: "width limit", length: "length limit", axle_load: "axle-load limit", ban: "no through traffic" },
  };
  return words[language];
}

/** One lorry rule: where, its layer, the publisher's words (else the figure as published), the direction it applies in. */
export function lorryLine(x: T.LorryRule, language: Language): string {
  const where = [x.road, x.street, x.municipality].filter((p): p is string => p !== null && p.trim() !== "").join(", ");
  const figure = x.value === null ? null : `${String(x.value).replace(".", language === "de" ? "," : ".")}${x.unit === null ? "" : ` ${x.unit}`}`;
  const kind = x.kind === null ? null : lorryKind(language)[x.kind] ?? x.kind;
  const words = x.publishedText ?? ([kind, figure].filter((p) => p !== null).join(" ") || null);
  const dir = x.direction === undefined || x.direction === null || x.direction.trim() === "" ? "" : ` (${x.direction})`;
  return `- ${where === "" ? "" : `${where}: `}${lorryLayer(language)[x.layer] ?? x.layer}${words === null ? "" : `: ${words}`}${dir}`;
}

/** The lamp's colour and its reason in words, as today's server says them (autobahn-ampel.ts); the code is never read out. */
function lampWords(language: Language): Record<string, string> {
  // Built per call, as lorryLayer: at module level each of its mutants is static and runs the whole suite.
  const words: Record<Language, Record<string, string>> = {
    de: { red: "Rot", amber: "Gelb", green: "Grün" },
    en: { red: "red", amber: "yellow", green: "green" },
  };
  return words[language];
}
const REASON: Record<Language, Record<string, string>> = {
  de: {
    road_closed: "Vollsperrung", ramp_closed: "Anschlussstelle gesperrt", safety: "Gefahr auf der Fahrbahn", bridge_closed: "Brücke gesperrt",
    long_jam: "Stau", jam: "Stau", weather_warning: "DWD-Warnung", slippery: "Glättegefahr", warning: "Verkehrsmeldung",
    narrowing: "Baustelle, Fahrbahn eingeengt", limited_sight: "eingeschränkte Sicht — eine Quelle ist nicht aktuell oder nicht lesbar",
  },
  en: {
    road_closed: "full closure", ramp_closed: "a junction ramp closed", safety: "danger on the road", bridge_closed: "bridge closed",
    long_jam: "jam", jam: "jam", weather_warning: "DWD warning", slippery: "slippery road", warning: "traffic report",
    narrowing: "roadworks narrowing the carriageway", limited_sight: "limited sight — a source is not current or could not be read",
  },
};

export function lampText(d: Pick<T.RoadConditionsData, "lamp" | "lampReason" | "lampReasonsTotal">, language: Language): string {
  const lamp = lampWords(language)[d.lamp] ?? d.lamp;
  if (d.lampReason === null || d.lamp === "green") {
    return L(language, `Ampel ${lamp}: von Autobahn GmbH, Polizei/Ländern und DWD nichts gemeldet — keine Garantie für freie Fahrt`, `traffic light ${lamp}: nothing reported by the Autobahn GmbH, the police/Länder or the DWD — no guarantee the road is clear`);
  }
  // Today's ampel adds "(und N weitere Gründe)" over its folded reasons. The API's lampReasons count every
  // situation unfolded, so the count is the proposed lampReasonsTotal, said only where the API sends it.
  const more = (d.lampReasonsTotal ?? 1) - 1;
  const tail = more <= 0 ? "" : L(language, ` (und ${more} ${more === 1 ? "weiterer Grund" : "weitere Gründe"})`, ` (and ${more} more ${more === 1 ? "reason" : "reasons"})`);
  return L(language, `Ampel ${lamp}: ${REASON.de[d.lampReason] ?? d.lampReason}${tail}`, `traffic light ${lamp}: ${REASON.en[d.lampReason] ?? d.lampReason}${tail}`);
}

/** A situation in force at `now`: begun (a start exactly now is begun) and not ended (an end exactly now is ended). */
export function inForce(s: Pick<T.RoadSituation, "validity">, now: Date): boolean {
  const t = now.getTime();
  return (s.validity.from === null || Date.parse(s.validity.from) <= t) && (s.validity.until === null || Date.parse(s.validity.until) > t);
}

type LampOf = Pick<T.RoadConditionsData, "lamp" | "lampReason" | "lampReasons" | "lampReasonsTotal" | "situations">;

/**
 * The lamp as the answer may say it now (#289 A, round 2.7.8 Q1-Q4: red over a closure valid only from next week,
 * and over ramp closures). Red for a full closure stands only while a closure in force is among the entries read;
 * when every closure the API counted is read and none is in force, the lamp is the next reason's, and the earliest
 * planned start is said beside it. A ramp closure alone is yellow at most. Otherwise the API's lamp is kept.
 */
export function lampNow(d: LampOf, now: Date): Pick<T.RoadConditionsData, "lamp" | "lampReason" | "lampReasonsTotal"> & { plannedFrom?: string } {
  if (d.lamp !== "red" || d.lampReasons === undefined) return d;
  const reasons = d.lampReasons.filter((r) => r.count > 0);
  const reds = reasons.filter((r) => r.lamp === "red");
  if (reds.length > 0 && reds.every((r) => r.reason === "ramp_closed")) return { lamp: "amber", lampReason: "ramp_closed", ...(d.lampReasonsTotal === undefined ? {} : { lampReasonsTotal: d.lampReasonsTotal }) };
  if (d.lampReason !== "road_closed") return d;
  // Every closure the API counted (its road and ramp closures) must be among the entries read. A closure in force
  // keeps the red unless it may be one of the counted ramp closures: no road_closed severity, no more than they.
  const closures = d.situations.filter(isClosure);
  const counted = (k: string): number => reasons.filter((r) => r.reason === k).reduce((n, r) => n + r.count, 0);
  const ramps = counted("ramp_closed");
  if (closures.length === 0 || closures.length < counted("road_closed") + ramps) return d;
  const live = closures.filter((s) => inForce(s, now));
  if (live.some((s) => s.closureScope === "carriageway" || (s.closureScope !== "ramp" && s.severity === "road_closed")) || live.length > ramps) return d;
  const starts = closures.filter((s) => !inForce(s, now)).map((s) => s.validity.from).filter((f): f is string => f !== null && Date.parse(f) > now.getTime()).sort();
  const rest = reasons.filter((r) => r.reason !== "road_closed");
  const next = rest.find((r) => r.lamp === "red" && r.reason !== "ramp_closed") ?? rest[0];
  const lamp = next === undefined ? "green" : next.reason === "ramp_closed" ? "amber" : next.lamp;
  const total = d.lampReasonsTotal === undefined ? {} : { lampReasonsTotal: Math.max(1, d.lampReasonsTotal - 1) };
  return { lamp, lampReason: next?.reason ?? null, ...total, ...(starts[0] === undefined ? {} : { plannedFrom: starts[0] }) };
}

/** The lamp's sentence for the answer: lampNow's lamp, and the planned full closure's start where only it had turned it red. */
export function lampLine(d: LampOf, language: Language, now: Date): string {
  const l = lampNow(d, now);
  const at = l.plannedFrom === undefined ? null : standTime(l.plannedFrom, language, now);
  if (at === null) return `${lampText(l, language)}${l.lamp === "red" && l.lampReason === "road_closed" ? redClosureWords(d.situations, language, now) : ""}.`;
  const planned = L(language, `Vollsperrung geplant ab ${at}, jetzt nicht in Kraft`, `full closure planned from ${at}, not in force now`);
  if (l.lamp === "green") return L(language, `Ampel Grün: nichts in Kraft gemeldet; ${planned}.`, `traffic light green: nothing in force reported; ${planned}.`);
  return `${lampText(l, language)}; ${planned}.`;
}

/**
 * The closure that holds the lamp red (#289 A1, round Q4 "Stau in Bayern": red over a list led by ramp closures and
 * closures from next week): the first in force that closes the carriageway, by its publisher's scope, else by its
 * severity where the publisher gives no scope. Undefined when none of the rows read is one.
 */
export function redClosure(rows: readonly T.RoadSituation[], now: Date): T.RoadSituation | undefined {
  return rows.find((s) => isClosure(s) && inForce(s, now) && (s.closureScope === "carriageway" || ((s.closureScope ?? null) === null && s.severity === "road_closed")));
}

/** Where a closure is, in the publisher's words (headline and subtitle), else on its road (roadPlace); "place not given" where neither says. */
export function closureWhere(s: T.RoadSituation, language: Language): string {
  // A bare kind word ("Vollsperrung") names no place.
  const head = isCode(s.headline) || /^(?:voll)?sperrung$/iu.test(s.headline.trim()) ? "" : s.headline.trim();
  const words = [head, (s.subtitle ?? "").trim()].filter((x) => x !== "").join(" · ") || roadPlace(s, language);
  if (words === null) return [s.road, L(language, "Ort nicht angegeben", "place not given")].filter((x) => x !== null).join(", ");
  return s.road === null || roadKey(words).startsWith(roadKey(s.road)) ? words : `${s.road} ${words}`;
}

/** The red lamp's closure said beside it: where and since when; that none is listed where the rows read hold none. */
function redClosureWords(rows: readonly T.RoadSituation[], language: Language, now: Date): string {
  const s = redClosure(rows, now);
  if (s === undefined) return L(language, " (die Sperrung steht nicht unter den gelisteten Meldungen)", " (the closure is not among the listed entries)");
  const since = s.validity.from === null ? "" : L(language, `, seit ${standTime(s.validity.from, language, now)}`, `, since ${standTime(s.validity.from, language, now)}`);
  return ` — ${closureWhere(s, language)}${since}`;
}

/**
 * The order an answer lists a road's entries in (#289 A, B): the jams, then the closures in force that close the
 * carriageway, then the ramp closures in force, then the rest in force, and what starts later last, as planned.
 * Entries of one rank keep the API's order.
 */
export function autobahnOrder(rows: readonly T.RoadSituation[], now: Date): T.RoadSituation[] {
  const rank = (s: T.RoadSituation): number => {
    if (isJam(s)) return 0;
    if (s.validity.from !== null && Date.parse(s.validity.from) > now.getTime()) return 4;
    if (!isClosure(s)) return 3;
    return s.closureScope === "ramp" ? 2 : 1;
  };
  return rows.map((s, i) => ({ s, i })).sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i).map((x) => x.s);
}

/**
 * A Land's roads beyond its border (#289 C8): the API counts, never lists, what the same filters keep on them
 * outside the Land, so the answer says the count and lists none of it. Null when there is none.
 */
export function elsewhereLine(rows: readonly { road: string; situations: number }[] | undefined, land: string, language: Language): string | null {
  if (rows === undefined || rows.length === 0) return null;
  const list = rows.map((r) => `${r.road} ${r.situations}`).join(", ");
  return L(language, `Außerhalb von ${land} auf denselben Straßen, gezählt, nicht gelistet: ${list}.`, `Outside ${land} on the same roads, counted, not listed: ${list}.`);
}

/** Today's count words (check_autobahn_traffic's COPY). */
const N_WORDS: Record<Language, Record<"jams" | "warnings" | "closures" | "roadworks" | "reports" | "restrictions", (n: number) => string>> = {
  de: {
    jams: (n) => `${n} ${n === 1 ? "Stau" : "Staus"}`, warnings: (n) => `${n} ${n === 1 ? "Warnmeldung" : "Warnmeldungen"} (Unfall, Gefahr u. a.)`,
    closures: (n) => `${n} ${n === 1 ? "Sperrung" : "Sperrungen"}`, roadworks: (n) => `${n} ${n === 1 ? "Baustelle" : "Baustellen"}`,
    reports: (n) => `${n} ${n === 1 ? "Meldung" : "Meldungen"}`, restrictions: (n) => `${n} ${n === 1 ? "Einschränkung" : "Einschränkungen"}`,
  },
  en: {
    jams: (n) => `${n} ${n === 1 ? "jam" : "jams"}`, warnings: (n) => `${n} ${n === 1 ? "warning" : "warnings"} (accident, hazard etc.)`,
    closures: (n) => `${n} ${n === 1 ? "closure" : "closures"}`, roadworks: (n) => `${n} ${n === 1 ? "roadworks site" : "roadworks sites"}`,
    reports: (n) => `${n} ${n === 1 ? "report" : "reports"}`, restrictions: (n) => `${n} ${n === 1 ? "restriction" : "restrictions"}`,
  },
};

/**
 * Today's road-wide headline: the road's jams, other warnings, closures and roadworks; the police/Land messages
 * beside them; what is announced and from when; the time; and NRW's measured traffic state where it measures.
 */
export function roadWideLine(road: string, w: T.RoadWide, language: Language, now: Date = new Date()): string {
  const n = N_WORDS[language];
  const extra = w.warnings - w.jams;
  const counts = `${n.jams(w.jams)}${extra > 0 ? `, ${n.warnings(extra)}` : ""}, ${n.closures(w.closures)}, ${n.roadworks(w.roadworks)}`;
  const p = w.police;
  const police = [p.jams > 0 ? n.jams(p.jams) : null, p.closures > 0 ? n.closures(p.closures) : null, p.restrictions > 0 ? n.restrictions(p.restrictions) : null,
    p.roadworks > 0 ? n.roadworks(p.roadworks) : null, p.reports > 0 ? n.reports(p.reports) : null].filter((x): x is string => x !== null);
  const a = w.announced;
  const announced = [a.closures > 0 ? n.closures(a.closures) : null, a.roadworks > 0 ? n.roadworks(a.roadworks) : null, a.reports > 0 ? n.reports(a.reports) : null]
    .filter((x): x is string => x !== null);
  const from = a.from === null ? "" : L(language, ` ab ${standTime(a.from, language, now)}`, ` from ${standTime(a.from, language, now)}`);
  const m = w.measured;
  const measured = m === null ? "" : (() => {
    const at = m.measuredAt === null ? "" : `, ${L(language, "Stand", "as of")} ${standTime(m.measuredAt, language, now)}`;
    const words = L(language, "Stillstand|zähfließend|dicht|frei", "standstill|slow|heavy|free-flowing").split("|");
    const parts = [m.standstill > 0 ? `${m.standstill} ${words[0]}` : null, m.slow > 0 ? `${m.slow} ${words[1]}` : null, m.heavy > 0 ? `${m.heavy} ${words[2]}` : null, `${m.free} ${words[3]}`]
      .filter((x): x is string => x !== null).join(", ");
    const near = m.near.length === 0 ? "" : L(language, `; Stillstand oder zähfließend bei ${m.near.join(", ")}`, `; standstill or slow near ${m.near.join(", ")}`);
    const lanes = m.laneSites <= 0 ? "" : L(language, `; davon ${m.laneSites} ohne aktuellen Querschnittswert, nach dem langsamsten Fahrstreifen gezählt`, `; ${m.laneSites} of them without a current cross-section reading, counted by their slowest lane`);
    return L(language, ` Verkehrslage an ${m.sites} ${m.sites === 1 ? "Messstelle" : "Messstellen"} (NRW${at}): ${parts}${near}${lanes}.`, ` Traffic state at ${m.sites} measuring ${m.sites === 1 ? "site" : "sites"} (NRW${at}): ${parts}${near}${lanes}.`);
  })();
  return L(language, `${road}, gesamte Strecke: ${counts}`, `${road}, road-wide: ${counts}`)
    + (police.length === 0 ? "" : L(language, `; dazu Polizei-/Landesmeldungen: ${police.join(", ")}`, `; plus police/Land messages: ${police.join(", ")}`))
    + (announced.length === 0 ? "" : L(language, `; angekündigt${from}: ${announced.join(", ")}`, `; announced${from}: ${announced.join(", ")}`))
    + ` — ${L(language, "Stand", "As of")} ${standTime(w.asOf, language, now)}.${measured}`;
}

/** Today's plan lines: at most this many, never "+1 more" (today's linesShown). */
export const PLANS_NOW_LINES = 3;
const PLAN_LABEL: Record<Language, string> = { de: "Arbeitsstelle kürzerer Dauer (Planung der Autobahn GmbH)", en: "Short-duration roadworks (Autobahn GmbH plan)" };

/**
 * The short-duration roadworks planned now on a motorway, as today: the label, the road, the publisher's words,
 * the window "per the plan now" (never "closed"); its end without the day when it ends the day it starts.
 */
export function plannedNowLines(road: string, plans: NonNullable<T.RoadConditionsData["plannedNow"]>, language: Language): string[] {
  const shown = plans.slice(0, plans.length <= PLANS_NOW_LINES + 1 ? plans.length : PLANS_NOW_LINES).map((p) => {
    const { from, to } = p.window;
    const span = from === null ? "" : to === null ? L(language, `ab ${datedTime(from, language)}`, `from ${datedTime(from, language)}`)
      : `${datedTime(from, language)}–${standTime(to, language, new Date(from))}`;
    const window = span === "" ? "" : ` — ${L(language, "laut Planung jetzt", "per the plan now")} ${span}`;
    return `• ${PLAN_LABEL[language]} ${road}${p.where === null ? "" : `: ${p.where}`}${window}`;
  });
  const more = plans.length - shown.length;
  return more > 0 ? [...shown, L(language, `  +${more} weitere im strukturierten Ergebnis.`, `  +${more} more in the structured result.`)] : shown;
}

/** Today's last line of a page that has a next one. */
const NEXT_PAGE: Record<Language, string> = { de: "… weitere Einträge auf der nächsten Seite.", en: "… more entries on the next page." };

/** The lamp's weather reasons: a DWD warning and the road-weather forecast's slippery road. */
const WEATHER_REASONS = new Set(["weather_warning", "slippery"]);
/**
 * A road answer's weather credits, as today's ampel gives them: the lamp's weather part is our summary, so a
 * weather family is credited in its summary form ("Datenbasis: …, zusammengefasst") and only when a weather
 * reason is among the lamp's reasons; with none, or with no lamp shown, the weather families are not credited.
 */
export function roadWeatherCredits(metas: readonly DataMeta[], d: Pick<T.RoadConditionsData, "lampReasons"> | null): DataMeta[] {
  const weatherShown = d !== null && (d.lampReasons ?? []).some((r) => WEATHER_REASONS.has(r.reason));
  return metas.map((m) => ({
    ...m,
    attribution: (m.attribution ?? []).flatMap((a) => {
      if (a.domain !== "weather") return [a];
      if (!weatherShown) return [];
      return [{ ...a, text: a.text.includes("Datenquelle: BMVBS") ? `${DWD_SUMMARY_CREDIT}. Datenquelle: BMVBS und Straßenbauverwaltungen der Länder` : DWD_SUMMARY_CREDIT }];
    }),
  }));
}

/** Today's refusal of motorway numbers no register knows (check_autobahn_traffic.ts, motorway-known.ts). */
const UNKNOWN_ROAD = {
  all: (roads: string, count: number, near: string, language: Language) => L(language,
    `Für ${roads} liegen keine Daten vor — das ist keine mir bekannte Autobahnnummer, also keine Bundesautobahn, über die ich etwas sagen kann. ${count} Autobahnen sind erfasst.${near === "" ? "" : ` Nächstliegende Nummern: ${near}.`} Bitte prüfen Sie die Nummer (z. B. "A9", "A100").`,
    `No data for ${roads} — that is not a motorway number I know, so not a German motorway I can say anything about. ${count} motorways are on record.${near === "" ? "" : ` Nearest real numbers: ${near}.`} Please check the number (e.g. "A9", "A100").`),
  one: (road: string, near: string, language: Language) => L(language,
    `${road}: keine bekannte Autobahnnummer — keine Bundesautobahn, über die ich etwas sagen kann. ${near === "" ? 'Bitte prüfen Sie die Nummer (z. B. "A9", "A100").' : `Nächstliegende Nummern: ${near}.`}`,
    `${road}: not a known motorway number — not a German motorway I can say anything about. ${near === "" ? 'Please check the number (e.g. "A9", "A100").' : `Nearest real numbers: ${near}.`}`),
};

const motorwayNo = (road: string): number => Number(road.slice(1));

/** check_road_status's refusal of a number no register knows, in today's words (motorway-known.ts). */
export function unknownMotorwaySentence(language: Language, road: string, suggestions: readonly string[]): string {
  const near = suggestions.join(", ");
  return language === "de"
    ? `${road} ist keine Bundesautobahn, die ich kenne — weder die Autobahn GmbH noch unser Archiv führen diese Nummer, deshalb kann ich über sie nichts sagen.${near === "" ? "" : ` Nächstliegende Nummern: ${near}.`} Bitte prüfen Sie die Nummer.`
    : `${road} is not a German motorway (Bundesautobahn) I know — neither Autobahn GmbH nor our archive carries that number, so I cannot say anything about it.${near === "" ? "" : ` Nearest real numbers: ${near}.`} Please check the number.`;
}

/** The nearest real numbers to an unknown one, in number order: the number without its last digit first, then the closest (motorway-known.ts). */
export function nearestMotorways(road: string, registered: readonly string[], n = 3): string[] {
  const known = [...new Set(registered.filter((r) => /^A\d+$/u.test(r)))].filter((r) => r !== road);
  if (known.length === 0 || !/^A\d+$/u.test(road)) return [];
  const target = motorwayNo(road);
  const picked: string[] = [];
  const prefix = road.length > 2 ? road.slice(0, -1) : null;
  if (prefix !== null && known.includes(prefix)) picked.push(prefix);
  for (const r of known.filter((x) => !picked.includes(x)).sort((a, b) => Math.abs(motorwayNo(a) - target) - Math.abs(motorwayNo(b) - target) || motorwayNo(a) - motorwayNo(b))) {
    if (picked.length >= n) break;
    picked.push(r);
  }
  return picked.sort((a, b) => motorwayNo(a) - motorwayNo(b));
}

/** check_road_status's list: today's answer shows no lamp; nothing listed is never "the road is clear". */
/** How many situations a motorway's answer reads, so the cut comes after the dedupe and the closures-first sort. */
export const ROAD_READ = 100;

/**
 * What a place's answer says about jams on its streets (#290 D7, round Q9 "Stau in Köln"): which sources report
 * jams at all, so "no jam reported" is not read as "no jam in town".
 */
export function cityJamCover(language: Language): string {
  return L(language,
    "Staus auf Stadtstraßen erfasst keine meiner Quellen flächendeckend; Staus melden die Autobahn GmbH und, wo angebunden, Verkehrsmeldungen von Land oder Stadt.",
    "None of my sources covers jams on city streets throughout; jams come from the Autobahn GmbH and, where connected, from Land or city traffic messages.");
}

/** The entries check_road_status' text reads (`all`, one per event for a motorway's detail) and lists (`rows`, up to the limit). */
function roadStatusRows(d: T.RoadConditionsData, limit: number | undefined, detail: boolean): { all: readonly T.RoadSituation[]; rows: readonly T.RoadSituation[] } {
  const all = detail ? roadEvents(d.situations) : d.situations;
  return { all, rows: all.slice(0, limit ?? 20) };
}

function roadStatusBody(d: T.RoadConditionsData, language: Language, limit: number | undefined, what: string, detail = false, hasMore = false, place = false): string {
  const { all, rows } = roadStatusRows(d, limit, detail);
  const cover = place ? [cityJamCover(language)] : [];
  if (rows.length === 0) {
    return [L(language, `${what}: Es liegt keine Meldung vor — das heißt ausdrücklich nicht, dass die Straße frei ist.`, `${what}: there is no report — which explicitly does not mean the road is clear.`), ...cover].join("\n");
  }
  // A place or Land asked: whether a jam is reported leads, so a lone closure is never the whole answer (#290 D7, round Q9 "Stau in Köln").
  if (!detail) return [jamHeadline(d, all, language), ...cover, ...rows.map((s) => situationLine(s, language))].join("\n");
  // A motorway asked by its number: today's counts head, one entry per event with its provider text, and the rest counted.
  // The road's own reports by reason; a source's limited sight and the DWD's warnings are no road event.
  const counts = (d.lampReasons ?? []).filter((r) => r.count > 0 && r.reason !== "limited_sight" && !WEATHER_REASONS.has(r.reason));
  const head = counts.length === 0 ? null : L(language,
    `${what}: ${counts.map((r) => `${r.count}× ${COUNT_WORDS.de[r.reason] ?? r.reason}`).join(", ")}.`,
    `${what}: ${counts.map((r) => `${r.count}× ${COUNT_WORDS.en[r.reason] ?? r.reason}`).join(", ")}.`);
  // The rest is counted over the deduplicated entries read, the closures among them named.
  const rest = all.slice(rows.length);
  const closures = rest.filter(isClosure).length;
  const beyond = hasMore ? L(language, ", und weitere über diese Lesung hinaus", ", and more beyond this read") : "";
  const count = rest.length === 0
    ? L(language, "weitere Meldungen über diese Lesung hinaus", "more entries beyond this read")
    : L(language, `${rest.length} weitere Meldungen${closures > 0 ? `, davon ${closures} Sperrungen` : ""}${beyond}`, `${rest.length} more${closures > 0 ? `, ${closures} of them closures` : ""}${beyond}`);
  const tail = rest.length === 0 && !hasMore ? null : L(language,
    `… ${count} — mit einem Ort (Straße und Ort zusammen) oder einem kürzeren Zeitfenster eingrenzen.`,
    `… ${count} — narrow it with a place (road and place together) or a shorter window.`);
  return [head, ...rows.map((s) => roadEventLine(s, language)), tail].filter((x): x is string => x !== null).join("\n");
}

/** A situation's kind in words, the German term beside the English one as today's answer names it. */
export const KIND: Record<Language, Record<string, string>> = {
  de: { closure: "Sperrung", roadworks: "Baustelle", jam: "Stau", accident: "Unfall", hazard: "Gefahr", restriction: "Einschränkung", weather: "Wetter", other: "Meldung" },
  en: { closure: "Closure (Sperrung)", roadworks: "Roadworks (Baustelle)", jam: "Jam (Stau)", accident: "Accident (Unfall)", hazard: "Hazard (Gefahr)", restriction: "Restriction (Einschränkung)", weather: "Weather (Wetter)", other: "Report (Meldung)" },
};

const isClosure = (s: T.RoadSituation): boolean => s.kind === "closure" || s.severity === "road_closed";

/** The lamp reasons as counted nouns ("13× junction ramp closed"): no article, unlike the lamp's sentence. */
const COUNT_WORDS: Record<Language, Record<string, string>> = {
  de: { road_closed: "Vollsperrung", ramp_closed: "Anschlussstelle gesperrt", safety: "Gefahr auf der Fahrbahn", bridge_closed: "Brücke gesperrt", long_jam: "langer Stau", jam: "Stau", warning: "Verkehrsmeldung", narrowing: "Baustelle, Fahrbahn eingeengt" },
  en: { road_closed: "full closure", ramp_closed: "junction ramp closed", safety: "danger on the road", bridge_closed: "bridge closed", long_jam: "long jam", jam: "jam", warning: "traffic report", narrowing: "roadworks narrowing the carriageway" },
};

/** One entry per event: the same text from two records is read once; closures first, as today's list. */
export function roadEvents(situations: readonly T.RoadSituation[]): T.RoadSituation[] {
  const seen = new Set<string>();
  const out = situations.filter((s) => {
    const key = [s.kind, s.road, s.directionText, s.headline, s.subtitle ?? "", s.description ?? "", s.validity.from, s.validity.until].join("\u0000");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const closed = (s: T.RoadSituation): number => (isClosure(s) ? 0 : 1);
  return out.map((s, i) => ({ s, i })).sort((a, b) => closed(a.s) - closed(b.s) || a.i - b.i).map((x) => x.s);
}

/** The provider's text, one line, cut at a word near `max` characters. */
export const excerpt = (t: string, max = 160): string => {
  const one = t.replace(/\s+/gu, " ").trim();
  if (one.length <= max) return one;
  const cut = one.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20))}…`;
};

/** A provider code with no words in it (a DATEX "abnormalTraffic") is said by its kind, never read out. */
const isCode = (t: string): boolean => /^[A-Za-z][a-z]+(?:[A-Z][a-z]+)+$/u.test(t);

function roadEventLine(s: T.RoadSituation, language: Language): string {
  const kind = KIND[language][s.kind] ?? s.kind;
  const head = isCode(s.headline) ? "" : s.headline;
  // The description repeats the headline at its end (the Autobahn GmbH's form); that copy is not read twice.
  const desc = s.description === null ? "" : head !== "" && s.description.trimEnd().endsWith(head) ? s.description.trimEnd().slice(0, -head.length) : s.description;
  const text = [[head, s.subtitle].filter((x) => x).join(" · "), desc.trim() === "" ? "" : excerpt(desc)].filter((x) => x).join(" — ");
  const quoted = text === "" ? "" : L(language, ` Meldungstext: "${text}"`, ` Provider text (German): "${text}"`);
  const dir = s.directionText === null ? "" : ` — ${s.directionText}`;
  const from = s.validity.from === null ? null : berlinDateTime(s.validity.from, language);
  const until = s.validity.until === null ? null : berlinDateTime(s.validity.until, language);
  const when = from !== null && until !== null ? ` (${from}–${until})`
    : from !== null ? L(language, ` (ab ${from})`, ` (from ${from})`)
    : until !== null ? L(language, ` (bis ${until})`, ` (until ${until})`) : "";
  const delay = s.delayMin === null ? "" : ` (+${s.delayMin} min)`;
  return `• ${kind}${s.road ? ` ${s.road}` : ""}:${quoted}${dir}${delay}${when}${s.distanceM === undefined ? "" : ` · ${km(s.distanceM, language)}`}`;
}

/**
 * One roadworks site of a window (round Q13, Q14: "A7: Baustelle bis 27.07.2029" said neither where nor from when):
 * the road and carriageway, what it is, where on the road (the publisher's subtitle, else the first line of its
 * text; "place not given" where it has neither), its start and its end, and the distance from an asked place.
 */
export function roadworksLine(s: T.RoadSituation, language: Language): string {
  const road = [s.road ?? "", s.directionText ?? ""].filter((x) => x.trim() !== "").join(" ");
  const what = isCode(s.headline) ? KIND[language][s.kind] ?? s.kind : s.headline;
  const text = [s.subtitle ?? "", (s.descriptionShown ?? s.description ?? "").split("\n")[0] ?? ""].map((x) => x.trim()).find((x) => x !== "" && x !== s.headline);
  const on = roadPlace(s, language);
  const where = [text, on].filter((x) => x !== undefined && x !== null).join(", ") || L(language, "Ort nicht angegeben", "place not given");
  const from = s.validity.from === null ? null : berlinDateTime(s.validity.from, language);
  const until = s.validity.until === null ? null : berlinDateTime(s.validity.until, language);
  const when = from !== null && until !== null ? `${from} – ${until}`
    : from !== null ? L(language, `ab ${from}, Ende nicht angegeben`, `from ${from}, end not given`)
    : until !== null ? L(language, `Beginn nicht angegeben, bis ${until}`, `start not given, until ${until}`)
    : L(language, "ohne Zeitangabe", "no dates given");
  return `- ${road === "" ? "" : `${road}: `}${what} · ${where} · ${when}${s.distanceM === undefined ? "" : ` · ${km(s.distanceM, language)}`}`;
}

/**
 * Where a site lies on its road when its publisher gives no text (round 2.7.9 Q13, Q14: the API's roadworks rows
 * carry no subtitle and no description, only the chainage and a point): between its junctions, else at its
 * kilometre, else at its point. Null where the row has none of them.
 */
export function roadPlace(s: T.RoadSituation, language: Language): string | null {
  const p = s.position;
  const n = (x: number): string => (language === "de" ? x.toFixed(1).replace(".", ",") : x.toFixed(1));
  if (p?.junctionFrom && p.junctionTo) return L(language, `zwischen ${p.junctionFrom} und ${p.junctionTo}`, `between ${p.junctionFrom} and ${p.junctionTo}`);
  if (typeof p?.fromKm === "number") return typeof p.toKm === "number" && p.toKm !== p.fromKm ? `km ${n(p.fromKm)}–${n(p.toKm)}` : `km ${n(p.fromKm)}`;
  if (s.location) return L(language, `bei ${s.location.lat.toFixed(3)}, ${s.location.lon.toFixed(3)}`, `at ${s.location.lat.toFixed(3)}, ${s.location.lon.toFixed(3)}`);
  return null;
}

/** A Berlin calendar day (YYYY-MM-DD) as the answer says it: "01.12.2026" / "2026-12-01". */
function dayText(day: string, language: Language): string {
  return language === "de" ? `${day.slice(8, 10)}.${day.slice(5, 7)}.${day.slice(0, 4)}` : day;
}

/** The roadworks window's days: as asked, else today (Berlin) and, as the API defaults it, seven days after `from`. */
export function roadworksWindow(from: string | undefined, to: string | undefined, now: Date): { from: string; to: string } {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const start = from ?? today;
  return { from: start, to: to ?? new Date(Date.parse(`${start}T12:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10) };
}

/** The UTC instant of a Berlin day's midnight (YYYY-MM-DD): midnight UTC less Berlin's offset then. */
export function berlinDayStart(day: string): number {
  const utc = Date.parse(`${day}T00:00:00Z`);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", hourCycle: "h23" }).format(new Date(utc)));
  return utc - hour * 3_600_000;
}

/** A site whose validity overlaps the window's days: it ends after the first day's start and starts before the midnight after the last. */
export function overlapsWindow(s: Pick<T.RoadSituation, "validity">, window: { from: string; to: string }): boolean {
  const start = berlinDayStart(window.from);
  const end = berlinDayStart(new Date(Date.parse(`${window.to}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10));
  return (s.validity.until === null || Date.parse(s.validity.until) > start) && (s.validity.from === null || Date.parse(s.validity.from) < end);
}

/**
 * find_roadworks_ahead's answer: the lamp, then how many sites the window holds and how many are listed, then one
 * line per site with where and when (roadworksLine). The total is the API's page total where it sends one, else
 * "at least" the listed where more exist.
 */
function situationsBody(d: T.RoadConditionsData, language: Language, limit: number | undefined, page: DataMeta["page"], window: { from: string; to: string }, local?: LocalEntries): string {
  // Only sites overlapping the window are said (#290 AC 4, 5): one that ends at its start, or starts at its end
  // (the Berlin midnight after its last day), is outside. The API filters the same; a row it let through is not
  // listed and not counted.
  const kept = d.situations.filter((s) => overlapsWindow(s, window));
  // A road and a place asked: the road's sites near the place lead, nearest first with their distance, and the
  // rest of the road follows (#289 C7, #290 C6; round Q3 "A3 bei Frankfurt", Q14 "A1 bei Hamburg").
  const near = (local?.items ?? []).filter((s) => overlapsWindow(s, window));
  const nearIds = new Set(near.map((s) => s.id));
  const rows = [...near, ...kept.filter((s) => !nearIds.has(s.id))].slice(0, limit ?? 20);
  const head = lampLine(d, language, new Date());
  const span = `${dayText(window.from, language)}–${dayText(window.to, language)}`;
  const dropped = d.situations.length - kept.length;
  const total = page?.total === undefined ? (page?.hasMore === true ? null : rows.length) : Math.max(rows.length, page.total - dropped);
  // More beyond this page: its rows outside the window were not checked here, so the total is a ceiling.
  const atMost = page?.hasMore === true;
  const count = rows.length === 0
    ? L(language, `Im Zeitraum ${span} ist keine Baustelle gemeldet.`, `No roadworks are reported for ${span}.`)
    : total === null
      ? L(language, `Im Zeitraum ${span} mindestens ${rows.length + 1} Baustellen; hier die ersten ${rows.length}:`, `At least ${rows.length + 1} roadworks sites for ${span}; the first ${rows.length}:`)
      : total === rows.length
        ? L(language, `Im Zeitraum ${span} ${total === 1 ? "eine Baustelle" : `${total} Baustellen`}:`, `${total === 1 ? "One roadworks site" : `${total} roadworks sites`} for ${span}:`)
        : atMost
          ? L(language, `Im Zeitraum ${span} höchstens ${total} Baustellen; hier die ersten ${rows.length}:`, `At most ${total} roadworks sites for ${span}; the first ${rows.length}:`)
          : L(language, `Im Zeitraum ${span} ${total} Baustellen; hier die ersten ${rows.length}:`, `${total} roadworks sites for ${span}; the first ${rows.length}:`);
  const localCount = local === undefined ? null : nearbySitesLine(near.length, local, language);
  return [head, count, localCount, ...rows.map((s) => roadworksLine(s, language))].filter((x): x is string => x !== null).join("\n");
}

/** How many of a road's sites lie near the asked place, beside the road's count (#289 C7): "3 of them within 25 km of Frankfurt am Main, listed first". */
export function nearbySitesLine(n: number, local: LocalEntries, language: Language): string {
  const where = local.label === null ? L(language, `im Umkreis von ${local.radiusKm} km`, `within ${local.radiusKm} km`)
    : L(language, `im Umkreis von ${local.radiusKm} km um ${local.label}`, `within ${local.radiusKm} km of ${local.label}`);
  if (local.partial === true) {
    if (n === 0) return L(language, `Davon keine unter den gelesenen Meldungen ${where}; dort gibt es mehr, als eine Lesung fasst.`, `None of them among the entries read ${where}; there are more there than one read holds.`);
    return L(language, `Davon mindestens ${n} ${where}, zuerst gelistet, mit Entfernung:`, `At least ${n} of them ${where}, listed first with their distance:`);
  }
  if (n === 0) return L(language, `Davon keine ${where}.`, `None of them ${where}.`);
  return L(language, `Davon ${n} ${where}, zuerst gelistet, mit Entfernung:`, `${n} of them ${where}, listed first with their distance:`);
}

/** The API's road class of a road number: A a motorway, B a federal road, L and S a Land road; else none (every class). */
export function roadClassOf(code: string): ("motorway" | "federal" | "state")[] | undefined {
  const letter = code.charAt(0);
  if (letter === "A") return ["motorway"];
  if (letter === "B") return ["federal"];
  return letter === "L" || letter === "S" ? ["state"] : undefined;
}

/** The radius a road's sites are looked for around an asked place, as check_autobahn_traffic's default. */
export const ROADWORKS_NEAR_KM = 25;

/** Today's stampText: the Berlin day in full, and its time unless midnight ("2026-12-11 12:00", "11.12.2026"). */
export function stampText(iso: string, language: Language): string {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  const time = berlinTime(iso);
  const date = language === "de" ? `${day.slice(8, 10)}.${day.slice(5, 7)}.${day.slice(0, 4)}` : day;
  return time === "00:00" ? date : `${date} ${time}`;
}

/** Today's phaseEndText: ", until <phase end>" and, when the whole measure ends later, its end beside it. */
export function phaseEndWords(phase: { end: string | null; measureEnd: string | null }, language: Language): string {
  const whole = (iso: string): string => L(language, `Gesamtmaßnahme bis ${stampText(iso, language)}`, `whole measure until ${stampText(iso, language)}`);
  if (phase.end === null) return phase.measureEnd === null ? "" : `, ${whole(phase.measureEnd)}`;
  const later = phase.measureEnd !== null && new Date(phase.end).getTime() < new Date(phase.measureEnd).getTime();
  return `, ${L(language, "bis", "until")} ${stampText(phase.end, language)}${later ? ` (${whole(phase.measureEnd!)})` : ""}`;
}

/** Today's terms for the Autobahn GmbH's traffic types (today's TERMS). */
const TRAFFIC_TYPE: Record<string, { de: string; en: string }> = {
  QUEUING_TRAFFIC: { de: "Stau", en: "Traffic jam" }, STATIONARY_TRAFFIC: { de: "Stau (stehend)", en: "Stationary traffic" },
  HEAVY_TRAFFIC: { de: "Dichter Verkehr", en: "Heavy traffic" }, SLOW_TRAFFIC: { de: "Stockender Verkehr", en: "Slow traffic" },
  UNSPECIFIED_ABNORMAL_TRAFFIC: { de: "Verkehrsstörung", en: "Traffic disruption" },
};
const WEEKDAY: Record<Language, readonly string[]> = {
  de: ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"],
  en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
};

/** Today's jamClauses: the jam's end, its length, its trend, the hour's usual, how long jams here last, the detour. */
export function jamWords(language: Language, j: T.RoadJam, now: Date): string {
  const de = language === "de";
  const k = (n: number): string => kmText(n * 1000, language);
  const quoted = (s: string): string => (de ? `„${s.trim()}“` : `"${s.trim()}"`);
  const parts: string[] = [];
  if (j.endText !== null) {
    const p = j.endPlace;
    parts.push(p === null ? L(language, `Stauende bei ${quoted(j.endText)}`, `end of the jam at ${quoted(j.endText)}`)
      : p.km === null ? L(language, `Stauende bei ${p.place}`, `end of the jam at ${p.place}`)
      : L(language, `Stauende ${k(p.km)} ${p.side === "past" ? "hinter" : "vor"} ${p.place}`, `end of the jam ${k(p.km)} ${p.side === "past" ? "past" : "before"} ${p.place}`));
  }
  if (j.lengthKm !== null && j.lengthKm >= 0.05) parts.push(L(language, `ca. ${k(j.lengthKm)} lang`, `about ${k(j.lengthKm)} long`));
  if (j.trend !== null) {
    const t = j.trend;
    const ago = Math.max(1, Math.round((now.getTime() - new Date(t.earlier.at).getTime()) / 60_000));
    const was = t.metric === "length" ? `${L(language, "ca.", "about")} ${k(t.earlier.value / 1000)}` : `${Math.round(t.earlier.value / 60) >= 0 ? "+" : ""}${Math.round(t.earlier.value / 60)} min`;
    const word = de ? { growing: "wächst", stable: "unverändert", shrinking: "geht zurück" }[t.direction] : { growing: "growing", stable: "steady", shrinking: "easing" }[t.direction];
    parts.push(de ? `${word} (vor ${ago} Min.: ${was})` : `${word} (${was} ${ago} min ago)`);
  }
  if (j.usual !== null) {
    const u = j.usual;
    const hours = `${String(u.hour).padStart(2, "0")}–${String((u.hour + 1) % 24).padStart(2, "0")}`;
    const day = WEEKDAY[language][u.weekday - 1] ?? "";
    const usual = u.verdict === "usual";
    parts.push(de ? `für ${day} ${hours} Uhr ${usual ? "üblich" : "ungewöhnlich"} (Stau in ${u.jamWeeks} von ${u.weeks} Wochen)` : `${usual ? "usual" : "unusual"} for ${day} ${hours} (jammed in ${u.jamWeeks} of ${u.weeks} weeks)`);
  }
  if (j.howLong !== null) {
    const h = j.howLong;
    const span = h.fromHours === h.toHours ? String(h.toHours) : `${h.fromHours}–${h.toHours}`;
    const weekend = h.dayKind === "weekend";
    parts.push(de ? `Staus an dieser Stelle lösten sich ${weekend ? "am Wochenende" : "werktags"} meist innerhalb von ${span} Std. auf (${h.cases} Fälle in ${h.weeks} Wochen)`
      : `jams here usually cleared within ${span} h ${weekend ? "at weekends" : "on weekdays"} (${h.cases} cases in ${h.weeks} weeks)`);
  }
  if (j.routeRecommendations.length > 0) {
    const recs = j.routeRecommendations.map(quoted).join("; ");
    parts.push(L(language, `Empfehlung der Autobahn GmbH: ${recs}`, `Autobahn GmbH recommends ${recs}`));
  }
  return parts.length === 0 ? "" : `, ${parts.join(", ")}`;
}

/** Today's gistDetails: the facts apart from the prose, in English. */
export function factWords(f: T.RoadFacts): string[] {
  const k = (n: number): string => kmText(n * 1000, "en");
  return [
    f.between === undefined ? (f.posts === undefined ? null : `from km ${f.posts.fromKm} to km ${f.posts.toKm}`) : `between ${f.between.from} and ${f.between.to}`,
    f.towards === undefined ? null : `towards ${f.towards}`,
    f.lengthKm !== undefined && f.lengthKm > 0 ? `over ${k(f.lengthKm)}` : null,
    f.lanes ?? null,
    f.hardShoulderClosed === true ? "hard shoulder closed" : null,
    f.maxSpeedKmh !== undefined && f.maxSpeedKmh > 0 ? `speed limit ${f.maxSpeedKmh} km/h` : null,
    f.maxWidthM !== undefined && f.maxWidthM > 0 ? `max. width ${Math.round(f.maxWidthM * 100) / 100} m` : null,
    f.queueKm !== undefined && f.queueKm > 0 ? `${k(f.queueKm)} long` : null,
  ].filter((x): x is string => x !== null && x !== "");
}

/**
 * check_autobahn_traffic's entry, as today's line (check_autobahn_traffic.ts `line`): the kind in words, the road
 * (English) or the provider's place words (German), since when and until when, the delay and the length in our
 * words, and the provider's own German quoted and labelled in English. A provider code ("abnormalTraffic") is
 * said by its kind, never read out. A start today is its clock time, one this year its day and time, an older one
 * its day (today's sinceLabel); one not begun yet says "from".
 */
export function autobahnLine(s: T.RoadSituation, language: Language, now: Date = new Date()): string {
  const de = language === "de";
  const typed = TRAFFIC_TYPE[s.trafficType ?? ""];
  const ramp = isClosure(s) && s.closureScope === "ramp" ? L(language, "Sperrung der Anschlussstelle", "Ramp closure (Sperrung der Anschlussstelle)") : null;
  const kind = typed === undefined ? (ramp ?? KIND[language][s.kind] ?? s.kind) : de ? typed.de : `${typed.en} (${typed.de})`;
  const head = isCode(s.headline) ? "" : s.headline;
  const desc = s.description === null ? "" : head !== "" && s.description.trimEnd().endsWith(head) ? s.description.trimEnd().slice(0, -head.length) : s.description;
  // The signed destination is the provider's words too: it stands with them, quoted in English.
  const where = [head, s.subtitle, s.directionText].filter((x) => x).join(" · ");
  const shown = s.descriptionShown === undefined ? (desc.trim() === "" ? "" : excerpt(desc)) : (s.descriptionShown ?? "");
  const words = [where, shown].filter((x) => x !== "").join(" — ");
  const from = s.validity.from;
  const started = from === null || new Date(from).getTime() <= now.getTime();
  const sameYear = from !== null && berlinDateTime(from, language).slice(6, 10) === berlinDateTime(now.toISOString(), language).slice(6, 10);
  const fromText = from === null ? null : !started || sameYear ? standTime(from, language, now) : language === "de" ? berlinDateTime(from, language).slice(0, 10) : standTime(from, language, now).slice(0, 10);
  const jam = s.jam === undefined || s.jam === null ? "" : jamWords(language, s.jam, now).slice(2);
  const parts = [
    de ? (where === "" ? s.road : where) : s.road,
    // A jam is said with where it is; the source giving no place is said, not left out (#289 AC 6).
    isJam(s) && jamPlace(s, language) === null ? L(language, "Ort nicht angegeben", "place not given") : null,
    jam,
    fromText === null ? null : started ? L(language, `seit ${fromText}`, `since ${fromText}`) : L(language, `geplant ab ${fromText}`, `planned from ${fromText}`),
    s.phase !== undefined && s.phase !== null ? phaseEndWords(s.phase, language).slice(2) : s.validity.until === null ? null : L(language, `bis ${standTime(s.validity.until, language, now)}`, `until ${standTime(s.validity.until, language, now)}`),
    s.delayMin === null || s.delayMin <= 0 ? null : `+${s.delayMin} min`,
    s.lengthM === null || s.lengthM === undefined || s.lengthM <= 0 ? null : L(language, `auf ${kmText(s.lengthM, language)}`, `over ${kmText(s.lengthM, language)}`),
    s.distanceM === undefined ? null : L(language, `ca. ${kmText(s.distanceM, language)} entfernt`, `about ${kmText(s.distanceM, language)} away`),
  ].filter((x): x is string => x !== null && x !== "");
  const quote = de ? (shown === "" ? "" : ` — ${shown}`) : words === "" ? "" : ` — Provider text (German): "${words}"`;
  const segments = (s.segments ?? 1) > 1 ? L(language, `, in ${s.segments} Teilabschnitten gemeldet`, `, reported as ${s.segments} sections`) : "";
  const facts = de || s.facts === undefined || s.facts === null ? [] : factWords(s.facts);
  return `• ${kind}: ${parts.join(", ")}${segments}${facts.length === 0 ? "" : ` — ${facts.join(", ")}`}${quote}`;
}

/** A jam: its kind, a jam block from the publisher, or a delay on the entry (a hazard with +12 min holds traffic up too). */
function isJam(s: T.RoadSituation): boolean {
  if (s.kind === "jam") return true;
  // A delay or a jam block makes a jam of a hazard, an accident or an unmapped message only; roadworks and
  // closures carry a delay of their own and stay what they are (#289 AC 6).
  if (s.kind !== "hazard" && s.kind !== "accident" && s.kind !== "other") return false;
  return (s.jam !== undefined && s.jam !== null) || (s.delayMin !== null && s.delayMin > 0);
}

/** Where a jam is, in the publisher's words (its junction subtitle, else its headline), else on its road (roadPlace); null where neither says. */
export function jamPlace(s: T.RoadSituation, language: Language): string | null {
  // A bare kind word ("Stau") names no place.
  const head = isCode(s.headline) || /^(?:stau|gefahr|unfall|verkehrsmeldung)$/iu.test(s.headline.trim()) ? "" : s.headline.trim();
  const named = [(s.subtitle ?? "").trim(), head].find((x) => x !== "" && x !== s.road);
  return named ?? roadPlace(s, language);
}

/**
 * The answer's first line: the jams (round 2.7.8 Q1-Q4: the lamp led and a jam, if any, came at line 18). The count
 * is the API's (its lamp reasons jam and long_jam, every situation unfolded), at least the jams listed; the first
 * three are named with place and delay, "place not given" where the source gives neither. With no lamp reasons
 * from the API only the listed reports are known, and the line says so.
 */
export function jamHeadline(d: Pick<T.RoadConditionsData, "lampReasons" | "lampReason">, rows: readonly T.RoadSituation[], language: Language): string {
  const jams = rows.filter(isJam);
  const counted = d.lampReasons?.filter((r) => r.reason === "jam" || r.reason === "long_jam").reduce((sum, r) => sum + r.count, 0);
  const total = Math.max(counted ?? 0, jams.length);
  if (total === 0 && counted === undefined && (d.lampReason === "jam" || d.lampReason === "long_jam")) {
    return L(language, "Ein Stau ist gemeldet, steht aber nicht unter den gelisteten Meldungen.", "A jam is reported, but it is not among the listed entries.");
  }
  if (total === 0) return counted === undefined ? L(language, "Kein Stau unter den gelisteten Meldungen.", "No jam among the listed reports.") : L(language, "Kein Stau gemeldet.", "No jam reported.");
  const said = jams.slice(0, 3).map((s) => {
    const delay = s.delayMin !== null && s.delayMin > 0 ? ` +${s.delayMin} min` : "";
    return `${s.road === null ? "" : `${s.road} `}${jamPlace(s, language) ?? L(language, "Ort nicht angegeben", "place not given")}${delay}`;
  });
  const more = total - said.length;
  const count = language === "de" ? (total === 1 ? "1 Stau" : `${total} Staus`) : total === 1 ? "1 jam" : `${total} jams`;
  const rest = more > 0 && said.length > 0 ? L(language, `; ${more} weitere`, `; ${more} more`) : "";
  // A jam the API counted but the rows read do not hold: its place is not given here, and that is said (#289 B6, round Q2 "A8 — 1 jam.").
  const unread = said.length === 0 ? L(language, ": Ort nicht angegeben (nicht unter den gelisteten Meldungen)", ": place not given (not among the listed entries)") : "";
  return `${count}${said.length === 0 ? unread : `: ${said.join("; ")}`}${rest}.`;
}

/** The entries of one road near the asked place, nearest first, and where they were looked for. */
/** `partial`: the circle read had more pages, so the road's entries in it are a floor ("at least"). */
export type LocalEntries = { readonly label: string | null; readonly radiusKm: number; readonly items: readonly T.RoadSituation[]; readonly partial?: boolean };

/** A road reference compared as the API writes it: upper case, no spaces ("a 3" is "A3"). */
function roadKey(road: string | null | undefined): string {
  return (road ?? "").replace(/\s+/gu, "").toUpperCase();
}

/** The road's entries within the radius of the asked position, nearest first (#289 AC 7). */
export function localEntries(road: string, near: readonly T.RoadSituation[], label: string | null, radiusKm: number): LocalEntries {
  const items = near.filter((s) => roadKey(s.road) === roadKey(road)).sort((a, b) => (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity));
  return { label, radiusKm, items };
}

/**
 * The local count beside the road-wide one (#289 AC 7): "3 Meldungen im Umkreis von 25 km um Frankfurt, 41 auf der
 * gesamten A3". The road-wide figure is what the API counted on the road (its counts per family), else the entries read.
 */
export function localLine(road: string, local: LocalEntries, d: Pick<T.RoadConditionsData, "counts" | "situations">, language: Language): string {
  const total = d.counts === undefined || d.counts.length === 0 ? d.situations.length : d.counts.reduce((n, c) => n + c.situations, 0);
  const n = local.items.length;
  const name = roadKey(road);
  const where = local.label === null
    ? L(language, `im Umkreis von ${local.radiusKm} km`, `within ${local.radiusKm} km`)
    : L(language, `im Umkreis von ${local.radiusKm} km um ${local.label}`, `within ${local.radiusKm} km of ${local.label}`);
  return L(language, `${n} ${n === 1 ? "Meldung" : "Meldungen"} ${where}, ${total} auf der gesamten ${name}.`, `${n} ${n === 1 ? "report" : "reports"} ${where}, ${total} on the whole ${name}.`);
}

/**
 * The entries an Autobahn answer lists, in the order its text and its structured events both give them: by what
 * holds traffic now (autobahnOrder); with a place asked, the road's entries near it lead, nearest first (#289 AC 7).
 */
function autobahnRows(d: T.RoadConditionsData, limit: number | undefined, now: Date, local?: LocalEntries): T.RoadSituation[] {
  const byKind = autobahnOrder(d.situations.slice(0, limit ?? 20), now);
  const nearIds = new Set(local?.items.map((s) => s.id) ?? []);
  return local === undefined ? byKind : [...local.items, ...byKind.filter((s) => !nearIds.has(s.id))].slice(0, limit ?? 20);
}

/** check_autobahn_traffic's body: the jams first, then the lamp's line, then each entry as today's line, the jams leading. */
function autobahnBody(d: T.RoadConditionsData, language: Language, limit: number | undefined, road?: string, nextPage = false, local?: LocalEntries, beyond: string | null = null): string {
  const now = new Date();
  const byKind = autobahnOrder(d.situations.slice(0, limit ?? 20), now);
  const rows = autobahnRows(d, limit, now, local);
  const head = [jamHeadline(d, byKind, language), local === undefined || road === undefined ? null : localLine(road, local, d, language), lampLine(d, language, now), beyond,
    road === undefined || d.roadWide === undefined || d.roadWide === null ? null : roadWideLine(road, d.roadWide, language, now)]
    .filter((x): x is string => x !== null).join("\n");
  const plans = road === undefined ? [] : plannedNowLines(road, d.plannedNow ?? [], language);
  return [head, ...rows.map((s) => autobahnLine(s, language, now)), ...plans, ...(nextPage ? [NEXT_PAGE[language]] : [])].join("\n");
}

const checkAutobahnTraffic: Handler = async (args, ctx) => {
  const { language } = ctx;
  const roads = strs(args["roads"]) ?? [];
  const kinds = strs(args["kinds"]);
  const limit = num(args["limit"]);
  if (roads.length > 0) {
    const asked = roads.slice(0, 5);
    // A place beside the roads: each road's entries near it come first, counted beside the road-wide total (#289 AC 7).
    const placed = str(args["place"]) !== undefined || (num(args["lat"]) !== undefined && num(args["lon"]) !== undefined);
    const pos = placed ? await position(args, ctx) : undefined;
    if (pos !== undefined && isResult(pos)) return pos;
    const radiusKm = num(args["radius_km"]) ?? 25;
    const near = pos === undefined ? undefined
      : await ctx.api.get<T.RoadConditionsData>("listRoadConditions", { at: atParam(pos.at), radius_m: radiusM(radiusKm), kinds, limit: 100, road_class: ["motorway"] });
    const localOf = (road: string): LocalEntries | undefined => (pos === undefined || near === undefined ? undefined : localEntries(road, near.data.situations, pos.label ?? str(args["place"]) ?? null, radiusKm));
    const all = await Promise.all(asked.map((road) => ctx.api.get<T.RoadConditionsData>("getMotorwayConditions", { road, kinds, limit, cursor: str(args["cursor"]) })
      .catch((err: unknown) => { if (err instanceof ApiError && err.kind === "not_found") return null; throw err; })));
    const registered = all.includes(null) ? (await ctx.api.get<{ road: string }[]>("listMotorways", {})).data.map((m) => m.road) : [];
    const known = all.filter((r): r is NonNullable<typeof r> => r !== null);
    if (known.length === 0) {
      return toolError(UNKNOWN_ROAD.all(asked.join(", "), registered.length, asked.length === 1 ? nearestMotorways(asked[0]!, registered).join(", ") : "", language), "not_found");
    }
    const body = all.map((r, i) => (r === null ? UNKNOWN_ROAD.one(asked[i]!, nearestMotorways(asked[i]!, registered).join(", "), language) : `${asked[i]} — ${autobahnBody(r.data, language, limit, asked[i], all.length === 1 && (r.meta.page?.nextCursor ?? null) !== null, localOf(asked[i]!))}`)).join("\n\n");
    const nearCredits = near === undefined ? [] : roadWeatherCredits([near.meta], near.data);
    const byRoad = asked.map((road, i) => { const r = all[i]; return r === null || r === undefined ? { road, known: false } : { road, known: true, ...autobahnStructured(r.data, r.meta, limit, kinds !== undefined || str(args["cursor"]) !== undefined) }; });
    const now = new Date();
    const events = all.flatMap((r, i) => (r === null ? [] : trafficEntries(autobahnRows(r.data, limit, now, localOf(asked[i]!)))));
    return toolResult(body, [...known.flatMap((r) => roadWeatherCredits([r.meta], r.data)), ...nearCredits], language, {
      nextCursor: all.length === 1 ? (known[0]!.meta.page?.nextCursor ?? null) : null, structured: { roads: asked, byRoad, events },
    });
  }
  const land = str(args["land"]);
  if (land !== undefined) {
    const row = landBySlug(land);
    const r = await ctx.api.get<T.RoadConditionsData>("listStateRoadConditions", { state: row?.code ?? land, kinds, limit, road_class: ["motorway"] });
    const beyond = elsewhereLine(r.data.elsewhere, row === undefined ? land : row[language], language);
    return toolResult(autobahnBody(r.data, language, limit, undefined, false, undefined, beyond), roadWeatherCredits([r.meta], r.data), language, { structured: { land, ...autobahnStructured(r.data, r.meta, limit, kinds !== undefined), events: trafficEntries(autobahnRows(r.data, limit, new Date())) } });
  }
  const pos = await position(args, ctx);
  if (isResult(pos)) return pos;
  const r = await ctx.api.get<T.RoadConditionsData>("listRoadConditions", { at: atParam(pos.at), radius_m: radiusM(args["radius_km"]), kinds, limit, road_class: ["motorway"] });
  const place = aroundText(pos.label, pos.at);
  return toolResult(autobahnBody(r.data, language, limit), roadWeatherCredits([r.meta], r.data), language, { structured: { place, ...autobahnStructured(r.data, r.meta, limit, kinds !== undefined), events: trafficEntries(autobahnRows(r.data, limit, new Date())) } });
};

/** The entries an Autobahn answer lists, as structured rows (the text's lines, in the text's order). */
function trafficEntries(rows: readonly T.RoadSituation[]): Record<string, unknown>[] {
  return rows.map((x) => ({
    id: x.id, kind: isJam(x) ? "jam" : x.kind, severity: x.severity, road: x.road, direction: x.directionText ?? x.direction, headline: x.headline,
    delayMinutes: x.delayMin, lengthM: x.lengthM, from: x.validity.from, until: x.validity.until,
  }));
}

/**
 * A road's (or a read's) figures. `counts`: the road-wide figures where the API gives them (roadWide), else the
 * entries read counted, and only when the read is whole: asked with no cursor and no kinds filter, and the API
 * saying there is no next page (page.hasMore false); a partial or filtered page is no count of the road. A closure
 * not yet begun is counted apart (closuresPlanned) from the closures in force.
 * `plannedNow`: every short-duration roadworks the text's "+N more in the structured result" points to.
 */
function autobahnStructured(d: T.RoadConditionsData, meta: DataMeta, limit: number | undefined, filtered: boolean): Record<string, unknown> {
  const w = d.roadWide ?? null;
  const rows = d.situations;
  const now = Date.now();
  const planned = (x: T.RoadSituation): boolean => x.validity.from !== null && Date.parse(x.validity.from) > now;
  const closures = rows.filter((x) => !isJam(x) && isClosure(x));
  const listed = filtered || meta.page?.hasMore !== false ? null : {
    jams: Math.max(rows.filter(isJam).length, d.lampReasons?.filter((r) => r.reason === "jam" || r.reason === "long_jam").reduce((sum, r) => sum + r.count, 0) ?? 0),
    closures: closures.filter((x) => !planned(x)).length, closuresPlanned: closures.filter(planned).length,
    roadworks: rows.filter((x) => !isJam(x) && !isClosure(x) && x.kind === "roadworks").length,
  };
  return {
    lamp: d.lamp, lampReason: d.lampReason,
    counts: w === null ? listed : { jams: w.jams, warnings: w.warnings, closures: w.closures, roadworks: w.roadworks },
    countsFrom: w === null ? (listed === null ? null : "entries") : "roadWide",
    police: w?.police ?? null, announced: w?.announced ?? null,
    plannedNow: d.plannedNow ?? [], entriesListed: Math.min(rows.length, limit ?? 20), more: meta.page?.hasMore === true,
  };
}

/** The read kept to the asked road's rows; the API's lamp reasons counted every road, so they go with the others. */
function onRoad(d: T.RoadConditionsData, rows: T.RoadSituation[], asked: string | undefined): T.RoadConditionsData {
  if (asked === undefined) return { ...d, situations: rows };
  const { lampReasons: _all, ...rest } = d;
  return { ...rest, situations: rows };
}

const checkRoadStatus: Handler = async (args, ctx) => {
  const { language } = ctx;
  const road = str(args["road"]);
  const limit = num(args["limit"]);
  const horizon = num(args["horizon_days"]);
  const vehicle = str(args["vehicle"]);
  const place = str(args["place"]);
  let land: { code: string; name: string } | undefined;
  const metas: DataMeta[] = [];
  let body: string;
  let structured: Record<string, unknown>;
  let at: string | undefined;
  const asked = road?.replace(/\s/g, "").toUpperCase();
  // A motorway asked by its number alone: its road status; with a place or a point, the place's situations on it
  // (the narrowing the "… more" line offers: road and place together).
  if (road !== undefined && /^A\s?\d+$/i.test(road) && args["place"] === undefined && args["lat"] === undefined) {
    const code = asked!;
    const r = await ctx.api.get<T.RoadConditionsData>("getMotorwayConditions", { road: code, horizon_days: horizon, limit: ROAD_READ })
      .catch((err: unknown) => { if (err instanceof ApiError && err.kind === "not_found") return null; throw err; });
    if (r === null) {
      const registered = (await ctx.api.get<{ road: string }[]>("listMotorways", {})).data.map((m) => m.road);
      return toolError(unknownMotorwaySentence(language, code, nearestMotorways(code, registered)), "not_found");
    }
    metas.push(r.meta);
    structured = roadStatusStructured(null, code, r.data, r.meta, limit, true);
    const status = r.data.roadStatus ?? null;
    body = status === null ? roadStatusBody(r.data, language, limit, code, true, r.meta.page?.hasMore === true) : roadStatusText(code, roadStatusOf(status, r.meta, language), language);
  } else if (asked !== undefined && /^[BLS]\d{1,4}$/u.test(asked) && args["place"] === undefined && args["lat"] === undefined) {
    // A federal or Land road asked by its number alone: the API reads the situations naming it (a Kreisstraße is no reference).
    const r = await ctx.api.get<T.RoadConditionsData>("getMotorwayConditions", { road: asked, horizon_days: horizon, limit });
    metas.push(r.meta);
    structured = roadStatusStructured(null, asked, r.data, r.meta, limit);
    body = roadStatusBody(r.data, language, limit, asked);
  } else if (place !== undefined && args["lat"] === undefined && vehicle === undefined && (land = landOf(place, language)) !== undefined) {
    // A Land asked as the place: its situations, as today's server reads a Land (by its key, not a circle).
    // A lorry question keeps the place's point: its rules are read around a position.
    const r = await ctx.api.get<T.RoadConditionsData>("listStateRoadConditions", { state: land.code, horizon_days: horizon, limit });
    metas.push(r.meta);
    const rows = asked === undefined ? r.data.situations : r.data.situations.filter((s) => (s.road ?? "").replace(/\s/g, "").toUpperCase() === asked);
    structured = roadStatusStructured(land.name, asked ?? null, onRoad(r.data, rows, asked), r.meta, limit);
    body = roadStatusBody(onRoad(r.data, rows, asked), language, limit, asked === undefined ? land.name : L(language, `${asked} in ${land.name}`, `${asked} in ${land.name}`));
  } else {
    // A lorry question is today's lorry answer (check_road_status.lorry.ts), which words a place it cannot find
    // in its own sentence.
    const pos = await position(args, ctx, "place", vehicle === undefined ? undefined : (q) => toolError(L(language,
      `Ort "${q}" nicht gefunden. Bitte genauer angeben, z. B. mit Postleitzahl.`,
      `Place "${q}" not found. Please be more specific, e.g. with a postcode.`), "not_found"));
    if (isResult(pos)) return pos;
    at = atParam(pos.at);
    const r = await ctx.api.get<T.RoadConditionsData>("listRoadConditions", { at, horizon_days: horizon, limit });
    metas.push(r.meta);
    const rows = asked === undefined ? r.data.situations : r.data.situations.filter((s) => (s.road ?? "").replace(/\s/g, "").toUpperCase() === asked);
    structured = roadStatusStructured(aroundText(pos.label, pos.at), asked ?? null, onRoad(r.data, rows, asked), r.meta, limit);
    body = roadStatusBody(onRoad(r.data, rows, asked), language, limit, asked === undefined ? aroundText(pos.label, pos.at) : L(language, `${asked} bei ${aroundText(pos.label, pos.at)}`, `${asked} near ${aroundText(pos.label, pos.at)}`), false, false, asked === undefined);
  }
  if (vehicle === "lorry" || vehicle === "long_lorry") {
    const rules = await ctx.api.get<T.LorryRule[]>("listLorryRules", { vehicle, road, at });
    metas.push(rules.meta);
    // One line per rule as said: a street's priority route published as many segments is one rule, not ten.
    const lines = [...new Set(rules.data.map((x) => lorryLine(x, language)))];
    if (lines.length > 0) body += `\n\n${L(language, "Lkw-Regeln:", "Lorry rules:")}\n${lines.slice(0, 10).join("\n")}`;
  }
  return toolResult(body, roadWeatherCredits(metas, null), language, { structured });
};

/**
 * check_road_status' structured result, from the rows its text reads (roadStatusRows; `d` already kept to the
 * asked road by onRoad): the events the text lists, in its order and up to its limit; the entries read counted
 * as the text counts them (jams as the jam headline does, the lamp's jam reasons included; closures; every other
 * entry, whatever its time, as restricted), null when the read had more pages (`more`), as a page is no count;
 * and the radius the API read around a point (null for a road or a Land).
 */
function roadStatusStructured(place: string | null, road: string | null, d: T.RoadConditionsData, meta: DataMeta, limit: number | undefined, detail = false): Record<string, unknown> {
  const { all, rows } = roadStatusRows(d, limit, detail);
  const jams = all.filter(isJam).length;
  const lampJams = d.lampReasons?.filter((r) => r.reason === "jam" || r.reason === "long_jam").reduce((sum, r) => sum + r.count, 0) ?? 0;
  const closed = all.filter((x) => !isJam(x) && isClosure(x)).length;
  const radiusM = d.area?.radiusM ?? null;
  const more = meta.page?.hasMore === true;
  return {
    place, road, radiusKm: radiusM === null ? null : radiusM / 1000, lamp: d.lamp, lampReason: d.lampReason,
    counts: more ? null : { jams: Math.max(jams, lampJams), closed, restricted: all.length - jams - closed, entries: all.length },
    more,
    events: rows.map((x) => ({ id: x.id, kind: x.kind, severity: x.severity, road: x.road, direction: x.directionText ?? x.direction, headline: x.headline, delayMinutes: x.delayMin, lengthM: x.lengthM, distanceM: x.distanceM ?? null, from: x.validity.from, until: x.validity.until })),
  };
}

const findRoadworksAhead: Handler = async (args, ctx) => {
  const { language } = ctx;
  const road = str(args["road"]);
  const limit = num(args["limit"]);
  // The asked window goes to the API, which keeps a site when its validity overlaps it (round Q13: a fixed
  // fortnight from now was read whatever days were asked).
  const window = roadworksWindow(str(args["from"]), str(args["to"]), new Date());
  if (road !== undefined) {
    const code = road.replace(/\s/g, "").toUpperCase();
    const r = await ctx.api.get<T.RoadConditionsData>("getMotorwayConditions", { road: code, kinds: ["roadworks"], from: window.from, to: window.to, limit: limit ?? 20 })
      .catch((err: unknown) => { if (err instanceof ApiError && err.kind === "not_found") return null; throw err; });
    // A number no register knows: today's refusal, with the nearest real numbers (as check_road_status).
    if (r === null) {
      const registered = (await ctx.api.get<{ road: string }[]>("listMotorways", {})).data.map((m) => m.road);
      return toolError(unknownMotorwaySentence(language, code, nearestMotorways(code, registered)), "not_found");
    }
    if (str(args["place"]) === undefined) return toolResult(situationsBody(r.data, language, limit, r.meta.page, window), [r.meta], language);
    // The road with a place: its sites around the place, read with their distance, lead the road's list.
    const pos = await position({ place: args["place"] }, ctx);
    if (isResult(pos)) return pos;
    // The circle is read for the road's class only, so other roads' sites do not fill the read (API 2.1.1 road_class).
    const around = await ctx.api.get<T.RoadConditionsData>("listRoadConditions", { at: atParam(pos.at), radius_m: ROADWORKS_NEAR_KM * 1000, kinds: ["roadworks"], from: window.from, to: window.to, limit: ROAD_READ, road_class: roadClassOf(code) });
    const local = { ...localEntries(code, around.data.situations, pos.label ?? str(args["place"]) ?? null, ROADWORKS_NEAR_KM), partial: around.meta.page?.hasMore === true };
    return toolResult(situationsBody(r.data, language, limit, r.meta.page, window, local), [r.meta, around.meta], language);
  }
  // `from` and `to` are the window's days (YYYY-MM-DD, the schema's pattern), never a place.
  const pos = await position({ place: args["place"] }, ctx);
  if (isResult(pos)) return pos;
  const r = await ctx.api.get<T.RoadConditionsData>("listRoadConditions", { at: atParam(pos.at), kinds: ["roadworks"], from: window.from, to: window.to, limit: limit ?? 20 });
  // A place's sites nearest first, the same distance in the API's order.
  const near = r.data.situations.map((s, i) => ({ s, i })).sort((a, b) => (a.s.distanceM ?? Infinity) - (b.s.distanceM ?? Infinity) || a.i - b.i).map((x) => x.s);
  return toolResult(situationsBody({ ...r.data, situations: near }, language, limit, r.meta.page, window), [r.meta], language);
};

/**
 * Why the lorry parks' occupancy is not given (#295, round Q40): the terms were not accepted, or the client cannot
 * show the question. Said with the sites, which are listed without it.
 */
export function sidWithheld(language: Language, outcome: ConsentOutcome | "no_question"): string {
  const unasked = outcome === "unsupported" || outcome === "no_question";
  return unasked
    ? L(language, "Die Belegung der Lkw-Parkplätze (Toll Collect SID) nenne ich nur nach Zustimmung zu den Nutzungsbedingungen, Abschnitt 2; dieser Client kann die Frage nicht anzeigen, daher stehen die Lkw-Parkplätze hier ohne Belegung.",
      "I give the lorry parks' occupancy (Toll Collect SID) only after the terms of use, section 2, are accepted; this client cannot show that question, so the lorry parks are listed without occupancy.")
    : L(language, "Die Belegung der Lkw-Parkplätze (Toll Collect SID) nenne ich nur nach Zustimmung zu den Nutzungsbedingungen, Abschnitt 2; sie wurde nicht erteilt, daher stehen die Lkw-Parkplätze hier ohne Belegung.",
      "I give the lorry parks' occupancy (Toll Collect SID) only after the terms of use, section 2, are accepted; they were not, so the lorry parks are listed without occupancy.");
}

async function parkingRead(ctx: ToolContext, op: "listParkingOptions" | "listMotorwayParking", params: Record<string, unknown>): Promise<{ r: Envelope<T.ParkingSite[]>; conditionNote?: string; withheld?: string }> {
  const first = await ctx.api.get<T.ParkingSite[]>(op, params as never);
  const terms = first.meta.terms ?? [];
  if (terms.length === 0) return { r: first };
  if (ctx.askSidConsent === undefined) return { r: first, withheld: sidWithheld(ctx.language, "no_question") };
  const outcome = await ctx.askSidConsent(ctx.language);
  if (outcome !== "accepted") return { r: first, withheld: sidWithheld(ctx.language, outcome) };
  const accepted = await ctx.api.get<T.ParkingSite[]>(op, { ...params, accept_terms: terms.map((t) => t.accept).join(",") } as never);
  return { r: accepted, conditionNote: SID_CONDITION_NOTE[ctx.language] };
}

export const PARKING_DEFAULT_RADIUS_KM = 10;
const PARKING_MAX_RADIUS_KM = 25;
type ParkingWhere = { road: string } | { place: string; radiusKm: number };
const KEIN_DE: Record<string, string> = { rest_area: "keine Rastanlage", car_park: "kein Parkhaus", park_and_ride: "keine P+R-Anlage", truck: "keinen Lkw-Parkplatz", other: "keinen Parkplatz" };
const KIND_EN: Record<string, string> = { rest_area: "rest area (Rastanlage)", car_park: "car park (Parkhaus)", park_and_ride: "park and ride (P+R)", truck: "lorry parking (Lkw-Parkplatz)", other: "parking area (Parkplatz)" };

/**
 * Today's server's empty answer where it says "I know of no …": nothing of what was asked is held there.
 * A facility filter, or the free-spaces filter around a place, has its own sentence from counts the API
 * does not carry yet: those keep the short answer (null here) rather than a sentence that could be false.
 * Nothing was listed, so nothing is credited but the place search that found the place.
 */
const parkingWhereText = (language: Language, where: ParkingWhere): string => ("road" in where
  ? L(language, `an der ${where.road}`, `along the ${where.road}`)
  : L(language, `um ${where.place} (Umkreis ${where.radiusKm} km)`, `around ${where.place} (within ${where.radiusKm} km)`));

/** Today's answer to the free-spaces filter around a place where no site publishes an occupancy (find_parking.ts, verbatim). */
export function parkingNoOccupancy(language: Language, where: ParkingWhere): string {
  const whereText = parkingWhereText(language, where);
  return language === "de"
    ? `${whereText.charAt(0).toUpperCase()}${whereText.slice(1)} meldet keine Anlage, die ich führe, eine Belegung — ob gerade Plätze frei sind, kann ich nicht sagen. Ohne die Einschränkung auf freie Plätze nenne ich, was es dort gibt.`
    : `No site I hold ${whereText} publishes its occupancy, so I cannot say whether spaces are free right now. Asked without the free-spaces filter, I list what is there.`;
}

export function parkingEmpty(language: Language, where: ParkingWhere, kind: string | null, facilities: boolean, freeOnly: boolean, filter?: readonly string[]): ((meta: DataMeta, publishers?: ReadonlyMap<string, string>) => CallToolResult) | null {
  if (facilities || ("place" in where && freeOnly)) return null;
  const whereText = parkingWhereText(language, where);
  const wider = "road" in where ? "" : L(language, ` — ein größerer Radius (bis ${PARKING_MAX_RADIUS_KM} km) hilft oft`, ` — a larger radius (up to ${PARKING_MAX_RADIUS_KM} km) often helps`);
  const text = language === "de"
    ? `Ich kenne ${whereText} ${kind === null ? "keine Parkmöglichkeiten" : (KEIN_DE[kind] ?? "keinen Parkplatz")}. Die Abdeckung ist bundesweit, aber nicht lückenlos${wider}.`
    : `I know of no ${kind === null ? "parking" : (KIND_EN[kind] ?? "parking area (Parkplatz)")} ${whereText}. Coverage is nationwide but not complete${wider}.`;
  const unfiltered = kind === null && !freeOnly;
  // A lorry park asked where none is held says which sources were searched (#295, round Q40 Kassel).
  const searched = (meta: DataMeta, publishers: ReadonlyMap<string, string> | undefined): string => {
    if (kind !== "truck") return "";
    const named = [...new Set((meta.attribution ?? []).map((a) => a.text.trim().replace(/\.$/u, "")))];
    // No attribution on an empty read: the publishers of the families the API looked at (its freshness, named by
    // the source register); a family no publisher names, or none at all, is the "not named" sentence, never an id.
    const families = [...new Set((meta.freshness ?? []).map((f) => f.family))];
    const byName = families.map((f) => publishers?.get(f));
    const list = named.length > 0 ? named : families.length > 0 && byName.every((x) => x !== undefined) ? [...new Set(byName as string[])] : [];
    if (list.length > 0) return L(language, ` Durchsucht: ${list.join("; ")}.`, ` Searched: ${list.join("; ")}.`);
    return L(language, " Die durchsuchten Quellen nennt die Antwort nicht.", " The answer does not name the sources searched.");
  };
  return (meta, publishers) => toolResult(`${text}${searched(meta, publishers)}`, [], language, {
    asOf: meta.generatedAt,
    structured: {
      place: "place" in where ? where.place : null, road: "road" in where ? where.road : null, kind: kind ?? "any", radiusKm: "place" in where ? where.radiusKm : null,
      facilities: [], ...(unfiltered ? { facilitiesInScope: 0, facilitiesAnyKind: 0, withoutOccupancy: 0 } : {}), onlyWithFreeSpaces: freeOnly,
      // The facilities filter asked where nothing at all is held: today's keys, every count 0.
      ...(filter === undefined ? {} : { facilitiesFilter: [...filter], facilitiesFilterScope: { sitesOfKind: 0, sitesStatingFacilities: 0 } }),
    },
  });
}

const findParking: Handler = async (args, ctx) => {
  const { language } = ctx;
  const kindArg = str(args["kind"]);
  // Today's server asks for the place before it looks at the kind.
  if (str(args["road"]) === undefined && str(args["place"]) === undefined && (num(args["lat"]) === undefined || num(args["lon"]) === undefined)) return placeMissing(ctx);
  if (kindArg === "disabled_badge") return findDisabledBays(args, ctx);
  const kind = kindArg === "any" ? undefined : kindArg;
  const common = { kind, free_min: bool(args["only_with_free_spaces"]) === true ? 1 : undefined, facilities: strs(args["facilities"]), limit: num(args["limit"]) };
  const road = str(args["road"]);
  let where: ParkingWhere;
  let scope: Record<string, unknown>;
  let op: "listParkingOptions" | "listMotorwayParking";
  if (road !== undefined) {
    const code = road.replace(/\s/g, "").toUpperCase();
    op = "listMotorwayParking";
    scope = { road: code };
    where = { road: code };
  } else {
    const pos = await position(args, ctx);
    if (isResult(pos)) return pos;
    const radiusKm = num(args["radius_km"]) ?? PARKING_DEFAULT_RADIUS_KM;
    op = "listParkingOptions";
    scope = { at: atParam(pos.at), radius_m: Math.round(radiusKm * 1000) };
    where = { place: pos.label ?? `${pos.at.lat.toFixed(3)}, ${pos.at.lon.toFixed(3)}`, radiusKm };
  }
  const asked = await parkingRead(ctx, op, { ...scope, ...common });
  // Free lorry spaces asked while their occupancy is withheld: no site can pass the filter, so the sites are read
  // without it and listed without occupancy, with why (#295 A3).
  const read = asked.withheld !== undefined && asked.r.data.length === 0 && common.free_min !== undefined
    ? { ...asked, r: await ctx.api.get<T.ParkingSite[]>(op, { ...scope, ...common, free_min: undefined } as never) } : asked;
  const { r } = read;
  // OpenStreetMap's car parks the API lists beside the publishers' sites (listParkingOptions meta.around, null where not
  // read; listMotorwayParking carries none).
  const around = (r.meta["around"] as T.ParkingAround | undefined) ?? null;
  const osm = around?.osmCarParks ?? [];
  const osmAsOf = around?.osmDataAsOf ?? null;
  const notJudged = common.free_min !== undefined ? "free" : common.facilities !== undefined ? "amenities" : null;
  const osmText = (held: boolean): string => osmCarParkBlock(language, osm, osmAsOf, parkingWhereText(language, where), held, notJudged);
  const osmLicence = (r.meta.attribution ?? []).find((a) => a.family === "osm")?.licence ?? null;
  const osmStructured = osm.length === 0 ? {} : { osmFacilities: osm.map((c) => osmCarParkFacility(c, osmAsOf, osmLicence)) };
  if (r.data.length === 0 && osm.length > 0) {
    // No publisher's site there, but OpenStreetMap maps car parks: those are the answer, never "no parking".
    return toolResult(osmText(false), [r.meta], language, { structured: { place: "place" in where ? where.place : null, kind: kind ?? "any", facilities: [], ...osmStructured } });
  }
  if (r.data.length === 0) {
    const facilities = common.facilities !== undefined;
    const freeOnly = common.free_min !== undefined;
    const empty = parkingEmpty(language, where, kind ?? null, facilities, freeOnly);
    if (empty !== null) return empty(r.meta, await publishersOf(ctx, r.meta, kind));
    // A filter emptied the answer. Where nothing at all is held, today's server says so, as it does without the
    // filter (free spaces around a place: no site publishes an occupancy); where sites are held, its sentence
    // counts them by kind and stated facility, which the API does not carry yet.
    const any = await ctx.api.get<T.ParkingSite[]>(op, { ...scope, limit: 1 } as never);
    if (any.data.length === 0) {
      if ("place" in where && freeOnly) return toolResult(parkingNoOccupancy(language, where), [], language, { asOf: r.meta.generatedAt });
      return parkingEmpty(language, where, kind ?? null, false, freeOnly, common.facilities)!(r.meta, await publishersOf(ctx, r.meta, kind));
    }
    return none(language, [r.meta], L(language, "Parkplätze", "car parks"));
  }
  const now = new Date();
  const withheld = read.withheld !== undefined && r.data.some((p) => p.termsRequired || p.kind === "truck") ? [read.withheld] : [];
  const lines = [parkingHead(where, language), ...r.data.map((p, i) => parkingLine(p, i, language, now)), ...withheld, ...(osm.length === 0 ? [] : ["", osmText(true)])];
  return toolResult(lines.join("\n"), [r.meta], language, {
    // A site the SID publishes is the register's toll_collect_sid whether or not its occupancy was given.
    note: NOT_FULL_NOTE[language], ...(read.conditionNote === undefined ? {} : { conditionNote: read.conditionNote }),
    ...(read.conditionNote !== undefined || r.data.some((p) => p.termsRequired) ? { registerSources: ["toll_collect_sid"] } : {}),
    structured: { ...parkingStructured(where, kind ?? "any", common.free_min !== undefined, r, read.withheld !== undefined, now), ...osmStructured },
  });
};

/**
 * find_parking's structured result for the publishers' sites the text lists: each with its figures as the line
 * says them (a stale reading flagged, never as current), and the scope counted where the read is whole (no next
 * page): how many sites, how many publish no occupancy (a SID site whose occupancy was withheld is not one of
 * them: it publishes, it was not given). `occupancyWithheld`: the SID's occupancy was not given.
 */
function parkingStructured(where: ParkingWhere, kind: string, freeOnly: boolean, r: Envelope<T.ParkingSite[]>, withheld: boolean, now: Date): Record<string, unknown> {
  const whole = r.meta.page?.hasMore !== true;
  const total = r.meta.page?.total ?? (whole ? r.data.length : null);
  return {
    place: "place" in where ? where.place : null, road: "road" in where ? where.road : null, kind, radiusKm: "place" in where ? where.radiusKm : null, onlyWithFreeSpaces: freeOnly,
    facilities: r.data.map((p) => {
      const o = p.occupancy;
      return {
        id: p.id, name: p.name ?? p.operator, operator: p.operator, kind: p.kind, lat: p.location.lat, lon: p.location.lon,
        distanceM: p.distanceM ?? null, distanceKm: p.distanceM === null || p.distanceM === undefined ? null : Math.round(p.distanceM / 100) / 10,
        spacesFree: o?.free ?? null, spacesTotal: o?.total ?? null, occupancyState: o?.state ?? null, occupancyObservedAt: o?.observedAt ?? null,
        occupancyStale: o?.observedAt === null || o?.observedAt === undefined ? false : isStale(o.observedAt, now), termsRequired: p.termsRequired,
      };
    }),
    facilitiesInScope: total, withoutOccupancy: whole ? r.data.filter((p) => !(withheld && p.termsRequired) && (p.occupancy === null || p.occupancy.free === null)).length : null,
    occupancyWithheld: withheld,
  };
}

/**
 * The publishers of the families an empty lorry read looked at, by the source register (listSources), read only
 * where the read names none itself; undefined where it is not needed or the register does not answer.
 */
async function publishersOf(ctx: ToolContext, meta: DataMeta, kind: string | undefined): Promise<ReadonlyMap<string, string> | undefined> {
  if (kind !== "truck" || (meta.attribution ?? []).length > 0 || (meta.freshness ?? []).length === 0) return undefined;
  try {
    const rows = (await ctx.api.get<{ family: string; publisher: string | null }[]>("listSources", {})).data;
    return new Map(rows.filter((x) => typeof x.publisher === "string" && x.publisher.trim() !== "").map((x) => [x.family, x.publisher!.trim()]));
  } catch (err) {
    if (err instanceof ApiError) return undefined;
    throw err;
  }
}

/** Today's find_poi words (main packages/mcp/src/tools/find_poi.ts COPY), verbatim. */
const POI_WORDS = {
  de: {
    head: (name: string, where: string): string => `"${name}"${where}:`,
    inTown: (t: string): string => ` in ${t}`,
    around: (t: string, km: number): string => ` im Umkreis von ${km} km um ${t}`,
    from: (km: string, t: string): string => `${km} von ${t}`,
    page: (total: number, a: number, b: number): string => `${total} Treffer, hier ${a}–${b}.`,
    pageNext: (total: number, a: number, b: number): string => `${total} Treffer, hier ${a}–${b} — die nächsten auf der nächsten Seite.`,
    stand: (d: string): string => `Stand der OpenStreetMap-Daten: ${d}`,
    nearest: (a: string, m: number): string => `nächste Adresse ${a} (${m} m)`,
  },
  en: {
    head: (name: string, where: string): string => `"${name}"${where}:`,
    inTown: (t: string): string => ` in ${t}`,
    around: (t: string, km: number): string => ` within ${km} km of ${t}`,
    from: (km: string, t: string): string => `${km} from ${t}`,
    page: (total: number, a: number, b: number): string => `${total} matches, ${a}–${b} shown.`,
    pageNext: (total: number, a: number, b: number): string => `${total} matches, ${a}–${b} shown — the next on the next page.`,
    stand: (d: string): string => `OpenStreetMap data as of ${d}`,
    nearest: (a: string, m: number): string => `nearest address ${a} (${m} m)`,
  },
} as const;

/**
 * One object, as today's line says where it is: what it is (never the OSM tag), its address, its distance from the
 * place it is measured from, and its point. The nearest address of an object without one (named as the nearest,
 * with its distance) and its Land (not where the address already ends with it) come from the proposed fields.
 */
export function poiLine(p: T.Poi, i: number, from: string | null, language: Language): string {
  const what = poiCategoryWord(p.category, p.kind ?? "", language);
  const addressOf = (a: Pick<T.Poi, "street" | "number" | "postcode" | "place">): string => [[a.street, a.number].filter((x) => x !== null && x !== "").join(" "), [a.postcode, a.place].filter((x) => x !== null && x !== "").join(" ")].filter((x) => x !== "").join(", ");
  const own = addressOf(p);
  const near = p.nearestAddress ?? null;
  const address = own !== "" || near === null ? own : POI_WORDS[language].nearest(addressOf(near), Math.round(near.distanceM));
  const land = p.landCode === undefined || p.landCode === null ? null : LAENDER()[p.landCode]?.[language] ?? null;
  const landShown = land !== null && address.endsWith(` ${land}`) ? null : land;
  const kmShown = p.distanceM === null ? null : kmText(p.distanceM, language);
  const distance = kmShown === null ? null : from === null ? kmShown : POI_WORDS[language].from(kmShown, from);
  const brand = p.brand === null || p.brand === undefined || p.brand === p.name ? "" : ` (${p.brand})`;
  const point = `${p.location.lat.toFixed(5)}, ${p.location.lon.toFixed(5)}`;
  // A nameless object is headed by what it is, which is then not said twice.
  return `${i + 1}. ${p.name ?? what}${brand} — ${[p.name === null ? null : what, address === "" ? null : address, landShown, distance, point].filter((x): x is string => x !== null).join(", ")}`;
}

/**
 * Around a position: the contract's name rank kept (0 the folded name is the asked one, 1 it begins with it,
 * 2 any other or none), the nearest first within a rank, ties in the API's order.
 */
export function poiOrder<X extends { name: string | null; distanceM?: number | null }>(rows: readonly X[], asked: string): X[] {
  const want = normalizeName(asked);
  const tier = (x: X): number => {
    const n = x.name === null ? null : normalizeName(x.name);
    return n === want ? 0 : n?.startsWith(want) === true ? 1 : 2;
  };
  return nearestFirst(rows).map((x) => ({ x, t: tier(x) })).sort((a, b) => a.t - b.t).map((e) => e.x);
}

const findPoi: Handler = async (args, ctx) => {
  const { language } = ctx;
  const w = POI_WORDS[language];
  let at: string | undefined;
  let where = "";
  let from: string | null = null;
  const town = str(args["in"])?.trim();
  // Today's order (find_poi.ts): a town given is the scope and `near` is not resolved at all; else the position.
  if (town !== undefined && town !== "") {
    where = w.inTown(town);
    from = town;
  } else if (str(args["near"]) !== undefined || num(args["lat"]) !== undefined) {
    const pos = await position(args, ctx, "near");
    if (isResult(pos)) return pos;
    at = atParam(pos.at);
    const label = pos.label ?? `${pos.at.lat.toFixed(5)}, ${pos.at.lon.toFixed(5)}`;
    where = w.around(label, num(args["radius_km"]) ?? 10);
    from = pos.label ?? `(${label})`;
  }
  const inTown = town === "" ? undefined : town;
  const r = await ctx.api.get<T.Poi[]>("listPois", { name: str(args["name"]), in: inTown, at, radius_m: at === undefined ? undefined : radiusM(args["radius_km"]), category: str(args["category"]), limit: num(args["limit"]), cursor: str(args["cursor"]) });
  const query = { name: str(args["name"]) ?? null, category: str(args["category"]) ?? null, in: inTown ?? null };
  // An empty page after a cursor is the end of the list, no count of it: found 0 and no total.
  if (r.data.length === 0) return none(language, [r.meta], L(language, "Orte", "places"), { ...query, found: 0, ...(str(args["cursor"]) === undefined ? { total: 0 } : {}), results: [] });
  const total = r.meta.page?.total;
  const next = r.meta.page?.nextCursor ?? null;
  // The page's first number is known on the first page only: a cursor's offset is the API's.
  const pageLine = total === undefined || str(args["cursor"]) !== undefined || total <= r.data.length ? null : next === null ? w.page(total, 1, r.data.length) : w.pageNext(total, 1, r.data.length);
  const days = r.data.map((p) => p.dataAsOf).filter((d): d is string => typeof d === "string").sort();
  // Around a position the page keeps the contract's name rank (listPois: the name spelt as asked first, then one
  // that begins with it, then the rest) and is said nearest first within each rank (#294); a distance order
  // across pages is an API need.
  const rows = at === undefined ? r.data : poiOrder(r.data, str(args["name"]) ?? "");
  const lines = [
    w.head(str(args["name"]) ?? "", where),
    ...rows.map((p, i) => poiLine(p, i, from, language)),
    ...(pageLine === null ? [] : ["", pageLine]),
    ...(days[0] === undefined ? [] : ["", w.stand(days[0])]),
  ];
  // The whole count where the API gives it; else the page, a floor when more pages follow.
  const counted = total === undefined ? (next === null ? { total: rows.length } : { totalAtLeast: rows.length }) : { total };
  const results = rows.map((p) => ({ name: p.name, category: p.category, kind: p.kind, street: p.street, houseNumber: p.number, postcode: p.postcode, place: p.place, distanceM: p.distanceM, lat: p.location.lat, lon: p.location.lon }));
  return toolResult(lines.join("\n"), [r.meta], language, { nextCursor: next, structured: { ...query, found: rows.length, ...counted, results } });
};

/** Today's server's find_address sentences (main packages/mcp/src/tools/find_address.ts, COPY), verbatim. */
const ADDRESS_WORDS = {
  de: { notLoaded: "Für diese Installation sind keine OpenStreetMap-Adressdaten geladen — ich kann nach Orten und Haltestellen suchen, aber nicht nach Hausnummern." },
  en: { notLoaded: "This installation holds no OpenStreetMap address data — I can look up towns and stations, but not house numbers." },
} as const;

/** A typed address with no town part: no comma before a town and no postcode (the API's q is street and number, then a postcode or a town). */
function noTown(q: string): boolean {
  return looksLikeHouseNumber(q) && !q.includes(",") && !/\b\d{5}\b/u.test(q);
}

const findAddress: Handler = async (args, ctx) => {
  const { language } = ctx;
  const q = str(args["query"]);
  const r = await ctx.api.get<T.AddressData>("listAddresses", { q, limit: num(args["limit"]) }).catch((err: unknown) => {
    // The API refuses a street and number alone (400): said in the person's words, asking for the town, never its generic sentence.
    if (err instanceof ApiError && err.kind === "invalid" && q !== undefined && noTown(q)) return null;
    throw err;
  });
  if (r === null) {
    const typed = q!.trim();
    return toolError(L(language,
      `„${typed}“ habe ich als Straße und Hausnummer gelesen — dazu fehlt der Ort oder die Postleitzahl. Bitte mit angeben, z. B. „${typed}, Fulda“.`,
      `I read "${typed}" as a street and house number — the town or postcode is missing. Please add it, e.g. "${typed}, Fulda".`), "invalid_input", "place_missing");
  }
  if (r.data.addresses.length === 0) {
    // Today's server first asks whether any address is loaded at all (osmAddressesLoaded): with none, it says so,
    // credits nothing and lists found 0. The contract's coverage names the Länder the addresses cover.
    const cov = await ctx.api.get<T.PlacesCoverageData>("getPlacesCoverage", {});
    if (cov.data.addresses.length === 0) return toolResult(ADDRESS_WORDS[language].notLoaded, [], language, { structured: { found: 0, query: str(args["query"]) } });
    return none(language, [r.meta], L(language, "Adressen", "addresses"));
  }
  return toolResult(addressAnswer(str(args["query"]) ?? "", r.data.addresses, language, r.data.objects), [r.meta], language);
};

/** The official region code the contract's `area` wants: given as one, a region name through listPlaces, or a position through describeLocation. */
async function areaCode(args: Args, ctx: ToolContext): Promise<{ code: string | undefined; metas: DataMeta[] }> {
  const { code, metas } = await regionOf(args, ctx);
  return { code, metas };
}

/**
 * A warning's own detail the API carries, as today's answer gives it per warning: the level of 4, the DWD's
 * event word, the warn area and its cell, and since when a warning in force holds.
 */
const checkWeatherWarnings: Handler = async (args, ctx) => {
  const { language } = ctx;
  const pos = await position(args, ctx);
  if (isResult(pos)) return pos;
  // Every warning the API holds for now and the look-ahead; the level is applied here, so the ones it
  // hides are counted and said, as today's server says them.
  const r = await ctx.api.get<T.WeatherRiskData>("getWeatherRisk", { at: atParam(pos.at) });
  const minLevel = num(args["min_level"]) ?? MIN_LEVEL;
  const around = aroundText(pos.label, pos.at);
  const { shown, hidden } = byLevel(r.data.warnings, minLevel);
  const now = new Date();
  // The road-surface forecast beside the warnings, as its own last block; a run older than 24 h is one sentence
  // and credits nothing of it.
  const road = roadForecastAnswer(language, r.data.roadForecast, now);
  const unused = new Set(road.shown ? [] : roadFamilies(r.data.roadForecast));
  const tail = road.text === null ? [] : ["", road.text];
  // Today's stamp (stampOf): the last DWD fetch, and the newest publication shown.
  const newest = shown.map((w) => w.published ?? null).filter((x): x is string => x !== null).sort().at(-1) ?? null;
  const checked = checkedStamp(r.meta, "dwd_warnings", newest, language, now);
  const stamp = { ...checked, structured: weatherStructured(around, shown, hidden, minLevel, r.meta) };
  if (shown.length === 0) return toolResult([noWarning(language, around, minLevel, hidden), ...tail].join("\n"), withoutFamilies(asSummary([r.meta]), unused), language, stamp);
  // Each warning as today's block; one not yet in force says when it starts, so it is never read as in force now.
  const head = warningsHead(language, around, shown);
  const asOf = newest ?? checked?.asOf ?? r.meta.asOf ?? undefined;
  const list = warningsList(language, shown, now, { forecastSlippery: road.anySlippery, budgetChars: VERBATIM_BUDGET_CHARS - head.length - (road.text?.length ?? 0), ...(asOf === undefined ? {} : { asOf }) });
  // The DWD's English source is credited only when its words are shown (the family the API names, and the
  // register's name for it when no warning names one).
  if (list.mode !== "verbatim" || language !== "en" || !shown.some(hasEnglish)) {
    unused.add(DWD_ENGLISH_FAMILY);
    for (const w of shown) if (w.english) unused.add(w.english.sourceFamily);
  }
  const metas = withoutFamilies(list.mode === "verbatim" ? [r.meta] : asSummary([r.meta]), unused);
  const body = [head, "", list.text, ...(list.notice === null ? [] : ["", list.notice]), ...tail].join("\n");
  return toolResult(body, metas, language, stamp);
};

/**
 * check_weather_warnings' structured result, from the warnings the text says (shown, highest level first) and the
 * ones the level hid. `degraded`: the API marks the DWD warnings' feed stale, so "no warning" is no all-clear.
 */
function weatherStructured(place: string, shown: readonly T.WeatherWarning[], hidden: number, minLevel: number, meta: DataMeta): Record<string, unknown> {
  return {
    place, available: true, degraded: meta.freshness?.some((f) => f.family === "dwd_warnings" && f.stale === true) === true,
    lookaheadHours: LOOKAHEAD_HOURS, minLevel, hiddenBelowLevel: hidden, highestLevel: shown[0]?.level ?? null,
    warnings: shown.map((w) => ({
      event: w.event ?? w.headline, headline: w.headline, level: w.level, levelName: w.levelName, hazard: w.hazard,
      validFrom: w.validity.from, validUntil: w.validity.until, inForce: w.inForce ?? null, area: w.area?.name ?? null,
    })),
  };
}

/** The API's family of the DWD's English warning texts. */
const DWD_ENGLISH_FAMILY = "dwd_warnings_en";

/** The metas without the credits of families the answer does not show. */
function withoutFamilies(metas: readonly DataMeta[], families: ReadonlySet<string>): DataMeta[] {
  return families.size === 0 ? [...metas] : metas.map((m) => ({ ...m, attribution: (m.attribution ?? []).filter((a) => !families.has(a.family)) }));
}

/**
 * The station a station tool asks about: an EVA number or a name, through the API's station search. `railway`
 * keeps the DB stations only, as today's station facilities check resolves a name (a bus stop of the same name
 * is no station with lifts DB reports); a stop board asks every stop.
 */
async function stationOf(args: Args, ctx: ToolContext, railway = false): Promise<Envelope<T.Station[]>> {
  const eva = str(args["eva_no"]) ?? str(args["stop_id"]);
  const q = str(args["station"]) ?? str(args["stop"]);
  return ctx.api.get<T.Station[]>("listStations", { code: eva, q: eva === undefined ? q : undefined, limit: 1, railway: railway ? "true" : undefined });
}

/**
 * The town a stop's name carries ("München, Marienplatz", "Hauptbahnhof München", "Köln Nippes"), as today's
 * server reads it (main get_departures.ts, the town out of the question): a part before a comma, else a word,
 * that the place search knows as a municipality of exactly that name. undefined when none is one.
 */
/** Verbatim from today's server (get_departures.ts unknownInTown). */
const STOP_IN_TOWN: Record<Language, (q: string, town: string) => string> = {
  de: (q, town) => `In ${town} finde ich keine Haltestelle "${q}". Bitte den Namen so nennen, wie er am Schild steht — eine gleichnamige Haltestelle in einem anderen Ort nenne ich nicht.`,
  en: (q, town) => `I do not know a stop called "${q}" in ${town}. Please give the name as it appears on the sign — I will not answer with a stop of that name in another town.`,
};

async function townIn(q: string, ctx: ToolContext): Promise<string | undefined> {
  return (await townPlace(q, ctx))?.name;
}

async function townPlace(q: string, ctx: ToolContext): Promise<T.PlaceItem | undefined> {
  const comma = q.split(",").map((p) => p.trim()).filter((p) => p !== "");
  const words = q.split(/[\s,]+/u).filter((w) => w.length >= 3 && !/\d/u.test(w));
  // At most four reads, on the not-found path only.
  for (const candidate of [...new Set([...(comma.length > 1 ? comma : []), ...words])].slice(0, 4)) {
    const r = await ctx.api.get<T.PlaceItem[]>("listPlaces", { q: candidate, kind: "municipality", limit: 1 });
    const p = r.data[0];
    if (p !== undefined && p.name.toLocaleLowerCase("de") === candidate.toLocaleLowerCase("de")) return p;
  }
  return undefined;
}

/** How far, how many stops and how many departures each the answer around a place gives, as today's. */
export const NEAR_RADIUS_M = 5000;
export const NEAR_STOPS = 8;
const NEAR_PER_STOP = 4;
const NEAR_WINDOW_MIN = 60;

/** The point a place names: the place search first, else a stop of that name, else today's town-centre reading. */
async function nearPoint(args: Args, ctx: ToolContext): Promise<{ at: LatLon; label: string; metas: DataMeta[] } | CallToolResult> {
  const { language } = ctx;
  const place = num(args["lat"]) === undefined ? str(args["place"]) : undefined;
  // A street and house number keeps today's resolver and its refusal where no address data is held.
  if (place === undefined || looksLikeHouseNumber(place)) {
    const pos = await position(args, ctx);
    if (isResult(pos)) return pos;
    return { at: pos.at, label: aroundText(pos.label, pos.at), metas: [] };
  }
  const p = await ctx.api.get<T.PlaceItem[]>("listPlaces", { q: place, limit: 1 });
  if (p.data[0] !== undefined) { creditPlace(p.meta.attribution); return { at: p.data[0].location, label: p.data[0].name, metas: [] }; }
  const s = await ctx.api.get<T.Station[]>("listStations", { q: place, limit: 1 });
  const stop = s.data[0];
  if (stop !== undefined) {
    // A place that names a town takes a stop of that name only in that town (today's get_departures rule);
    // a place naming no town says that its point is a stop.
    const town = await townPlace(place, ctx);
    if (town === undefined) return { at: stop.location, label: L(language, `${place} (Haltestelle ${stop.name})`, `${place} (the stop ${stop.name})`), metas: [s.meta] };
    if (inTown(stop, town)) return { at: stop.location, label: place, metas: [s.meta] };
  }
  // The place search already missed the whole place: its town centre, never a second read of the same words.
  const centre = await townCentre(place, ctx);
  if (centre === undefined) return placeUnknown(ctx, place);
  return { at: centre.at, label: aroundText(centre.label, centre.at), metas: [] };
}

/** A stop lies in a town: the same Kreis key where both carry one, else the town's name in the stop's. */
const inTown = (stop: T.Station, town: T.PlaceItem): boolean => (stop.districtCode && town.districtCode
  ? stop.districtCode === town.districtCode
  : stop.name.toLocaleLowerCase("de").includes(town.name.toLocaleLowerCase("de")));

/**
 * listStopBoards: the API chooses the stops around a position (today's choice, the API's job) and reads their
 * boards in one call. It takes a position only (at), never a place name, so the place is resolved first, as the
 * stops one by one are. Undefined, and the stops read one by one as before, when the API does not offer it (404)
 * or holds no boards for the point (null); any other failure is the API's failure.
 */
async function stopBoards(at: LatLon, args: Args, ctx: ToolContext): Promise<Envelope<NonNullable<T.StopBoards>> | undefined> {
  try {
    const r = await ctx.api.get<T.StopBoards>("listStopBoards", {
      at: atParam(at), radius_m: NEAR_RADIUS_M, limit: NEAR_STOPS, per_stop: NEAR_PER_STOP,
      from: str(args["when"]), duration_min: num(args["duration_min"]) ?? NEAR_WINDOW_MIN, modes: strs(args["modes"]),
    });
    return r.data === null ? undefined : { ...r, data: r.data };
  } catch (err) {
    if (err instanceof ApiError && err.kind === "not_found") return undefined;
    throw err;
  }
}

/** Today's answer around a place: the head with the window's end, each stop with its stop_id and departures, the hint. */
function nearAnswer(label: string, stops: readonly { name: string; stopId: string; distanceM: number | null | undefined; departures: readonly T.Departure[] | null }[], metas: DataMeta[], language: Language, longDistance?: T.LongDistance | null): CallToolResult {
  const now = new Date();
  // Today's window around a place: the next 60 minutes from now, one end for the head and every empty stop.
  const to = timeBeside(new Date(now.getTime() + NEAR_WINDOW_MIN * 60_000).toISOString(), now, language);
  const c = BOARD[language];
  const live = anyLive(stops.flatMap((s) => s.departures ?? []));
  const lines = [c.nearHead(label, NEAR_RADIUS_M / 1000, to)];
  for (const s of stops) {
    const dist = s.distanceM === null || s.distanceM === undefined ? "" : ` (${kmText(s.distanceM, language)})`;
    lines.push(`${s.name}${dist} — stop_id ${s.stopId}:`);
    if (s.departures === null) lines.push(`  ${L(language, "Abfahrten nicht gelesen.", "departures not read.")}`);
    else if (s.departures.length === 0) lines.push(c.nearNone(to));
    else for (const d of s.departures) lines.push(`  ${boardLine(d, live, now, language)}`);
  }
  lines.push(L(language, "Mehr Abfahrten einer Haltestelle: get_departures mit ihrer stop_id.", "More departures of one stop: get_departures with its stop_id."));
  lines.push(...flixBlock(longDistance, now, language));
  return toolResult(lines.join("\n"), metas, language, { asOf: now.toISOString(), note: c.nearNote(live), ...(live ? { shareAlikeSubject: LIVE_SHARE_ALIKE_SUBJECT[language] } : {}) });
}

/** With a place or a position: the nearest stops (one per stop code) with their next departures, as today's answer. */
async function departuresNear(args: Args, ctx: ToolContext): Promise<CallToolResult> {
  const { language } = ctx;
  const pt = await nearPoint(args, ctx);
  if (isResult(pt)) return pt;
  const one = await stopBoards(pt.at, args, ctx);
  if (one !== undefined) {
    if (one.data.stops.length === 0) return none(language, [...pt.metas, one.meta], L(language, "Haltestellen", "stops"));
    return nearAnswer(pt.label, one.data.stops, [...pt.metas, one.meta], language, one.data.longDistance);
  }
  const near = await ctx.api.get<T.Station[]>("listStations", { at: atParam(pt.at), radius_m: NEAR_RADIUS_M, limit: 40 });
  const seen = new Set<string>();
  const stops = near.data.filter((s) => { const k = s.stopCode ?? s.id; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, NEAR_STOPS);
  if (stops.length === 0) return none(language, [...pt.metas, near.meta], L(language, "Haltestellen", "stops"));
  // One stop's board that fails is said for that stop; the others still answer.
  const boards = await Promise.allSettled(stops.map((s) => ctx.api.get<T.Board>("listStationDepartures", {
    stationId: s.id, from: str(args["when"]), duration_min: num(args["duration_min"]) ?? NEAR_WINDOW_MIN, modes: strs(args["modes"]), limit: NEAR_PER_STOP,
  })));
  // Only the API's own failure is said per stop; anything else is a fault here and is not hidden.
  for (const b of boards) if (b.status === "rejected" && !(b.reason instanceof ApiError)) throw b.reason;
  if (boards.every((b) => b.status === "rejected")) return apiFailure((boards[0] as PromiseRejectedResult).reason, language);
  const rows = stops.map((s, i) => { const b = boards[i]!; return { name: s.name, stopId: s.id, distanceM: s.distanceM, departures: b.status === "fulfilled" ? b.value.data.departures : null }; });
  const metas = [...pt.metas, near.meta, ...boards.flatMap((b) => (b.status === "fulfilled" ? [b.value.meta] : []))];
  return nearAnswer(pt.label, rows, metas, language);
}

/** The API's own station id ("1:de:11000:900100003"), as the answer around a place prints it as stop_id. */
export const STATION_ID = /^\d+:\S+$/u;

const getDepartures: Handler = async (args, ctx) => {
  const { language } = ctx;
  const refusal = departuresRefusal(args, language);
  if (refusal !== null) return refusal;
  const given = (k: string): boolean => str(args[k]) !== undefined;
  if (!given("stop") && !given("stop_id") && !given("place") && (num(args["lat"]) === undefined || num(args["lon"]) === undefined)) return placeMissing(ctx);
  // A stop named or given by id is searched first; with only a place or a position the search has no
  // q or code to send (the API refuses that), so the stop nearest the position answers.
  const id = str(args["stop_id"]);
  if (id !== undefined && STATION_ID.test(id)) {
    // A station id this tool printed goes straight to its board; no lookup by code.
    const r = await ctx.api.get<T.Board>("listStationDepartures", { stationId: id, from: str(args["when"]), duration_min: num(args["duration_min"]), modes: strs(args["modes"]), limit: num(args["limit"]) })
      .catch((err: unknown) => { if (err instanceof ApiError && err.kind === "not_found") return null; throw err; });
    if (r === null) return NOT_KNOWN.stop(id, language);
    return boardAnswer(r, [r.meta], language);
  }
  // One way in (departuresRefusal): without a stop or stop_id, a place or a position was given.
  if (!given("stop") && !given("stop_id")) return departuresNear(args, ctx);
  const stations = await stationOf(args, ctx);
  const station = stations.data[0];
  if (station === undefined) {
    const asked = str(args["stop"]) ?? str(args["stop_id"]);
    if (asked === undefined) return none(language, [stations.meta], L(language, "Haltestellen", "stops"));
    // Today's server reads a town out of the stop's name and says the stop is not in THAT town.
    const town = str(args["stop"]) === undefined ? undefined : await townIn(asked, ctx);
    return town === undefined ? NOT_KNOWN.stop(asked, language) : toolError(STOP_IN_TOWN[language](asked, town), "not_found");
  }
  const r = await ctx.api.get<T.Board>("listStationDepartures", { stationId: station.id, from: str(args["when"]), duration_min: num(args["duration_min"]), modes: strs(args["modes"]), limit: num(args["limit"]) });
  return boardAnswer(r, [stations.meta, r.meta], language);
};

function boardAnswer(r: Envelope<T.Board>, metas: DataMeta[], language: Language): CallToolResult {
  const now = new Date();
  const { station, window, departures } = r.data;
  const from = timeBeside(window.from, now, language), to = timeBeside(window.until, now, language);
  // Today's board is dated by the call, not by the plan's load time (its asOf: now).
  const asOf = now.toISOString();
  const live = anyLive(departures);
  // Today's note on what the times are and how far the timetable reaches, when the API says its reach.
  const note = boardNote(window, live, language);
  const noted = note === undefined ? {} : { note };
  if (departures.length === 0) {
    return toolResult(L(language, `Ab ${station.name} fährt zwischen ${from} und ${to} planmäßig nichts ab.`, `Nothing is scheduled to leave ${station.name} between ${from} and ${to}.`), metas, language, { asOf, ...noted });
  }
  const c = BOARD[language];
  const lines = [c.head(station.name, from, to, live), ...departures.map((d) => boardLine(d, live, now, language))];
  const more = (window.matched ?? departures.length) - departures.length;
  if (more > 0) lines.push(c.more(more));
  if (station.stopCode) lines.push(c.stopId(station.stopCode));
  return toolResult(lines.join("\n"), metas, language, { asOf, ...noted, ...(live ? { shareAlikeSubject: LIVE_SHARE_ALIKE_SUBJECT[language] } : {}) });
}

/** Today's words when a station tool is called with no station at all: ask, never search for nothing. */
const NEED_STATION = (language: Language): CallToolResult => toolError(L(language,
  'Bitte station (Bahnhofsname als Freitext) oder eva_no angeben. Hat die Person keinen Bahnhof genannt, bitte fragen, welchen. Zum Beispiel {"station": "Hannover Hbf"}.',
  'Give a station name (free text) or an eva_no. If the person named no station, ask which one. For example {"station": "Hannover Hbf"}.'), "invalid_input");
const noStation = (args: Args): boolean => str(args["station"]) === undefined && str(args["eva_no"]) === undefined;

/** check_station_facilities' default list length (today's schema). */
const FACILITIES_LIMIT = 20;

const checkStationFacilities: Handler = async (args, ctx) => {
  const { language } = ctx;
  if (noStation(args)) return NEED_STATION(language);
  const stations = await stationOf(args, ctx, true);
  const station = stations.data[0];
  const facility = str(args["facility"]);
  const kind = facility === "any" ? undefined : facility;
  // Today's default list length, sent so the counts and the list agree on it.
  const limit = num(args["limit"]) ?? FACILITIES_LIMIT;
  if (station === undefined) {
    const asked = str(args["station"]) ?? str(args["eva_no"]);
    if (asked === undefined) return none(language, [stations.meta], L(language, "Bahnhöfe", "stations"));
    const name = str(args["station"]);
    // No DB station of that name: a stop of it (a tram or U-Bahn stop) is known, and its lifts are read where any are published.
    const stop = name === undefined ? undefined : (await ctx.api.get<T.Station[]>("listStations", { q: name, limit: 1 })).data[0];
    if (stop === undefined) return NOT_KNOWN.facilityStation(asked, language);
    const own = await ctx.api.get<T.StationFacilitiesData>("listStationFacilities", { stationId: stop.id, kind, limit })
      .catch((err: unknown) => { if (err instanceof ApiError && err.kind === "not_found") return null; throw err; });
    if (own !== null && own.data.counts.active + own.data.counts.inactive + own.data.counts.unknown > 0) {
      return toolResult(facilitiesText(language, own.data, kind, limit, []), [own.meta], language);
    }
    return toolError(L(language,
      `„${asked}“ kenne ich als Haltestelle, aber nicht als Bahnhof der DB, und für diese Haltestelle wird kein Zustand von Aufzügen und Fahrtreppen veröffentlicht. Ihre stufenfreien Steige, wo erhoben: describe_station.`,
      `I know "${asked}" as a stop, but not as a DB station, and no lift or escalator status is published for this stop. Its step-free platforms, where surveyed: describe_station.`), "out_of_coverage");
  }
  const r = await ctx.api.get<T.StationFacilitiesData>("listStationFacilities", { stationId: station.id, kind, limit });
  const d = r.data;
  // None of the asked kind: one more read, on this path only, says what DB does list ("nur 6 Fahrtreppen").
  const empty = d.counts.active + d.counts.inactive + d.counts.unknown === 0;
  const others = kind !== undefined && empty ? await ctx.api.get<T.StationFacilitiesData>("listStationFacilities", { stationId: station.id, limit: 50 }) : null;
  // Credited as today: the facilities read names its own sources (DB's station data among them); the station
  // lookup only found the id the read is keyed by, and none of its timetable data is said.
  return toolResult(facilitiesText(language, d, kind, limit, others?.data.facilities ?? []), [r.meta, ...(others === null ? [] : [others.meta])], language);
};

/** Today's DEFAULT_STATION_DEPARTURES (BOARD_MIN_ROWS), the catalogue's default: as many as the station page shows. */
const STATION_DEPARTURES = 10;

/** getStationPage: the page's sections; undefined where the API does not offer it (404) or holds no page (null). */
async function stationPage(stationId: string, stationName: string, departures: number, ctx: ToolContext): Promise<{ data: NonNullable<T.StationPage>; meta: DataMeta } | undefined> {
  try {
    const r = await ctx.api.get<T.ApiStationPage>("getStationPage", { stationId, departures });
    return r.data === null ? undefined : { data: pageFromApi(r.data, stationName), meta: r.meta };
  } catch (err) {
    if (err instanceof ApiError && err.kind === "not_found") return undefined;
    throw err;
  }
}

const describeStation: Handler = async (args, ctx) => {
  const { language } = ctx;
  if (noStation(args)) return NEED_STATION(language);
  // The DB station of that name first ("Leipzig Hbf" is the station, not the tram stop in front of it); a stop otherwise.
  const railway = await stationOf(args, ctx, true);
  const stations = railway.data.length > 0 ? railway : await stationOf(args, ctx);
  const station = stations.data[0];
  if (station === undefined) {
    const eva = str(args["eva_no"]);
    const name = str(args["station"]);
    if (eva !== undefined) return NOT_KNOWN.eva(eva, language);
    return name === undefined ? none(language, [stations.meta], L(language, "Bahnhöfe", "stations")) : NOT_KNOWN.station(name, language);
  }
  const n = num(args["departures"]) ?? STATION_DEPARTURES;
  // The API lists at least one departure (getStationPage's minimum is 1): 0 asks for its least, and the board is left out.
  const read = await stationPage(station.id, station.name, Math.max(n, 1), ctx);
  const page = read === undefined || n > 0 ? read : { ...read, data: { ...read.data, sections: read.data.sections.filter((s) => s.id !== "departures") } };
  if (page !== undefined) {
    const subject = shareAlikeSubjectOf(page.data, language);
    return toolResult(stationPageSectionsText(page.data, language, new Date()), [page.meta], language, subject === undefined ? {} : { shareAlikeSubject: subject });
  }
  const [fac, board] = await Promise.all([
    ctx.api.get<T.StationFacilitiesData>("listStationFacilities", { stationId: station.id }),
    n > 0 ? ctx.api.get<T.Board>("listStationDepartures", { stationId: station.id, limit: n }) : Promise.resolve(null),
  ]);
  return toolResult(stationPageText(language, station, fac, board), [stations.meta, fac.meta, ...(board === null ? [] : [board.meta])], language);
};

const LAT_LON = /^-?\d{1,2}(\.\d+)?,\s*-?\d{1,3}(\.\d+)?$/u;

/**
 * The platform key a watch is opened on (getWatch's `target`), from the person's words the way today's
 * server resolved them (watch_situation.ts, resolvedWatchKey): a place or a weather watch on the place's
 * position, a station on the station the search finds, a region on its official key. A road number, a
 * position, a station id, an official key and a charging site id go through as given.
 */
export async function watchTarget(kind: string, key: string, ctx: ToolContext): Promise<string | CallToolResult> {
  const r = await resolveWatch(kind, key, ctx);
  return isResult(r) ? r : r.target;
}

/** find_charging_station's default radius: the site a place's charger watch takes is one that list would show. */
const CHARGER_RADIUS_KM = 10;

/** A site a charger watch can wait on: its place reports a live status (find_charging_station's "Site id" rule), else its record does. */
function chargerLive(s: T.ChargingSite): boolean {
  return s.place === undefined ? s.summary.availableNow !== null : s.place.status !== null && !s.place.sourceEnded;
}

/**
 * A charger watch on a place waits on the nearest site find_charging_station lists that reports a live
 * status: a site that never reports would make a watch that never fires, so none is opened then.
 */
async function chargerByPlace(key: string, ctx: ToolContext): Promise<{ target: string; resolved?: Resolved } | CallToolResult> {
  const { language } = ctx;
  const pos = await position({ place: key }, ctx);
  if (isResult(pos)) return pos;
  // The finder's read (#292, round Q39 Würzburg: the finder showed three live sites, the watch refused): its place
  // grouping and its limit (the API's default page), where a place's live counts are its status and its watch id is its siteId, as its "Site id" line says.
  const r = await ctx.api.get<T.ChargingSite[]>("listChargingOptions", { at: atParam(pos.at), radius_m: CHARGER_RADIUS_KM * 1000, group: "place" });
  const label = pos.label ?? key;
  const site = r.data.find(chargerLive);
  if (site === undefined) {
    const reason = r.data.length === 0 ? "no_site_near" : "no_live_site";
    // The page holds the nearest sites; with more beyond it (page.hasMore) the answer says "the n nearest", no total.
    const n = r.data.length;
    const more = r.meta.page?.hasMore === true;
    const known = more
      ? L(language, `Unter den ${n} nächsten Ladestandorten im Umkreis von ${CHARGER_RADIUS_KM} km um ${label} meldet keiner eine`, `Of the ${n} nearest charging sites within ${CHARGER_RADIUS_KM} km of ${label}, none reports`)
      : L(language, `Im Umkreis von ${CHARGER_RADIUS_KM} km um ${label} kenne ich ${n === 1 ? "einen Ladestandort, er meldet keine" : `${n} Ladestandorte, keiner meldet eine`}`,
        `I know ${n === 1 ? "one charging site" : `${n} charging sites`} within ${CHARGER_RADIUS_KM} km of ${label}, and ${n === 1 ? "it does not report" : "none reports"}`);
    const text = r.data.length === 0
      ? L(language, `Im Umkreis von ${CHARGER_RADIUS_KM} km um ${label} kenne ich keinen Ladestandort, deshalb öffne ich keine Lade-Beobachtung. Bitte einen anderen Ort nennen.`,
        `I know no charging site within ${CHARGER_RADIUS_KM} km of ${label}, so I am not opening a charger watch. Name another place.`)
      : L(language, `${known} Live-Belegung — eine Beobachtung würde nie auslösen, deshalb öffne ich keine. Die Standorte dort zeigt find_charging_station.`,
        `${known} live occupancy — a watch would never fire, so I am not opening one. find_charging_station shows the sites there.`);
    return toolResult(text, [r.meta], language, { structured: { watchOpened: false, reason, sites: n, ...(more ? { more: true } : {}) } });
  }
  for (const a of r.meta.attribution ?? []) creditPlace([a]);
  const name = site.name?.trim() || site.operator?.trim() || L(language, "Ladestandort", "charging site");
  const away = kmText(site.distanceM ?? 0, language);
  const id = site.place?.siteId ?? site.id;
  return { target: id, resolved: { from: key, label: name, what: {
    de: `nächster Ladestandort mit Live-Belegung, ${name} (${away} entfernt), Standort-ID ${id}`,
    en: `the nearest charging site with live occupancy, ${name} (${away} away), site id ${id}`,
  } } };
}

/** Verbatim from today's server (watch_situation.ts weatherNoCell). */
const WEATHER_NO_CELL: Record<Language, (label: string) => string> = {
  de: (label) => `Für ${label} kenne ich noch keine Warnzelle des DWD — dort wurde bisher keine Warnung geführt —, deshalb öffne ich keine Wetter-Beobachtung, die womöglich nie auslöst. Bitte einen größeren Ort in der Nähe nennen.`,
  en: (label) => `I know no DWD warn cell for ${label} yet — no warning has been held there so far — so I am not opening a weather watch that might never fire. Name a larger town nearby.`,
};

/**
 * A stop name the stop search does not hold, in watch_situation: today's server reads it with get_departures'
 * resolver (watch_situation.ts stationKey), so the town in the name is found by the same rule (townIn), and the
 * refusal is get_departures' own sentence followed by "no watch was opened".
 */
const NOT_OPENED: Record<Language, string> = { de: "Es wurde keine Beobachtung geöffnet.", en: "No watch was opened." };

async function stopNotFound(key: string, ctx: ToolContext): Promise<CallToolResult> {
  const town = await townIn(key, ctx);
  return toolError(`${town === undefined ? stopUnknown(key, ctx.language) : STOP_IN_TOWN[ctx.language](key, town)} ${NOT_OPENED[ctx.language]}`, "not_found");
}

/** watchTarget, with what a station or a region named in words became, for the answer to say it. */
async function resolveWatch(kind: string, key: string, ctx: ToolContext): Promise<{ target: string; resolved?: Resolved; label?: string } | CallToolResult> {
  if (kind === "road") return { target: key.replace(/\s/g, "").toUpperCase() };
  if ((kind === "place" || kind === "weather") && !LAT_LON.test(key)) {
    const pos = await position({ place: key }, ctx);
    return isResult(pos) ? pos : { target: atParam(pos.at), label: pos.label ?? key };
  }
  if (kind === "place" || kind === "weather") return { target: key.replace(/\s/g, "") };
  if (kind === "station" && !/^[\w:-]*\d[\w:-]*$/u.test(key)) {
    const found = await ctx.api.get<T.Station[]>("listStations", { q: key, limit: 1 });
    const first = found.data[0];
    if (first === undefined) return stopNotFound(key, ctx);
    return { target: first.id, resolved: { from: key, label: first.name, what: { de: `Haltestelle ${first.name}`, en: `the stop ${first.name}` } } };
  }
  if (kind === "charger" && !(/\d/u.test(key) && !/\s/u.test(key))) return chargerByPlace(key, ctx);
  if (kind === "region") {
    const { code, metas } = await areaCode({ region: key }, ctx);
    if (code === undefined) return toolError(L(ctx.language, `Die Region „${key}“ habe ich nicht gefunden. Es wurde keine Beobachtung geöffnet.`, `I could not find the region "${key}". No watch was opened.`), "not_found");
    if (/^[0-9]{2,12}$/u.test(key)) return { target: code };
    for (const m of metas) creditPlace(m.attribution ?? []);
    return { target: code, resolved: { from: key, label: key, what: { de: `Region ${key}, AGS ${code}`, en: `the region ${key}, AGS ${code}` } } };
  }
  return { target: key };
}

const watchSituation: Handler = async (args, ctx) => {
  const { language } = ctx;
  const kind = str(args["kind"]);
  const key = str(args["key"]);
  if (kind === undefined || key === undefined) return toolError(L(language, "kind und key sind nötig.", "kind and key are required."), "invalid_input");
  const keyError = watchKeyError(kind, key, args["condition"], language);
  if (keyError !== null) return toolError(keyError, "invalid_input");
  if (ctx.watches.list().length >= MAX_WATCHES) {
    return toolError(L(language,
      `Diese Sitzung hat bereits ${MAX_WATCHES} offene Beobachtungen — das Maximum ist ${MAX_WATCHES}. Beende eine mit stop_watch (die Liste steht in viafrei://watches) und versuche es dann noch einmal.`,
      `This session already has ${MAX_WATCHES} open watches — the limit is ${MAX_WATCHES}. End one with stop_watch (viafrei://watches lists them) and try again.`), "limit_reached");
  }
  const resolved = await resolveWatch(kind, key, ctx);
  if (isResult(resolved)) return resolved;
  const target = resolved.target;
  const condition = args["condition"];
  const asked = ctx.api.get<T.WatchData>("getWatch", {
    kind, target, request: str(args["request"]), hours: num(args["hours"]), until: str(args["until"]),
    condition: condition === undefined ? undefined : JSON.stringify(condition),
  });
  // A place with no DWD warn cell: a fact of the data, answered as today's server answers it, not an error.
  const r = kind === "weather" && resolved.label !== undefined
    ? await asked.catch((err: unknown) => { if (err instanceof ApiError && err.kind === "not_found") return null; throw err; })
    : await asked;
  if (r === null) return toolResult(WEATHER_NO_CELL[language](resolved.label!), [], language, { structured: { watchOpened: false, reason: "no_warn_cell" } });
  const id = ctx.watches.add({ watchId: r.data.watchId, uri: r.data.uri, kind: r.data.kind, key: r.data.key }, key);
  // A place is said by its name, as it was asked; a station named in words by the station's own name, never its id
  // (stop_watch ends a watch by its uri); every other kind by the key the platform watches.
  const said = r.data.kind === "station" && resolved.resolved !== undefined ? resolved.resolved.label : undefined;
  return watchOpened({
    language, id, kind: r.data.kind, key: r.data.kind === "place" ? key : r.data.key, ...(said === undefined ? {} : { label: said }), condition: r.data.condition, until: r.data.until,
    open: ctx.watches.list().length, note: r.data.note, ...(resolved.resolved === undefined ? {} : { resolved: resolved.resolved }),
  });
};

const stopWatch = stopWatchHandler(watchTarget);

export const HANDLERS: Readonly<Record<string, Handler>> = {
  check_autobahn_traffic: checkAutobahnTraffic,
  find_cheapest_fuel: findCheapestFuel,
  find_fuel_station: findFuelStation,
  find_parking: findParking,
  check_road_status: checkRoadStatus,
  find_roadworks_ahead: findRoadworksAhead,
  find_charging_station: findChargingStation,
  find_hydrogen_station: findHydrogenStation,
  find_speed_cameras: findSpeedCameras,
  find_place: findPlace,
  find_poi: findPoi,
  find_address: findAddress,
  describe_location: describeLocation,
  find_nearby: findNearby,
  find_sharing: findSharing,
  get_driving_rules: getDrivingRules,
  check_transit_disruption: checkTransitDisruption,
  check_weather_warnings: checkWeatherWarnings,
  get_train_departures: getTrainDepartures,
  get_departures: getDepartures,
  check_station_facilities: checkStationFacilities,
  describe_station: describeStation,
  watch_situation: watchSituation,
  stop_watch: stopWatch,
};

/**
 * What the contract lacks for today's behaviour, tool by tool. Kept here so a test can hold the PR body's
 * gap list to the code: each entry names the tool, the case and the operation it needs.
 */
export const GAPS: readonly { tool: string; case: string; needs: string }[] = [
  { tool: "*", case: "answers in the caller's language (language=de|en)", needs: "a language parameter (or Accept-Language) on every operation" },
  { tool: "find_roadworks_ahead", case: "a route from → to", needs: "a route/corridor road-conditions operation" },
  { tool: "watch_situation", case: "notifications when a watch reports (resources/updated)", needs: "a push or since-poll contract for watches" },
];
