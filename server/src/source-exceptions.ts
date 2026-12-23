/**
 * The only place in the server that knows a source by its id. Each entry stands for one fact the API does not state
 * yet: it is asked only where the API's own field is absent, no source depends on it to be shown or credited, and it
 * goes with the API release that carries the field. scripts/check-source-names.mjs refuses a source id anywhere else.
 */

/**
 * Missing in the API: Attribution.registerId. `_meta.registerSources` is published as the source register's ids, and the
 * register names one source where the API names its feeds.
 */
export function registerIdException(family: string): string | undefined {
  if (/^dwd_warnings(?:_en)?$/u.test(family)) return "dwd";
  if (family.startsWith("dwd_road_")) return "dwd_road";
  if (family.startsWith("toll_collect")) return "toll_collect_sid";
  return family.startsWith("tankerkoenig") && family !== "tankerkoenig_hist" ? "tankerkoenig" : undefined;
}

/** Missing in the API: Attribution.shortName. Two feeds of one publisher, which the share-alike sentence tells apart. */
export function shortNameException(family: string): string | undefined {
  return family === "delfi_siri_et" ? "DELFI SIRI ET" : family === "delfi_rt_tu" ? "DELFI GTFS-RT" : undefined;
}

/** Missing in the API: Attribution.totalsOnly. The licence of these punctuality figures allows totals over a region only, which the answer says. */
export function totalsOnlyException(family: string): boolean {
  return family === "delfi_rt_tu" || family === "tripupdates";
}

/** Missing in the API: TermsOffer.registerId. The register's id of the source whose terms are section 2 of ours (sid-consent.ts). */
export const SID_REGISTER_ID = "toll_collect_sid";
