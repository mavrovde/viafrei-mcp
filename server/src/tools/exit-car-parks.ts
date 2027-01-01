/**
 * The car parks OpenStreetMap maps at a motorway's exits (listMotorwayCarParks), beside the publishers' sites of a road: who
 * may park there beside the name, then the exit, how far, and what the car park states of itself.
 */
import type * as T from "../api/types.js";
import type { DataMeta, Envelope } from "../api/client.js";
import { addressLine, pick, type Language } from "../presentation.js";
import { normalizeName } from "./address-words.js";
import { factsNotKnown, ruleData, rulesNote, withRule } from "./car-park-words.js";
import { OPTIONAL_READ_MS, optionalRead, type ToolContext } from "./context.js";
import { haversineM } from "./location.js";
import { kmText } from "./nearby.js";
import { osmParkName } from "./parking-words.js";
import { nameData, ownName, saidInName } from "./place-name.js";
import { factsData, placeFacts, withFacts } from "./place-facts.js";

export type ExitCarParks = { readonly parks: readonly T.MotorwayCarPark[]; readonly more: boolean; readonly metas: readonly DataMeta[] };

/** How many an answer lists where the call says no number. */
const EXIT_PARKS = 10;
/** The entries of a page asked for, and the most pages: one may list fewer, or none, while the list goes on. */
const PAGE = 100, PAGES = 4;

/** One of the publishers' sites again: within 75 m of one, or within 200 m under its name (the contract's rule). */
function isSite(c: T.MotorwayCarPark, sites: readonly T.ParkingSite[]): boolean {
  return sites.some((s) => {
    const m = haversineM(c.location.lat, c.location.lon, s.location.lat, s.location.lon);
    return m <= 75 || (m <= 200 && ownName(c) !== null && ownName(s) !== null && normalizeName(c.name!) === normalizeName(s.name!));
  });
}

/**
 * Those of a road, read beside its sites, page by page until there are enough beside as many sites as an answer may name;
 * none where the API does not answer in the time of a read an answer can do without, which all the pages share.
 */
export async function readExitCarParks(road: string, limit: number | undefined, ctx: ToolContext): Promise<Envelope<T.MotorwayCarParks>[]> {
  const from = performance.now(), enough = 2 * (limit ?? EXIT_PARKS), most = ctx.api.config.optionalReadMs ?? OPTIONAL_READ_MS;
  const read: Envelope<T.MotorwayCarParks>[] = [];
  let cursor: string | undefined;
  do {
    const page = await optionalRead<T.MotorwayCarParks>(ctx, "listMotorwayCarParks", { road, limit: PAGE, cursor }, most - (performance.now() - from));
    if (page === undefined) break;
    read.push(page);
    cursor = page.meta.page?.nextCursor ?? undefined;
  } while (cursor !== undefined && read.length < PAGES && read.reduce((n, p) => n + p.data.carParks.length, 0) < enough && performance.now() - from < most);
  return read;
}

/** The ones to list, without the sites already listed; none to list, yet more on pages not read, is said too. Undefined where there is none. */
export function exitCarParks(read: readonly Envelope<T.MotorwayCarParks>[], sites: readonly T.ParkingSite[], limit: number | undefined): ExitCarParks | undefined {
  const own = read.flatMap((p) => p.data.carParks).filter((c) => !isSite(c, sites));
  const parks = own.slice(0, limit ?? EXIT_PARKS), last = read.at(-1);
  const unread = last?.meta.page?.hasMore === true;
  return parks.length === 0 && !unread ? undefined
    : { parks, more: unread || own.length > parks.length || read.some((p) => p.data.notListed > 0), metas: read.map((p) => p.meta) };
}

export function exitCarParkLines({ parks, more }: ExitCarParks, road: string, language: Language, now: Date): string[] {
  // An API that states no rule yet: that is said, for no car park is named without its rule.
  const note = rulesNote(parks, language) ?? factsNotKnown([], parks, language);
  const exit = (c: T.MotorwayCarPark): string => {
    const at = [c.junction.number, c.junction.name].filter((x) => x != null && x !== "").join(" ");
    return pick(language, { de: `Ausfahrt ${at}`, en: `exit ${at}`, ru: `съезд ${at}`, bg: `изход ${at}`, uk: `з'їзд ${at}`, ro: `ieșirea ${at}`, tr: `${at} çıkışı` }).trim();
  };
  return [
    ...(parks.length === 0 ? [] : [pick(language, {
      de: `Parkplätze an den Ausfahrten der ${road}, abseits der Autobahn, laut OpenStreetMap (ODbL, separat geführt), ohne Belegung:`, en: `Car parks at the exits of the ${road}, off the motorway, per OpenStreetMap (ODbL, held separately), with no occupancy:`,
      ru: `Парковки у съездов с ${road}, вне автомагистрали, по данным OpenStreetMap (ODbL, хранятся отдельно), без занятости:`, bg: `Паркинги при изходите на ${road}, извън магистралата, според OpenStreetMap (ODbL, води се отделно), без заетост:`,
      uk: `Парковки біля з'їздів з ${road}, поза автомагістраллю, за даними OpenStreetMap (ODbL, зберігаються окремо), без зайнятості:`, ro: `Parcări la ieșirile de pe ${road}, în afara autostrăzii, conform OpenStreetMap (ODbL, ținut separat), fără grad de ocupare:`,
      tr: `OpenStreetMap'e göre (ODbL, ayrı tutulur) ${road} çıkışlarında, otoyol dışındaki otoparklar, doluluk olmadan:`,
    })]),
    ...parks.map((c, i) => {
      const place = [exit(c), kmText(c.distanceM, language), addressLine({ street: c.street, number: c.houseNumber, postcode: null, place: null })].filter((x) => x !== null).join(", ");
      return `${i + 1}. ${withRule(osmParkName(c, language, c.street), c, language)} — ${withFacts(place, placeFacts(c, { kind: "amenity=parking", whole: parks.length === 1 && !more, said: saidInName(c) }, language, now))}`;
    }),
    ...(note === undefined ? [] : [note]),
    ...(more ? [pick(language, {
      de: "An den Ausfahrten sind weitere kartiert; für eine Ausfahrt bitte mit ihrem Ort (place) fragen.", en: "More are mapped at the exits; for one exit please ask with its town (place).", ru: "У съездов отмечены и другие; для одного съезда спросите с его населённым пунктом (place).",
      bg: "При изходите са отбелязани и други; за един изход попитайте с неговото населено място (place).", uk: "Біля з'їздів позначено й інші; для одного з'їзду запитайте з його населеним пунктом (place).", ro: "La ieșiri sunt cartografiate și altele; pentru o ieșire întrebați cu localitatea ei (place).", tr: "Çıkışlarda başka otoparklar da var; tek bir çıkış için yerini (place) belirterek sorun.",
    })] : []),
  ];
}

export const exitCarParksData = ({ parks }: ExitCarParks, language: Language): Record<string, unknown> => ({
  exitCarParks: parks.map((c) => ({
    id: c.id, ...nameData(c, { kind: "amenity=parking", street: addressLine({ street: c.street, number: c.houseNumber, postcode: null, place: null }) }, language), exitNumber: c.junction.number, exitName: c.junction.name, distanceFromExitM: c.distanceM, lat: c.location.lat, lon: c.location.lon, street: c.street, houseNumber: c.houseNumber,
    ...ruleData(c), ...(c.nearStreet == null ? {} : { nearStreet: c.nearStreet }), ...factsData(c),
  })),
});
