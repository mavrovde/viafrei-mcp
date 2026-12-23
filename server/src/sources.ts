/**
 * What the server knows about the sources behind an answer: only what the API states. The credits of a tool call's own
 * reads come first (creditOf); an answer about sources that credits none reads the API's list of them (sourceList).
 * That list is kept for VIAFREI_SOURCES_REFRESH_S and read again after it; a refresh that fails, or answers no list, an
 * empty one or one with a malformed row, leaves the last good one in use. No source is listed here or in any other file, so one the API gains is
 * answered at the next read, without a release or a restart.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import type { ApiClient, ApiConfig, Attribution, DataMeta } from "./api/client.js";
import type { SourceRow } from "./api/types.js";
import { registerIdException, shortNameException } from "./source-exceptions.js";
import { log } from "./log.js";

/** How long the API's list of sources is used before it is read again, where the setting is not given. */
export const SOURCES_REFRESH_S = 600;
/** How long a failed read of it is not repeated. */
export const SOURCES_RETRY_MS = 15_000;

type Held = { rows?: readonly SourceRow[]; readAt: number; failedAt?: number; pending?: Promise<void> };
/** Per API (its config, which every language's client shares). */
const held = new WeakMap<ApiConfig, Held>();

/** The API's sources: the last good list, read again in the background once it is due; undefined while none was ever read. */
export async function sourceList(api: Pick<ApiClient, "get" | "config">): Promise<readonly SourceRow[] | undefined> {
  let h = held.get(api.config);
  if (h === undefined) held.set(api.config, (h = { readAt: 0 }));
  const now = performance.now();
  const due = h.rows === undefined || now - h.readAt >= (api.config.sourcesRefreshS ?? SOURCES_REFRESH_S) * 1000;
  const resting = h.failedAt !== undefined && now - h.failedAt < SOURCES_RETRY_MS;
  if (due && !resting && h.pending === undefined) h.pending = refresh(api, h);
  if (h.rows === undefined) await h.pending;
  return h.rows;
}

/** The answer as a list of sources, whole or refused: a list with one malformed row is not read in part, since a source would go missing unsaid. */
function checked(data: unknown): readonly SourceRow[] {
  if (!Array.isArray(data)) throw new Error("the answer is not a list");
  if (data.length === 0) throw new Error("the list is empty");
  const said = (x: unknown): boolean => typeof x === "string" && x.trim() !== "";
  const bad = data.findIndex((x: Partial<SourceRow> | null) => !said(x?.family) || !said(x?.attribution));
  if (bad >= 0) throw new Error(`row ${bad + 1} of ${data.length} names no family or no attribution`);
  return data as SourceRow[];
}

async function refresh(api: Pick<ApiClient, "get">, h: Held): Promise<void> {
  try {
    h.rows = checked((await api.get<unknown>("listSources", {})).data);
    h.readAt = performance.now();
    delete h.failedAt;
  } catch (err) {
    h.failedAt = performance.now();
    log.warn({ error: err instanceof Error ? err.message : "error", held: h.rows?.length ?? 0 }, "the API's list of sources was not read; the last good one stays in use");
  } finally {
    delete h.pending;
  }
}

/** One tool call's credits by family, every read of the call among them. */
const credits = new AsyncLocalStorage<Map<string, Attribution>>();
export const withCredits = <R>(fn: () => R): R => credits.run(new Map(), fn);
/** Called by the API client for each answer it reads. */
export function noteCredits(meta: DataMeta | undefined): void {
  const store = credits.getStore();
  if (store !== undefined) for (const a of meta?.attribution ?? []) store.set(a.family, a);
}
/** How the API credits a family in this tool call; undefined where none of the call's reads did. */
export const creditOf = (family: string | undefined): Attribution | undefined => (family === undefined ? undefined : credits.getStore()?.get(family));

/** The source register's id of a credit's family: what the API states, else the family. */
export const registerIdOf = (a: Pick<Attribution, "family" | "registerId">): string => a.registerId ?? registerIdException(a.family) ?? a.family;

/**
 * Who publishes a credit's data, from its line: "Bikesharing: nextbike GmbH (GBFS), CC0 1.0" is "nextbike GmbH". The
 * line's label ends at its first colon, the name at the way it came or at its licence.
 */
export function publisherIn(text: string): string {
  const rest = text.slice(text.indexOf(": ") + 1).trim();
  const cut = [" via ", " | ", ", ", " — ", " ("].map((m) => rest.indexOf(m)).filter((i) => i > 0);
  return rest.slice(0, cut.length === 0 ? undefined : Math.min(...cut)).trim();
}

/** A source as a sentence names it: the short name the API states, else its publisher. */
export const shortNameOf = (family: string, a: Attribution | undefined): string => a?.shortName ?? shortNameException(family) ?? (a === undefined ? family : publisherIn(a.text) || (a.publisher ?? family));

/**
 * Whether a source's messages may be shown only unabridged: what the API states of it, else whether its credit names
 * the police, whose messages are passed on as they are. A source no read of the call credits is taken for one of them.
 */
export function unabridgedOnly(family: string | undefined, a: Attribution | undefined = creditOf(family)): boolean {
  return a === undefined || (a.unabridged ?? /polizei|landesmeldestelle|verkehrsinformationen/iu.test(a.text));
}
