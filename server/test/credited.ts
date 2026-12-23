import { noteCredits, withCredits } from "../src/sources.js";

/** The credit lines of the road sources the line tests use, as the API states them: whose a message is decides how it may be shown. */
const LINES: Readonly<Record<string, string>> = {
  autobahn: "Verkehrsdaten: Autobahn GmbH des Bundes",
  roadworks_bast: "Arbeitsstellen: Bundesanstalt für Straßen- und Verkehrswesen (BASt)",
  traffic_berlin: "Verkehrsmeldungen Berlin: Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin via Mobilithek",
  roadworks_koeln: "Baustellen Köln: Stadt Köln",
  city_works: "Baustellen Musterstadt: Stadt Musterstadt",
  traffic_bw: "Verkehrsmeldungen Baden-Württemberg: Landesmeldestelle für den Verkehrswarndienst Baden-Württemberg",
  nms_events: "Verkehrsmeldungen der Polizei: Landesbetrieb Straßenbau NRW (VIZ.NRW) via Mobilithek",
  traffic_nrw: "Verkehrsinformationen NRW: Landesbetrieb Straßenbau NRW (VIZ.NRW) via Mobilithek",
  traffic_nrw_einzel: "Verkehrsinformationen NRW (Einzelmeldungen): Landesbetrieb Straßenbau NRW (VIZ.NRW) via Mobilithek",
  traffic_sh: "Verkehrsmeldungen Schleswig-Holstein: Landesmeldestelle Polizei Schleswig-Holstein via Mobilithek",
  traffic_lms_berlin: "Verkehrsmeldungen Berlin: Landesmeldestelle Berlin (LMST BE) via Mobilithek",
  traffic_hamburg: "Verkehrsmeldungen Hamburg: Polizei Hamburg – Landesmeldestelle via Mobilithek",
};
const attribution = Object.entries(LINES).flatMap(([family, text]) => [family, `mobilithek_${family}`].map((f) => ({ family: f, text })));

/** `fn` as a tool call runs it: with the credits of what the call read. */
export const credited = <A extends unknown[], R>(fn: (...a: A) => R, extra: { family: string; text: string; unabridged?: boolean }[] = []) => (...a: A): R =>
  withCredits(() => {
    noteCredits({ requestId: "r", generatedAt: "2026-03-30T00:00:00Z", language: "de", attribution: [...attribution, ...extra] });
    return fn(...a);
  });
