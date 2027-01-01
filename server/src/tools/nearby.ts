/**
 * find_nearby, in today's server's words (tools/find_nearby.ts): "In der Nähe von <place> (Umkreis N km):",
 * then one line per category asked, in the fixed order, its places "name (0,2 km)" joined by "; ", or what
 * the category holds when it holds nothing. The rows, their order and their limits are the API's.
 */
import { asArguments } from "../api/client.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type * as T from "../api/types.js";
import { decimalMark, refreshedText, standTime, toolResult, type Language, type Words, pick } from "../presentation.js";
import { wordOf } from "./closed-list.js";
import { cityListLines, cityListsStructured, readCityLists } from "./city-lists.js";
import { cityListWords } from "./city-list-words.js";
import { atParam, isResult, num, position, strs, type Handler } from "./context.js";
import { ruleData, rulesNote, ruleText } from "./car-park-words.js";
import { fuelAreaText, fuelCoverage, olderPricesNote, readOnlyAreaWording } from "./fuel.js";
import { osmFuelInline, osmFuelName } from "./fuel-words.js";
import { openingNow } from "./opening-words.js";
import { poiCategoryWord } from "./osm-words.js";
import { osmParkName, withCapacity } from "./parking-words.js";
import { factsData, placeFacts, withFacts } from "./place-facts.js";
import { junctionName, nameData, ownName, placeName, saidInName, type Naming } from "./place-name.js";

export const DEFAULT_RADIUS_KM = 5;

/** The categories the cities' own lists answer, and the kind each is there. */
function cityKind(category: string): string | undefined {
  switch (category) {
    case "taxi": return "taxi_rank";
    case "mobility_station": case "bike_parking": case "bike_service": return category;
    default: return undefined;
  }
}

const VEHICLE_ORDER = ["fuel", "charging", "parking", "station", "junction"] as const;

function LABEL(): Record<string, Record<Language, string>> {
  return {
  fuel: { de: "Tankstellen", en: "fuel stations", ru: `АЗС`, bg: `бензиностанции`, uk: `АЗС`, ro: `benzinării`, tr: `akaryakıt istasyonları` },
  charging: { de: "Ladepunkte", en: "charging", ru: `зарядка`, bg: `зареждане`, uk: `зарядка`, ro: `încărcare`, tr: `şarj` },
  parking: { de: "Parkplätze", en: "parking", ru: `парковки`, bg: `паркинги`, uk: `парковки`, ro: `parcări`, tr: `otoparklar` },
  station: { de: "Bahnhöfe", en: "stations", ru: `вокзалы`, bg: `гари`, uk: `вокзали`, ro: `gări`, tr: `istasyonlar` },
  junction: { de: "Autobahnanschlüsse", en: "motorway junctions", ru: `развязки автомагистралей`, bg: `възли на магистрали`, uk: `розв'язки автомагістралей`, ro: `noduri de autostradă`, tr: `otoyol kavşakları` },
  groceries: { de: "Lebensmittel", en: "groceries", ru: `продукты`, bg: `хранителни стоки`, uk: `продукти`, ro: `alimente`, tr: `market` },
  health: { de: "Gesundheit", en: "health", ru: `здоровье`, bg: `здраве`, uk: `здоров'я`, ro: `sănătate`, tr: `sağlık` },
  money: { de: "Geld & Post", en: "cash & post", ru: `деньги и почта`, bg: `пари и поща`, uk: `гроші й пошта`, ro: `bani și poștă`, tr: `para ve posta` },
  food: { de: "Essen", en: "food", ru: `еда`, bg: `храна`, uk: `їжа`, ro: `mâncare`, tr: `yemek` },
  lodging: { de: "Unterkunft", en: "lodging", ru: `жильё`, bg: `настаняване`, uk: `житло`, ro: `cazare`, tr: `konaklama` },
  garage: { de: "Auto-Service", en: "car service", ru: `автосервис`, bg: `автосервиз`, uk: `автосервіс`, ro: `service auto`, tr: `oto servis` },
  police: { de: "Polizei", en: "police", ru: `полиция`, bg: `полиция`, uk: `поліція`, ro: `poliție`, tr: `polis` },
  toilets: { de: "Öffentliche Toiletten", en: "public toilets", ru: `общественные туалеты`, bg: `обществени тоалетни`, uk: `громадські туалети`, ro: `toalete publice`, tr: `umumi tuvaletler` },
  pharmacy: { de: "Apotheken", en: "pharmacies", ru: `аптеки`, bg: `аптеки`, uk: `аптеки`, ro: `farmacii`, tr: `eczaneler` },
  cash_machine: { de: "Geldautomaten", en: "cash machines", ru: `банкоматы`, bg: `банкомати`, uk: `банкомати`, ro: `bancomate`, tr: `ATM'ler` },
};
}

const COPY = {
  de: {
    head: (around: string, km: number) => `In der Nähe von ${around} (Umkreis ${km} km):`,
    none: "nichts im Umkreis", noPrice: "keine Preise im Umkreis",
    otherJunctions: "Weitere Anschlussstellen (keiner Autobahn zugeordnet, z. B. autobahnähnliche Bundesstraßen)",
    needNone: (d: string) => `nichts im Umkreis von ${d} in den OpenStreetMap-Daten`,
    needRadius: (d: string, wide: boolean) => (wide ? `wenige in der Nähe, Umkreis ${d}` : `Umkreis ${d}`),
  },
  en: {
    head: (around: string, km: number) => `Near ${around} (within ${km} km):`,
    none: "nothing nearby", noPrice: "no prices nearby",
    otherJunctions: "Other junctions (not on a motorway we can name, e.g. dual-carriageway federal roads)",
    needNone: (d: string) => `nothing within ${d} in the OpenStreetMap data`,
    needRadius: (d: string, wide: boolean) => (wide ? `few nearby, within ${d}` : `within ${d}`),
  }, ru: { head: (around: string, km: number) => `Рядом с ${around} (радиус ${km} км):`, none: "ничего в радиусе", noPrice: "нет цен в радиусе", otherJunctions: "Другие развязки (не на автомагистрали, которую мы можем назвать, напр. федеральные дороги с разделёнными полосами)", needNone: (d: string) => `ничего в радиусе ${d} в данных OpenStreetMap`, needRadius: (d: string, wide: boolean) => (wide ? `мало поблизости, радиус ${d}` : `радиус ${d}`), }, bg: { head: (around: string, km: number) => `Близо до ${around} (радиус ${km} км):`, none: "нищо в радиуса", noPrice: "няма цени в радиуса", otherJunctions: "Други възли (не на магистрала, която можем да назовем, напр. федерални пътища с разделени платна)", needNone: (d: string) => `нищо в радиус от ${d} в данните на OpenStreetMap`, needRadius: (d: string, wide: boolean) => (wide ? `малко наблизо, радиус ${d}` : `радиус ${d}`), }, uk: { head: (around: string, km: number) => `Поблизу ${around} (радіус ${km} км):`, none: "нічого в радіусі", noPrice: "немає цін у радіусі", otherJunctions: "Інші розв'язки (не на автомагістралі, яку ми можемо назвати, напр. федеральні дороги з розділеними смугами)", needNone: (d: string) => `нічого в радіусі ${d} у даних OpenStreetMap`, needRadius: (d: string, wide: boolean) => (wide ? `мало поблизу, радіус ${d}` : `радіус ${d}`), }, ro: { head: (around: string, km: number) => `Lângă ${around} (rază ${km} km):`, none: "nimic în rază", noPrice: "niciun preț în rază", otherJunctions: "Alte noduri (nu pe o autostradă pe care o putem numi, de ex. drumuri federale cu două benzi pe sens)", needNone: (d: string) => `nimic pe o rază de ${d} în datele OpenStreetMap`, needRadius: (d: string, wide: boolean) => (wide ? `puține în apropiere, rază ${d}` : `rază ${d}`), }, tr: { head: (around: string, km: number) => `${around} yakını (yarıçap ${km} km):`, none: "yarıçapta hiçbir şey yok", noPrice: "yarıçapta fiyat yok", otherJunctions: "Diğer kavşaklar (adını verebileceğimiz bir otoyolda olmayan, örn. bölünmüş federal yollar)", needNone: (d: string) => `OpenStreetMap verilerinde ${d} içinde hiçbir şey yok`, needRadius: (d: string, wide: boolean) => (wide ? `yakında az, yarıçap ${d}` : `yarıçap ${d}`), },
} as const;

/** "0,2 km", "35 m" under 50 m: metres are what a driver says that close. */
export function kmText(m: number, language: Language): string {
  if (m < 50) return `${Math.max(0, Math.round(m))} m`;
  const s = (Math.round(m / 100) / 10).toFixed(1);
  return `${pick(language, { de: s.replace(".", ","), en: s, ru: s.replace(".", decimalMark(language)), bg: s.replace(".", decimalMark(language)), uk: s.replace(".", decimalMark(language)), ro: s.replace(".", decimalMark(language)), tr: s.replace(".", decimalMark(language)) })} km`;
}

const priceText = (eur: number, language: Language): string => `${pick(language, { de: eur.toFixed(3).replace(".", ","), en: eur.toFixed(3), ru: eur.toFixed(3).replace(".", decimalMark(language)), bg: eur.toFixed(3).replace(".", decimalMark(language)), uk: eur.toFixed(3).replace(".", decimalMark(language)), ro: eur.toFixed(3).replace(".", decimalMark(language)), tr: eur.toFixed(3).replace(".", decimalMark(language)) })} €/l`;

/** "08:05" today, "18.09. 08:05" (en "2026-09-18 08:05") another day, with the year where it is not this one, Berlin time. */
export function clock(iso: string, language: Language, now: Date): string {
  return standTime(iso, language, now);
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
  en: { alone: "car parks per OpenStreetMap (ODbL, no capacity or occupancy; we hold no car park or P+R data from an operator or a city here)", also: "more car parks per OpenStreetMap (ODbL, no capacity or occupancy)" }, ru: { alone: "парковки по данным OpenStreetMap (ODbL, без числа мест и занятости; данных о паркингах или P+R от операторов или городов здесь у нас нет)", also: "другие парковки по данным OpenStreetMap (ODbL, без числа мест и занятости)" }, bg: { alone: "паркинги според OpenStreetMap (ODbL, без брой места и заетост; данни за паркинги или P+R от оператор или град тук не водим)", also: "още паркинги според OpenStreetMap (ODbL, без брой места и заетост)" }, uk: { alone: "парковки за даними OpenStreetMap (ODbL, без кількості місць і зайнятості; даних про паркінги чи P+R від операторів або міст тут у нас немає)", also: "інші парковки за даними OpenStreetMap (ODbL, без кількості місць і зайнятості)" }, ro: { alone: "parcări conform OpenStreetMap (ODbL, fără capacitate sau grad de ocupare; nu deținem aici date de parcare sau P+R de la un operator sau un oraș)", also: "alte parcări conform OpenStreetMap (ODbL, fără capacitate sau grad de ocupare)" }, tr: { alone: "OpenStreetMap'e göre otoparklar (ODbL, kapasite veya doluluk yok; burada bir işletmeciden veya şehirden otopark ya da P+R verimiz yok)", also: "OpenStreetMap'e göre diğer otoparklar (ODbL, kapasite veya doluluk yok)" },
} as const;

/** A junction on a motorway: its road is an "A" number. */
const onMotorway = (j: T.NearbyJunction): boolean => j.road !== null && /^A\s?\d/u.test(j.road);

/** Rows nearest first; equal distances (and rows without one, last) keep the API's order. */
export function nearestFirst<X extends { distanceM?: number | null }>(rows: readonly X[]): X[] {
  return rows.map((x, i) => ({ x, i })).sort((a, b) => (a.x.distanceM ?? Infinity) - (b.x.distanceM ?? Infinity) || a.i - b.i).map((e) => e.x);
}

function needNaming(p: T.NeedPlace): Naming {
  return { kind: p.kind, street: p.street === null ? null : [p.street, p.houseNo].filter((x) => x !== null).join(" ") };
}

/**
 * An everyday place with what it is, where its group holds several kinds (#294, round Q81: "health" holds pharmacies
 * beside doctors, "money" cash machines beside banks): "Rathaus-Apotheke (0,2 km)", "Dr. Mustermann (Arztpraxis, 0,4 km)".
 * Its kind is left out where its name already says it, and in a group of one kind only (`mixed` false); a place without
 * a name always says its kind, and by whom and where it is.
 */
export function needPlaceText(p: T.NeedPlace, language: Language, mixed = true, whole = false, now: Date = new Date()): string {
  const facts = placeFacts(p, { kind: p.kind, whole, said: saidInName(p) }, language, now);
  const name = ownName(p);
  const beside = withFacts(kmText(p.distanceM, language), facts);
  if (name === null) return `${placeName(p, needNaming(p), language)} (${beside})`;
  if (!mixed) return `${name} (${beside})`;
  const [category = "", value = ""] = p.kind.split("=");
  const word = value === "" ? null : poiCategoryWord(category, value, language);
  const said = word === null || name.toLocaleLowerCase("de").includes(word.toLocaleLowerCase("de").split(" (")[0]!);
  return `${name} (${said ? "" : `${word}, `}${beside})`;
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
  return pick(language, { de: `${radius}, die nächsten ${n.places.length} von ${n.total}`, en: `${radius}, the nearest ${n.places.length} of ${n.total}`, ru: `${radius}, ближайшие ${n.places.length} из ${n.total}`, bg: `${radius}, най-близките ${n.places.length} от ${n.total}`, uk: `${radius}, найближчі ${n.places.length} з ${n.total}`, ro: `${radius}, cele mai apropiate ${n.places.length} din ${n.total}`, tr: `${radius}, ${n.total} yerin en yakın ${n.places.length} tanesi` });
}

/** ", 3 of 57": how many are named of how many there are; "" where the API gives no greater total. */
export function ofTotal(shown: number, total: number | undefined, language: Language): string {
  if (total === undefined || total <= shown) return "";
  return pick(language, { de: `, ${shown} von ${total}`, en: `, ${shown} of ${total}`, ru: `, ${shown} из ${total}`, bg: `, ${shown} от ${total}`, uk: `, ${shown} з ${total}`, ro: `, ${shown} din ${total}`, tr: `, ${total} içinden ${shown}` });
}

/**
 * The everyday needs as structuredContent: per need its radius, whether it was widened, the API's total and the places
 * nearest first, as the old platform's needsStructured gave them; nothing when no need answered.
 */
export function needsStructured(answered: readonly T.NearbyNeed[], km1: (m: number) => number, language: Language): { needs?: Record<string, unknown> } {
  if (answered.length === 0) return {};
  return {
    needs: Object.fromEntries(answered.map((n) => [n.need, {
      radiusKm: n.radiusM / 1000, widened: n.widened, total: n.total ?? n.places.length, license: "ODbL 1.0",
      places: nearestFirst(n.places).map((p) => ({ ...nameData(p, needNaming(p), language), kind: p.kind, distanceKm: km1(p.distanceM), street: p.street, houseNumber: p.houseNo, ...factsData(p) })),
    }])),
  };
}

export const findNearby: Handler = async (args, ctx): Promise<CallToolResult> => {
  const { language } = ctx;
  const c = COPY[language];
  const pos = await position(args, ctx);
  if (isResult(pos)) return pos;
  const radiusKm = num(args["radius_km"]) ?? DEFAULT_RADIUS_KM;
  const named = strs(args["categories"]);
  // The cities' own lists are a read of their own; the rest is asked only where something of it is.
  const cityKinds = [...new Set((named ?? []).map(cityKind).filter((k) => k !== undefined))];
  const asked = named?.filter((x) => cityKind(x) === undefined);
  const around = pos.label ?? `${pos.at.lat.toFixed(3)}, ${pos.at.lon.toFixed(3)}`;
  const lists = cityKinds.length === 0 ? undefined : readCityLists(pos.at, cityKinds, ctx);
  if (asked?.length === 0 && cityKinds.length > 0) {
    const read = await lists;
    const said = [cityListWords(language).around.replace("{place}", () => around), ...cityListLines(cityKinds, read, language)];
    return toolResult(said.join("\n"), read === undefined ? [] : [read.meta], language, {
      asOf: read?.meta.asOf ?? read?.meta.generatedAt ?? new Date().toISOString(), structured: { place: around, categories: named, cityLists: cityListsStructured(cityKinds, read) },
    });
  }
  const r = await ctx.api.get<T.NearbyData>("listNearby", { at: atParam(pos.at), radius_m: num(args["radius_km"]) === undefined ? undefined : Math.round(radiusKm * 1000), categories: asked, ...asArguments({ radius_m: "radius_km" }) });
  const d = r.data;
  const now = new Date();
  const wanted = asked ?? [...VEHICLE_ORDER];
  const needs = new Map((d.needs ?? []).map((n) => [n.need, n]));
  const order = [...VEHICLE_ORDER.filter((x) => wanted.includes(x)), ...wanted.filter((x) => !(VEHICLE_ORDER as readonly string[]).includes(x))];
  // Asked for one kind alone, the only place of it says all it states.
  const alone = order.length === 1;
  const lines: string[] = [c.head(around, radiusKm)];
  // Nearest first in every line, equal distances in the API's order (#294, round Q68: 0.1, 1.0, … 1.5, 0.2 km).
  const list = <X extends { distanceM?: number | null }>(rows: readonly X[], one: (x: X) => string): string => nearestFirst(rows).map(one).join("; ");
  const parts = (r.meta["parts"] as readonly T.NearbyPartStatus[] | undefined) ?? [];
  const failed = new Set(parts.filter((p) => p.status !== "ok" && p.status !== "not_requested").map((p) => p.part));
  for (const cat of order) {
    // A category that did not answer is never "nothing nearby": it is said below, by its status.
    if (failed.has(((VEHICLE_ORDER as readonly string[]).includes(cat) ? cat : "needs") as T.NearbyPart)) continue;
    const label = LABEL()[cat]?.[language] ?? cat;
    if (cat === "fuel") {
      const rows = d.fuel ?? [];
      if (rows.length === 0) {
        // The area's state, in the sentence find_cheapest_fuel uses (#517, fuel-area.ts), for the E5 line.
        const area = readOnlyAreaWording(await fuelCoverage(ctx, pos.at, Math.round(radiusKm * 1000), "e5"), radiusKm);
        lines.push(`- ${label}: ${area === undefined ? c.noPrice : `${c.noPrice} — ${fuelAreaText(language, area)}`}`);
        const osmAlone = osmFuelInline(language, d.osmFuel ?? [], now);
        if (osmAlone !== null) lines.push(`- ${osmAlone}`);
        continue;
      }
      const osmLine = osmFuelInline(language, d.osmFuel ?? [], now);
      lines.push(`- ${label}, Super E5: ${list(rows, (s) => {
        const p = s.prices[0];
        return `${s.brand?.trim() || placeName(s, { kind: "amenity=fuel" }, language)}${p === undefined ? "" : `, ${priceText(p.priceEur, language)}`} (${kmText(s.distanceM, language)})${p === undefined ? "" : `, ${refreshedText(p.reportedAt, language, now)}`}`;
      })}`);
      if (rows.some((s) => s.prices[0]?.current === false)) lines.push(`  ${olderPricesNote(language)}`);
      if (osmLine !== null) lines.push(`- ${osmLine}`);
    } else if (cat === "charging") {
      const rows = d.charging ?? [];
      lines.push(`- ${label}: ${rows.length === 0 ? c.none : list(rows, (s) => `${placeName(s, { kind: "amenity=charging_station" }, language)} (${withFacts(kmText(s.distanceM ?? 0, language), placeFacts(s, { kind: "amenity=charging_station", whole: false, said: saidInName(s) }, language, now))})`)}`);
      const register = d.chargingRegister ?? null;
      if (rows.length > 0 && register !== null) lines.push(`  ${registerCaveat(language, register.releasedOn)}`);
    } else if (cat === "parking") {
      const rows = d.parking ?? [];
      const osm = d.osmParking ?? [];
      if (rows.length > 0 || osm.length === 0) lines.push(`- ${label}: ${rows.length === 0 ? c.none : list(rows, (s) => `${s.name?.trim() || (pick(language, { de: "Parkplatz", en: "parking", ru: `парковка`, bg: `паркинг`, uk: `парковка`, ro: `parcare`, tr: `otopark` }))} (${[openingNow(s, language, now), kmText(s.distanceM ?? 0, language)].filter((x) => x !== undefined).join(", ")})`)}`);
      // In the API's order: those a visitor may use first, each named with who may park there.
      if (osm.length > 0) lines.push(`- ${withCapacity(OSM_PARKING[language][rows.length > 0 ? "also" : "alone"], osm, language)}${ofTotal(osm.length, d.osmParkingTotal, language)}: ${osm.map((s) => `${osmParkName(s, language)} (${withFacts([ruleText(s, language), kmText(s.distanceM, language)].filter((x) => x !== null).join(", "), placeFacts(s, { kind: "amenity=parking", whole: alone && osm.length === 1 && rows.length === 0, said: saidInName(s) }, language, now))})`).join("; ")}`);
      const unstated = rulesNote(osm, language);
      if (unstated !== undefined) lines.push(`  ${unstated}`);
    } else if (cat === "station") {
      const rows = d.stations ?? [];
      lines.push(`- ${label}: ${rows.length === 0 ? c.none : list(rows, (s) => `${s.name} (${kmText(s.distanceM ?? 0, language)})`)}`);
    } else if (cat === "junction") {
      const rows = d.junctions ?? [];
      const motorway = rows.filter(onMotorway);
      const other = rows.filter((j) => !onMotorway(j));
      lines.push(`- ${label}: ${motorway.length === 0 ? c.none : list(motorway, (j) => `${junctionName(j, language)} (${kmText(j.distanceM, language)})`)}`);
      if (other.length > 0) lines.push(`- ${c.otherJunctions}: ${list(other, (j) => `${junctionName(j, language)} (${kmText(j.distanceM, language)})`)}`);
    } else {
      const n = needs.get(cat);
      if (n === undefined) continue;
      if (n.places.length === 0) { lines.push(`- ${label}: ${c.needNone(kmText(n.radiusM, language))}`); continue; }
      // A kind of its own (#294 B3, round Q81: "Apotheke und Geldautomat") is one kind, however OpenStreetMap tags it.
      const mixed = cat !== "pharmacy" && cat !== "cash_machine" && new Set(n.places.map((p) => p.kind)).size > 1;
      lines.push(`- ${label} (${needHead(n, language)}): ${list(n.places, (p) => needPlaceText(p, language, mixed, alone && n.places.length === 1, now))}`);
    }
  }
  // A category that did not answer is said, never dropped (meta.parts).
  const why: Record<Exclude<T.PartStatus, "ok" | "not_requested">, Words> = {
    timeout: { de: "hat nicht rechtzeitig geantwortet – bitte gleich noch einmal fragen.", en: "did not answer in time – please ask again shortly.", ru: `не ответил вовремя — пожалуйста, спросите ещё раз чуть позже.`, bg: `не отговори навреме — моля, попитайте отново след малко.`, uk: `не відповів вчасно — будь ласка, запитайте ще раз трохи пізніше.`, ro: `nu a răspuns la timp — vă rugăm să întrebați din nou în curând.`, tr: `zamanında yanıt vermedi — lütfen birazdan yeniden sorun.` },
    unavailable: { de: "gerade nicht verfügbar.", en: "not available right now.", ru: `сейчас недоступно.`, bg: `в момента не е налично.`, uk: `зараз недоступно.`, ro: `indisponibil momentan.`, tr: `şu anda kullanılamıyor.` },
    not_permitted: { de: "mit diesem Zugang nicht freigegeben.", en: "not included in this access.", ru: `не входит в этот доступ.`, bg: `не е включено в този достъп.`, uk: `не входить до цього доступу.`, ro: `neinclus în acest acces.`, tr: `bu erişime dahil değil.` },
  };
  const PART_LABEL: Readonly<Record<string, Words>> = { ...LABEL(), motorways: { de: "Autobahnen", en: "motorways", ru: "автомагистрали", bg: "магистрали", uk: "автомагістралі", ro: "autostrăzi", tr: "otoyollar" }, city_places: { de: "Listen der Stadt", en: "the city's lists", ru: "списки города", bg: "списъци на града", uk: "списки міста", ro: "listele orașului", tr: "şehrin listeleri" }, needs: { de: "Orte des Alltags", en: "everyday places", ru: `повседневные места`, bg: `места от ежедневието`, uk: `повсякденні місця`, ro: `locuri de zi cu zi`, tr: `gündelik yerler` } };
  for (const p of parts) {
    if (p.status === "ok" || p.status === "not_requested") continue;
    // A status or a part not known here: that nothing is known of it, and no reason.
    const w = wordOf(why, p.status) ?? { de: "dazu liegt gerade keine Antwort vor.", en: "there is no answer to this right now.", ru: "ответа на это сейчас нет.", bg: "в момента няма отговор за това.", uk: "відповіді на це зараз немає.", ro: "momentan nu există un răspuns.", tr: "buna şu anda bir yanıt yok." };
    const label = wordOf(PART_LABEL, p.part) ?? { de: "Weiteres", en: "more", ru: "прочее", bg: "друго", uk: "інше", ro: "altele", tr: "diğer" };
    lines.push(`- ${label[language]}: ${w[language]}`);
  }
  const km1 = (m: number | null | undefined): number => Math.round((m ?? 0) / 100) / 10;
  const read = await lists;
  if (cityKinds.length > 0) lines.push("", ...cityListLines(cityKinds, read, language));
  return toolResult(lines.join("\n"), [r.meta, ...(read === undefined ? [] : [read.meta])], language, {
    asOf: r.meta.generatedAt,
    structured: {
      place: around,
      radiusKm,
      categories: named ?? wanted,
      ...(cityKinds.length === 0 ? {} : { cityLists: cityListsStructured(cityKinds, read) }),
      fuel: (d.fuel ?? []).map((s) => ({ ...nameData({ name: s.brand?.trim() || s.name }, { kind: "amenity=fuel" }, language), distanceKm: km1(s.distanceM), price: s.prices[0]?.priceEur ?? null, fuel: "e5", observedAt: s.prices[0]?.reportedAt ?? null, priceOlderThan24h: s.prices[0]?.current === false })),
      ...((d.osmFuel ?? []).some((s) => s.openingState !== undefined) ? { osmFuel: d.osmFuel!.map((s) => ({ ...osmFuelName(s, language), distanceKm: km1(s.distanceM), ...factsData(s) })) } : {}),
      charging: (d.charging ?? []).map((s) => ({ ...nameData(s, { kind: "amenity=charging_station" }, language), distanceKm: km1(s.distanceM), ...factsData(s) })),
      parking: (d.parking ?? []).map((s) => ({ name: s.name?.trim() || (pick(language, { de: "Parkplatz", en: "parking", ru: `парковка`, bg: `паркинг`, uk: `парковка`, ro: `parcare`, tr: `otopark` })), kind: s.kind, distanceKm: km1(s.distanceM), ...factsData(s) })),
      ...(d.osmParkingTotal === undefined ? {} : { osmParking: (d.osmParking ?? []).map((s) => ({ ...nameData(s, { kind: "amenity=parking" }, language), distanceKm: km1(s.distanceM), ...ruleData(s), ...(s.nearStreet == null ? {} : { nearStreet: s.nearStreet }), ...factsData(s) })), osmParkingTotal: d.osmParkingTotal }),
      station: (d.stations ?? []).map((s) => ({ name: s.name, lat: s.location.lat, lon: s.location.lon })),
      junction: (d.junctions ?? []).map((j) => ({ name: ownName(j), ...(ownName(j) === null ? { label: junctionName(j, language) } : {}), road: j.road, onMotorway: onMotorway(j), lat: j.location.lat, lon: j.location.lon })),
      // The everyday places the text lists, nearest first, under their own licence (#294 AC3, round Q81: the text named
      // the pharmacies and cash machines, structuredContent held only the empty vehicle arrays); absent when none was asked.
      ...needsStructured(order.flatMap((cat) => { const n = needs.get(cat); return n === undefined ? [] : [n]; }), km1, language),
    },
  });
};
