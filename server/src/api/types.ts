/**
 * The response shapes the handlers read, as `openapi/openapi.json` declares them (schema name in each
 * comment). Only the fields a renderer reads are listed; every name here is the contract's own.
 */
import type { LatLon } from "./client.js";

/** API 2.39: the opening state now with its end, and the published hours; every field is absent before that release. */
export type OpeningTimes = { weekdays: string[]; publicHolidays: boolean; from: string; to: string };
export type OpeningException = { from: string | null; to: string | null; open: boolean | null; text: string | null };
/** `alwaysOpen` null: the hours could not be read whole, `text` holds them. `publicHolidays`: stated, closed or not_stated. */
export type OpeningHours = { alwaysOpen: boolean | null; times: OpeningTimes[] | null; publicHolidays: string; exceptions: OpeningException[]; text: string | null };
export type OpeningFacts = { openingState?: string; openUntil?: string | null; opensAt?: string | null; openingHours?: OpeningHours | null };
export type ParkingFee = { charged: boolean | null; text: string | null; hours: string | null; condition?: string | null };
export type ParkingStay = { minutes: number | null; unlimited: boolean; text: string };
/** The means a place takes and those it states it does not take. */
export type Payment = { accepted: string[]; refused: string[] };
/**
 * What a place of any kind states of itself; null: not stated; absent in a release before it states it. `moreFacts` is an
 * open list of facts by name, each a word or some (parted by semicolons) or a number.
 */
export type PlaceFacts = OpeningFacts & {
  fee?: ParkingFee | null; maxStay?: ParkingStay | null; capacityTotal?: number | null; capacityDisabled?: number | null; maxHeight?: { centimetres: number | null; unlimited: boolean } | null;
  wheelchair?: string | null; payment?: Payment | null; cuisine?: string[] | null; brand?: string | null; operator?: string | null; phone?: string | null; website?: string | null;
  moreFacts?: Readonly<Record<string, unknown>> | null; factsStatedOn?: string | null;
};
/** A place without a name lies near this street: its own, or one of the nearest within 100 m. */
export type NearStreet = { nearStreet?: string | null };
/** API 2.39: who may park on a car park, with what, and what says so (OSMCarPark, Poi); null: not stated; absent before that release. */
export type CarParkRule = { whoMayPark?: string[] | null; forVehicles?: string[] | null; ruleStatedBy?: string[] | null };
export type WhoMayPark = "public" | "visitors" | "customers" | "permit" | "residents" | "employees" | "disabled" | "delivery" | "emergency_services" | "private" | "not_public" | "other";
export type ParkingVehicle = "car" | "electric_car" | "shared_car" | "taxi" | "service_vehicle" | "lorry" | "coach" | "motorhome" | "bicycle";
/** The closed lists whose values are said in words, as the contract has them (test/closed-lists.test.ts compares them). */
export type PriceBasis = "net" | "gross" | "not_stated";
export type OsmType = "node" | "way" | "relation";
export type FeeZone = "local" | "utc";
export type JamSide = "past" | "before" | "at";
export type JamDirection = "growing" | "shrinking" | "stable";
export type JamMetric = "length" | "delay";
export type JamVerdict = "usual" | "unusual";
export type JamDays = "weekday" | "weekend";
export type PhaseState = "in_force" | "not_begun" | "ended";
export type Lamp = "green" | "amber" | "red";
export type LampReasonCode = "road_closed" | "ramp_closed" | "safety" | "bridge_closed" | "long_jam" | "jam" | "weather_warning" | "slippery" | "warning" | "narrowing" | "limited_sight";
export type RoadKind = "closure" | "roadworks" | "jam" | "accident" | "hazard" | "restriction" | "weather" | "recommendation" | "other";
export type HeadlineBy = "publisher" | "viafrei";
export type DetourState = "standby" | "dated";
export type PartStatus = "ok" | "timeout" | "not_permitted" | "unavailable" | "not_requested";
export type OccupancyState = "free" | "filling" | "full" | "closed" | "unknown" | "other";
export type CoachVehicle = "coach" | "train";

/** PlaceItem */
export type PlaceItem = { id: string; name: string; kind: string; location: LatLon; distanceM?: number; districtCode?: string | null; sourceFamily: string;
  /** The Kreis the place lies in, in German, as the platform's place search states it ("kreisfreie Stadt", "Kreis Borken", "kreisfreie Stadt München", "Vogtlandkreis"); absent when none can be named. */
  kreis?: string;
  /** The place's English name where it differs (Munich for München); absent else. */
  nameEn?: string;
  /** API 2.1.1: the place's population where the gazetteer holds one; absent else. */
  population?: number;
  /** The place's own AGS where it has one. */
  ags?: string;
  /** API 2.37.0: whether the text asked names the place (exact) or its name is only similar. */
  match?: "exact" | "similar";
};
/** SuggestedPlace: a place resolvePlace names beside no answer (meta.suggestions), never the answer itself. */
export type SuggestedPlace = { /** Null: a place of interest without a name of its own. */ name: string | null; kind: string; location: LatLon; districtCode?: string | null; /** What it is and states, where it is a place of interest. */ poi?: Poi | null };
/** resolvePlace: the one place a text names, as today's resolver says it (label), with its alternatives. */
export type ResolvedPlace = { name: string | null; label: string | null; kind: string; location: LatLon; districtCode?: string | null; alternatives?: { name: string; kind: string }[]; poi?: Poi | null } | null;
/** StopBoardsData (listStopBoards): the stops around the position asked, chosen as today's server chooses them, each with its next departures. */
export type StopBoards = {
  location: LatLon; window: { from: string; until: string };
  stops: { id: string; name: string | null; stopId: string; distanceM: number; departures: Departure[] }[];
} | null;
/** CoachesData (listCoachDepartures): the long-distance coaches near a point, and the trains of their timetable. */
export type CoachDeparture = {
  line: string; vehicle: string; operator: string | null; destination: string | null; planned: string; expected: string | null; delayMinutes: number | null; predictedAt: string | null;
  cancelled: boolean; stop: { id: string; name: string | null; location: LatLon; distanceM: number }; sourceFamily: string;
};
export type CoachesData = { radiusM: number; window: { from: string; until: string }; departures: CoachDeparture[] };
/** Address */
export type Address = {
  street: string | null; number: string | null; postcode: string | null; place: string | null; land: string | null; location: LatLon; dataAsOf?: string | null;
  /** Proposed: the OSM object the row came from (today's osmType). */
  osmType?: OsmType | null;
  /** The named things mapped at the address, those that carry it first. */
  objects?: AddressObject[];
};
/** A named thing OpenStreetMap maps at an address. */
export type AddressObject = CarParkRule & PlaceFacts & NearStreet & { /** Car parks of this name there have different rules: the rule is then null. */ hasSeveralRules?: boolean; name: string | null; alsoNamed: string[]; /** "office=ngo", in the order met. */ kinds: string[]; distanceM: number; ownAddress: boolean };
export type AddressData = { addresses: Address[] };
/** FuelStation */
export type FuelPrice = { fuel: string; priceEur: number; reportedAt: string; current: boolean };
export type FuelStation = { id: string; name: string | null; brand: string | null; location: LatLon; distanceM?: number; openingState: string; prices: FuelPrice[] } & OpeningFacts;
/** FuelStationData (getFuelStation): one station with its postal address. */
export type FuelAddress = { street: string | null; number: string | null; postcode: string | null; place: string | null };
export type FuelStationData = OpeningFacts & { id: string; name: string | null; brand: string | null; location: LatLon; address: FuelAddress | null; aroundTheClock: boolean; openingState: string; prices: FuelPrice[] ;
  /** Proposed (today's detail_refreshed_at and its freshness): when the station's opening hours were last read. */
  hoursRefreshedAt?: string | null; hoursFreshness?: "fresh" | "stale" | null;
};
/** OSMFuelStation (listFuelOptions osmWithoutPrice): a station OpenStreetMap maps and the price feed does not hold. */
export type OsmFuelStation = PlaceFacts & NearStreet & { name: string | null; brand: string | null; address: FuelAddress | null; location: LatLon; distanceM: number; sourceFamily: string };
/** A price as the operator publishes it, never converted (API 2.28.0). `tax`: included, excluded or not_stated. */
export type ChargingAmount = { amount: number; currency: string; tax: string; taxRate: number | null };
/** A fee by time: from and until which minute, and what the minutes count from only as the operator says it. */
export type TimeFee = {
  perMinute: ChargingAmount; capAmount: number | null; fromMinute: number | null; toMinute: number | null; countsFrom: string;
  hours: { from: string; to: string; days: string[]; zone: string }[]; validFrom: string | null; validUntil: string | null;
  texts: { language: string; text: string }[]; textTranslation?: MessageTranslation;
};
/** ChargePoint.prices: null values are not published; no time fee is none published, not "no further fee". */
export type ChargingPrices = { perKwh: ChargingAmount | null; perMinute: ChargingAmount | null; perSession: ChargingAmount | null; timeFees: TimeFee[]; updatedAt: string | null };
/** API 2.42.0: what is stated of the use of a point (null: nothing); of a site, true where ONE point states it true, false where one states it false and none true. */
export type ChargeTerms = { open247: boolean | null; card: boolean | null; free: boolean | null; public: boolean | null };
/** ChargingSite */
export type ChargingSite = PlaceFacts & {
  terms?: ChargeTerms;
  id: string; name: string | null; operator: string | null; location: LatLon; distanceM?: number; access: string;
  summary: { chargePoints: number; availableNow: number | null; maxPowerKw: number | null };
  /** Each point and its last report (null: none published, or one that says nothing). */
  chargePoints?: { id: string; current: string | null; maxPowerKw: number | null; availability: { state: string; observedAt: string } | null; /** API 2.42.0: what is stated of the point itself. */ terms?: ChargeTerms; /** API 2.28.0: null, the operator publishes no price. */ prices?: ChargingPrices | null }[];
  /** Only with group=place: the place the item stands for (its name is then the place's label: name and address). */
  place?: ChargingPlace;
  /** When the site's own data (not its live status) was published, as its source states it: a time, or a date alone. */
  sourceVersion?: string | null;
};
export type ChargingAddress = { street: string | null; number: string | null; postcode: string | null; city: string | null };
/** ChargingPlace: the records of one place folded into one item (listChargingOptions group=place). */
export type ChargingPlace = {
  siteId: string; siteIds: string[];
  address: ChargingAddress | null; reportedAddress?: ChargingAddress; reportedLocation?: LatLon; locatedNear?: string;
  connectors: { type: string; count: number; powerKw: number | null }[];
  /** null: no record publishes a price per kWh (never 0). */
  price: { amount: number; /** not_stated since API 2.38.0: the source says nothing of the tax. */ basis: PriceBasis; currency: "EUR" } | null;
  /** API 2.26.0: whether a point has a fee beside its price per kWh. */
  furtherFee?: boolean;
  /** API 2.28.0: all prices of the point with the lowest price per kWh, and whether other points' differ. */
  priceWithFees?: ChargingPrices | null; pricesDiffer?: boolean; feesDiffer?: boolean;
  /** null: no point has a status (unknown, never 0). stale: no point is current; the counts are the last known, as of observedAt. */
  status: { free: number; occupied: number; outOfOrder: number; total: number; observedAt: string; stale: boolean } | null;
  fromRegister: boolean; registerReleasedOn: string | null; sourceEnded: boolean;
};
/** HydrogenData */
export type HydrogenStation = {
  name: string | null; operator: string | null; brand: string | null; distanceM: number; location: LatLon;
  /** The publisher's address, refill solutions and opening periods, verbatim; null when not published. */
  address?: unknown; refill?: unknown; opening?: unknown; providerUpdatedAt: string | null;
};
export type HydrogenData = { stations: HydrogenStation[]; nearest: HydrogenStation | null };
/** MotorwayCarParksData: the car parks OpenStreetMap maps within 1 km of a motorway's junctions; `distanceM` from the junction. */
export type MotorwayCarPark = CarParkRule & PlaceFacts & NearStreet & {
  id: string; name: string | null; street: string | null; houseNumber: string | null; location: LatLon; distanceM: number; junction: { number: string | null; name: string | null };
};
export type MotorwayCarParks = { road: string; carParks: MotorwayCarPark[]; notListed: number };
/** OSMCarPark (ParkingMeta.around.osmCarParks): an OpenStreetMap car park (ODbL), no capacity, no occupancy. */
export type OsmCarPark = CarParkRule & PlaceFacts & NearStreet & {
  id: string; name: string | null; operator: string | null; street: string | null; houseNo: string | null; zip: string | null; town: string | null;
  location: LatLon; distanceM: number;
};
/** ParkingMeta.around: null fields where not read (a lorry or rest-area question, a key without OpenStreetMap). */
export type ParkingAround = {
  osmCarParks: OsmCarPark[] | null;
  /** API 2.39: which page osmCarParks is; its total counts them before same-named ones are joined. */
  osmPage?: { total: number; nextCursor: string | null; hasMore: boolean };
  osmDataAsOf: string | null; roadContext: ParkingContextItem[] | null;
} | null;
/** The publisher's facts of an entry, as published. */
export type ContextFacts = Readonly<Record<string, unknown>> | null;
/** ParkingContextItem: a town's coach place or on-street bay beside the parking sites; kindTotal and kindVariants count its kind around the point. */
export type ParkingContextItem = { id: string; lastReadAt?: string; providerUpdatedAt?: string | null; kind: string; variant: string | null; name: string | null; ref: string | null; detail: string | null; facts: ContextFacts; distanceM: number; kindTotal: number; kindVariants: Readonly<Record<string, number>> | null; sourceFamily: string; publishedSeenAt?: string };
/**
 * RoadContextData (listRoadContext): what road authorities and cities publish around a point beside their messages. A kind's
 * `name` is what its source calls it, where one does. An entry's `providerUpdatedAt` is its publisher's own date, `lastReadAt`
 * our last read of its list; `publishedSeenAt`, all an older API sends, is a read of ours too.
 */
export type RoadContextItem = { id: string; lastReadAt?: string; providerUpdatedAt?: string | null; variant: string | null; name: string | null; ref: string | null; detail: string | null; detourState: string | null; validTo: string | null; facts: ContextFacts; distanceM: number; sourceFamily: string; publishedSeenAt?: string };
export type RoadContextKind = { kind: string; name?: string | null; radiusM: number; total: number; items: RoadContextItem[] };
export type RoadContextData = { kinds: RoadContextKind[]; cameras: { radiusM: number; total: number; items: { id: string; label: string | null; distanceM: number; sourceFamily: string }[] } };
/** MotorwayParkingMeta.scope (ParkingScope): what listMotorwayParking keeps over every page, whatever limit asks. `sites` still counts the sites of a family that needs terms (a page of only such sites is answered empty, they are counted here); a report the terms hold back counts as none, so such a site is one of `withoutOccupancy`. */
export type ParkingScope = { sites: number; withoutOccupancy: number };
/** API 2.39: what a car park's publisher states of it; null: not stated; absent before that release. */
export type ParkingFacts = PlaceFacts & { note?: string | null; address?: FuelAddress | null; addressText?: string | null; factsUpdatedAt?: string | null; factsReadAt?: string | null };
/** ParkingSite */
export type ParkingSite = ParkingFacts & {
  id: string; name: string | null; operator: string | null; kind: string; location: LatLon; distanceM?: number | null;
  /** `percent`: how full, as the source publishes it, where it states no counts (the Toll Collect SID: free and total always null). */
  occupancy: { free: number | null; total: number | null; percent?: number | null; state: string; observedAt: string | null } | null; termsRequired: boolean;
  /** The family of the site's own source; its credit is in meta.attribution. */
  sourceFamily?: string;
  /** With include=forecast: how full the site's publisher forecasts it to be, by the hours of the day; never a count of now. */
  forecast?: ParkingForecast | null;
};
/** ParkingForecast: its bands (local times; toTime earlier than fromTime runs over midnight) from the current hour on, and the day its edition is valid from. */
export type ParkingForecast = { bands: { class: string; fromTime: string; toTime: string }[]; validFrom: string; sourceFamily: string };
/** CityTrafficData (listCityTraffic): the measured state of a city's streets around a point, and its counting sites. */
export type CityTrafficData = { radiusM: number; states: CityTrafficState[]; counts: CityCount[]; countsTotal: number };
export type CityTrafficState = {
  sourceFamily: string; measuredUtc: string;
  /** False: the source lists only what does not flow; a segment it leaves out is flowing or not measured. */
  listsAll: boolean;
  counts: { level: string; word: string; count: number }[]; notFlowing: number;
  segments: { level: string; word: string; speed: number | null; since: string | null; street: string | null; streetClass: string | null; streetClassCode: string | null; distanceM: number }[];
};
export type CityCount = {
  sourceFamilies: string[]; name: string | null; street: string | null; distanceM: number; countedFrom: string | null; countedTo: string | null;
  vehicles: number | null; heavyVehicles: number | null;
  directions: { direction: string | null; directionCode: string | null; vehicles: number | null; usualVehicles: number | null }[];
  usual: { vehicles: number; basis: string; dayKind: string; fromTime: string; toTime: string; days: number; month: string | null } | null;
  usualMissing: string | null; percentOfUsual: number | null;
};
/** SpeedData */
export type SpeedCamera = { id: string; kind: string; enforces: string | null; street: string | null; locationLabel: string | null; municipality: string | null; direction: string | null; limitKmh: number | null; lorryLimitKmh: number | null; firstDay: string | null; lastDay: string | null; dataAsOf: string | null; staleYear: number | null; location: LatLon | null; sourceFamily: string;
  /** API 2.26.0: why the town checks there (its own words), what it counted and in which days, the office that answers questions, the publisher's page, and what the row rests on. */
  reason?: string | null; counts?: { from: string; to: string; cases: number | null; checks: number | null; vehicles: number | null; violations: number | null } | null;
  office?: { phone: string | null; email: string | null } | null; publisherUrl?: string | null; basis?: string;
};
export type SpeedData = { official: SpeedCamera[]; officialTotal: number; osm: SpeedCamera[]; osmTotal: number };
/** Poi, PoiPage */
export type Poi = CarParkRule & PlaceFacts & NearStreet & {
  name: string | null; brand?: string | null; location: LatLon; dataAsOf?: string | null; category: string; kind: string | null; street: string | null; number: string | null; postcode: string | null; place: string | null; distanceM: number | null;
  /** Proposed (today's): the nearest address of an object without one (another OSM object's, said as such), and the Land of its extract (AGS key) where it vouches for it. */
  nearestAddress?: { street: string | null; number: string | null; postcode: string | null; place: string | null; distanceM: number } | null;
  landCode?: string | null;
};
/** NearbyData */
export type NearbyNeed = { need: string; radiusM: number; widened: boolean; places: NeedPlace[]; total?: number };
export type NeedPlace = PlaceFacts & NearStreet & { name: string | null; kind: string; street: string | null; houseNo: string | null; distanceM: number };
export type NearbyFuelStation = { name: string | null; brand: string | null; distanceM: number; prices: FuelPrice[] };
export type NearbyJunction = { name: string | null; road: string | null; number: string | null; distanceM: number; location: LatLon };
/** NearbyPartStatus (NearbyMeta.parts) */
export type NearbyPart = "fuel" | "charging" | "parking" | "station" | "junction" | "motorways" | "needs" | "city_places";
export type NearbyPartStatus = { part: NearbyPart; status: PartStatus; problemType?: string };
/** Every category is optional: a category that is not ok (or not asked) is absent, and named in meta.parts. */
export type NearbyData = {
  fuel?: NearbyFuelStation[]; charging?: ChargingSite[]; parking?: ParkingSite[]; stations?: Station[]; junctions?: NearbyJunction[];
  /** With fuel (API 2.0.4): OpenStreetMap's filling stations (ODbL) in the radius with no priced station within 300 m, nearest first, three at most; credited in meta.attribution. */
  osmFuel?: OsmFuelStation[];
  /** Proposed (today's): the charging point register's release where a register row is among the charging rows shown. */
  chargingRegister?: { releasedOn: string | null } | null;
  /** Proposed (today's PARKING_OSM_NEAR): car parks OpenStreetMap maps near the point (ODbL, no capacity or occupancy). */
  osmParking?: ({ id: string; name: string | null; distanceM: number } & CarParkRule & PlaceFacts & NearStreet)[];
  /** API 2.39: how many car parks OpenStreetMap maps in the radius. */
  osmParkingTotal?: number;
  /** total: API 2.1.1, the need's places within radiusM in all, of which places lists the nearest. */
  needs?: NearbyNeed[];
};
/** SharingData */
export type SharingStation = {
  id: string; name: string | null; systemLabel: string | null; system: string; distanceM: number; location: { lat: number; lon: number }; sourceFamily: string;
  bikes: number | null; electricBikes: number | null; freeDocks: number | null; available: boolean; current: boolean;
  renting: boolean | null; virtual: boolean | null; countedAt: string | null; reportedAt: string | null;
};
export type SharingVehicle = { distanceM: number; propulsion: string | null; rangeLeftM: number | null; vehicleType: string | null; sourceFamily: string };
export type SharingData = { stations: SharingStation[]; stationsInRadius: number; vehicles: { count: number; electric: number; atLeast: boolean; nearest: SharingVehicle[] } };
/** MessageTranslation: `text` only when `state` is "done" ("pending" is being made, "none" cannot be); `machine`: a machine made it, which is said. */
export type MessageTranslation = { state: string; language: string; text: string | null; machine: boolean };
/** WorkFacts (API 2.28.0): what a city or Land states of its roadworks; null is not published. The words are the publisher's, German. */
export type WorkFacts = {
  remainingWidthM: number | null; maxWeightT: number | null; speedLimitKmh: number | null; hoursText: string | null; hoursTextTranslation?: MessageTranslation;
  from: string | null; to: string | null; closedPaths: string[] | null; explanation: string | null; explanationTranslation?: MessageTranslation; publisherPage: string | null;
};
/** WordsPhase (API 2.26.0): the phase of the works an entry's words are of, where the publisher tells the works in phases with their own times. */
export type WordsPhase = { from: string | null; until: string | null; state: PhaseState };
/** A section of roadworks its publisher states in several rows of the same words: what differs between them. */
export type RoadSection = {
  id: string; kind: string; severity: string; validity: { from: string | null; until: string | null }; location: LatLon; distanceM: number;
  place: string | null; lanes: { closed: number | null; total: number | null } | null; lengthM: number | null; workFacts?: WorkFacts | null;
};
/** RoadSituation */
export type RoadSituation = {
  id: string; kind: string; severity: string; road: string | null; direction: string | null; directionText: string | null;
  validity: { from: string | null; until: string | null }; headline: string; description: string | null; delayMin: number | null; lengthM: number | null; distanceM?: number;
  /** API 2.26.0: the phase the description is of; absent when it is of the whole works. */
  wordsPhase?: WordsPhase;
  /** API 2.28.0: the facts of a city's or Land's works; absent when it states none. */
  workFacts?: WorkFacts | null;
  lanes?: { closed: number | null; total: number | null } | null;
  /** The next API release: the sections of a city's or Land's works told once, this entry's own among them; absent for a work of one row. */
  sections?: readonly RoadSection[];
  subtitle?: string | null; sourceFamily?: string; /** The other families that state this same situation, each to be credited; absent when one does. */ alsoFrom?: readonly string[];
  /** For an entry of the road operator, the list it published it in; null for any other source's. */
  autobahnList?: string | null;
  /** The next API release: who worded headline; null when headline is empty. Absent before it. */
  headlineBy?: string | null;
  /** The next API release: a headline ViaFrei worded, in the language asked; absent for German and for a publisher's. */
  headlineTranslation?: { language: string; text: string };
  /** The description, and a city roadwork's title, in the language asked; absent for German and where the licence permits none. */
  descriptionTranslation?: MessageTranslation;
  titleTranslation?: MessageTranslation;
  /** Proposed (today's segments): the sections the Autobahn GmbH publishes this one site as, merged into this entry. */
  segments?: number;
  /** Proposed (today's phase dates): the phase's end and the whole measure's, as the description states them (Berlin stamps). */
  phase?: { end: string | null; measureEnd: string | null } | null;
  /** Proposed (today's descriptionShown): the description's first two kept lines, cut as today cuts them. */
  descriptionShown?: string | null;
  /** Proposed (today's GistFacts): what the description and subtitle state apart from their prose, said in English. */
  facts?: RoadFacts | null;
  /** Proposed (today's abnormal traffic type): the Autobahn GmbH's type of a jam, said as today's term. */
  trafficType?: string | null;
  /** Proposed (today's jamStructured): a jam's end and length, its trend, the hour's usual and how long jams here last. */
  jam?: RoadJam | null;
  /** Chainage along the road (API RoadSituation.position); null when it cannot be placed on its road. */
  position?: { fromKm: number | null; toKm: number | null; junctionFrom: string | null; junctionTo: string | null } | null;
  location?: { lat: number; lon: number } | null;
  /** The nearest town of 10,000 people or more to its junction, within 10 km (near the works, not where they are), and the key of the Land it lies in; null where the API gives none. */
  town?: { name: string } | null;
  state?: string | null;
  /** API 2.42.0: the municipality of location where no junction places the entry: `inside` it, or its centre is the nearest; absent where none is found. */
  nearMunicipality?: { name: string; district: string | null; inside: boolean; distanceM: number };
  /** API 2.33.0: true when location is the point of a location code, so approximate; absent otherwise. */
  positionApproximate?: boolean;
  /** API 2.1.1: what a closure closes where its publisher says (a junction's ramp, or the carriageway); null for any other kind and where unsaid. */
  closureScope?: "ramp" | "carriageway" | null;
};
/** Proposed (today's check_road_status by road number): the window's tally, the page's entries, the rest, the sources that answered, the guidance. */
export type RoadStatus = {
  counts: { closed: number; restricted: number; planned: number; current: number; currentBy: string[] };
  /** The window's end; null for "right now" (horizon 0). */
  windowEnd: string | null;
  items: RoadStatusItem[];
  hidden: number; hiddenClosures: number;
  /** A higher limit would show every entry (today: limit below the most and the tally within it). */
  canRaise: boolean;
  sourcesAnswered: { label: string; asOf: string | null }[];
  guidance: RoadGuidance[];
  /** Planned or current roadworks are among the tally: they carry no coordinates, so the answer is by road. */
  plannedByRoad: boolean;
};
/** API 2.0.4's MotorwayData.roadStatus, as the contract sends it; check_road_status reads it into RoadStatus. */
export type ApiRoadStatus = {
  windowEnd: string;
  counts: { closed: number; restricted: number; planned: number; programme: number; current: number; total: number; currentFamilies: string[] };
  items: ApiRoadStatusItem[];
  hidden: number; hiddenClosures: number; canRaise: boolean;
  sourcesAnswered: { sourceFamily: string; asOf: string | null }[];
  guidance: { title: string | null; titleEnglish: string | null; words: string | null; wordsEnglish: string | null; titleTranslation?: MessageTranslation; wordsTranslation?: MessageTranslation; from: string | null; to: string | null; via: string | null; until: string | null }[];
  plannedWorksHaveNoCoordinates: boolean;
};
/** API 2.0.4's RoadStatusItem: the fields check_road_status says. */
export type ApiRoadStatusItem = {
  status: string; term: string; sourceFamily: string; road: string; kind: string | null;
  title: string | null; subtitle: string | null; description: string[]; place: string | null; detail: string | null;
  /** In the language asked; the road operator's `description` has none. */
  titleTranslation?: MessageTranslation; placeTranslation?: MessageTranslation; detailTranslation?: MessageTranslation;
  /** The sections the road operator publishes the site as; 0 for another source's entry. */
  segments: number;
  from: string | null; to: string | null; measureTo: string | null;
  /** API 2.26.0: the phase detail is of; absent when it is of the whole works. */
  wordsPhase?: WordsPhase;
};
/** One entry of a road's page: today's label, whether the road is named (a Land or local publisher), the publisher's words (withheld: too long and not to be cut) and, where they are a translation, who made it (`by`) and the German (`original`), the facts, the span. */
export type RoadStatusItem = { label: string; road: string; namedRoad: boolean; shown: string; by?: "machine" | "table"; original?: string; withheld?: true; facts: RoadFacts | null; from: string | null; to: string | null; measureTo: string | null; wordsPhase?: WordsPhase };
/** The Autobahn GmbH's traffic guidance (strategic routing) switched on for the road. */
export type RoadGuidance = { title: string | null; titleEn: string | null; words: string | null; wordsEn: string | null; titleTranslation?: MessageTranslation; wordsTranslation?: MessageTranslation; from: string | null; to: string | null; via: string | null; until: string | null };
/** Proposed: today's jam detail (JamDetail, as jamStructured sends it). */
export type RoadJam = {
  lengthKm: number | null; endText: string | null; endPlace: { km: number | null; side: string; place: string } | null;
  trend: { direction: JamDirection; metric: JamMetric; earlier: { at: string; value: number } } | null;
  usual: { verdict: string; weeks: number; jamWeeks: number; weekday: number; hour: number } | null;
  howLong: { cases: number; fromHours: number; toHours: number; dayKind: string; weeks: number } | null;
  routeRecommendations: string[];
};
/** Proposed: today's facts of a road entry (GistFacts), the points already named in English. */
export type RoadFacts = {
  between?: { from: string; to: string }; posts?: { fromKm: number; toKm: number }; towards?: string; lengthKm?: number;
  lanes?: string; hardShoulderClosed?: boolean; maxSpeedKmh?: number; maxWidthM?: number; queueKm?: number;
};
export type LampReason = { reason: string; lamp: string; count: number };
export type FamilyCount = { sourceFamily: string; situations: number };
export type RoadCoverage = { registered: boolean; roadType: string; families: string[] };
export type RoadConditionsData = {
  /** The circle read around a point (listRoadConditions); absent for a road or a Land. */
  area?: { at: LatLon; radiusM: number } | null;
  lamp: string; lampReason: string | null; lampReasons?: LampReason[]; counts?: FamilyCount[]; coverage?: RoadCoverage | null; situations: RoadSituation[];
  /** Proposed (today's ampel reasonsTotal): the lamp's reasons after the fold, the first one said among them. */
  lampReasonsTotal?: number;
  /** Proposed (today's road-wide headline): the road's figures, the police/Land messages and the announced ones beside them. */
  roadWide?: RoadWide | null;
  /** Proposed (today's planned-now lines): the short-duration roadworks the Autobahn GmbH plans in force now, in the publisher's words. */
  plannedNow?: { where: string | null; window: { from: string | null; to: string | null } }[];
  /** API 2.0.4: the road status by road number (MotorwayData.roadStatus); null when the key may read none of its sources. */
  roadStatus?: ApiRoadStatus | null;
  /** API 2.1.1, a Land's read: per road, the situations the same filters keep on it outside the Land, counted, never listed. */
  elsewhere?: { road: string; situations: number }[];
};
/** Proposed: today's road-wide figures (check_autobahn_traffic's Counts, policeCountsText and the NRW traffic state). */
export type RoadWide = {
  asOf: string;
  jams: number; warnings: number; closures: number; roadworks: number;
  police: { jams: number; closures: number; restrictions: number; roadworks: number; reports: number };
  announced: { from: string | null; closures: number; roadworks: number; reports: number };
  /** The measuring sites on the road (NRW's traffic state), null where none measures it. */
  measured: { sites: number; standstill: number; slow: number; heavy: number; free: number; laneSites: number; near: string[]; measuredAt: string | null } | null;
};
/** LorryRule */
export type LorryRule = { layer: string; kind: string | null; road: string | null; street: string | null; municipality: string | null; publishedText: string | null; value: number | null; unit: string | null; direction?: string | null };
/** DrivingRulesData */
export type DrivingRule = { id: string; text: string; legalBasis: string | null; sourceUrl: string | null; reviewedOn: string; unconfirmed: string | null;
  /** What is to be known of the legal basis ("the per-mille values come from case law"); null for nothing. */
  basisNote?: string | null;
  /** API 2.42.0: the texts in the language asked, from the API's own reviewed table, never a machine's; absent for de and en, and in a release before. */
  textTranslation?: MessageTranslation; basisNoteTranslation?: MessageTranslation; unconfirmedTranslation?: MessageTranslation;
};
/** With topic lez and a city: the curated list's entry, or the asked city uncovered (zone null). */
export type ZoneCity = { name: string; zone: string | null; plakette: string | null; covered: boolean };
/** With topic lez and a position: the platform's verdict. */
export type ZoneVerdict = { kind: "inside" | "transfer" | "outside" | "unknown"; distanceM: number | null; zone?: string | null; /** The zone's name to show. */ zoneName?: string | null; liftedOn?: string | null };
/** RulesZone: a published zone row of a rules answer with a position (its key is `zone` of the verdict). */
export type RulesZone = { key: string; name: string | null; /** API 2.42.0: the name to show, never the register's key. */ label?: string; city: string; inside: boolean; distanceM: number; role?: string };
export type DrivingRulesData = { topic: string; title: string; /** API 2.42.0, as textTranslation. */ titleTranslation?: MessageTranslation; rules: DrivingRule[]; reviewedOn: string; disclaimer: string; zoneCity?: ZoneCity; zoneVerdict?: ZoneVerdict; zones?: RulesZone[] };
/** DisruptionData */
export type DisruptionAlert = { header: string | null; headerTranslation?: MessageTranslation; lines: string[]; inForceFrom: string | null; inForceUntil: string | null };
/**
 * DisruptionPunctuality (API 2.1): the trips with a delay report in the source's own window, those late at least once by
 * more than lateOverMin minutes, and the same count over the window before (null when the source counted no trip in it).
 */
export type DisruptionPunctuality = {
  code?: string; name: string | null; level: string; windowMin: number; observed: number; late: number; lateOverMin: number; tripsSkippingStops: number; untimed: number;
  medianWorstDelaySeconds: number | null; stopsReporting: number; observedAt: string | null; sourceFamily: string;
  previous: { observed: number; late: number } | null;
};
export type DisruptionData = {
  alerts: DisruptionAlert[]; alertsTotal: number; alertsChecked?: boolean; windowMin: number;
  punctuality: DisruptionPunctuality | null;
  /** Whether any alert source read covers the area's Länder, and when each last published one; null without an area. */
  alertsCoverage?: { covered: boolean; lookbackDays: number; lands: { land: string; alertsSeen: number; newestAlertSeenAt: string | null }[] } | null;
  /** What the static timetable says of the line asked; null without line. */
  line?: { key: string; checked: boolean; inTimetable: boolean } | null;
};
/** WeatherRiskData */
/** The issuer's own English text of a warning (the next API release; absent before it). */
export type WarningText = { headline: string | null; description: string | null; instruction: string | null; sourceFamily: string; unaltered?: boolean };
export type WeatherWarning = {
  headline: string; levelName: string; level: number; hazard: string; validity: { from: string | null; until: string | null }; inForce?: boolean;
  /** The service that issued it. */
  issuer?: string;
  event?: string | null; area?: { name: string | null; cellId: string | null } | null; sourceFamily?: string; published?: string | null;
  /** The next API release's official text and CAP fields; undefined while the API does not send them. */
  description?: string | null; instruction?: string | null; urgency?: string | null; certainty?: string | null; english?: WarningText | null;
  /** The API's word that headline, description and instruction are the issuer's text as published (today's officialSha256 check). */
  unaltered?: boolean;
  /** Proposed (API change list): "derived_from_severity" when the DWD published no level number and the level is mapped from its CAP severity word. */
  levelSource?: string | null;
};
/** One forecast hour of a road-weather station (the next API release). */
export type RoadForecastHour = { validAt: string; runAt: string; roadCondition: number | null; surfaceTempC: number | null };
export type RoadForecastStation = {
  id: string; name: string | null; segmentType: number | null; positionSource: string | null; location: LatLon; distanceM: number;
  hours: RoadForecastHour[]; sourceFamily: string; forecastFamily: string;
};
/** StateWarningsData: the warnings in force in one Land at level 1 or above, one row an event, worst first. */
export type StateWarning = { event: string | null; level: number; notices: number; cells: number; until: string | null };
export type StateWarningsData = { state: string; events: StateWarning[] };
export type WeatherRiskData = { warnings: WeatherWarning[]; /** More warnings hold than the answer lists. */ truncated?: boolean; roadForecast?: RoadForecastStation[] };
/** LocationData's places: the nearest municipality, the nearest district, the district's Land. */
export type LocationPlace = { id: string; name: string | null; code?: string | null; location: { lat: number; lon: number }; distanceM: number | null; sourceFamily: string };
/** LocationData.lowEmissionZone: the verdict, and the zone it is in (inside, transfer) or the nearest (outside). */
export type ZonePlaque = {
  from: "curated_entry" | "national_fact"; entry: string | null; plakette: string | null; covered: boolean | null;
  /** Proposed (today's curated entry): the source it was read from and its open doubt, in the answer's language. */
  sourceName?: string | null; toVerify?: string | null;
};
export type LowEmissionZone = {
  verdict: "inside" | "transfer" | "outside" | "unknown"; zone: string | null; distanceM: number | null; liftedOn?: string | null;
  exemptRoad?: string | null; releasedArea?: string | null; plaque?: ZonePlaque | null; dataDate?: string | null; boundaryReadAt?: string | null;
};
export type LocationAddress = { street: string | null; number: string | null; postcode: string | null; place: string | null; land: string | null; distanceM: number; dataAsOf: string | null };
export type LocationData = {
  address: LocationAddress | null; municipality: LocationPlace | null; district: LocationPlace | null; state: LocationPlace | null;
  lowEmissionZone: LowEmissionZone | null; mayLieOutsideGermany: boolean;
  /** Proposed (today's): the Gemeinde the point lies in (inside) or the nearest Gemeinde point, by its key, with its Kreis and Regierungsbezirk. */
  gemeinde?: { name: string | null; code: string; inside: boolean; kreis: string | null; bezirk: string | null } | null;
  /** Proposed (today's): the nearest motorway junction, from OpenStreetMap or the traffic reports' index (gazetteer). */
  junction?: { name: string | null; road: string | null; number?: string | null; location: LatLon; from: "osm" | "gazetteer" } | null;
};
/** Station */
export type Station = { id: string; name: string | null; location: LatLon; stopCode: string | null; eva: string | null; evaNumbers: string[]; modes?: string[]; distanceM?: number | null; districtCode?: string | null };
/** Board */
export type Departure = {
  line: string | null; category: string | null; destination: string | null; plannedAt: string; expectedAt: string | null; delayMin: number | null;
  platform: string | null; plannedPlatform: string | null; platformChanged: boolean; cancelled: boolean; mode: string;
  /** The live source family of the figure; null without one. */
  realtimeSource?: string | null;
  realtime?: boolean; noForecast?: boolean; routeType?: number | null; trainNumber?: string | null;
  /** The next API release: the further names of a train DB lists under several numbers (a night train's groups of through coaches); absent for every other. */ otherNames?: readonly string[];
};
export type Board = { station: { id: string; name: string | null; stopCode?: string | null; location?: LatLon | null }; window: { from: string; until: string; matched?: number; /** Proposed: how far the loaded timetable reaches, and when it was loaded (today's horizon). */ timetableUntil?: string | null; timetableLoadedAt?: string | null }; departures: Departure[] };
/** TrainBoardData, TrainBoardDeparture */
export type TrainBoardDeparture = {
  line: string | null; category: string | null; number: string | null; destination: string | null; plannedAt: string; expectedAt: string; delayMin: number;
  platform: string | null; plannedPlatform: string | null; platformChanged: boolean; cancelled: boolean;
  /** The next API release: the further names of a train DB lists under several numbers (a night train's groups of through coaches); absent for every other. */ otherNames?: readonly string[];
};
export type TrainBoardData = { eva: string; fresh: boolean; fetchedAt: string | null; ageSeconds: number | null; departures: TrainBoardDeparture[]; capped?: { more: number; until: string } | null; /** Read in part: a plan hour or the changes missing. */ degraded?: boolean };
/** RefreshData */
export type RefreshState = "pending" | "refreshed" | "none_due" | "refused" | "failed";
export type RefreshData = { id: string; source: string; state: RefreshState; settledAt: string | null; reason: string | null; reused: boolean };
/**
 * How a lift or an escalator is called. API 2.42.0 gives `place`, where it is without the word of its kind and its own
 * number (null: position says nothing else), and its translation. `descriptionShown` false: its source asks that position
 * is not shown, and `label`, its number, is what to call it.
 */
export type UnitName = {
  position: string | null; positionTranslation?: MessageTranslation; place?: string | null; placeTranslation?: MessageTranslation;
  descriptionShown?: boolean; label?: string | null; /** DB's equipment number of the unit; null where its source gives none. */ equipmentNo?: string | null;
};
/** StationFacilitiesData */
export type StationFacilitiesData = {
  station: { name: string }; counts: { active: number; inactive: number; unknown: number };
  facilities: (UnitName & {
    id: string; kind: string; state: string;
    /** Proposed (today's): the operator's own explanation of the state ("not monitored", "under maintenance"). */
    stateExplanation?: string | null;
    /** Proposed (today's): another unit at the station has the same kind and name, so the answer names its number. */
    nameShared?: boolean;
    /** The family of the unit's source; its credit is in meta.attribution. */
    sourceFamily?: string;
  })[];
  /** Proposed (today's platform block, DB OpenStation's inventory): per station, its platforms' accessibility. */
  platforms?: PlatformAccess | null;
};
export type Limitation = "yes" | "partial" | "no" | "unknown";
export type PlatformAccess = {
  /** DB's newest publication day of the rows used, a Berlin calendar date (YYYY-MM-DD). */
  releasedOn: string | null;
  stations: {
    name: string | null; station: { stepFree: Limitation; wheelchair: Limitation } | null;
    stepFreeCounts: Record<Limitation, number>; total: number;
    list: { name: string | null; tracks: string[]; stepFree: Limitation; wheelchair: Limitation; tactileGuidance: Limitation; levelBoarding: Limitation; stated: boolean; heightCm: { min: number; max: number } | null }[];
  }[];
};
/** WatchData */
export type WatchData = { watchId: string; uri: string; kind: string; key: string; condition?: Record<string, unknown>; from: string; until: string; ended: boolean; note: string | null; situations: RoadSituation[] };
/** SourceRow */
export type SourceRow = { family: string; domain: string; publisher: string; attribution: string; licence: string; licenceUrl: string; status: string };
/** PlacesCoverageData */
export type PlacesCoverageData = { kinds: { kind: string; count: number }[]; lands: { code: string; name: string }[]; addresses: { land: string | null; dataAsOf: string | null }[] };
/** ParkingBaysData (listParkingBays) */
export type ParkingBay = {
  id: string; kind: string; publisherKind: string | null; street: string | null; houseNumber: string | null; postcode: string | null; city: string | null;
  lat: number; lon: number; distanceM: number; sensor: boolean; state: string | null; messageAt: string | null; spaces: number | null; reservedWhen: string | null; sourceFamily: string;
};
export type ParkingBayCounts = { total: number; sensors: number; free: number; occupied: number; unknown: number; staticSites: number; staticSpaces: number };
export type ParkingBaysData = { kind: string; counts: ParkingBayCounts; bays: ParkingBay[] };

/** API 2.39: what DB's register states of a station's facilities (each it has or has not), its telephone and its staffed services. */
export type StationFacility = "parking" | "bicycleParking" | "localPublicTransport" | "publicFacilities" | "lockerSystem" | "taxiRank" | "travelNecessities" | "wifi" | "travelCentre" | "railwayMission" | "dbLounge" | "lostAndFound" | "carRental";
export type StationService = "information_desk" | "local_service" | "mobility_service";
export type StationStaff = OpeningFacts & { service: string; onSite: boolean | null; meetingPoint: string | null };
export type StationServices = { facilities?: { facility: string; present: boolean }[]; servicePhone?: string | null; mobilityService?: string | null; staff?: StationStaff[] };
/** getStationPage, as describe_station says it (pageFromApi reads the API's StationPageEnvelope.data into it): today's station page, its sections built by the page's own rules. */
export type RailLamp = "red" | "yellow" | "green" | "unknown";
export type RailReason = { kind: "late" | "cancelled" | "median" | "platform" | "alert" | "sight" | "line"; n?: number; of?: number; side?: "dep" | "arr" | "both"; min?: number; line?: string; long?: boolean; lamp?: RailLamp };
export type StationPageLift = { kind: string; description: string | null; descriptionTranslation?: MessageTranslation; place?: string | null; placeTranslation?: MessageTranslation; tracks: string[]; state: "active" | "inactive" | "unknown"; reason: string | null; resumeAt: string | null };
export type StationPageDeparture = { planned: string; line: string | null; destination: string | null; platform: string | null; plannedPlatform: string | null; delayMin: number | null; cancelled: boolean; noForecast: boolean; replacementBus: boolean; otherNames?: readonly string[] };
export type StationPageAlert = { header: string; headerTranslation?: MessageTranslation; lines: string[]; atStation: boolean; until: string | null };
export type StationPagePlatform = { tracks: string[]; name: string | null; lift?: "ok" | "unknown" | "none" | "out"; stepFree?: Limitation; heightCm?: { min: number; max: number } | null };
export type StationPageSection = {
  id: "header" | "rail_ampel" | "step_free_now" | "lifts" | "platforms" | "departures" | "service_alerts" | "parking_charging";
  /** Null where the API gives the section no time of its own. */
  asOf: string | null; sources: string[];
  name?: string; street?: string | null; zipcode?: string | null; city?: string | null; land?: string | null; category?: number | null; evaNo?: string | null;
  lamp?: RailLamp; reasons?: RailReason[]; lines?: { line: string; long: boolean; lamp: RailLamp }[];
  platforms?: StationPagePlatform[]; blocked?: StationPagePlatform[]; steplessAccess?: "yes" | "partial" | "no" | "unknown" | null;
  units?: StationPageLift[]; rows?: StationPageDeparture[]; alerts?: StationPageAlert[];
  facilities?: string[]; services?: StationServices; point?: LatLon | null;
};
/** pageUrl: null for a stop DB's register does not hold that no station page lists (API 2.0.4). */
export type StationPage = { station: { name: string }; pageUrl: string | null; sections: StationPageSection[] } | null;

/** StationPageEnvelope.data, as API 2.0.4 sends it: each section's content under its own key (PageSection, PageLift, PlatformAccess). */
type Access = "yes" | "partial" | "no" | "unknown";
export type ApiPagePlatform = { tracks: string[]; name: string | null; lift: "ok" | "out" | "unknown" | "none" };
export type ApiPageSection = {
  id: StationPageSection["id"]; asOf: string | null; sources: string[];
  header?: { name: string; stationNo: string | null; eva: string | null; evaNumbers: string[]; slug: string | null; street: string | null; zipcode: string | null; city: string | null; land: string | null; category: number | null };
  railAmpel?: { lamp: RailLamp; trips: number; reasons: RailReason[]; lines: { line: string; long: boolean; lamp: RailLamp }[] };
  stepFreeNow?: { platforms: ApiPagePlatform[]; blocked: ApiPagePlatform[]; steplessAccess: string | null };
  lifts?: (UnitName & { id: string; kind: string; state: "active" | "inactive" | "unknown"; equipmentNo: string | null })[];
  platforms?: { releasedOn: string | null; stations: { name: string | null; total: number; list: { name: string | null; tracks: string[]; stated: boolean; facts: { stepFree: Access }; heightCm: { min: number; max: number } | null }[] }[] };
  departures?: { plannedAt: string; line: string | null; category?: string | null; mode?: string; routeType?: number | null; trainNumber?: string | null; destination: string | null; platform: string | null; plannedPlatform: string | null; platformChanged: boolean; delayMin: number | null; cancelled: boolean; noForecast: boolean; otherNames?: readonly string[] }[];
  alerts?: StationPageAlert[];
  facilities?: { flags: string[]; location: LatLon | null } & StationServices;
};
/**
 * pageUrl: a register station's page; for a stop the register does not hold, its page under the nearest station page
 * that lists it (…/station/<slug>/stop/<key>), or null where none lists it (API 2.0.4). An unknown id answers 404.
 */
export type ApiStationPage = { pageUrl: string | null; sections: ApiPageSection[] } | null;
