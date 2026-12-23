/**
 * What find_parking says of a town no usable source of live car-park occupancy covers: that it has none, since when
 * that is known, and whose the figures in the list are, because they are a neighbour's (Mainz lists Wiesbaden's car
 * parks). The towns are generated from the register of open-data gaps (scripts/gen-road-gaps.mjs), never typed here.
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Attribution } from "../api/client.js";
import type * as T from "../api/types.js";
import { parkingGapTowns } from "../content/parking-gap-towns.js";
import { localDay, pick, type Language } from "../presentation.js";
import type { Position } from "./context.js";
import { LANDS } from "./region.js";
import { gapTown } from "./road-gaps.js";

export type ParkingGap = { readonly name: string; readonly offered: boolean; readonly checked: string };

/**
 * The gap of the place asked, for a question about car parks (any kind, or `car_park`). Undefined where none is
 * recorded or the place has no key (a question by coordinates): then nothing is known to be missing. Undefined too
 * where a listed figure's source names the town itself: the register has been overtaken, and the figure is right.
 */
export function parkingGapOf(place: Pick<Position, "code" | "name">, kind: string | undefined, sources: readonly FigureSource[]): ParkingGap | undefined {
  if (kind !== undefined && kind !== "car_park") return undefined;
  const gap = gapTown(parkingGapTowns(), place.code ?? "", place.name);
  return gap === undefined || sources.some((s) => namesTown(s.name, gap.name)) ? undefined : gap;
}

/**
 * The town's name as words of their own, in full or without its addition ("Stadt Frankfurt" for Frankfurt am Main,
 * "Stadt Halle" for Halle (Saale)): "Hamm" is not in "Hammer Straße", Mainz not in "Mainz-Kastel" (Wiesbaden's).
 */
function namesTown(source: string, town: string): boolean {
  const short = town.replace(/ (?:\(|am |an der ).*$/u, "");
  return new RegExp(`(?<![\\p{L}-])${short}(?!-?\\p{L})`, "u").test(source);
}

/** An answer that lists nothing, the gap said before it; the answer as it is where there is none. */
export function gapFirst(r: CallToolResult, gap: ParkingGap | undefined, language: Language): CallToolResult {
  if (gap === undefined) return r;
  const [first, ...rest] = r.content;
  const text = first?.type === "text" ? first.text : "";
  return { ...r, content: [{ type: "text", text: `${parkingGapLine(gap, [], language)}\n${text}` }, ...rest], structuredContent: { ...r.structuredContent, noLiveOccupancySource: gap.name } };
}

export type FigureSource = { readonly name: string; readonly sites: number };

/**
 * The sources of the car parks listed with an occupancy, each with how many: the source's credit up to its licence
 * ("Parkhäuser Wiesbaden: Landeshauptstadt Wiesbaden, … via Mobilithek"), which names whose they are. A Land's bundle
 * ("Parkhäuser NRW") does not: its site is the operator's where the API names one, else said to be the bundle's. The
 * API states no town of a site, so none is given for it.
 */
export function figureSources(sites: readonly T.ParkingSite[], credits: readonly Attribution[], language: Language): FigureSource[] {
  const counted = new Map<string, number>();
  for (const p of sites) {
    if (!hasFigure(p)) continue;
    const text = credits.find((a) => a.family === p.sourceFamily)?.text;
    if (text === undefined) continue;
    const source = text.replace(/,\s*(?:Datenlizenz|dl-de|CC0?[ -]|ODbL).*$/su, "").trim();
    const name = isBundle(source) ? p.operator?.trim() || bundleText(source, language) : source;
    counted.set(name, (counted.get(name) ?? 0) + 1);
  }
  return [...counted].map(([name, n]) => ({ name, sites: n }));
}

/** Whether a credit's title ("Parkhäuser NRW: …") names a whole Land: a city state is its own town. */
function isBundle(source: string): boolean {
  const title = source.split(":")[0]!;
  return /\bNRW\b/u.test(title) || LANDS().some((l) => !["02", "04", "11"].includes(l.code) && title.includes(l.de));
}

function bundleText(source: string, language: Language): string {
  return `${source} — ${pick(language, {
    de: "Sammeldaten des Landes, Stadt und Betreiber nicht genannt", en: "the Land's bundled data, town and operator not named", ru: "сводные данные земли, город и оператор не названы",
    bg: "обобщени данни на провинцията, градът и операторът не са посочени", uk: "зведені дані землі, місто й оператора не названо", ro: "date centralizate ale landului, orașul și operatorul nu sunt numiți", tr: "eyaletin toplu verileri, şehir ve işletmeci belirtilmemiş",
  })}`;
}

/** A car park whose occupancy the list says; a lorry park or a rest area is not a town's car park. */
function hasFigure(p: T.ParkingSite): boolean {
  if (["truck", "truck_parking", "rest_area"].includes(p.kind) || p.occupancy === null) return false;
  return p.occupancy.free !== null || ["free", "filling", "full", "closed"].includes(p.occupancy.state);
}

/** The sentence: no usable source for the town's own car parks, or one that is offered and not read yet; then whose the listed figures are. */
export function parkingGapLine(gap: ParkingGap, sources: readonly FigureSource[], language: Language): string {
  const { name } = gap;
  const day = localDay(`${gap.checked}T12:00:00Z`, language, true);
  const own = gap.offered
    ? pick(language, {
      de: `Aktuelle Belegung für die Parkhäuser in ${name}: Eine Quelle wird angeboten, ich lese sie aber noch nicht (Stand ${day}).`,
      en: `Live occupancy for the car parks (Parkhäuser) in ${name}: a source is offered, but I do not read it yet (as of ${day}).`,
      ru: `Текущая занятость паркингов (Parkhäuser), ${name}: источник предлагается, но я его пока не читаю (по состоянию на ${day}).`,
      bg: `Текуща заетост на паркингите (Parkhäuser), ${name}: предлага се източник, но още не го чета (към ${day}).`,
      uk: `Поточна зайнятість паркінгів (Parkhäuser), ${name}: джерело пропонується, але я його ще не читаю (станом на ${day}).`,
      ro: `Ocuparea actuală a parcărilor (Parkhäuser) din ${name}: există o sursă oferită, dar încă nu o citesc (la ${day}).`,
      tr: `${name} otoparklarının (Parkhäuser) anlık doluluğu: bir kaynak sunuluyor, ancak onu henüz okumuyorum (${day} itibarıyla).`,
    })
    : pick(language, {
      de: `Für die Parkhäuser in ${name} ist keine frei nutzbare aktuelle Belegung veröffentlicht (zuletzt geprüft: ${day}).`,
      en: `No freely usable live occupancy is published for the car parks (Parkhäuser) in ${name} (last checked: ${day}).`,
      ru: `Для паркингов (Parkhäuser), ${name}, свободно доступные данные о текущей занятости не публикуются (последняя проверка: ${day}).`,
      bg: `За паркингите (Parkhäuser), ${name}, не се публикува свободно използваема текуща заетост (последна проверка: ${day}).`,
      uk: `Для паркінгів (Parkhäuser), ${name}, вільно доступні дані про поточну зайнятість не публікуються (остання перевірка: ${day}).`,
      ro: `Pentru parcările (Parkhäuser) din ${name} nu este publicată o ocupare actuală liber utilizabilă (ultima verificare: ${day}).`,
      tr: `${name} otoparkları (Parkhäuser) için serbestçe kullanılabilir anlık doluluk yayımlanmıyor (son kontrol: ${day}).`,
    });
  if (sources.length === 0) return own;
  const whose = sources.map((s) => `${s.name} (${s.sites})`).join("; ");
  return `${own} ${pick(language, {
    de: `Die Belegung in dieser Liste gehört zu Anlagen anderer Quellen: ${whose}.`,
    en: `The occupancy in this list belongs to sites of other sources: ${whose}.`,
    ru: `Занятость в этом списке относится к объектам других источников: ${whose}.`,
    bg: `Заетостта в този списък е на обекти от други източници: ${whose}.`,
    uk: `Зайнятість у цьому списку стосується об'єктів інших джерел: ${whose}.`,
    ro: `Ocuparea din această listă aparține unor parcări din alte surse: ${whose}.`,
    tr: `Bu listedeki doluluk başka kaynakların tesislerine aittir: ${whose}.`,
  })}`;
}
