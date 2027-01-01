/**
 * Turning an API envelope into an MCP tool result: the body text, the credit footer built from the
 * contract's `meta.attribution`, and `_meta` carrying the attribution, licences, `asOf`, and the
 * `purposeNote` / `conditionNote` the API states in `meta.notes`. The notes are shown verbatim: they
 * are legal conditions of the data, not captions.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Attribution, DataMeta } from "./api/client.js";
import { ApiError, problemCode, refusals, refusesValue } from "./api/client.js";
import { registerIdOf } from "./sources.js";
import type { ToolErrorCode, ToolErrorReason } from "./usage-names.js";
import { dateFormat, numberFormat, pluralRules, relativeTime } from "./formatters.js";

/**
 * The seven languages an answer is given in: German, English, and the five more the site first spoke with them
 * (Russian, Bulgarian, Ukrainian, Romanian, Turkish). German is the fallback when the language is not given.
 */
export const LANGUAGES = ["de", "en", "ru", "bg", "uk", "ro", "tr"] as const;
export type Language = (typeof LANGUAGES)[number];

/** One text in every language: a language left out is a compile error. */
export type Words<T = string> = { readonly [L in Language]: T };

/** The text of `words` in `language`. */
export const pick = <T>(language: Language, words: Words<T>): T => words[language];

export const languageOf = (v: unknown): Language => ((LANGUAGES as readonly unknown[]).includes(v) ? (v as Language) : "de");

/**
 * The language the API's own texts are asked in (its `lang`: source notes, rules texts, notices, the legal notes),
 * which it holds in German and English only. English as asked; every other language reads them in German, the
 * original they are written and licensed in, and shows them verbatim, never translated by this server. The publishers'
 * messages are asked in the answer's own language where the API has them in it (MESSAGE_READS in api/client.ts).
 */
export const apiLanguageOf = (language: Language): "de" | "en" => (language === "en" ? "en" : "de");

/** The Intl locale of a language: its date, time and number format. */
export const localeOf = (language: Language): string =>
  pick(language, { de: "de-DE", en: "en-GB", ru: "ru-RU", bg: "bg-BG", uk: "uk-UA", ro: "ro-RO", tr: "tr-TR" });

/** The decimal mark of a language, as Intl writes it: "." in English, "," in the six others. */
export const decimalMark = (language: Language): string =>
  numberFormat(localeOf(language)).formatToParts(1.5).find((p) => p.type === "decimal")?.value ?? ".";

/** A whole number with the language's digit grouping (Intl): 12.345, 12,345, 12 345. */
export const groupedCount = (n: number, language: Language): string => numberFormat(localeOf(language), { maximumFractionDigits: 0 }).format(Math.trunc(n));

/** A Berlin calendar day in a language's own numeric form (Intl), with the year or without: "18.09.2026", "18.09", "18/09". */
export function localDay(iso: string, language: Language, withYear: boolean): string {
  return dateFormat(localeOf(language), { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", ...(withYear ? { year: "numeric" } : {}) }).format(new Date(iso));
}

const BERLIN = "Europe/Berlin";

function wallClock(d: Date): string {
  return dateFormat("de-DE", { timeZone: BERLIN, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}

/**
 * In the night the clocks go back an hour of the clock comes twice, and "02:30 to 02:30" says neither which nor that an
 * hour lies between: such a time names its offset, " (UTC+2)" the first time and " (UTC+1)" the second. "" for every other.
 */
export function whichOfTwo(d: Date): string {
  const hour = 3_600_000, said = wallClock(d);
  if (wallClock(new Date(d.getTime() + hour)) === said) return " (UTC+2)";
  return wallClock(new Date(d.getTime() - hour)) === said ? " (UTC+1)" : "";
}

/** `HH:MM` in Europe/Berlin; in the hour that comes twice with its offset (whichOfTwo). */
export function berlinTime(iso: string | null | undefined): string {
  if (iso === null || iso === undefined) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  return `${wallClock(d)}${whichOfTwo(d)}`;
}

/** `DD.MM.YYYY, HH:MM` in Europe/Berlin. */
export function berlinDateTime(iso: string | null | undefined, language: Language): string {
  if (iso === null || iso === undefined) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  return `${dateFormat(localeOf(language), { timeZone: BERLIN, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(d)}${whichOfTwo(d)}`;
}

/** `YYYY-MM-DD`, the calendar day in Europe/Berlin. */
export const berlinDay = (d: Date): string => dateFormat("en-CA", { timeZone: BERLIN, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/**
 * When the data stood, as today's server says it (presentation/format.ts): "08:05" on the same Berlin
 * day as `now`, else "18.09. 08:05" in German and "2026-09-18 08:05" in English; another year than `now`'s is written.
 */
export function standTime(iso: string, language: Language, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  if (berlinDay(d) === berlinDay(now)) return berlinTime(iso);
  return datedTime(iso, language, now);
}

/** Always with the day (today's berlinDatedTime), and with its year where that is not `now`'s: "18.09. 08:05", "18.09.2025 08:05"; English always "2026-09-18 08:05". */
export function datedTime(iso: string, language: Language, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  const time = berlinTime(iso);
  const day = berlinDay(d);
  const year = day.slice(0, 4);
  const other = year !== berlinDay(now).slice(0, 4);
  if (language === "de") return `${day.slice(8, 10)}.${day.slice(5, 7)}.${other ? year : ""} ${time}`;
  return language === "en" ? `${day} ${time}` : `${localDay(iso, language, other)} ${time}`;
}

/** The words around a time of our own check: "refreshed", what stands before a calendar date, and "just now". */
function refreshedWords(language: Language): { head: string; date: string; now: string } {
  return pick(language, {
    de: { head: "aktualisiert", date: "am ", now: "gerade eben" },
    en: { head: "refreshed", date: "on ", now: "just now" },
    ru: { head: "обновлено", date: "", now: "только что" },
    bg: { head: "обновено", date: "на ", now: "току-що" },
    uk: { head: "оновлено", date: "", now: "щойно" },
    ro: { head: "actualizat", date: "pe ", now: "chiar acum" },
    tr: { head: "güncelleme:", date: "", now: "az önce" },
  });
}

/**
 * When we last checked a value: "refreshed 12 minutes ago (13:21)" under an hour, then "refreshed today at 09:15",
 * "refreshed yesterday at 18:40", "refreshed on 19 November at 11:23" (with the year where it is not this one), by
 * Berlin's calendar. The clock time stands beside the relative one because a chat is read later. A time in the
 * future (clocks apart) is "just now"; "" for no time. Only for the time of OUR check, never a publisher's own time.
 * Plural forms, "yesterday" and the word before the time of day are Intl's.
 */
export function refreshedText(iso: string | null | undefined, language: Language, now: Date = new Date()): string {
  const read = iso === null || iso === undefined ? NaN : Date.parse(iso);
  if (Number.isNaN(read)) return "";
  const at = new Date(Math.min(read, now.getTime()));
  const w = refreshedWords(language);
  const locale = localeOf(language);
  const seconds = Math.floor((now.getTime() - at.getTime()) / 1000);
  if (seconds < 3600) {
    const ago = relativeTime(locale);
    const words = seconds < 1 ? w.now : seconds < 60 ? ago.format(-seconds, "second") : ago.format(-Math.floor(seconds / 60), "minute");
    return `${w.head} ${words} (${berlinTime(at.toISOString())})`;
  }
  const day = berlinDay(at);
  const today = berlinDay(now);
  const daysAgo = (Date.parse(day) - Date.parse(today)) / 86_400_000;
  const parts = dateFormat(locale, {
    timeZone: BERLIN, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    ...(daysAgo >= -1 || day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
  }).formatToParts(at).map((p) => ({ ...p, value: p.value.replace(/[\u00a0\u202f]/gu, " ") })); // which space stands before "г." differs from one Node to the next
  const hour = parts.findIndex((p) => p.type === "hour");
  // Ukrainian "at" before eleven is "об"; Intl writes "о" before every hour.
  if (language === "uk" && parts[hour]!.value === "11") parts[hour - 1]!.value = parts[hour - 1]!.value.replace(/о $/u, "об ");
  if (daysAgo < -1) return `${w.head} ${w.date}${parts.map((p) => p.value).join("")}${whichOfTwo(at)}`;
  // " at 09:15" as the language joins a date and a time.
  const time = parts.slice(hour - 1).map((p) => p.value).join("");
  return `${w.head} ${relativeTime(locale, { numeric: "auto" }).format(daysAgo, "day")}${time}${whichOfTwo(at)}`;
}

/**
 * The stamp of an answer whose source is asked on a schedule (today's checkedAsOfLabel): "As of <the last check>",
 * and ", unchanged since <t>" when the data shown last changed a minute or more before that check. Undefined
 * while the API does not say when the family was last checked.
 */
export function checkedStamp(meta: DataMeta, families: ReadonlySet<string>, changedAt: string | null, language: Language, now: Date = new Date()): { asOf: string; asOfLabel: string } | undefined {
  const checked = meta.freshness?.find((f) => families.has(f.family))?.lastCheckedAt;
  if (checked === null || checked === undefined) return undefined;
  const head = `${AS_OF_LABEL[language]} ${standTime(checked, language, now)}`;
  if (changedAt === null || new Date(checked).getTime() - new Date(changedAt).getTime() < 60_000) return { asOf: checked, asOfLabel: head };
  return { asOf: checked, asOfLabel: `${head}, ${pick(language, { de: "unverändert seit", en: "unchanged since", ru: "без изменений с", bg: "без промяна от", uk: "без змін з", ro: "neschimbat din", tr: "son değişiklik" })} ${standTime(changedAt, language, now)}` };
}

/** The provider's text, one line, cut at a word near `max` characters. */
export const excerpt = (t: string, max = 160): string => {
  const one = t.replace(/\s+/gu, " ").trim();
  if (one.length <= max) return one;
  const cut = one.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20))}…`;
};

export type PostalAddress = { readonly street: string | null; readonly number: string | null; readonly postcode: string | null; readonly place: string | null };

/** An address on one line, "Bahnhofstraße 5, 10117 Berlin"; a house number "0" is a mapper's placeholder. Null for none. */
export function addressLine(a: PostalAddress | null | undefined): string | null {
  if (a === null || a === undefined) return null;
  const line = (...parts: (string | null)[]): string => parts.map((x) => x?.trim() ?? "").filter((x) => x !== "").join(" ");
  const number = a.number?.trim() === "0" ? null : a.number;
  // A number without a street is an address where the place itself is numbered (a Hallig, a hamlet), so only beside a town.
  const street = line(a.street) === "" && line(a.place) === "" ? "" : line(a.street, number);
  const out = [street, line(a.postcode, a.place)].filter((x) => x !== "").join(", ");
  return out === "" ? null : out;
}

/** Same Berlin calendar day (today's sameBerlinDay). */
export const sameBerlinDay = (a: Date, b: Date): boolean => berlinDay(a) === berlinDay(b);

/** A row that opens with a label supplies its own (the DWD's prescribed "Quelle: Deutscher Wetterdienst"). */
const OWN_LABELS = ["Quelle: ", "Source: "];
/** The DWD's changed-data lead: its row goes last, and alone it carries no "Quelle:". */
const CHANGED_DATA_LEAD = "Datenbasis: ";

/**
 * The credit line, in today's server's one shape (creditFooter, #906): "Quelle: <rows> · Stand <time>".
 * A row that opens with a label goes first and is the line's label; a changed-data row goes last;
 * no rows, no "Quelle:" — the Stand alone.
 */
export function creditFooter(language: Language, rows: readonly string[], stand: string): string {
  if (rows.length === 0) return stand;
  const labelled = (r: string): boolean => OWN_LABELS.some((l) => r.startsWith(l));
  const own = rows.filter(labelled);
  const basis = rows.filter((r) => !labelled(r) && r.startsWith(CHANGED_DATA_LEAD));
  const rest = rows.filter((r) => !labelled(r) && !r.startsWith(CHANGED_DATA_LEAD));
  const lead = own.length > 0 || rest.length === 0 ? "" : `${SOURCE_LABEL[language]}: `;
  // An answer whose data carries no time of its own says none (stand ""), never the time it was read.
  return `${lead}${[...own, ...rest, ...basis].join(" · ")}${stand === "" ? "" : ` · ${stand}`}`;
}

/** "Stand 23.11.2026" / "As of 2026-11-23": the Berlin day of a reference data set's time, never its clock time. */
export function asOfDayLabel(iso: string, language: Language): string {
  const day = berlinDay(new Date(iso));
  if (language === "de") return `${AS_OF_LABEL.de} ${day.slice(8, 10)}.${day.slice(5, 7)}.${day.slice(0, 4)}`;
  return language === "en" ? `${AS_OF_LABEL.en} ${day}` : `${AS_OF_LABEL[language]} ${localDay(iso, language, true)}`;
}

/** Romanian puts "de" between a number from 20 on and its noun ("43 de șantiere", but "19", "101 șantiere"). */
export function roDe(n: number): string {
  return pluralRules("ro").select(n) === "other" ? "de " : "";
}

export const km = (m: number | null | undefined, language: Language): string =>
  m === null || m === undefined ? "" : m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace(".", decimalMark(language))} km`;

export const eur = (v: number, language: Language): string => `${v.toFixed(3).replace(".", decimalMark(language))} €`;

/**
 * The credits of the place search a tool call resolved its place through: today's server credits the
 * gazetteer row it read the place from ("Ortsdaten: © GeoNames …") after the answer's own sources. One
 * store per tool call, filled by `position()` and read by `toolResult`, so no handler can forget it.
 * Credit only: the place's read never moves the answer's data time.
 */
const placeCredits = new AsyncLocalStorage<Attribution[]>();
export const withPlaceCredits = <R>(fn: () => Promise<R>): Promise<R> => placeCredits.run([], fn);
/** The same for a lookup whose place may not be said: its credits, to be given on (creditPlace) only when it is. */
export async function placeCreditsOf<R>(fn: () => Promise<R>): Promise<{ result: R; credits: readonly Attribution[] }> {
  const credits: Attribution[] = [];
  return { result: await placeCredits.run(credits, fn), credits };
}
export function creditPlace(list: readonly Attribution[] | undefined): void {
  placeCredits.getStore()?.push(...(list ?? []));
}

export type ToolMeta = {
  attribution: string;
  license: string;
  licenses: Record<string, string>;
  /** Absent when the data carries no time of its own (toolResult's asOf null), never the time it was read. */
  asOf?: string;
  asOfLocal?: string;
  sources: string[];
  /**
   * The same sources by the ViaFrei source register's ids (SOURCES.md's first column), where they differ from
   * the API's family ids: `dwd` for the DWD's warnings, `dwd_road` for its road forecast, `toll_collect_sid` for
   * the Toll Collect SID's occupancy. A consumer that applies a licence rule by register id (viafrei.de's
   * example cards) reads these.
   */
  registerSources: string[];
  purposeNote?: string;
  conditionNote?: string;
  shareAlike?: true;
  nextCursor?: string;
};

/** The most characters an answer's own words carry; the notes and the credits stand after them and never shorten them. */
export const TOOL_RESULT_CHARS = 8_000;

const SOURCE_LABEL: Words = { de: "Quelle", en: "Source", ru: "Источник", bg: "Източник", uk: "Джерело", ro: "Sursa", tr: "Kaynak" };
const AS_OF_LABEL: Words = { de: "Stand", en: "As of", ru: "По состоянию на", bg: "Към", uk: "Станом на", ro: "Situația la", tr: "Veri zamanı" };

/**
 * One credit row as today's server prints it (creditWithLinks): the line, then "(<terms url>; Lizenz:
 * <licence>, <licence url>)". A part the line already carries is left out (a prescribed string that spells
 * its own address), and so is a part the API does not give; no part left, no bracket.
 */
export function creditWithLinks(a: Attribution): string {
  const { terms, licence } = creditLinks(a);
  const links = [...(terms === undefined ? [] : [terms]), ...(licence === undefined ? [] : [`Lizenz: ${licence.name}, ${licence.url}`])];
  return links.length === 0 ? a.text : `${a.text} (${links.join("; ")})`;
}

/** The addresses a credit row still needs beside its line: the publisher's terms page, and the licence with its text's. */
function creditLinks(a: Attribution): { terms?: string; licence?: { name: string; url: string } } {
  const line = a.text;
  // A licence with no text of its own (the API points it at the publisher's terms page, as the Autobahn GmbH's
  // open data) gets no reference: today's register links no licence text for it.
  const ownText = a.licenceUrl !== a.termsUrl;
  return {
    ...(typeof a.termsUrl === "string" && a.termsUrl !== "" && !line.includes(a.termsUrl) ? { terms: a.termsUrl } : {}),
    ...(ownText && a.licence !== undefined && typeof a.licenceUrl === "string" && !line.includes(shortUrl(a.licenceUrl)) ? { licence: { name: a.licence, url: a.licenceUrl } } : {}),
  };
}

/**
 * The credit rows of an answer that asked many sources, no word lost (a town with nothing listed credits some 37
 * sources, 9,000 characters): the rows of one publisher under one licence are one row, their data sets named before
 * it ("Parkleitsystem Freiburg; P+R-Belegung Freiburg — Datengrundlage: Stadt Freiburg, …"), and each licence's
 * address is said once, after the rows. A row whose own line does not name its licence keeps the name beside it.
 * Addresses are whole ones: a licence may ask for its URI (ODbL § 4.3a). Each source's full row stays in
 * `_meta.attribution`.
 */
export function compactCredits(attributions: readonly Attribution[]): { rows: string[]; licences: string } {
  const licences = new Set<string>();
  const groups = new Map<string, { names: Set<string>; links: Set<string> }>();
  for (const a of attributions) {
    const own = [...OWN_LABELS, CHANGED_DATA_LEAD].some((l) => a.text.startsWith(l));
    // What the row names (its data set), and the rest the rows of one publisher share, the separator with it.
    const named = own ? null : /^(?<name>.+?)(?<rest>(?: — [^:]*)?: .*)$/su.exec(a.text);
    const name = named?.groups?.["name"] ?? "", rest = named?.groups?.["rest"] ?? a.text;
    const g = groups.get(rest) ?? { names: new Set<string>(), links: new Set<string>() };
    groups.set(rest, g);
    g.names.add(name);
    const { terms, licence } = creditLinks(a);
    if (terms !== undefined) g.links.add(terms);
    if (licence !== undefined) {
      licences.add(`${licence.name}, ${licence.url}`);
      if (!namesLicence(a.text, licence.name)) g.links.add(`Lizenz: ${licence.name}`);
    }
  }
  const rows = [...groups].map(([rest, g]) => `${[...g.names].join("; ")}${rest}${g.links.size === 0 ? "" : ` (${[...g.links].join("; ")})`}`);
  return { rows, licences: licences.size === 0 ? "" : `Lizenz: ${[...licences].join("; ")}` };
}

/** An address without its scheme: only to find it in a line that spells it so, never printed. */
function shortUrl(url: string): string { return url.replace(/^https?:\/\//u, "").replace(/\/$/u, ""); }

/** Whether a credit line names its licence itself: by the name the API gives, or in the words its publishers use. */
function namesLicence(line: string, licence: string): boolean {
  const words: Readonly<Record<string, string>> = {
    "dl-de/zero-2-0": "Zero – Version 2.0", "dl-de/by-2-0": "Namensnennung – Version 2.0", "ODbL 1.0": "Open Database License",
    LICENSE_FREE_USE_OPEN_DATA: "freie Nutzung", LICENSE_RESTRICTED_USE_FREE_OF_CHARGE: "eingeschränkte Nutzung",
  };
  return line.includes(licence) || (words[licence] !== undefined && line.includes(words[licence]));
}

function uniqueAttributions(list: readonly Attribution[]): Attribution[] {
  const seen = new Set<string>();
  return list.filter((a) => (seen.has(a.family) ? false : (seen.add(a.family), true)));
}

/**
 * The notes of the reads an answer is made of, each once. Reads asked in two languages give one family's note in both
 * (the reads of MESSAGE_READS are English where the others are German): the family keeps the language that gives more of
 * its notes, of as many the German original. A note of no family, or of one that keeps its language, always stays.
 */
export function notesOnce(metas: readonly DataMeta[], kind: "condition" | "purpose"): string[] {
  const given = new Map<string, Map<string, Set<string>>>();
  for (const m of metas) {
    for (const [family, notes] of Object.entries(m.notesByFamily ?? {})) {
      const by = given.get(family) ?? new Map<string, Set<string>>();
      given.set(family, by.set(m.language, new Set([...(by.get(m.language) ?? []), ...notes[kind]])));
    }
  }
  const keeps = (family: string): string | undefined =>
    [...given.get(family)!].sort(([a, x], [b, y]) => y.size - x.size || Number(b === "de") - Number(a === "de"))[0]?.[0];
  const said = (m: DataMeta, note: string): boolean => {
    const owners = Object.entries(m.notesByFamily ?? {}).filter(([, notes]) => notes[kind].includes(note)).map(([family]) => family);
    return owners.length === 0 || owners.some((family) => keeps(family) === m.language);
  };
  return [...new Set(metas.flatMap((m) => (m.notes?.[kind] ?? []).filter((note) => said(m, note))))];
}

/**
 * Builds the result: body, footer, `_meta`. Several envelopes' metas may be merged (one answer from several
 * reads). When the handler gives `structured`, `structuredContent` carries those fields plus the same asOf,
 * attribution, licence and notes, as the server before the move sent them.
 */
export function toolResult(body: string, metas: readonly DataMeta[], language: Language, extra: {
  conditionNote?: string; nextCursor?: string | null; structured?: Record<string, unknown>;
  /** Register ids the answer's data carries beyond its credits' families (the SID's occupancy, given after consent). */
  registerSources?: readonly string[];
  /** The data time when it is not the reads' (the driving rules: the review date); null when the data has none, so no as-of is said or sent. */
  asOf?: string | null;
  /** The Stand when it is not a clock time (the driving rules: "Stand 19.09.2026"). */
  asOfLabel?: string;
  /** A sentence AFTER the credit line, the last thing read aloud (the rules' disclaimer). */
  note?: string;
  /** What the share-alike sentence is about, when it is not "these figures" (a board's realtime figures). */
  shareAlikeSubject?: string;
} = {}): CallToolResult {
  const attributions = uniqueAttributions([...metas.flatMap((m) => m.attribution ?? []), ...(placeCredits.getStore() ?? [])]);
  const purpose = notesOnce(metas, "purpose");
  const condition = [...new Set([...notesOnce(metas, "condition"), ...(extra.conditionNote ? [extra.conditionNote] : [])])];
  const asOfs = metas.map((m) => m.asOf).filter((x): x is string => typeof x === "string").sort();
  const undated = extra.asOf === null;
  // An envelope said by its credits alone (NO_META) has no time and dates nothing.
  const asOf = extra.asOf ?? asOfs[0] ?? metas.find((m) => m.generatedAt !== "")?.generatedAt ?? new Date().toISOString();
  // One database published as several feeds credits each with the same line: said once.
  const credits = [...new Set(attributions.map(creditWithLinks))];
  const attributionText = credits.join(" · ");
  const shareAlike = shareAlikeNote(attributions, language, extra.shareAlikeSubject);
  const stand = extra.asOfLabel ?? (undated ? "" : `${AS_OF_LABEL[language]} ${standTime(asOf, language)}`);
  const after = (shareAlike === undefined ? "" : `\n${shareAlike}`) + (extra.note === undefined ? "" : `\n${extra.note}`);
  const lines = [...purpose, ...condition];
  const full = [...lines, body, "", `${creditFooter(language, credits, stand)}${after}`].join("\n");
  const text = full.length <= TOOL_RESULT_CHARS ? full : longText(body, lines, language, compactCredits(attributions), stand, after);
  const licenses: Record<string, string> = {};
  for (const a of attributions) if (a.licence !== undefined) licenses[a.family] = a.licence;
  const meta: ToolMeta = {
    attribution: attributionText,
    license: [...new Set(Object.values(licenses))].join(", "),
    licenses,
    ...(undated ? {} : { asOf, asOfLocal: berlinDateTime(asOf, language) }),
    sources: attributions.map((a) => a.family),
    registerSources: [...new Set([...attributions.map(registerIdOf), ...(extra.registerSources ?? [])])],
  };
  if (purpose.length > 0) meta.purposeNote = purpose.join(" ");
  if (condition.length > 0) meta.conditionNote = condition.join(" ");
  if (attributions.some((a) => a.shareAlike === true)) meta.shareAlike = true;
  if (extra.nextCursor) meta.nextCursor = extra.nextCursor;
  const result: CallToolResult = { content: [{ type: "text", text }], _meta: meta };
  if (extra.structured !== undefined) {
    result.structuredContent = {
      ...extra.structured,
      ...(meta.asOf === undefined ? {} : { asOf: meta.asOf }),
      attribution: meta.attribution,
      license: meta.license,
      ...(meta.purposeNote === undefined ? {} : { purposeNote: meta.purposeNote }),
      ...(meta.conditionNote === undefined ? {} : { conditionNote: meta.conditionNote }),
      ...(meta.shareAlike === undefined ? {} : { shareAlike: true }),
    };
  }
  return result;
}

/**
 * The text of an answer that does not fit with its notes and full credits: the answer first, then the notes, then
 * the compact credits. The answer is cut at its own length only, never for the credits: a town with nothing listed
 * credits every source asked, and their 9,000 characters once left "…" of the answer.
 */
function longText(body: string, notes: readonly string[], language: Language, credits: { rows: string[]; licences: string }, stand: string, after: string): string {
  return [wholeEntries(body, language), ...notes, "", `${creditFooter(language, credits.rows, [credits.licences, stand].filter((x) => x !== "").join(" · "))}${after}`].join("\n");
}

/**
 * An answer cut to TOOL_RESULT_CHARS between its entries, "…" on a line of its own for the ones left out. An entry
 * starts at a list mark, a number or a blank line; one is never cut, because a police message may be shown only
 * unabridged: the first entry stays whole whatever its length, and a later one longer than a whole answer is left
 * out by itself, counted and said in its place.
 */
function wholeEntries(body: string, language: Language): string {
  if (body.length <= TOOL_RESULT_CHARS) return body;
  const entries = body.split(/\n(?=[-•] |\d+\. |\n)/u);
  const tooLong = (e: string): boolean => e.length > TOOL_RESULT_CHARS;
  const said = (n: number): string => (n === 0 ? "" : `\n${leftOut(n, language)}`);
  // Room for "…" and for the count of every entry left out for its length.
  const room = TOOL_RESULT_CHARS - "\n…".length - said(entries.slice(1).filter(tooLong).length).length;
  let kept = entries[0]!;
  let left = 0;
  for (const e of entries.slice(1)) {
    if (tooLong(e)) { left += 1; continue; }
    const next = `${kept}${said(left)}\n${e}`;
    if (next.length > room) return `${kept}${said(left)}\n…`;
    kept = next;
    left = 0;
  }
  return `${kept}${said(left)}`;
}

/** How many entries were left out because each is longer than a whole answer. */
function leftOut(n: number, language: Language): string {
  return pick(language, { de: `${n} ${n === 1 ? "Meldung" : "Meldungen"} zu lang, hier nicht gezeigt`, en: `${n} ${n === 1 ? "traffic message" : "traffic messages"} too long, not shown here`, ru: `слишком длинные сообщения, здесь не показаны: ${n}`, bg: `твърде дълги съобщения, не са показани тук: ${n}`, uk: `задовгі повідомлення, тут не показані: ${n}`, ro: `mesaje prea lungi, neafișate aici: ${n}`, tr: `${n} mesaj çok uzun, burada gösterilmiyor` });
}

/** The licence we release our adaptation of share-alike rows under (CC BY-SA 4.0 § 3(b)(2)). */
const SHARE_ALIKE_ADAPTER = { name: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/" } as const;

/**
 * The share-alike sentence after the credit, verbatim from today's server (shareAlikeNoteFor): the licence
 * the rows carry, read from their credits, and ours beside it when the two differ. Undefined when no credit
 * of the answer is share-alike.
 */
export function shareAlikeNote(attributions: readonly Attribution[], language: Language, subject?: string): string | undefined {
  // The Creative Commons share-alike terms only: an ODbL database's share-alike is its own clause, not this sentence.
  const licences = [...new Set(attributions.filter((a) => a.shareAlike === true && /^CC BY-SA\b/u.test(a.licence ?? "")).map((a) => a.licence!))];
  if (licences.length === 0) return undefined;
  const named = licences.join(" / ");
  const ours = `${SHARE_ALIKE_ADAPTER.name} (${SHARE_ALIKE_ADAPTER.url})`;
  const same = licences.length === 1 && licences[0] === SHARE_ALIKE_ADAPTER.name;
  const what = subject ?? pick(language, { de: "Diese Angaben", en: "These figures", ru: "Эти данные", bg: "Тези данни", uk: "Ці дані", ro: "Aceste date", tr: "Bu veriler" });
  return same
    ? pick(language, {
      de: `${what} stehen unter ${ours} (Share-alike): wer sie weitergibt oder daraus etwas Neues ableitet, muss das Ergebnis unter derselben Lizenz und mit dieser Quellenangabe weitergeben.`,
      en: `${what} are licensed ${ours} (share-alike): anyone who passes them on, or builds something on them, must release the result under the same licence and with this attribution.`,
      ru: `${what} распространяются по лицензии ${ours} (share-alike): кто передаёт их дальше или создаёт на их основе что-то новое, должен распространять результат по той же лицензии и с этим указанием источника.`,
      bg: `${what} са лицензирани под ${ours} (share-alike): който ги разпространява или създава нещо ново въз основа на тях, трябва да разпространява резултата под същия лиценз и с това посочване на източника.`,
      uk: `${what} поширюються за ліцензією ${ours} (share-alike): хто передає їх далі або створює на їхній основі щось нове, має поширювати результат за тією самою ліцензією і з цим зазначенням джерела.`,
      ro: `${what} sunt licențiate ${ours} (share-alike): cine le transmite mai departe sau construiește ceva pe baza lor trebuie să publice rezultatul sub aceeași licență și cu această atribuire.`,
      tr: `${what} ${ours} lisansı altındadır (share-alike): bunları başkasına aktaran veya bunlara dayanarak yeni bir şey üreten, sonucu aynı lisansla ve bu kaynak belirtimiyle yayımlamak zorundadır.`,
    })
    : pick(language, {
      de: `${what} stehen unter ${named} (Share-alike), so lizenziert sie die Quelle; unsere Bearbeitung geben wir unter ${ours} weiter: wer sie weitergibt oder daraus etwas Neues ableitet, muss das Ergebnis unter derselben Lizenz und mit dieser Quellenangabe weitergeben.`,
      en: `${what} are licensed ${named} (share-alike) by their source; we release our adaptation under ${ours}: anyone who passes them on, or builds something on them, must release the result under the same licence and with this attribution.`,
      ru: `${what} распространяются источником по лицензии ${named} (share-alike); нашу обработку мы публикуем по лицензии ${ours}: кто передаёт их дальше или создаёт на их основе что-то новое, должен распространять результат по той же лицензии и с этим указанием источника.`,
      bg: `${what} са лицензирани от източника си под ${named} (share-alike); нашата обработка публикуваме под ${ours}: който ги разпространява или създава нещо ново въз основа на тях, трябва да разпространява резултата под същия лиценз и с това посочване на източника.`,
      uk: `${what} поширюються джерелом за ліцензією ${named} (share-alike); нашу обробку ми публікуємо за ліцензією ${ours}: хто передає їх далі або створює на їхній основі щось нове, має поширювати результат за тією самою ліцензією і з цим зазначенням джерела.`,
      ro: `${what} sunt licențiate de sursa lor ${named} (share-alike); adaptarea noastră o publicăm sub ${ours}: cine le transmite mai departe sau construiește ceva pe baza lor trebuie să publice rezultatul sub aceeași licență și cu această atribuire.`,
      tr: `${what} kaynağı tarafından ${named} lisansıyla sunulur (share-alike); kendi uyarlamamızı ${ours} lisansıyla yayımlıyoruz: bunları başkasına aktaran veya bunlara dayanarak yeni bir şey üreten, sonucu aynı lisansla ve bu kaynak belirtimiyle yayımlamak zorundadır.`,
    });
}

/**
 * A tool error the assistant can act on, with the reason code the usage counters and the request log count it by
 * (`_meta.errorCode`) and, for a refused argument clause, which one (`_meta.errorReason`). Every handler error
 * names its code here; none is left for the server to guess.
 */
export function toolError(text: string, code: ToolErrorCode, reason?: ToolErrorReason): CallToolResult {
  return { content: [{ type: "text", text }], isError: true, _meta: { errorCode: code, ...(reason === undefined ? {} : { errorReason: reason }) } };
}

const NOT_AVAILABLE: Words = {
  de: "Diese Auskunft ist über die ViaFrei-API derzeit nicht verfügbar.",
  en: "This answer is not available through the ViaFrei API yet.",
  ru: "Этот ответ пока недоступен через API ViaFrei.",
  bg: "Този отговор засега не е достъпен чрез API на ViaFrei.",
  uk: "Ця відповідь поки недоступна через API ViaFrei.",
  ro: "Acest răspuns nu este încă disponibil prin API-ul ViaFrei.",
  tr: "Bu yanıt ViaFrei API üzerinden henüz sunulmuyor.",
};

/** The answer of a handler whose API operation the contract does not have yet. */
export function notAvailable(language: Language, what?: string): CallToolResult {
  return toolError(what === undefined ? NOT_AVAILABLE[language] : `${NOT_AVAILABLE[language]} (${what})`, "unavailable");
}

/** The longest reason of the API an answer repeats. */
const REASON_CHARS = 300;

/**
 * Why the API refuses a request, in its own words on one line: argument by argument where it says so, as its first
 * sentence ("One or more parameters are invalid.") names none. A parameter is named by the argument it was made of, else
 * by its own name where the tool has that argument (`known`); one the person never gave has no name to them.
 */
function refusedWhy(err: ApiError, known: ReadonlySet<string>): string {
  const argument = (parameter: string): string | undefined => [err.made[parameter], parameter].find((x) => x !== undefined && known.has(x));
  // The API counts metres where the tool takes kilometres.
  const named = (parameter: string): string => { const a = argument(parameter) ?? ""; return a.endsWith("_km") && parameter.endsWith("_m") ? `${a} (in metres)` : a; };
  const said = refusals(err.problem).flatMap(({ parameter, why: raw }) => {
    // Only a name with an underscore is surely a parameter's in a sentence; "from" is a word.
    const why = raw.replace(/\b[a-z]+(?:_[a-z]+)+\b/gu, (w) => argument(w) ?? w);
    const name = named(parameter);
    return name === "" || why.startsWith(`${name} `) ? (why === "" ? [] : [why]) : [why === "" ? name : `${name}: ${why}`];
  });
  const line = (said.length === 0 ? err.problem?.detail ?? err.message : [...new Set(said)].join("; ")).replace(/\s+/gu, " ").trim();
  return line.length <= REASON_CHARS ? line : `${line.slice(0, REASON_CHARS - 1).trimEnd()}…`;
}

/** An API failure, worded for the person. Never carries a key or a URL. `known`: the arguments of the tool asked. */
export function apiFailure(err: unknown, language: Language, known: ReadonlySet<string> = new Set()): CallToolResult {
  if (!(err instanceof ApiError)) throw err;
  const l = language;
  switch (err.kind) {
    case "not_found":
      return toolError(pick(l, { de: "Dazu hat die ViaFrei-API nichts gefunden.", en: "The ViaFrei API found nothing for this.", ru: "API ViaFrei ничего не нашёл по этому запросу.", bg: "API на ViaFrei не намери нищо по това запитване.", uk: "API ViaFrei нічого не знайшов за цим запитом.", ro: "API-ul ViaFrei nu a găsit nimic pentru aceasta.", tr: "ViaFrei API bununla ilgili hiçbir şey bulamadı." }), "not_found");
    case "invalid": {
      // The API refuses a name that is too short, too long or without what it needs, and does not say which.
      const unsearchable: boolean = refusesValue(err, "q");
      if (unsearchable) {
        return toolError(pick(l, {
          de: "Mit diesem Namen kann ich nicht suchen: Er ist zu kurz, zu lang oder nicht vollständig. Bitte nur den Namen nennen, ausgeschrieben, zum Beispiel „Köln Hbf“ oder „Hauptstraße 1, Fulda“.",
          en: "I cannot search with this name: it is too short, too long or not complete. Please give only the name, written out, for example \"Köln Hbf\" or \"Hauptstraße 1, Fulda\".",
          ru: "С таким названием я не могу искать: оно слишком короткое, слишком длинное или неполное. Пожалуйста, укажите только название, полностью, например «Köln Hbf» или «Hauptstraße 1, Fulda».",
          bg: "С това име не мога да търся: твърде кратко е, твърде дълго е или не е пълно. Моля, посочете само името, изписано изцяло, например „Köln Hbf“ или „Hauptstraße 1, Fulda“.",
          uk: "З такою назвою я не можу шукати: вона надто коротка, надто довга або неповна. Будь ласка, вкажіть лише назву, повністю, наприклад «Köln Hbf» або «Hauptstraße 1, Fulda».",
          ro: "Nu pot căuta cu acest nume: este prea scurt, prea lung sau incomplet. Vă rugăm să indicați doar numele, scris în întregime, de exemplu „Köln Hbf” sau „Hauptstraße 1, Fulda”.",
          tr: "Bu adla arama yapamıyorum: çok kısa, çok uzun ya da eksik. Lütfen yalnızca adı, tam olarak yazın, örneğin \"Köln Hbf\" ya da \"Hauptstraße 1, Fulda\".",
        }), "invalid_input");
      }
      const why = refusedWhy(err, known);
      return toolError(pick(l, { de: `Die Anfrage passt nicht (Grund der API, auf Englisch): ${why}`, en: `The request does not fit: ${why}`, ru: `Запрос не подходит (причина от API, на английском): ${why}`, bg: `Запитването не е подходящо (причина от API, на английски): ${why}`, uk: `Запит не підходить (причина від API, англійською): ${why}`, ro: `Cererea nu se potrivește (motivul API-ului, în engleză): ${why}`, tr: `İstek uygun değil (API'nin gerekçesi, İngilizce): ${why}` }), "invalid_input");
    }
    case "rate_limited": {
      const when = retryWhen(err, l);
      if (problemCode(err.problem) === "quota-exceeded") {
        return toolError(pick(l, {
          de: `Das Anfragekontingent dieses ViaFrei-Zugangs ist aufgebraucht – bitte ${when ?? "später"} noch einmal fragen.`,
          en: `This ViaFrei access has used up its request quota – please ask again ${when ?? "later"}.`,
          ru: `Лимит запросов этого доступа ViaFrei исчерпан – пожалуйста, спросите снова ${when ?? "позже"}.`,
          bg: `Лимитът на заявки за този достъп до ViaFrei е изчерпан – моля, попитайте отново ${when ?? "по-късно"}.`,
          uk: `Ліміт запитів цього доступу ViaFrei вичерпано – будь ласка, запитайте знову ${when ?? "пізніше"}.`,
          ro: `Acest acces ViaFrei și-a epuizat cota de cereri – vă rugăm să întrebați din nou ${when ?? "mai târziu"}.`,
          tr: `Bu ViaFrei erişiminin istek kotası doldu – lütfen ${when ?? "daha sonra"} yeniden sorun.`,
        }), "limit_reached");
      }
      return toolError(pick(l, {
        de: `Gerade zu viele Anfragen – bitte ${when ?? "in einer Minute"} noch einmal fragen.`,
        en: `Too many requests right now – please ask again ${when ?? "in a minute"}.`,
        ru: `Сейчас слишком много запросов – пожалуйста, спросите снова ${when ?? "через минуту"}.`,
        bg: `В момента има твърде много заявки – моля, попитайте отново ${when ?? "след минута"}.`,
        uk: `Зараз забагато запитів – будь ласка, запитайте знову ${when ?? "за хвилину"}.`,
        ro: `Prea multe cereri în acest moment – vă rugăm să întrebați din nou ${when ?? "peste un minut"}.`,
        tr: `Şu anda çok fazla istek var – lütfen ${when ?? "bir dakika sonra"} yeniden sorun.`,
      }), "limit_reached");
    }
    case "not_configured":
    case "not_offered":
    case "refused":
      return notAvailable(language);
    default:
      if (problemCode(err.problem) === "overloaded") {
        const when = retryWhen(err, l);
        return toolError(pick(l, {
          de: `Die ViaFrei-API ist gerade ausgelastet – bitte ${when ?? "gleich"} noch einmal fragen.`,
          en: `The ViaFrei API is busy right now – please ask again ${when ?? "shortly"}.`,
          ru: `API ViaFrei сейчас перегружен – пожалуйста, спросите снова ${when ?? "чуть позже"}.`,
          bg: `API на ViaFrei в момента е претоварен – моля, попитайте отново ${when ?? "след малко"}.`,
          uk: `API ViaFrei зараз перевантажений – будь ласка, запитайте знову ${when ?? "трохи згодом"}.`,
          ro: `API-ul ViaFrei este ocupat acum – vă rugăm să întrebați din nou ${when ?? "în curând"}.`,
          tr: `ViaFrei API şu anda yoğun – lütfen ${when ?? "birazdan"} yeniden sorun.`,
        }), "unavailable");
      }
      return toolError(pick(l, {
        de: "Die ViaFrei-API antwortet gerade nicht – bitte gleich noch einmal fragen.",
        en: "The ViaFrei API is not answering right now – please ask again shortly.",
        ru: "API ViaFrei сейчас не отвечает – пожалуйста, спросите снова чуть позже.",
        bg: "API на ViaFrei в момента не отговаря – моля, попитайте отново след малко.",
        uk: "API ViaFrei зараз не відповідає – будь ласка, запитайте знову трохи згодом.",
        ro: "API-ul ViaFrei nu răspunde acum – vă rugăm să întrebați din nou în curând.",
        tr: "ViaFrei API şu anda yanıt vermiyor – lütfen birazdan yeniden sorun.",
      }), "unavailable");
  }
}

/** "in 30 seconds" / "in 5 minutes" from the problem's retryAfter (equal to Retry-After); undefined without one. */
function retryWhen(err: ApiError, language: Language): string | undefined {
  const s = err.problem?.retryAfter;
  if (typeof s !== "number" || !Number.isFinite(s) || s <= 0) return undefined;
  if (s < 90) {
    const n = Math.ceil(s);
    return pick(language, { de: `in ${n} Sekunden`, en: `in ${n} seconds`, ru: `через ${n} сек.`, bg: `след ${n} сек.`, uk: `через ${n} сек.`, ro: `peste ${n} secunde`, tr: `${n} saniye sonra` });
  }
  if (s < 90 * 60) {
    const n = Math.round(s / 60);
    return pick(language, { de: `in ${n} Minuten`, en: `in ${n} minutes`, ru: `через ${n} мин`, bg: `след ${n} мин`, uk: `через ${n} хв`, ro: `peste ${n} minute`, tr: `${n} dakika sonra` });
  }
  const n = Math.round(s / 3600);
  return pick(language, { de: `in ${n} Stunden`, en: `in ${n} hours`, ru: `через ${n} ч`, bg: `след ${n} ч`, uk: `через ${n} год`, ro: `peste ${n} ore`, tr: `${n} saat sonra` });
}
