/**
 * find_nearby, in today's server's words (tools/find_nearby.ts): "In der Nähe von <place> (Umkreis N km):",
 * then one line per category asked, in the fixed order, its places "name (0,2 km)" joined by "; ", or what
 * the category holds when it holds nothing. The rows, their order and their limits are the API's.
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type * as T from "../api/types.js";
import { toolResult, type Language } from "../presentation.js";
import { atParam, isResult, num, position, strs, type Handler } from "./context.js";
import { fuelAreaText, fuelCoverage, readOnlyAreaWording } from "./fuel.js";
import { osmFuelInline } from "./fuel-words.js";
import { poiCategoryWord } from "./osm-words.js";

export const DEFAULT_RADIUS_KM = 5;
const HOUR_MS = 60 * 60 * 1000;

const VEHICLE_ORDER = ["fuel", "charging", "parking", "station", "junction"] as const;

const LABEL: Record<string, Record<Language, string>> = {
  fuel: { de: "Tankstellen", en: "fuel stations" },
  charging: { de: "Ladepunkte", en: "charging" },
  parking: { de: "Parkplätze", en: "parking" },
  station: { de: "Bahnhöfe", en: "stations" },
  junction: { de: "Autobahnanschlüsse", en: "motorway junctions" },
  groceries: { de: "Lebensmittel", en: "groceries" },
  health: { de: "Gesundheit", en: "health" },
  money: { de: "Geld & Post", en: "cash & post" },
  food: { de: "Essen", en: "food" },
  lodging: { de: "Unterkunft", en: "lodging" },
  garage: { de: "Auto-Service", en: "car service" },
  police: { de: "Polizei", en: "police" },
  toilets: { de: "Öffentliche Toiletten", en: "public toilets" },
};

const COPY = {
  de: {
    head: (around: string, km: number) => `In der Nähe von ${around} (Umkreis ${km} km):`,
    none: "nichts im Umkreis", noPrice: "keine Preise im Umkreis",
    otherJunctions: "Weitere Anschlussstellen (keiner Autobahn zugeordnet, z. B. autobahnähnliche Bundesstraßen)",
    needNone: (d: string) => `nichts im Umkreis von ${d} in den OpenStreetMap-Daten`,
    needRadius: (d: string, wide: boolean) => (wide ? `wenige in der Nähe, Umkreis ${d}` : `Umkreis ${d}`),
    priceFrom: (t: string, current: boolean) => (current ? `, Preis von ${t}` : `, nicht aktuell: Preis von ${t}`),
  },
  en: {
    head: (around: string, km: number) => `Near ${around} (within ${km} km):`,
    none: "nothing nearby", noPrice: "no prices nearby",
    otherJunctions: "Other junctions (not on a motorway we can name, e.g. dual-carriageway federal roads)",
    needNone: (d: string) => `nothing within ${d} in the OpenStreetMap data`,
    needRadius: (d: string, wide: boolean) => (wide ? `few nearby, within ${d}` : `within ${d}`),
    priceFrom: (t: string, current: boolean) => (current ? `, price from ${t}` : `, not current: price from ${t}`),
  },
} as const;

/** "0,2 km", "35 m" under 50 m: metres are what a driver says that close. */
export function kmText(m: number, language: Language): string {
  if (m < 50) return `${Math.max(0, Math.round(m))} m`;
  const s = (Math.round(m / 100) / 10).toFixed(1);
  return `${language === "de" ? s.replace(".", ",") : s} km`;
}

const priceText = (eur: number, language: Language): string => `${language === "de" ? eur.toFixed(3).replace(".", ",") : eur.toFixed(3)} €/l`;

/** "08:05" today, "18.09. 08:05" (en "2026-09-18 08:05") another day, Berlin time. */
export function clock(iso: string, language: Language, now: Date): string {
  const day = (d: Date): string => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const d = new Date(iso);
  const time = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  const dd = day(d);
  if (dd === day(now)) return time;
  return language === "de" ? `${dd.slice(8, 10)}.${dd.slice(5, 7)}. ${time}` : `${dd} ${time}`;
}

/** Today's registerCaveat (presentation/charging.ts): the register's release and what its rows are. */
export function registerCaveat(language: Language, release: string | null): string {
  if (language === "de") {
    const head = release === null ? "Ladesäulenregister" : `Stand des Ladesäulenregisters: ${release.slice(8, 10)}.${release.slice(5, 7)}.${release.slice(0, 4)}`;
    return `${head} — von den Betreibern an die Bundesnetzagentur gemeldete Ladepunkte, ohne Live-Belegung und ohne Gewähr für Richtigkeit und Vollständigkeit.`;
  }
  const head = release === null ? "Charging point register" : `Charging point register as of ${release}`;
  return `${head} — chargers as reported by their operators to the Bundesnetzagentur, with no live occupancy and no warranty of accuracy or completeness.`;
}

/** Today's OSM_PARKING_LABEL and, beside a list of held car parks, OSM_PARKING_ALSO_LABEL. */
const OSM_PARKING = {
  de: { alone: "Parkplätze laut OpenStreetMap (ODbL, ohne Platzzahl und Belegung; Parkhaus- oder P+R-Daten eines Betreibers oder einer Stadt führen wir hier nicht)", also: "weitere Parkplätze laut OpenStreetMap (ODbL, ohne Platzzahl und Belegung)" },
  en: { alone: "car parks per OpenStreetMap (ODbL, no capacity or occupancy; we hold no car park or P+R data from an operator or a city here)", also: "more car parks per OpenStreetMap (ODbL, no capacity or occupancy)" },
} as const;

/** A junction on a motorway: its road is an "A" number. */
const onMotorway = (j: T.NearbyJunction): boolean => j.road !== null && /^A\s?\d/u.test(j.road);
const junctionName = (j: T.NearbyJunction): string => (j.road === null || j.name.includes(j.road) ? j.name : `${j.name} (${j.road})`);

/** Rows nearest first; equal distances (and rows without one, last) keep the API's order. */
export function nearestFirst<X extends { distanceM?: number | null }>(rows: readonly X[]): X[] {
  return rows.map((x, i) => ({ x, i })).sort((a, b) => (a.x.distanceM ?? Infinity) - (b.x.distanceM ?? Infinity) || a.i - b.i).map((e) => e.x);
}

/**
 * An everyday place with what it is, where its group holds several kinds (#294, round Q81: "health" holds pharmacies
 * beside doctors, "money" cash machines beside banks): "Rathaus-Apotheke (0,2 km)", "Dr. Mustermann (Arztpraxis, 0,4 km)".
 * Its kind is left out where its name already says it, and in a group of one kind only (`mixed` false).
 */
export function needPlaceText(p: T.NeedPlace, language: Language, mixed = true): string {
  if (!mixed) return `${p.name} (${kmText(p.distanceM, language)})`;
  const [category = "", value = ""] = p.kind.split("=");
  const word = value === "" ? null : poiCategoryWord(category, value, language);
  const said = word === null || p.name.toLocaleLowerCase("de").includes(word.toLocaleLowerCase("de").split(" (")[0]!);
  return `${p.name} (${said ? "" : `${word}, `}${kmText(p.distanceM, language)})`;
}

/**
 * An everyday need's head: its radius and, where the API counts more within it than it lists, how many of how many
 * are shown (#294 A1, round Q68: the nearest of 32 listed, the 32 never said). The count is the API's total
 * (2.1.1), said only where it sends one and it is above the places listed.
 */
export function needHead(n: { radiusM: number; widened: boolean; places: readonly unknown[]; total?: number }, language: Language): string {
  // Its words built here, not in COPY: a module-level table's mutants are static and each runs the whole suite.
  const radius = COPY[language].needRadius(kmText(n.radiusM, language), n.widened);
  if (n.total === undefined || n.total <= n.places.length) return radius;
  return language === "de" ? `${radius}, die nächsten ${n.places.length} von ${n.total}` : `${radius}, the nearest ${n.places.length} of ${n.total}`;
}

export const findNearby: Handler = async (args, ctx): Promise<CallToolResult> => {
  const { language } = ctx;
  const c = COPY[language];
  const pos = await position(args, ctx);
  if (isResult(pos)) return pos;
  const radiusKm = num(args["radius_km"]) ?? DEFAULT_RADIUS_KM;
  const asked = strs(args["categories"]);
  const r = await ctx.api.get<T.NearbyData>("listNearby", { at: atParam(pos.at), radius_m: num(args["radius_km"]) === undefined ? undefined : Math.round(radiusKm * 1000), categories: asked });
  const d = r.data;
  const now = new Date();
  const wanted = asked ?? [...VEHICLE_ORDER];
  const needs = new Map((d.needs ?? []).map((n) => [n.need, n]));
  const order = [...VEHICLE_ORDER.filter((x) => wanted.includes(x)), ...wanted.filter((x) => !(VEHICLE_ORDER as readonly string[]).includes(x))];
  const around = pos.label ?? `${pos.at.lat.toFixed(3)}, ${pos.at.lon.toFixed(3)}`;
  const lines: string[] = [c.head(around, radiusKm)];
  // Nearest first in every line, equal distances in the API's order (#294, round Q68: 0.1, 1.0, … 1.5, 0.2 km).
  const list = <X extends { distanceM?: number | null }>(rows: readonly X[], one: (x: X) => string): string => nearestFirst(rows).map(one).join("; ");
  const parts = (r.meta["parts"] as readonly T.NearbyPartStatus[] | undefined) ?? [];
  const failed = new Set(parts.filter((p) => p.status !== "ok" && p.status !== "not_requested").map((p) => p.part));
  for (const cat of order) {
    // A category that did not answer is never "nothing nearby": it is said below, by its status.
    if (failed.has(((VEHICLE_ORDER as readonly string[]).includes(cat) ? cat : "needs") as T.NearbyPart)) continue;
    const label = LABEL[cat]?.[language] ?? cat;
    if (cat === "fuel") {
      const rows = d.fuel ?? [];
      if (rows.length === 0) {
        // The area's state, in the sentence find_cheapest_fuel uses (#517, fuel-area.ts), for the E5 line.
        const area = readOnlyAreaWording(await fuelCoverage(ctx, pos.at, Math.round(radiusKm * 1000), "e5"), radiusKm);
        lines.push(`- ${label}: ${area === undefined ? c.noPrice : `${c.noPrice} — ${fuelAreaText(language, area)}`}`);
        const osmAlone = osmFuelInline(language, d.osmFuel ?? []);
        if (osmAlone !== null) lines.push(`- ${osmAlone}`);
        continue;
      }
      const osmLine = osmFuelInline(language, d.osmFuel ?? []);
      lines.push(`- ${label}, Super E5: ${list(rows, (s) => {
        const p = s.prices[0];
        const age = p === undefined || now.getTime() - new Date(p.reportedAt).getTime() <= HOUR_MS ? "" : c.priceFrom(clock(p.reportedAt, language, now), p.current);
        return `${s.brand?.trim() || s.name?.trim() || "Tankstelle"}${p === undefined ? "" : `, ${priceText(p.priceEur, language)}`} (${kmText(s.distanceM, language)}${age})`;
      })}`);
      if (osmLine !== null) lines.push(`- ${osmLine}`);
    } else if (cat === "charging") {
      const rows = d.charging ?? [];
      lines.push(`- ${label}: ${rows.length === 0 ? c.none : list(rows, (s) => `${s.name ?? s.operator ?? "Ladestation"} (${kmText(s.distanceM ?? 0, language)})`)}`);
      const register = d.chargingRegister ?? null;
      if (rows.length > 0 && register !== null) lines.push(`  ${registerCaveat(language, register.releasedOn)}`);
    } else if (cat === "parking") {
      const rows = d.parking ?? [];
      const osm = d.osmParking ?? [];
      if (rows.length > 0 || osm.length === 0) lines.push(`- ${label}: ${rows.length === 0 ? c.none : list(rows, (s) => `${s.name?.trim() || (language === "de" ? "Parkplatz" : "parking")} (${kmText(s.distanceM ?? 0, language)})`)}`);
      if (osm.length > 0) lines.push(`- ${OSM_PARKING[language][rows.length > 0 ? "also" : "alone"]}: ${list(osm, (s) => `${s.name.trim()} (${kmText(s.distanceM, language)})`)}`);
    } else if (cat === "station") {
      const rows = d.stations ?? [];
      lines.push(`- ${label}: ${rows.length === 0 ? c.none : list(rows, (s) => `${s.name} (${kmText(s.distanceM ?? 0, language)})`)}`);
    } else if (cat === "junction") {
      const rows = d.junctions ?? [];
      const motorway = rows.filter(onMotorway);
      const other = rows.filter((j) => !onMotorway(j));
      lines.push(`- ${label}: ${motorway.length === 0 ? c.none : list(motorway, (j) => `${junctionName(j)} (${kmText(j.distanceM, language)})`)}`);
      if (other.length > 0) lines.push(`- ${c.otherJunctions}: ${list(other, (j) => `${junctionName(j)} (${kmText(j.distanceM, language)})`)}`);
    } else {
      const n = needs.get(cat);
      if (n === undefined) continue;
      if (n.places.length === 0) { lines.push(`- ${label}: ${c.needNone(kmText(n.radiusM, language))}`); continue; }
      const mixed = new Set(n.places.map((p) => p.kind)).size > 1;
      lines.push(`- ${label} (${needHead(n, language)}): ${list(n.places, (p) => needPlaceText(p, language, mixed))}`);
    }
  }
  // A category that did not answer is said, never dropped (meta.parts).
  const why: Record<string, Record<Language, string>> = {
    timeout: { de: "hat nicht rechtzeitig geantwortet – bitte gleich noch einmal fragen.", en: "did not answer in time – please ask again shortly." },
    unavailable: { de: "gerade nicht verfügbar.", en: "not available right now." },
    not_permitted: { de: "mit diesem Zugang nicht freigegeben.", en: "not included in this access." },
  };
  const PART_LABEL: Record<string, Record<Language, string>> = { ...LABEL, needs: { de: "Orte des Alltags", en: "everyday places" } };
  for (const p of parts) {
    const w = why[p.status];
    if (w !== undefined) lines.push(`- ${PART_LABEL[p.part]?.[language] ?? p.part}: ${w[language]}`);
  }
  const km1 = (m: number | null | undefined): number => Math.round((m ?? 0) / 100) / 10;
  return toolResult(lines.join("\n"), [r.meta], language, {
    asOf: r.meta.generatedAt,
    structured: {
      place: around,
      radiusKm,
      categories: wanted,
      fuel: (d.fuel ?? []).map((s) => ({ name: s.brand?.trim() || s.name?.trim() || "Tankstelle", distanceKm: km1(s.distanceM), price: s.prices[0]?.priceEur ?? null, fuel: "e5", observedAt: s.prices[0]?.reportedAt ?? null, priceOlderThan24h: s.prices[0]?.current === false })),
      charging: (d.charging ?? []).map((s) => ({ name: s.name ?? s.operator ?? "Ladestation", distanceKm: km1(s.distanceM) })),
      parking: (d.parking ?? []).map((s) => ({ name: s.name?.trim() || (language === "de" ? "Parkplatz" : "parking"), kind: s.kind, distanceKm: km1(s.distanceM) })),
      station: (d.stations ?? []).map((s) => ({ name: s.name, lat: s.location.lat, lon: s.location.lon })),
      junction: (d.junctions ?? []).map((j) => ({ name: j.name, road: j.road, onMotorway: onMotorway(j), lat: j.location.lat, lon: j.location.lon })),
    },
  });
};
