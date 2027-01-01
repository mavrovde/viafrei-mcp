import { ownName, stopName } from "./place-name.js";
import { localDay, pick } from "../presentation.js";
/**
 * check_station_facilities' answer for a station the API knows, in today's server's words (main
 * tools/check_station_facilities.ts): one summary line that gives the answer first ("In Hamburg Hbf ist 1 von 3
 * gemeldeten Anlagen mit bekanntem Status außer Betrieb."), what the count covers, then one line per unit, out of
 * service first. A list with none says that DB's data lists none, never that the station has none.
 *
 * Not in the contract, so not said (scratchpad api-gap.md, lane A): DB's own explanation of a state
 * ("Meldung der Bahn: „Reparaturarbeiten“"), a city operator's lifts beside DB's, and a station whose DB
 * station number is missing or stale.
 */
import type * as T from "../api/types.js";
import type { Attribution } from "../api/client.js";
import type { Language, Words } from "../presentation.js";
import { levelsLine, operatorsLine, otherOperators } from "./facility-cover.js";
import { byMachine, machineNote, translated } from "./translations.js";
import { wordOf } from "./closed-list.js";

type Facility = StationFacilitiesData["facilities"][number];
type StationFacilitiesData = T.StationFacilitiesData;

function COPY() {
  return {
  de: {
    none: (s: string) => `In den Aufzugs- und Fahrtreppendaten der Bahn ist für ${s} weder ein Aufzug noch eine Fahrtreppe verzeichnet. Ob es dort Anlagen gibt, die die Bahn nicht führt, kann ich daraus nicht sagen.`,
    noneFiltered: (s: string, kind: string, others: string) => kind === "elevator"
      ? `In den Aufzugs- und Fahrtreppendaten der Bahn ist für ${s} kein Aufzug verzeichnet${others === "" ? "" : `, nur ${others}`}. Ob es dort einen Aufzug gibt, den die Bahn nicht führt, kann ich daraus nicht sagen.`
      : `In den Aufzugs- und Fahrtreppendaten der Bahn ist für ${s} keine Fahrtreppe verzeichnet${others === "" ? "" : `, nur ${others}`}. Ob es dort eine Fahrtreppe gibt, die die Bahn nicht führt, kann ich daraus nicht sagen.`,
    count: (kind: string, n: number) => kind === "elevator" ? (n === 1 ? "1 Aufzug" : `${n} Aufzüge`) : kind === "escalator" ? (n === 1 ? "1 Fahrtreppe" : `${n} Fahrtreppen`) : n === 1 ? "1 andere Anlage" : `${n} andere Anlagen`,
    and: " und ",
    allActive: (s: string, n: number) => `In ${s} ${n === 1 ? "ist die gemeldete Anlage" : `sind alle ${n} gemeldeten Anlagen`} in Betrieb.`,
    someActive: (s: string, active: number, known: number, unknown: number) => known === 0
      ? `In ${s} kann ich nicht sagen, ob ${unknown === 1 ? "die gemeldete Anlage in Betrieb ist" : `die ${unknown} gemeldeten Anlagen in Betrieb sind`} — das heißt nicht, dass ${unknown === 1 ? "sie außer Betrieb ist" : "sie außer Betrieb sind"}.`
      : `In ${s} ${active === 1 ? "ist 1 von" : `sind ${active} von`} ${known} gemeldeten Anlagen mit bekanntem Status in Betrieb.`,
    someBroken: (s: string, broken: number, known: number, unknown: number) =>
      `In ${s} ${broken === 1 ? "ist 1 von" : `sind ${broken} von`} ${known} gemeldeten Anlagen${unknown > 0 ? " mit bekanntem Status" : ""} außer Betrieb.`,
    someUnknown: (n: number) => `${n === 1 ? "Bei 1 Anlage" : `Bei ${n} Anlagen`} meldet die Bahn keinen Status.`,
    scope: "Gezählt sind die Anlagen, die die Bahn für diesen Bahnhof meldet.",
    noCityOperator: "Aufzüge an Haltestellen städtischer Verkehrsbetriebe (Straßenbahn, Stadtbahn, U-Bahn) sind darin nicht enthalten — dazu liegen mir für diesen Bahnhof keine Live-Daten vor.",
    unit: (no: string) => `Anlage ${no}`,
    elevator: "Aufzug", escalator: "Fahrtreppe", other: "Anlage", active: "in Betrieb", inactive: "außer Betrieb", unknownState: "Status unbekannt",
    more: (n: number) => `… und ${n} weitere.`,
  },
  en: {
    none: (s: string) => `DB's lift and escalator data lists neither a lift nor an escalator for ${s}. Whether the station has equipment DB does not list, I cannot tell from this.`,
    noneFiltered: (s: string, kind: string, others: string) => kind === "elevator"
      ? `DB's lift and escalator data lists no lift for ${s}${others === "" ? "" : `, only ${others}`}. Whether the station has a lift DB does not list, I cannot tell from this.`
      : `DB's lift and escalator data lists no escalator for ${s}${others === "" ? "" : `, only ${others}`}. Whether the station has an escalator DB does not list, I cannot tell from this.`,
    count: (kind: string, n: number) => kind === "elevator" ? (n === 1 ? "1 lift" : `${n} lifts`) : kind === "escalator" ? (n === 1 ? "1 escalator" : `${n} escalators`) : n === 1 ? "1 other facility" : `${n} other facilities`,
    and: " and ",
    allActive: (s: string, n: number) => `${n === 1 ? "The one reported facility" : `All ${n} reported facilities`} at ${s} ${n === 1 ? "is" : "are"} in service.`,
    someActive: (s: string, active: number, known: number, unknown: number) => known === 0
      ? `I cannot say whether ${unknown === 1 ? "the one reported facility" : `the ${unknown} reported facilities`} at ${s} ${unknown === 1 ? "is" : "are"} in service — that does not mean ${unknown === 1 ? "it is" : "they are"} out of service.`
      : `${active} of ${known} reported facilities with a known status at ${s} ${active === 1 ? "is" : "are"} in service.`,
    someBroken: (s: string, broken: number, known: number, unknown: number) =>
      `${broken} of ${known} reported facilities${unknown > 0 ? " with a known status" : ""} at ${s} ${broken === 1 ? "is" : "are"} out of service.`,
    someUnknown: (n: number) => `DB reports no status for ${n === 1 ? "1 facility" : `${n} facilities`}.`,
    scope: "Counted are the facilities DB reports for this station.",
    noCityOperator: "Lifts at stops of the city's transport operator (tram, light rail, underground) are not included — I hold no live data on them for this station.",
    unit: (no: string) => `unit ${no}`,
    elevator: "Lift", escalator: "Escalator", other: "Facility", active: "in service", inactive: "out of service", unknownState: "status unknown",
    more: (n: number) => `… and ${n} more.`,
  }, ru: { none: (s: string) => `В данных DB о лифтах и эскалаторах для ${s} не указан ни лифт, ни эскалатор. Есть ли там оборудование, которое DB не учитывает, я по этим данным сказать не могу.`, noneFiltered: (s: string, kind: string, others: string) => kind === "elevator" ? `В данных DB о лифтах и эскалаторах для ${s} не указан лифт${others === "" ? "" : `, только ${others}`}. Есть ли там лифт, который DB не учитывает, я по этим данным сказать не могу.` : `В данных DB о лифтах и эскалаторах для ${s} не указан эскалатор${others === "" ? "" : `, только ${others}`}. Есть ли там эскалатор, который DB не учитывает, я по этим данным сказать не могу.`, count: (kind: string, n: number) => kind === "elevator" ? `лифтов: ${n}` : kind === "escalator" ? `эскалаторов: ${n}` : `другого оборудования: ${n}`, and: " и ", allActive: (s: string, n: number) => `В ${s} ${n === 1 ? "заявленное оборудование работает" : `всё заявленное оборудование (${n}) работает`}.`, someActive: (s: string, active: number, known: number, unknown: number) => known === 0 ? `Для ${s} я не могу сказать, работает ли заявленное оборудование (${unknown}) — это не значит, что оно не работает.` : `В ${s} работает ${active} из ${known} заявленных единиц оборудования с известным статусом.`, someBroken: (s: string, broken: number, known: number, unknown: number) => `В ${s} не работает ${broken} из ${known} заявленных единиц оборудования${unknown > 0 ? " с известным статусом" : ""}.`, someUnknown: (n: number) => `Для ${n} ед. оборудования DB не сообщает статус.`, scope: "Учтено оборудование, о котором DB сообщает для этого вокзала.", noCityOperator: "Лифты на остановках городских транспортных предприятий (трамвай, скоростной трамвай, метро) сюда не входят — живых данных о них для этого вокзала у меня нет.", unit: (no: string) => `единица ${no}`, elevator: "Лифт", escalator: "Эскалатор", other: "Оборудование", active: "работает", inactive: "не работает", unknownState: "статус неизвестен", more: (n: number) => `… и ещё ${n}.`, }, bg: { none: (s: string) => `В данните на DB за асансьори и ескалатори за ${s} не е посочен нито асансьор, нито ескалатор. Дали там има съоръжения, които DB не води, не мога да кажа от тези данни.`, noneFiltered: (s: string, kind: string, others: string) => kind === "elevator" ? `В данните на DB за асансьори и ескалатори за ${s} не е посочен асансьор${others === "" ? "" : `, само ${others}`}. Дали там има асансьор, който DB не води, не мога да кажа от тези данни.` : `В данните на DB за асансьори и ескалатори за ${s} не е посочен ескалатор${others === "" ? "" : `, само ${others}`}. Дали там има ескалатор, който DB не води, не мога да кажа от тези данни.`, count: (kind: string, n: number) => kind === "elevator" ? `асансьори: ${n}` : kind === "escalator" ? `ескалатори: ${n}` : `други съоръжения: ${n}`, and: " и ", allActive: (s: string, n: number) => `В ${s} ${n === 1 ? "докладваното съоръжение работи" : `всички ${n} докладвани съоръжения работят`}.`, someActive: (s: string, active: number, known: number, unknown: number) => known === 0 ? `За ${s} не мога да кажа дали докладваните съоръжения (${unknown}) работят — това не означава, че не работят.` : `В ${s} работят ${active} от ${known} докладвани съоръжения с известен статус.`, someBroken: (s: string, broken: number, known: number, unknown: number) => `В ${s} не работят ${broken} от ${known} докладвани съоръжения${unknown > 0 ? " с известен статус" : ""}.`, someUnknown: (n: number) => `За ${n} съоръжения DB не съобщава статус.`, scope: "Преброени са съоръженията, които DB съобщава за тази гара.", noCityOperator: "Асансьорите на спирките на градските транспортни дружества (трамвай, лекорелсов транспорт, метро) не са включени — нямам данни в реално време за тях за тази гара.", unit: (no: string) => `съоръжение ${no}`, elevator: "Асансьор", escalator: "Ескалатор", other: "Съоръжение", active: "работи", inactive: "не работи", unknownState: "статус неизвестен", more: (n: number) => `… и още ${n}.`, }, uk: { none: (s: string) => `У даних DB про ліфти й ескалатори для ${s} не вказано ні ліфта, ні ескалатора. Чи є там обладнання, якого DB не враховує, я з цих даних сказати не можу.`, noneFiltered: (s: string, kind: string, others: string) => kind === "elevator" ? `У даних DB про ліфти й ескалатори для ${s} не вказано ліфта${others === "" ? "" : `, лише ${others}`}. Чи є там ліфт, якого DB не враховує, я з цих даних сказати не можу.` : `У даних DB про ліфти й ескалатори для ${s} не вказано ескалатора${others === "" ? "" : `, лише ${others}`}. Чи є там ескалатор, якого DB не враховує, я з цих даних сказати не можу.`, count: (kind: string, n: number) => kind === "elevator" ? `ліфтів: ${n}` : kind === "escalator" ? `ескалаторів: ${n}` : `іншого обладнання: ${n}`, and: " і ", allActive: (s: string, n: number) => `У ${s} ${n === 1 ? "заявлене обладнання працює" : `усе заявлене обладнання (${n}) працює`}.`, someActive: (s: string, active: number, known: number, unknown: number) => known === 0 ? `Для ${s} я не можу сказати, чи працює заявлене обладнання (${unknown}) — це не означає, що воно не працює.` : `У ${s} працює ${active} з ${known} заявлених одиниць обладнання з відомим статусом.`, someBroken: (s: string, broken: number, known: number, unknown: number) => `У ${s} не працює ${broken} з ${known} заявлених одиниць обладнання${unknown > 0 ? " з відомим статусом" : ""}.`, someUnknown: (n: number) => `Для ${n} од. обладнання DB не повідомляє статус.`, scope: "Враховано обладнання, про яке DB повідомляє для цього вокзалу.", noCityOperator: "Ліфти на зупинках міських транспортних підприємств (трамвай, швидкісний трамвай, метро) сюди не входять — даних у реальному часі про них для цього вокзалу в мене немає.", unit: (no: string) => `одиниця ${no}`, elevator: "Ліфт", escalator: "Ескалатор", other: "Обладнання", active: "працює", inactive: "не працює", unknownState: "статус невідомий", more: (n: number) => `… і ще ${n}.`, }, ro: { none: (s: string) => `Datele DB despre lifturi și scări rulante nu indică pentru ${s} nici lift, nici scară rulantă. Dacă stația are echipamente pe care DB nu le evidențiază nu pot spune din aceste date.`, noneFiltered: (s: string, kind: string, others: string) => kind === "elevator" ? `Datele DB despre lifturi și scări rulante nu indică niciun lift pentru ${s}${others === "" ? "" : `, doar ${others}`}. Dacă stația are un lift pe care DB nu îl evidențiază nu pot spune din aceste date.` : `Datele DB despre lifturi și scări rulante nu indică nicio scară rulantă pentru ${s}${others === "" ? "" : `, doar ${others}`}. Dacă stația are o scară rulantă pe care DB nu o evidențiază nu pot spune din aceste date.`, count: (kind: string, n: number) => kind === "elevator" ? (n === 1 ? "1 lift" : `${n} lifturi`) : kind === "escalator" ? (n === 1 ? "1 scară rulantă" : `${n} scări rulante`) : n === 1 ? "1 alt echipament" : `${n} alte echipamente`, and: " și ", allActive: (s: string, n: number) => `${n === 1 ? "Singurul echipament raportat" : `Toate cele ${n} echipamente raportate`} din ${s} ${n === 1 ? "funcționează" : "funcționează"}.`, someActive: (s: string, active: number, known: number, unknown: number) => known === 0 ? `Nu pot spune dacă ${unknown === 1 ? "echipamentul raportat" : `cele ${unknown} echipamente raportate`} din ${s} funcționează — asta nu înseamnă că ${unknown === 1 ? "este defect" : "sunt defecte"}.` : `${active} din ${known} echipamente raportate cu stare cunoscută din ${s} funcționează.`, someBroken: (s: string, broken: number, known: number, unknown: number) => `${broken} din ${known} echipamente raportate${unknown > 0 ? " cu stare cunoscută" : ""} din ${s} sunt defecte.`, someUnknown: (n: number) => `DB nu raportează nicio stare pentru ${n === 1 ? "1 echipament" : `${n} echipamente`}.`, scope: "Sunt numărate echipamentele pe care DB le raportează pentru această gară.", noCityOperator: "Lifturile din stațiile operatorului de transport urban (tramvai, metrou ușor, metrou) nu sunt incluse — nu dețin date în timp real despre ele pentru această gară.", unit: (no: string) => `echipamentul ${no}`, elevator: "Lift", escalator: "Scară rulantă", other: "Echipament", active: "funcționează", inactive: "defect", unknownState: "stare necunoscută", more: (n: number) => `… și încă ${n}.`, }, tr: { none: (s: string) => `DB'nin asansör ve yürüyen merdiven verilerinde ${s} için ne asansör ne de yürüyen merdiven kayıtlı. İstasyonda DB'nin kaydetmediği donanım olup olmadığını bu verilerden söyleyemem.`, noneFiltered: (s: string, kind: string, others: string) => kind === "elevator" ? `DB'nin asansör ve yürüyen merdiven verilerinde ${s} için asansör kayıtlı değil${others === "" ? "" : `, yalnızca ${others}`}. İstasyonda DB'nin kaydetmediği bir asansör olup olmadığını bu verilerden söyleyemem.` : `DB'nin asansör ve yürüyen merdiven verilerinde ${s} için yürüyen merdiven kayıtlı değil${others === "" ? "" : `, yalnızca ${others}`}. İstasyonda DB'nin kaydetmediği bir yürüyen merdiven olup olmadığını bu verilerden söyleyemem.`, count: (kind: string, n: number) => kind === "elevator" ? `${n} asansör` : kind === "escalator" ? `${n} yürüyen merdiven` : `${n} başka donanım`, and: " ve ", allActive: (s: string, n: number) => `${s} konumunda ${n === 1 ? "bildirilen donanım" : `bildirilen ${n} donanımın tümü`} çalışıyor.`, someActive: (s: string, active: number, known: number, unknown: number) => known === 0 ? `${s} konumunda bildirilen ${unknown} donanımın çalışıp çalışmadığını söyleyemem — bu, çalışmadıkları anlamına gelmez.` : `${s} konumunda durumu bilinen ${known} bildirilen donanımdan ${active} tanesi çalışıyor.`, someBroken: (s: string, broken: number, known: number, unknown: number) => `${s} konumunda${unknown > 0 ? " durumu bilinen" : ""} ${known} bildirilen donanımdan ${broken} tanesi arızalı.`, someUnknown: (n: number) => `DB ${n} donanım için durum bildirmiyor.`, scope: "DB'nin bu istasyon için bildirdiği donanımlar sayıldı.", noCityOperator: "Şehir ulaşım işletmesinin duraklarındaki (tramvay, hafif raylı, metro) asansörler dahil değildir — bu istasyon için onlara ait anlık veriye sahip değilim.", unit: (no: string) => `donanım ${no}`, elevator: "Asansör", escalator: "Yürüyen merdiven", other: "Donanım", active: "çalışıyor", inactive: "arızalı", unknownState: "durum bilinmiyor", more: (n: number) => `… ve ${n} tane daha.`, },
} as const;
}

/**
 * Phrases first, then words (main presentation/facility-names.ts): DB's German unit names, in English. This
 * table and EXPLANATION are built per call, never held at module level: Stryker mutated them statically, each
 * mutant against the whole suite (63 timed out at ~9.5 s each); in a function only the tests that read them run.
 */
function GLOSSARY(): readonly (readonly [RegExp, string])[] {
  return [
    [/\bBahnsteig\s+Gleis\b/giu, "platform"], [/\bS-Bstg\.?\s*/giu, "S-Bahn platform "], [/\bBstg\.?\s*/giu, "platform "], [/\bBahnsteig\b/giu, "platform"],
    [/\bGepäckbahnsteig\b/giu, "luggage platform"], [/\bLastenaufzug\b/giu, "goods lift"], [/\bAufzug\b/giu, "lift"], [/\bFahrtreppe\b/giu, "escalator"],
    [/\bKein\s+Halt\b/giu, "no stop"], [/\bGleise\b/giu, "platforms"], [/\bGleis\b/giu, "platform"], [/\bGl\.\s*(?=\d|$)/giu, "platform "],
    [/\b(?:zum|zur|zu|nach)\b/giu, "to"], [/\b(?:vom|von|ab)\b/giu, "from"], [/\baufwärts\b|\baufw\.(?=\s|$)/giu, "up"], [/\babwärts\b|\babw\.(?=\s|$)/giu, "down"],
    [/\bAusgang\b/giu, "exit"], [/\bEingang\b/giu, "entrance"], [/\bund\b/giu, "and"], [/\bSüdsteg\b/giu, "south footbridge"], [/\bNordsteg\b/giu, "north footbridge"],
    [/\bMittelsteg\b/giu, "middle footbridge"], [/\bSteg\b/giu, "footbridge"], [/\bSüd\b/giu, "south"], [/\bNord\b/giu, "north"], [/\bOst\b/giu, "east"], [/\bWest\b/giu, "west"],
    [/\b(\d)\.\s?UG\b/gu, "basement $1"], [/\bUG\b/gu, "basement"], [/\bEG\b/gu, "ground floor"], [/\b(\d)\.\s?OG\b/gu, "floor $1"], [/\bOG\b/gu, "upper floor"],
    [/\bUnterführung\b/giu, "underpass"], [/\bEmpfangsgebäude\b/giu, "station building"], [/\bVorplatz\b/giu, "forecourt"],
  ];
}
/** The English words the glossary writes: a lower-case word outside them is German left over. */
function englishOf(glossary: ReturnType<typeof GLOSSARY>): ReadonlySet<string> {
  return new Set(glossary.flatMap(([, to]) => to.toLowerCase().split(/\s+/u)).filter((w) => /^\p{Ll}+$/u.test(w)));
}

/** A unit's name as an English answer may print it: translated where the glossary finishes it, else quoted as DB's German. */
export function facilityNameIn(language: Language, name: string): string {
  const raw = name.replace(/\s+/gu, " ").trim();
  if (language === "de" || raw === "") return raw;
  if (language !== "en") return pick(language, { de: raw, en: raw, ru: `(«${raw}», по-немецки)`, bg: `(„${raw}“, на немски)`, uk: `(«${raw}», німецькою)`, ro: `(„${raw}”, în germană)`, tr: `("${raw}", Almanca)` });
  const glossary = GLOSSARY();
  let out = raw;
  for (const [from, to] of glossary) out = out.replace(from, to);
  out = out.replace(/\s+/gu, " ").trim();
  const english = englishOf(glossary);
  const leftover = (out.match(/\p{L}+/gu) ?? []).some((w) => /^\p{Ll}{2,}$/u.test(w) && !english.has(w));
  return leftover ? `Provider text (German): "${raw}"` : out;
}

/** Where a unit is: the API's translation of the operator's words, else those words (facilityNameIn). */
export function unitPlace(language: Language, name: string, t: T.MessageTranslation | undefined): string {
  return translated(t, language) ?? facilityNameIn(language, name);
}

/**
 * A unit in a list: what it is and where, what it is said once. An operator's words that are its kind and a number
 * ("Aufzug 01", "Lift 2") are said in the answer's language; longer ones that begin with the kind ("Fahrtreppe 51 - HÜ
 * 034") stand alone, translated or not; German words quoted as such do not say it, so the kind stands before them.
 */
export function unitLabel(language: Language, kind: string, name: string, t: T.MessageTranslation | undefined): string {
  const raw = name.replace(/\s+/gu, " ").trim();
  const own = /^(?:aufzug|fahrstuhl|lift|fahrtreppe|rolltreppe)(?!\p{L})/iu.exec(raw);
  const number = own === null ? "" : raw.slice(own[0].length).trim();
  if (language !== "de" && /^\d+\p{Lu}?$/u.test(number)) return `${kind} ${number}`;
  const place = unitPlace(language, name, t);
  const quoted = language !== "de" && place !== raw && place.includes(raw);
  const says = place.toLocaleLowerCase(language).startsWith(`${kind.toLocaleLowerCase(language)} `);
  return says || (own !== null && !quoted) ? place.slice(0, 1).toLocaleUpperCase(language) + place.slice(1) : `${kind} ${place}`;
}

/**
 * What a unit is called in a list: its kind and where it is, neither said twice; its kind and number where its
 * description says nothing else, or where its source asks that the description is not shown. An API before 2.42.0 gives
 * the description alone (unitLabel).
 */
export function unitCalled(language: Language, kind: string, u: T.UnitName): string {
  const numbered = (n: string | null | undefined): string => ((n ?? "").trim() === "" ? kind : `${kind} ${n!.trim()}`);
  if (u.descriptionShown === false) return numbered(u.label);
  const position = (u.position ?? "").trim();
  if (position === "") return kind;
  if (u.place === undefined) return unitLabel(language, kind, position, u.positionTranslation);
  return u.place === null ? numbered(/\d+\s?\p{Lu}?$/u.exec(position)?.[0]) : unitLabel(language, kind, u.place, u.placeTranslation);
}

/** Whether a unit is called by a machine's translation (unitCalled). */
export function machineCalled(u: T.UnitName, language: Language): boolean {
  if (u.descriptionShown === false || u.position === null || u.place === null) return false;
  return byMachine(u.place === undefined ? u.positionTranslation : u.placeTranslation, language);
}

/** Today's EXPLANATION: an operator's state word in the answer's language; null where it only repeats the state. */
function EXPLANATION(): Readonly<Record<string, Words | null>> {
  return {
    "available": null,
    "not available": null,
    "under construction": { de: "im Umbau", en: "under construction", ru: `на реконструкции`, bg: `в реконструкция`, uk: `на реконструкції`, ro: `în reconstrucție`, tr: `yapım aşamasında` },
    "under maintenance": { de: "in Wartung", en: "under maintenance", ru: `на обслуживании`, bg: `в профилактика`, uk: `на обслуговуванні`, ro: `în mentenanță`, tr: `bakımda` },
    "not monitored": { de: "wird nicht überwacht", en: "not monitored", ru: `не контролируется`, bg: `не се наблюдава`, uk: `не контролюється`, ro: `nemonitorizat`, tr: `izlenmiyor` },
    "monitoring disrupted": { de: "Überwachung gestört", en: "monitoring disrupted", ru: `контроль нарушен`, bg: `наблюдението е нарушено`, uk: `контроль порушено`, ro: `monitorizare perturbată`, tr: `izleme bozuk` },
    "monitoring not available": { de: "Überwachung nicht verfügbar", en: "monitoring not available", ru: `контроль недоступен`, bg: `наблюдението не е налично`, uk: `контроль недоступний`, ro: `monitorizare indisponibilă`, tr: `izleme kullanılamıyor` },
  };
}

/** Today's explanationIn: a known word translated, else the operator's own words quoted as theirs. */
export function explanationIn(language: Language, raw: string): string | null {
  const key = raw.trim().toLowerCase();
  const explanation = EXPLANATION();
  if (key in explanation) return explanation[key]?.[language] ?? null;
  return pick(language, { de: `Meldung der Bahn: „${raw}“`, en: `DB's report: "${raw}"`, ru: `Сообщение DB: «${raw}»`, bg: `Съобщение на DB: „${raw}“`, uk: `Повідомлення DB: «${raw}»`, ro: `Raportul DB: „${raw}”`, tr: `DB bildirimi: "${raw}"` });
}

/** Our sentences name DB, whose units they were written for; about another operator's they name that operator. */
function ofOperator(text: string, facilities: readonly Facility[], credits: readonly Attribution[]): string {
  const others = otherOperators(facilities, credits);
  if (others.length === 0) return text;
  const all = [...(facilities.some((f) => otherOperators([f], credits).length === 0) ? ["DB"] : []), ...others].join(", ");
  return text.replace("die Bahn", () => all).replace("der Bahn", () => `(${all})`).replace("DB", () => all);
}

const STATE_ORDER: Readonly<Record<string, number>> = { inactive: 0, unknown: 1, active: 2 };

function kindCounts(language: Language, facilities: readonly Facility[]): string {
  const c = COPY()[language];
  const parts = ["elevator", "escalator", "other"].map((k) => [k, facilities.filter((f) => (k === "other" ? f.kind !== "elevator" && f.kind !== "escalator" : f.kind === k)).length] as const)
    .filter(([, n]) => n > 0).map(([k, n]) => c.count(k, n));
  return parts.length <= 1 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")}${c.and}${parts[parts.length - 1]!}`;
}

/** The operator's number of a unit: as the API gives it, else the equipment number its id is made of; undefined for any other id, which is ours and names nothing. */
export const unitNumber = (f: Pick<Facility, "id" | "equipmentNo">): string | undefined => f.equipmentNo ?? /^(?:fasta|equipment):(.+)$/u.exec(f.id)?.[1];

const kindWord = (language: Language, f: Facility): string => {
  const c = COPY()[language];
  return f.kind === "elevator" ? c.elevator : f.kind === "escalator" ? c.escalator : c.other;
};

export function facilityLine(language: Language, f: Facility, withUnit: boolean, credits: readonly Attribution[] = []): string {
  const c = COPY()[language];
  const number = withUnit ? unitNumber(f) : undefined;
  const unit = number === undefined ? "" : ` (${c.unit(number)})`;
  const named = unitCalled(language, kindWord(language, f), f);
  const state = f.state === "active" ? c.active : f.state === "inactive" ? c.inactive : c.unknownState;
  const raw = f.stateExplanation ?? null;
  const said = raw !== null && f.state !== "active" ? explanationIn(language, raw) : null;
  return `${named}${unit}: ${state}${said === null ? "" : ` — ${ofOperator(said, [f], credits)}`}`;
}

/** The units in the text's order: out of service first, then by the operator's words of where they are. */
function outFirst(facilities: readonly Facility[]): Facility[] {
  return [...facilities].sort((a, b) => (STATE_ORDER[a.state] ?? 1) - (STATE_ORDER[b.state] ?? 1) || (a.position ?? "").localeCompare(b.position ?? ""));
}

/** Where a unit is, as data: as the text says it, and of a translation the operator's German beside it; its number alone where its source asks that. */
export function placeData(language: Language, u: T.UnitName): Record<string, unknown> {
  if (u.descriptionShown === false) return { position: null, label: u.label ?? null };
  const { position, positionTranslation: t } = u;
  const said = position === null ? undefined : translated(t, language);
  return { position: said ?? position, ...(said === undefined ? {} : { positionOriginal: position, positionMachineTranslated: byMachine(t, language) }) };
}

/** The units the text lists, as data. */
export function facilitiesData(language: Language, d: StationFacilitiesData, limit: number): Record<string, unknown> {
  const total = d.counts.active + d.counts.inactive + d.counts.unknown;
  const units = outFirst(d.facilities).slice(0, limit);
  return { station: d.station.name, counts: d.counts, more: total > units.length, units: units.map((f) => ({ id: f.id, kind: f.kind, ...placeData(language, f), state: f.state })) };
}

/**
 * The answer's text. `d` is the read the answer is about (filtered when a kind was asked); `others` the unfiltered
 * read when that came back empty, so the sentence can say what DB does list ("nur 6 Fahrtreppen"); `credits` the
 * read's attribution, which names an operator beside DB whose units are listed.
 */
export function facilitiesText(language: Language, d: StationFacilitiesData, kind: string | undefined, limit: number, others: readonly Facility[] = [], credits: readonly Attribution[] = []): string {
  const c = COPY()[language];
  const s = stopName(d.station, language, "station");
  const total = d.counts.active + d.counts.inactive + d.counts.unknown;
  if (total === 0) return kind === undefined ? c.none(s) : c.noneFiltered(s, kind, kindCounts(language, others.filter((f) => f.kind !== kind)));
  const { active, inactive, unknown } = d.counts;
  const known = total - unknown;
  const head = inactive > 0 ? c.someBroken(s, inactive, known, unknown) : unknown > 0 ? c.someActive(s, active, known, unknown) : c.allActive(s, total);
  const platforms = (d.platforms?.stations ?? []).filter(platformAccessSays);
  const day = d.platforms?.releasedOn ?? null;
  const platformsScope = platforms.length === 0 ? "" : PLATFORM_COPY()[language].scope(day === null ? null : dayIn(language, day));
  const operators = otherOperators(d.facilities, credits);
  const summary = [head, unknown > 0 ? ofOperator(c.someUnknown(unknown), d.facilities.filter((f) => f.state !== "active" && f.state !== "inactive"), credits) : "", operators.length === 0 ? c.scope : operatorsLine(language, d.facilities, operators, credits), platformsScope,
    operators.length === 0 ? c.noCityOperator : "", levelsLine(language, d.facilities, d.facilities.length >= total)].filter((x) => x !== "").join(" ");
  const sorted = outFirst(d.facilities);
  // By what is said of them: two units may differ only in what is not (their own number).
  const key = (f: Facility): string => unitCalled(language, kindWord(language, f), f);
  const same = new Map<string, number>();
  for (const f of sorted) same.set(key(f), (same.get(key(f)) ?? 0) + 1);
  const shown = sorted.slice(0, limit);
  const lines = [summary, ...shown.map((f) => facilityLine(language, f, f.nameShared === true || (same.get(key(f)) ?? 0) > 1, credits))];
  if (total > shown.length) lines.push(c.more(total - shown.length));
  lines.push(...machineNote(shown.some((f) => machineCalled(f, language)), language));
  return [lines.join("\n"), ...platforms.map((p) => platformText(language, p, s))].join("\n\n");
}

// ---------------------------------------------------------------------------
// Platforms: today's platform block (DB OpenStation's inventory)
// ---------------------------------------------------------------------------

type PlatformStation = T.PlatformAccess["stations"][number];
type Platform = PlatformStation["list"][number];

/** Today's PLATFORM_COPY. */
function PLATFORM_COPY() {
  return {
  de: {
    head: (station: string, counts: string) => `Bahnsteige in ${station} laut Stationsdaten der Bahn: ${counts}.`,
    countStepFree: (k: T.Limitation, n: number, total: number) =>
      k === "yes" ? `${n} von ${total} stufenfrei` : k === "partial" ? `${n} teilweise stufenfrei` : k === "no" ? `${n} nicht stufenfrei` : `${n} ohne Angabe`,
    station: (facts: string) => `Der Bahnhof insgesamt: ${facts}.`,
    stepFree: { yes: "stufenfrei", partial: "teilweise stufenfrei", no: "nicht stufenfrei", unknown: "stufenfrei: unbekannt" },
    wheelchair: { yes: "rollstuhlgerecht", partial: "eingeschränkt rollstuhlgerecht", no: "nicht rollstuhlgerecht", unknown: "rollstuhlgerecht: unbekannt" },
    tactileGuidance: { yes: "Blindenleitsystem", partial: "Blindenleitsystem teilweise", no: "kein Blindenleitsystem", unknown: "Blindenleitsystem: unbekannt" },
    levelBoarding: { yes: "stufenloser Einstieg in den Zug", partial: "stufenloser Einstieg teilweise", no: "kein stufenloser Einstieg in den Zug", unknown: "stufenloser Einstieg in den Zug: unbekannt" },
    height: (min: number, max: number) => (min === max ? `Bahnsteighöhe ${min} cm` : `Bahnsteighöhe ${min}–${max} cm`),
    noFacts: "Barrierefreiheit: keine Angabe der Bahn",
    tracks: (codes: readonly string[]) => `Gleis ${codes.map((x) => x.replace(/^Gleis\s+/iu, "")).join(", ")}`,
    platform: "Bahnsteig",
    more: (n: number) => `… und ${n} weitere Bahnsteige.`,
    scope: (stand: string | null) => `Die Angaben zu den Bahnsteigen stammen aus den Stationsdaten der Bahn${stand === null ? "" : `, Stand ${stand}`}.`,
  },
  en: {
    head: (station: string, counts: string) => `Platforms at ${station} per DB's station data: ${counts}.`,
    countStepFree: (k: T.Limitation, n: number, total: number) =>
      k === "yes" ? `${n} of ${total} step-free` : k === "partial" ? `${n} partly step-free` : k === "no" ? `${n} not step-free` : `${n} not stated`,
    station: (facts: string) => `The station as a whole: ${facts}.`,
    stepFree: { yes: "step-free", partial: "partly step-free", no: "not step-free", unknown: "step-free: unknown" },
    wheelchair: { yes: "wheelchair accessible", partial: "partly wheelchair accessible", no: "not wheelchair accessible", unknown: "wheelchair access: unknown" },
    tactileGuidance: { yes: "tactile guidance", partial: "tactile guidance in part", no: "no tactile guidance", unknown: "tactile guidance: unknown" },
    levelBoarding: { yes: "level boarding into the train", partial: "level boarding in part", no: "no level boarding into the train", unknown: "level boarding into the train: unknown" },
    height: (min: number, max: number) => (min === max ? `platform height ${min} cm` : `platform height ${min}–${max} cm`),
    noFacts: "accessibility: not stated by DB",
    tracks: (codes: readonly string[]) => `${codes.length === 1 ? "Platform" : "Platforms"} ${codes.map((x) => x.replace(/^Gleis\s+/iu, "")).join(", ")}`,
    platform: "Platform",
    more: (n: number) => `… and ${n} more platforms.`,
    scope: (stand: string | null) => `The platform details are from DB's station data${stand === null ? "" : `, as of ${stand}`}.`,
  }, ru: { head: (station: string, counts: string) => `Платформы в ${station} по данным станций DB: ${counts}.`, countStepFree: (k: T.Limitation, n: number, total: number) => k === "yes" ? `${n} из ${total} без ступеней` : k === "partial" ? `${n} частично без ступеней` : k === "no" ? `${n} со ступенями` : `${n} без данных`, station: (facts: string) => `Вокзал в целом: ${facts}.`, stepFree: { yes: "без ступеней", partial: "частично без ступеней", no: "со ступенями", unknown: "без ступеней: неизвестно" }, wheelchair: { yes: "доступно для инвалидных колясок", partial: "ограниченно доступно для инвалидных колясок", no: "недоступно для инвалидных колясок", unknown: "доступ для инвалидных колясок: неизвестно" }, tactileGuidance: { yes: "тактильная разметка", partial: "тактильная разметка частично", no: "нет тактильной разметки", unknown: "тактильная разметка: неизвестно" }, levelBoarding: { yes: "посадка в поезд без ступеней", partial: "посадка без ступеней частично", no: "посадка в поезд не без ступеней", unknown: "посадка в поезд без ступеней: неизвестно" }, height: (min: number, max: number) => (min === max ? `высота платформы ${min} см` : `высота платформы ${min}–${max} см`), noFacts: "доступность: DB данных не даёт", tracks: (codes: readonly string[]) => `Путь ${codes.map((x) => x.replace(/^Gleis\s+/iu, "")).join(", ")}`, platform: "Платформа", more: (n: number) => `… и ещё ${n} платформ.`, scope: (stand: string | null) => `Сведения о платформах — из данных станций DB${stand === null ? "" : `, по состоянию на ${stand}`}.`, }, bg: { head: (station: string, counts: string) => `Перони в ${station} според данните за гарите на DB: ${counts}.`, countStepFree: (k: T.Limitation, n: number, total: number) => k === "yes" ? `${n} от ${total} без стъпала` : k === "partial" ? `${n} частично без стъпала` : k === "no" ? `${n} със стъпала` : `${n} без данни`, station: (facts: string) => `Гарата като цяло: ${facts}.`, stepFree: { yes: "без стъпала", partial: "частично без стъпала", no: "със стъпала", unknown: "без стъпала: неизвестно" }, wheelchair: { yes: "достъпно за инвалидни колички", partial: "ограничено достъпно за инвалидни колички", no: "недостъпно за инвалидни колички", unknown: "достъп за инвалидни колички: неизвестно" }, tactileGuidance: { yes: "тактилна маркировка", partial: "тактилна маркировка частично", no: "няма тактилна маркировка", unknown: "тактилна маркировка: неизвестно" }, levelBoarding: { yes: "качване във влака без стъпала", partial: "качване без стъпала частично", no: "качването във влака не е без стъпала", unknown: "качване във влака без стъпала: неизвестно" }, height: (min: number, max: number) => (min === max ? `височина на перона ${min} см` : `височина на перона ${min}–${max} см`), noFacts: "достъпност: DB не посочва данни", tracks: (codes: readonly string[]) => `Коловоз ${codes.map((x) => x.replace(/^Gleis\s+/iu, "")).join(", ")}`, platform: "Перон", more: (n: number) => `… и още ${n} перона.`, scope: (stand: string | null) => `Данните за пероните са от данните за гарите на DB${stand === null ? "" : `, към ${stand}`}.`, }, uk: { head: (station: string, counts: string) => `Платформи в ${station} за даними станцій DB: ${counts}.`, countStepFree: (k: T.Limitation, n: number, total: number) => k === "yes" ? `${n} з ${total} без сходинок` : k === "partial" ? `${n} частково без сходинок` : k === "no" ? `${n} зі сходинками` : `${n} без даних`, station: (facts: string) => `Вокзал загалом: ${facts}.`, stepFree: { yes: "без сходинок", partial: "частково без сходинок", no: "зі сходинками", unknown: "без сходинок: невідомо" }, wheelchair: { yes: "доступно для інвалідних візків", partial: "обмежено доступно для інвалідних візків", no: "недоступно для інвалідних візків", unknown: "доступ для інвалідних візків: невідомо" }, tactileGuidance: { yes: "тактильна розмітка", partial: "тактильна розмітка частково", no: "немає тактильної розмітки", unknown: "тактильна розмітка: невідомо" }, levelBoarding: { yes: "посадка в потяг без сходинок", partial: "посадка без сходинок частково", no: "посадка в потяг не без сходинок", unknown: "посадка в потяг без сходинок: невідомо" }, height: (min: number, max: number) => (min === max ? `висота платформи ${min} см` : `висота платформи ${min}–${max} см`), noFacts: "доступність: DB даних не надає", tracks: (codes: readonly string[]) => `Колія ${codes.map((x) => x.replace(/^Gleis\s+/iu, "")).join(", ")}`, platform: "Платформа", more: (n: number) => `… і ще ${n} платформ.`, scope: (stand: string | null) => `Відомості про платформи — з даних станцій DB${stand === null ? "" : `, станом на ${stand}`}.`, }, ro: { head: (station: string, counts: string) => `Peroane în ${station} conform datelor de stație DB: ${counts}.`, countStepFree: (k: T.Limitation, n: number, total: number) => k === "yes" ? `${n} din ${total} fără trepte` : k === "partial" ? `${n} parțial fără trepte` : k === "no" ? `${n} cu trepte` : `${n} fără informații`, station: (facts: string) => `Gara în ansamblu: ${facts}.`, stepFree: { yes: "fără trepte", partial: "parțial fără trepte", no: "cu trepte", unknown: "fără trepte: necunoscut" }, wheelchair: { yes: "accesibil cu scaunul cu rotile", partial: "parțial accesibil cu scaunul cu rotile", no: "inaccesibil cu scaunul cu rotile", unknown: "acces cu scaunul cu rotile: necunoscut" }, tactileGuidance: { yes: "ghidaj tactil", partial: "ghidaj tactil parțial", no: "fără ghidaj tactil", unknown: "ghidaj tactil: necunoscut" }, levelBoarding: { yes: "urcare în tren la nivel", partial: "urcare la nivel parțial", no: "fără urcare în tren la nivel", unknown: "urcare în tren la nivel: necunoscut" }, height: (min: number, max: number) => (min === max ? `înălțimea peronului ${min} cm` : `înălțimea peronului ${min}–${max} cm`), noFacts: "accesibilitate: nespecificată de DB", tracks: (codes: readonly string[]) => `${codes.length === 1 ? "Linia" : "Liniile"} ${codes.map((x) => x.replace(/^Gleis\s+/iu, "")).join(", ")}`, platform: "Peron", more: (n: number) => `… și încă ${n} peroane.`, scope: (stand: string | null) => `Detaliile peroanelor provin din datele de stație DB${stand === null ? "" : `, situația la ${stand}`}.`, }, tr: { head: (station: string, counts: string) => `DB istasyon verilerine göre ${station} peronları: ${counts}.`, countStepFree: (k: T.Limitation, n: number, total: number) => k === "yes" ? `${total} peronun ${n} tanesi basamaksız` : k === "partial" ? `${n} tanesi kısmen basamaksız` : k === "no" ? `${n} tanesi basamaklı` : `${n} tanesi için bilgi yok`, station: (facts: string) => `İstasyonun geneli: ${facts}.`, stepFree: { yes: "basamaksız", partial: "kısmen basamaksız", no: "basamaklı", unknown: "basamaksız: bilinmiyor" }, wheelchair: { yes: "tekerlekli sandalyeye uygun", partial: "tekerlekli sandalyeye kısmen uygun", no: "tekerlekli sandalyeye uygun değil", unknown: "tekerlekli sandalye erişimi: bilinmiyor" }, tactileGuidance: { yes: "hissedilebilir yönlendirme", partial: "kısmen hissedilebilir yönlendirme", no: "hissedilebilir yönlendirme yok", unknown: "hissedilebilir yönlendirme: bilinmiyor" }, levelBoarding: { yes: "trene basamaksız biniş", partial: "kısmen basamaksız biniş", no: "trene basamaksız biniş yok", unknown: "trene basamaksız biniş: bilinmiyor" }, height: (min: number, max: number) => (min === max ? `peron yüksekliği ${min} cm` : `peron yüksekliği ${min}–${max} cm`), noFacts: "erişilebilirlik: DB bilgi vermiyor", tracks: (codes: readonly string[]) => `Peron ${codes.map((x) => x.replace(/^Gleis\s+/iu, "")).join(", ")}`, platform: "Peron", more: (n: number) => `… ve ${n} peron daha.`, scope: (stand: string | null) => `Peron bilgileri DB istasyon verilerindendir${stand === null ? "" : `, veri zamanı ${stand}`}.`, },
} as const;
}

/** Today's PLATFORMS_MAX. */
export const PLATFORMS_MAX = 24;

/** A Berlin calendar day (YYYY-MM-DD) as today's berlinDateIn says it. */
const dayIn = (language: Language, day: string): string => (pick(language, { de: day.split("-").reverse().join("."), en: day, ru: localDay(`${day}T12:00:00Z`, language, true), bg: localDay(`${day}T12:00:00Z`, language, true), uk: localDay(`${day}T12:00:00Z`, language, true), ro: localDay(`${day}T12:00:00Z`, language, true), tr: localDay(`${day}T12:00:00Z`, language, true) }));

/** Today's platformAccessSays: the inventory states something there. */
export const platformAccessSays = (s: PlatformStation): boolean => s.station !== null || s.list.some((p) => p.stated || p.heightCm !== null);

/** A stated answer in words; one not known here as unknown. */
const said = (words: Readonly<Record<T.Limitation, string>>, answer: string): string => wordOf(words, answer) ?? words.unknown;

/** Today's platformLine: "Platforms 1, 2: step-free · wheelchair accessible · platform height 96 cm · …". */
export function platformLine(language: Language, p: Platform): string {
  const c = PLATFORM_COPY()[language];
  const named = ownName(p) === null ? null : facilityNameIn(language, p.name!);
  const name = named !== null && language !== "de" && p.tracks.length > 0 && /^platforms? [\d\s/a-z,]*$/iu.test(named) ? null : named;
  const label = p.tracks.length > 0 ? `${c.tracks(p.tracks)}${name === null ? "" : ` (${name})`}` : (name ?? c.platform);
  const height = p.heightCm === null ? null : c.height(p.heightCm.min, p.heightCm.max);
  const facts = p.stated ? [said(c.stepFree, p.stepFree), said(c.wheelchair, p.wheelchair), height, said(c.tactileGuidance, p.tactileGuidance), said(c.levelBoarding, p.levelBoarding)] : [height, c.noFacts];
  return `${label}: ${facts.filter((x): x is string => x !== null).join(" · ")}`;
}

/** Today's platformText: the head with the step-free counts and the station's own facts, one line per platform. */
export function platformText(language: Language, s: PlatformStation, fallbackName: string): string {
  const c = PLATFORM_COPY()[language];
  const order: readonly T.Limitation[] = ["yes", "partial", "no", "unknown"];
  const counts = order.filter((k) => s.stepFreeCounts[k] > 0).map((k) => c.countStepFree(k, s.stepFreeCounts[k], s.total)).join(", ");
  const head = c.head(ownName(s) ?? fallbackName, counts === "" ? c.noFacts : counts);
  const station = s.station === null ? null : c.station(`${said(c.stepFree, s.station.stepFree)}, ${said(c.wheelchair, s.station.wheelchair)}`);
  const shown = s.list.slice(0, PLATFORMS_MAX);
  const lines = [[head, station].filter((x): x is string => x !== null).join(" "), ...shown.map((p) => platformLine(language, p))];
  if (s.total > shown.length) lines.push(c.more(s.total - shown.length));
  return lines.join("\n");
}
