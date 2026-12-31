/**
 * Every example the catalogue quotes, and what holds it: a case that asks it (CASES), or the reason why none does
 * (REASONS). An assistant takes a quoted example at its word, so one that does not work is a fault of the catalogue.
 * test/catalogue-examples.test.ts fails for a quote with neither and for a reason nobody needs; probe-examples.mjs asks
 * the same cases of a running server.
 *
 * A quote is keyed by its argument, not by its tool: a place is read by one function for every tool that takes one, and
 * their descriptions are one text. Two kinds need no line here, as the tool's own schema holds them: a value of one of
 * its closed lists, and the name of one of its arguments.
 */

const NEAR = { categories: ["police"] };

/**
 * One question a quote. `expect`: "answer" (default) is no refusal, no "not found" and no question back; "question" is
 * the list of candidates the description promises; "refusal" is refused on purpose. `holds`: quotes that are a part of
 * the value asked ("central station" is a word for a station and names one beside its town).
 */
export const CASES = [
  // Roads
  ...["A9", "A8", "A99", "A 9", "a9"].map((road) => ({ tool: "check_autobahn_traffic", args: { roads: [road], limit: 1 } })),
  ...["A1 bei Köln", "A3 near Frankfurt"].map((place) => ({ tool: "check_autobahn_traffic", args: { roads: [place.slice(0, 2)], place, limit: 1 } })),
  ...["A8", "B27", "L1025", "S296", "A7", "A 8", "a8"].map((road) => ({ tool: "check_road_status", args: { road, limit: 1 } })),
  ...["A7", "A100", "B6", "A 7", "a7"].map((road) => ({ tool: "find_roadworks_ahead", args: { road, limit: 1 } })),
  ...["A3", "A 3", "a3", "A7"].map((road) => ({ tool: "find_parking", args: { road, kind: "rest_area", limit: 1 } })),
  // Places
  ...["München", "Munich", "Kreis Fulda", "Hamburg Hbf", "AK Neufahrn", "Bahnhofstraße 12, 36037 Fulda", "Bahnhofstraße 12, Fulda", "Hamburg-Altona", "Berlin-Mitte", "Kiel", "Alexanderplatz, Berlin", "Kölner Dom", "Köln-Ehrenfeld"].map((place) => ({ tool: "find_nearby", args: { place, ...NEAR } })),
  { tool: "find_nearby", args: { place: "A7", ...NEAR }, expect: "refusal" },
  ...["Neustadt", "Munich", "Kreis Fulda", "Köln Hbf"].map((query) => ({ tool: "find_place", args: { query } })),
  { tool: "find_place", args: { query: "Neustadt", near: "Hamburg" } },
  ...["Bahnhofstraße 12, 36037 Fulda", "Bahnhofstraße 12, Fulda"].map((query) => ({ tool: "find_address", args: { query } })),
  // Places of interest
  { tool: "find_poi", args: { name: "adesso", in: "Dortmund" } },
  { tool: "find_poi", args: { name: "adesso SE" } },
  ...["Apotheke", "pharmacy", "trade fair"].map((name) => ({ tool: "find_poi", args: { name, near: "Köln" } })),
  { tool: "find_poi", args: { name: "Rathaus", in: "Fulda" } },
  // Charging
  ...["IONITY", "EnBW", "Tesla", "Aral pulse", "EnBW mobility+ AG", "ENBW"].map((operator) => ({ tool: "find_charging_station", args: { place: "Stuttgart", operator, radius_km: 25, limit: 1 } })),
  // Stations and stops
  ...["Hamburg Hbf", "Köln Hbf", "Munich Central", "Neumarkt Köln"].map((station) => ({ tool: "check_station_facilities", args: { station, limit: 1 } })),
  { tool: "describe_station", args: { station: "Leipzig Hauptbahnhof" } },
  { tool: "get_train_departures", args: { station: "Frankfurt (Main) Hbf", limit: 1 } },
  { tool: "get_train_departures", args: { station: "Hauptbahnhof" }, expect: "refusal" },
  { tool: "get_train_departures", args: { station: "Köln central station", limit: 1 }, holds: ["central station"] },
  ...["Fulda, Bahnhof", "München, Marienplatz", "Köln, Hbf", "Hamburg, Rathausmarkt"].map((stop) => ({ tool: "get_departures", args: { stop, limit: 1 } })),
  ...["Bahnhof", "Hauptbahnhof"].map((stop) => ({ tool: "get_departures", args: { stop }, expect: "question" })),
  // Regions, lines, cities
  ...["Bayern", "Bavaria", "Nordrhein-Westfalen", "Hamburg", "Köln", "Landkreis Fulda"].map((region) => ({ tool: "check_transit_disruption", args: { region } })),
  ...["RB33", "S1", "RE 1", "U6"].map((line) => ({ tool: "check_transit_disruption", args: { region: "Nordrhein-Westfalen", line } })),
  ...["Stuttgart", "München", "Munich"].map((city) => ({ tool: "get_driving_rules", args: { topic: "lez", city } })),
  // Watches: they live in the caller's session and end with it
  ...["A8", "B27"].map((key) => ({ tool: "watch_situation", args: { kind: "road", key } })),
  { tool: "watch_situation", args: { kind: "place", key: "Fulda" } },
  ...["Kiel", "801002000"].map((key) => ({ tool: "watch_situation", args: { kind: "weather", key } })),
  ...["Köln Hbf", "München, Marienplatz", "de:14612:28"].map((key) => ({ tool: "watch_situation", args: { kind: "station", key } })),
  { tool: "watch_situation", args: { kind: "station", key: "8000207" }, expect: "refusal" },
  { tool: "watch_situation", args: { kind: "charger", key: "Würzburg" } },
  ...["Hamburg", "Landkreis Fulda", "14612"].map((key) => ({ tool: "watch_situation", args: { kind: "region", key } })),
];

/** Why a quote is asked by no case, by argument ("(tool)": the tool's own description). */
export const REASONS = {
  "a person's words, which the assistant turns into the argument": {
    "(tool)": ["where is fuel cheapest", "Parkhaus in Köln", "Rastplatz A3", "P+R", "free now", "A8 in diesem Moment gesperrt?", "geräumt?", "Baustellen auf der A7 in den Sommerferien?", "Wo kann ich laden?", "CCS 150 kW near Leipzig", "ist gerade eine Säule frei?",
      "Wasserstofftankstelle", "H2 tanken", "hydrogen station near me", "Blitzer Köln", "the adesso office in Dortmund", "the nearest Aldi", "what is around me", "Leihrad", "Fahrradverleih", "nächstes nextbike", "KVB Rad", "MyRadl", "VAG_Rad", "Donkey Republic", "bike share near me",
      "ist die RB33 pünktlich?", "RE1 ab Köln Hbf?", "nach …", "heute Abend", "ist die S1 pünktlich?", "Abfahrten in der Nähe", "welche Bahnen", "Wann fährt der nächste Bus ab Fulda Bahnhof?", "Stuttgart Charlottenplatz", "Funktioniert der Aufzug am Kölner Hbf?",
      "is the lift at Hamburg Hbf working?", "Was gibt es am Bahnhof Köln Hbf?", "tell me about Leipzig Hbf", "is Hannover Hbf step-free today?", "sag mir Bescheid, wenn die A8 wieder frei ist", "tell me when a warning comes for Kiel", "du musst mir nichts mehr zur A8 sagen", "stop watching that charger"],
    land: ["Stau in Bayern?", "Autobahnen in NRW"],
    kinds: ["Baustellen auf der A8?", "welche Sperrungen sind in diesem Moment gemeldet?", "wie sieht es aus", "everything", "Stau?", "which closures are in force on the A100 at this very minute?", "ist die A8 offen", "ist die A3 in diesem Moment gesperrt?", "komme ich da durch?"],
    brand: ["die ARAL an der B1"], name: ["the Bosch office", "a charger by the Allianz Arena"], open_at: ["is it still open tonight"], whole_day: ["durchgehend geöffnet", "around the clock"], sort: ["closest diesel to Hamburg Hbf"],
    road: ["Rastplatz auf der A7", "Parkhaus in Köln an der A3", "A4 Richtung Görlitz", "die B2 bei Potsdam", "L1025 in Niedersachsen"],
    kind: ["Rastanlage", "Raststätte", "rest area", "Turn off the charging alert"], radius_km: ["what is around me", "search a wide area"], lorry_occupancy: ["Wie voll sind die Lkw-Parkplätze an der A9?"],
    facilities: ["Rastplatz mit Dusche an der A7", "car park with a toilet near Köln Hbf"], horizon_days: ["am Freitag", "this weekend", "next week", "is the A8 open?"],
    vehicle: ["darf der Lang-Lkw auf die A7?", "Durchfahrtshöhe in Haan", "Lkw-Vorrangroute in Frankfurt", "Gewichtsgrenze in Bremen"], from: ["next Friday", "in den Sommerferien", "nächsten Monat"],
    to: ["am I going to hit roadworks on this drive", "how long will this last", "wie lange dauert die Baustelle noch"], min_power_kw: ["fast", "schnell", "Schnelllader", "HPC", "ultra", "ultraschnell", "where can I charge"], max_power_kw: ["normale AC-Säule", "Wallbox"],
    conditions: ["rund um die Uhr", "24/7", "mit Karte zahlen", "kostenlos"], near: ["the nearest X", "X in Y"], category: ["Bosch office", "Hotel Adler"], categories: ["next ICE to …", "Fernzug", "Regionalzug", "which trains leave"],
    min_level: ["ab Stufe 3", "level 3 or higher", "nur Stufe 4"], when: ["now", "morgen früh", "tonight"], duration_min: ["what leaves now", "this evening", "what goes now"], modes: ["nur Busse", "welche Tram", "die Busse und Bahnen vor dem Hbf", "S 6"],
    facility: ["Aufzug", "Rolltreppe", "lift"], departures: ["tell me about the station"], request: ["sag mir Bescheid, wenn sich auf der A7 ein Stau bildet"],
  },
  "a fuel question: its source allows only a consumer's own, never a check's": { brand: ["ARAL", "Shell", "TotalEnergies", "JET"], name: ["Autohof", "Raststätte Fulda"], open_at: ["23:30", "2026-09-30 06:15"] },
  "the source's terms are accepted by a person only": { accept_terms: ["sid-terms-1"] },
  "a moment of the day it was written: its form is the schema's, a past one has no board": { when: ["2026-09-20T18:30:00+02:00", "2026-10-02T07:30:00+02:00"], until: ["2026-09-20T18:40:00+02:00"] },
  "the form of an id an earlier answer gives, not one that exists": { stop_id: ["de:06631:1234"], uri: ["viafrei://watch/12"] },
  "only a watch the same session holds open can be ended": { "(tool)": ["A8", "Bamberg", "Kiel"], key: ["Bamberg"] },
  "the wrong form, quoted to be refused": { condition: ["2"] },
};

/** The arguments that take a name: what is quoted for one is tried, so a reason is no way out of a case. */
export const NAME_ARGUMENTS = ["place", "station", "stop", "region", "key", "query", "city"];
/** The names that stand under a reason all the same: a watch of a place already ended has no other to end. */
export const NAMES_WITHOUT_CASE = { key: ["Bamberg"] };
/** The fewest words that can say why. */
const REASON_WORDS = 6;

/** The quotes of a text, in any of the languages' marks. */
const quotesOf = (text) => [...text.matchAll(/["“„]([^"“”„]+)["”“]/gu)].map((m) => m[1]);

/** Every quote of the catalogue the tool's own schema does not hold: argument ("(tool)" for its description), quote, and the tools that say it. */
export function quotedIn(catalogue) {
  const found = new Map();
  for (const tool of catalogue.tools) {
    const own = new Set();
    const scan = (v) => {
      if (v === null || typeof v !== "object") return;
      if (Array.isArray(v.enum)) for (const x of v.enum) own.add(String(x));
      if (v.const !== undefined) own.add(String(v.const));
      if (v.properties !== undefined && !Array.isArray(v)) for (const k of Object.keys(v.properties)) own.add(k);
      Object.values(v).forEach(scan);
    };
    scan(tool.inputSchema);
    const texts = (v) => (v === null || typeof v !== "object" ? [] : Object.entries(v).flatMap(([k, x]) => (k === "description" && typeof x === "string" ? [x] : texts(x))));
    const said = [["(tool)", [tool.description]], ...Object.entries(tool.inputSchema.properties ?? {}).map(([k, p]) => [k, texts(p)])];
    for (const [argument, all] of said) for (const quote of all.flatMap(quotesOf)) {
      if (own.has(quote)) continue;
      const key = `${argument}\u0000${quote}`;
      found.set(key, { argument, quote, tools: [...new Set([...(found.get(key)?.tools ?? []), tool.name])] });
    }
  }
  return [...found.values()];
}

/** Whether a case asks the quote: as that argument's value, or as any argument's of a tool that says it (a description names its neighbours' values too). */
const asks = (c, { argument, quote, tools }) => Object.entries(c.args).some(([k, v]) => (k === argument || tools.includes(c.tool))
  && [v].flat().some((x) => x === quote || (c.holds?.includes(quote) === true && String(x).includes(quote))));

/**
 * The quotes with neither a case nor a reason; the reasons for quotes the catalogue no longer says or a case asks; the
 * reasons that say nothing (`empty`); and the names that stand under a reason and not in the short list (`untried`).
 */
export function unheld(catalogue, cases = CASES, reasons = REASONS, spared = NAMES_WITHOUT_CASE) {
  const quotes = quotedIn(catalogue);
  const given = Object.values(reasons).flatMap((by) => Object.entries(by).flatMap(([argument, all]) => all.map((quote) => ({ argument, quote }))));
  const same = (a) => (b) => a.argument === b.argument && a.quote === b.quote;
  return {
    missing: quotes.filter((q) => !cases.some((c) => asks(c, q)) && !given.some(same(q))),
    idle: given.filter((g) => { const q = quotes.find(same(g)); return q === undefined || cases.some((c) => asks(c, q)); }),
    empty: Object.keys(reasons).filter((why) => (why.match(/\p{L}{2,}/gu) ?? []).length < REASON_WORDS),
    untried: given.filter((g) => NAME_ARGUMENTS.includes(g.argument) && spared[g.argument]?.includes(g.quote) !== true),
  };
}
