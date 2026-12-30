/**
 * The place search and the place resolver of API 2.37.0 over a few rows a test writes, by the rule both answer by, cut
 * down to what the tests ask: a text names a row when it is its name or its English one, or, for a town, that name
 * without what an official name adds ("Halle" for "Halle (Saale)"); a row whose name only holds the text or begins like
 * it is similar. One row named is the place, several are ambiguous, none is not_found, with the similar ones offered.
 */
import { HttpResponse } from "msw";
import type * as T from "../src/api/types.js";
import { exampleOf, handlerFor, mockServer } from "./api-mock.js";

const fold = (x: string): string => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export const row = (name: string, kind: string, lat: number, lon: number, o: Partial<T.PlaceItem> = {}): T.PlaceItem => ({ id: `${name} ${lat}`, name, kind, location: { lat, lon }, districtCode: null, sourceFamily: "geonames", ...o });

/** Whether a row bears the text's name. */
function named(p: T.PlaceItem, q: string): boolean {
  const asked = fold(q);
  const goesOn = (n: string): boolean => p.kind === "municipality" && [" (", " am ", " an ", " b.", " im ", " v.d. "].some((tail) => n.startsWith(asked + tail));
  return [p.name, p.nameEn ?? ""].some((n) => fold(n) === asked || goesOn(fold(n)));
}
/** The first four letters of one word stand in for the search's likeness; of several words nothing is alike. */
const similar = (p: T.PlaceItem, q: string): boolean => !/[\s,]/u.test(q) && fold(p.name).includes(fold(q).slice(0, 4));

/** A row as resolvePlace offers it: its name, with its Kreis where the row says it. */
export const suggested = (p: T.PlaceItem): T.SuggestedPlace => ({ name: p.kreis === undefined ? p.name : `${p.name} (${p.kreis})`, kind: p.kind, location: p.location, districtCode: p.ags ?? p.districtCode ?? null });

/**
 * Installs both reads over the rows; a text in `abroad` names another country. `resolver` is what the resolver says of a
 * text where it judges otherwise than the search marks (one of two bearers by its size, or none): the two are two reads.
 */
export function gazetteer(rows: readonly T.PlaceItem[], abroad: readonly string[] = [], resolver: Readonly<Record<string, readonly T.PlaceItem[]>> = {}): void {
  const meta = (id: string): Record<string, unknown> => exampleOf<{ meta: Record<string, unknown> }>(id).meta;
  mockServer.use(
    handlerFor("listPlaces", (url) => {
      const q = url.searchParams.get("q")!, kind = url.searchParams.get("kind"), state = url.searchParams.get("state");
      const held = rows.filter((p) => (kind === null || p.kind === kind) && (state === null || (p.districtCode ?? "").startsWith(state)));
      const exact = held.filter((p) => named(p, q)).map((p) => ({ ...p, match: "exact" }));
      const near = held.filter((p) => !named(p, q) && similar(p, q)).map((p) => ({ ...p, match: "similar" }));
      return HttpResponse.json({ data: [...exact, ...near].slice(0, Number(url.searchParams.get("limit") ?? 5)), meta: { ...meta("listPlaces"), page: { limit: 5, hasMore: false } } });
    }),
    handlerFor("resolvePlace", (url) => {
      const q = url.searchParams.get("q")!;
      const none = (unresolved: string, suggestions: T.SuggestedPlace[]) => HttpResponse.json({ data: null, meta: { ...meta("resolvePlace"), unresolved, suggestions, ...(suggestions.length === 0 ? { attribution: [] } : {}) } });
      if (abroad.includes(q)) return none("outside_germany", []);
      const exact = resolver[q] ?? rows.filter((p) => named(p, q));
      if (exact.length > 1) return none("ambiguous", exact.map(suggested));
      const p = exact[0];
      if (p === undefined) return none("not_found", rows.filter((x) => similar(x, q)).map(suggested));
      return HttpResponse.json({ data: { name: p.name, label: p.name, kind: p.kind, location: p.location, districtCode: p.ags ?? p.districtCode ?? null, state: null, kreis: null, alternatives: [] }, meta: { ...meta("resolvePlace"), unresolved: null, suggestions: [] } });
    }),
  );
}
