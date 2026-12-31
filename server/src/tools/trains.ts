/**
 * get_train_departures: a DB railway station's live board, through the API. The station's EVA numbers come
 * from the API's station search (Station.eva, Station.evaNumbers; an `eva_no` asks that number alone). For
 * each number the server asks the API's live refresher for a fresh board (createRefresh, source
 * train-board-de, subject {eva}), waits a short bounded time for the refresh to settle (getRefresh), and
 * answers from the board the API then holds (getTrainBoard). A board that is not fresh is never shown as
 * current: the answer says when the newest board held was fetched. A stop that is no DB station has no EVA
 * number; its board is the API's own departure board (listStationDepartures).
 *
 * structuredContent keeps the server's earlier shape: station, evaNo, evaNos, windowMin, categories when asked,
 * and departures (line, category, destination, plannedAt, expectedAt, delayMin, platform, plannedPlatform,
 * platformChanged, cancelled); a board that is not current lists none and says
 * `dbTimetables: { answered: false, reason: "unavailable" }`.
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { ApiError, refusesValue, type DataMeta, type Envelope } from "../api/client.js";
import type * as T from "../api/types.js";
import { log, redact } from "../log.js";
import { berlinDateTime, berlinTime, localDay, toolError, toolResult, type Language, pick } from "../presentation.js";
import { num, str, strs, type Handler, type ToolContext } from "./context.js";
import { alsoNamed, beyondTimetable, noTimetable } from "./departure-words.js";
import { stationNamed } from "./named-place.js";
import { dateFormat } from "../formatters.js";

/** The live source of the API's refresher that fetches DB Timetables boards. */
export const TRAIN_BOARD_SOURCE = "train-board-de";
/** At most this many parts of a station are asked (a station of several parts files its trains under each). */
export const MAX_BOARD_PARTS = 4;

/** How long a tool call waits for a refresh to settle, and how often it asks again. */
export type RefreshWait = { readonly totalMs: number; readonly pollMs: number };
export const REFRESH_WAIT: RefreshWait = { totalMs: 3_000, pollMs: 250 };


/** How one refresh ended, as far as this call saw it. */
type Outcome = "settled" | "failed" | "timed_out" | "not_asked";

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const failureOf = (err: unknown): { error: string; reason: string } => ({ error: err instanceof ApiError ? err.kind : "error", reason: redact(String(err)) });

/**
 * Asks the refresher for a fresh board of one EVA number and waits until the refresh settles or the wait is
 * spent. A 400 (the refresher refuses the number) and a 429 are the caller's to answer, so they are thrown;
 * any other refusal of the ask (scope, a switched-off source, an API that does not answer) leaves the board
 * to be read as the API holds it.
 */
async function refresh(ctx: ToolContext, eva: string): Promise<Outcome> {
  let r: Envelope<T.RefreshData>;
  try {
    r = await ctx.api.post<T.RefreshData>("createRefresh", { source: TRAIN_BOARD_SOURCE, subject: { eva } });
  } catch (err) {
    if (refusesValue(err, "eva") || (err instanceof ApiError && err.kind === "rate_limited")) throw err;
    log.warn({ eva, ...failureOf(err) }, "train board refresh not asked");
    return "not_asked";
  }
  const deadline = Date.now() + ctx.refreshWait.totalMs;
  let data = r.data;
  while (data.state === "pending" && Date.now() < deadline) {
    await sleep(Math.min(ctx.refreshWait.pollMs, Math.max(0, deadline - Date.now())));
    try {
      data = (await ctx.api.get<T.RefreshData>("getRefresh", { id: data.id })).data;
    } catch (err) {
      log.warn({ eva, ...failureOf(err) }, "train board refresh not read again");
      return "timed_out";
    }
  }
  if (data.state === "pending") return "timed_out";
  if (data.state === "failed" || data.state === "refused") {
    log.warn({ eva, state: data.state, reason: data.reason === null ? null : redact(data.reason) }, "train board refresh did not refresh");
    return "failed";
  }
  return "settled";
}

type Part = { eva: string; outcome: Outcome; board: Envelope<T.TrainBoardData> };

/** The most departures one board read asks (the API's own maximum); the answer still shows `limit` of them. */
export const BOARD_ASK = 50;

/** What one board read asks the API: its window from now to the asked window's end, and the asked train types. */
export type BoardAsk = { readonly durationMin: number; readonly categories: readonly string[] | undefined };

/**
 * The board's window as the API takes it (5 to 120 minutes ahead of now): long enough to reach the end of the
 * asked window, so a `when` later than now still gets the trains of its window. Without this the API's own
 * defaults (5 departures, 60 minutes) cut every board (a busy station's sixth train was never seen).
 */
export function boardMinutes(untilMs: number, nowMs: number): number {
  return Math.min(120, Math.max(5, Math.ceil((untilMs - nowMs) / 60_000)));
}

async function part(ctx: ToolContext, eva: string, ask: BoardAsk): Promise<Part> {
  const outcome = await refresh(ctx, eva);
  // The asked types go to the API too, so its limit counts only them; the window filter below still holds.
  const board = await ctx.api.get<T.TrainBoardData>("getTrainBoard", { eva, limit: BOARD_ASK, duration_min: ask.durationMin, categories: ask.categories });
  return { eva, outcome, board };
}

const lineOf = (d: T.TrainBoardDeparture): string => d.line ?? ([d.category, d.number].filter((x) => x !== null && x !== "").join(" ") || "?");

/** One departure of a DB board in structuredContent. */
const departureStructured = (d: T.TrainBoardDeparture): Record<string, unknown> => ({
  line: lineOf(d), category: d.category, destination: d.destination, plannedAt: d.plannedAt, expectedAt: d.expectedAt, delayMin: d.delayMin,
  platform: d.platform, plannedPlatform: d.plannedPlatform, platformChanged: d.platformChanged, cancelled: d.cancelled, ...(d.otherNames === undefined ? {} : { otherNames: d.otherNames }),
});

const berlinDay = (d: Date): string => dateFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** Always with the day: "18.09. 08:05" / "2026-09-18 08:05" (main presentation/format.ts berlinDatedTime). */
function datedClock(iso: string, language: Language): string {
  const dd = berlinDay(new Date(iso));
  return `${pick(language, { de: `${dd.slice(8, 10)}.${dd.slice(5, 7)}.`, en: dd, ru: localDay(iso, language, false), bg: localDay(iso, language, false), uk: localDay(iso, language, false), ro: localDay(iso, language, false), tr: localDay(iso, language, false) })} ${berlinTime(iso)}`;
}

/** "08:05" on the day of `now`, the dated form on another (main berlinTime). */
const clockAt = (iso: string, now: Date, language: Language): string => (berlinDay(new Date(iso)) === berlinDay(now) ? berlinTime(iso) : datedClock(iso, language));

/** Today's server's words for a DB board (main get_train_departures.ts COPY, get_train_departures.schema.ts). */
function COPY() {
  return {
  de: {
    needStation: 'Bitte station (Bahnhofsname als Freitext) oder eva_no angeben. Hat die Person keinen Bahnhof genannt, bitte fragen, welchen. Zum Beispiel {"station": "Hannover Hbf"}.',
    head: (station: string, window: string) => `Abfahrten ab ${station} (${window}):`,
    headOfType: (station: string, window: string, types: string) => `Abfahrten ab ${station} (${window}, nur ${types}):`,
    nextMinutes: (n: number) => `nächste ${n} Minuten`,
    windowFromTo: (from: string, to: string) => `${from} bis ${to}`,
    withinNext: (n: number) => `in den nächsten ${n} Minuten`,
    withinSpan: (from: string, to: string) => `zwischen ${from} und ${to}`,
    empty: (station: string, within: string) => `Ab ${station} fährt ${within} kein Zug ab.`,
    emptyOfType: (station: string, within: string, types: string) => `Ab ${station} fährt ${within} kein Zug der Art ${types} ab.`,
    capped: (more: number, until: string, limit: number, max: number) =>
      `… und mindestens ${more} weitere bis ${until} — die Tafel zeigt die ersten ${limit}${limit < max ? `; mit limit bis ${max} mehr` : ""}, oder mit when ab einer späteren Zeit.`,
    stationRead: (station: string, eva: string) => `Abgefragt habe ich den Bahnhof ${station} (Bahnhofsnummer ${eva}).`,
    noDestination: "Ziel nicht angegeben",
    platform: (p: string) => `Gleis ${p}`,
    platformChanged: (now: string, was: string) => `Gleis ${now} (statt ${was})`,
    cancelled: "fällt aus",
    onTime: "pünktlich",
    expected: "ca.",
    unavailable: "Die Bahn-Daten sind gerade nicht vollständig erreichbar.",
  },
  en: {
    needStation: 'Give a station name (free text) or an eva_no. If the person named no station, ask which one. For example {"station": "Hannover Hbf"}.',
    head: (station: string, window: string) => `Departures from ${station} (${window}):`,
    headOfType: (station: string, window: string, types: string) => `Departures from ${station} (${window}, ${types} only):`,
    nextMinutes: (n: number) => `next ${n} minutes`,
    windowFromTo: (from: string, to: string) => `${from} to ${to}`,
    withinNext: (n: number) => `in the next ${n} minutes`,
    withinSpan: (from: string, to: string) => `between ${from} and ${to}`,
    empty: (station: string, within: string) => `No train leaves ${station} ${within}.`,
    emptyOfType: (station: string, within: string, types: string) => `No ${types} train leaves ${station} ${within}.`,
    capped: (more: number, until: string, limit: number, max: number) =>
      `… and at least ${more} more until ${until} — the board shows the first ${limit}${limit < max ? `; raise limit up to ${max} for more` : ""}, or set when to a later time.`,
    stationRead: (station: string, eva: string) => `Station asked: ${station} (station number ${eva}).`,
    noDestination: "destination not given",
    platform: (p: string) => `platform ${p}`,
    platformChanged: (now: string, was: string) => `platform ${now} (instead of ${was})`,
    cancelled: "cancelled",
    onTime: "on time",
    expected: "expected",
    unavailable: "The railway data is not fully reachable right now.",
  }, ru: { needStation: 'Укажите station (название вокзала свободным текстом) или eva_no. Если человек не назвал вокзал, спросите, какой. Например {"station": "Hannover Hbf"}.', head: (station: string, window: string) => `Отправления от ${station} (${window}):`, headOfType: (station: string, window: string, types: string) => `Отправления от ${station} (${window}, только ${types}):`, nextMinutes: (n: number) => `ближайшие ${n} мин`, windowFromTo: (from: string, to: string) => `с ${from} до ${to}`, withinNext: (n: number) => `в ближайшие ${n} мин`, withinSpan: (from: string, to: string) => `между ${from} и ${to}`, empty: (station: string, within: string) => `От ${station} ${within} не отправляется ни один поезд.`, emptyOfType: (station: string, within: string, types: string) => `От ${station} ${within} не отправляется ни один поезд типа ${types}.`, capped: (more: number, until: string, limit: number, max: number) => `… и ещё как минимум ${more} до ${until} — табло показывает первые ${limit}${limit < max ? `; с limit до ${max} больше` : ""}, или с when — с более позднего времени.`, stationRead: (station: string, eva: string) => `Запрошен вокзал: ${station} (номер вокзала ${eva}).`, noDestination: "пункт назначения не указан", platform: (p: string) => `путь ${p}`, platformChanged: (now: string, was: string) => `путь ${now} (вместо ${was})`, cancelled: "отменён", onTime: "вовремя", expected: "ожидается", unavailable: "Данные железной дороги сейчас доступны не полностью.", }, bg: { needStation: 'Посочете station (име на гара като свободен текст) или eva_no. Ако човекът не е посочил гара, попитайте коя. Например {"station": "Hannover Hbf"}.', head: (station: string, window: string) => `Заминавания от ${station} (${window}):`, headOfType: (station: string, window: string, types: string) => `Заминавания от ${station} (${window}, само ${types}):`, nextMinutes: (n: number) => `следващите ${n} минути`, windowFromTo: (from: string, to: string) => `от ${from} до ${to}`, withinNext: (n: number) => `през следващите ${n} минути`, withinSpan: (from: string, to: string) => `между ${from} и ${to}`, empty: (station: string, within: string) => `От ${station} ${within} не заминава влак.`, emptyOfType: (station: string, within: string, types: string) => `От ${station} ${within} не заминава влак от вида ${types}.`, capped: (more: number, until: string, limit: number, max: number) => `… и поне още ${more} до ${until} — таблото показва първите ${limit}${limit < max ? `; с limit до ${max} повече` : ""}, или с when от по-късен час.`, stationRead: (station: string, eva: string) => `Попитах за гара ${station} (номер на гарата ${eva}).`, noDestination: "не е посочена крайна гара", platform: (p: string) => `коловоз ${p}`, platformChanged: (now: string, was: string) => `коловоз ${now} (вместо ${was})`, cancelled: "отменен", onTime: "навреме", expected: "очаквано", unavailable: "Данните на железницата в момента не са напълно достъпни.", }, uk: { needStation: 'Вкажіть station (назву вокзалу довільним текстом) або eva_no. Якщо людина не назвала вокзал, запитайте, який. Наприклад {"station": "Hannover Hbf"}.', head: (station: string, window: string) => `Відправлення від ${station} (${window}):`, headOfType: (station: string, window: string, types: string) => `Відправлення від ${station} (${window}, лише ${types}):`, nextMinutes: (n: number) => `найближчі ${n} хв`, windowFromTo: (from: string, to: string) => `з ${from} до ${to}`, withinNext: (n: number) => `у найближчі ${n} хв`, withinSpan: (from: string, to: string) => `між ${from} і ${to}`, empty: (station: string, within: string) => `Від ${station} ${within} не відправляється жоден потяг.`, emptyOfType: (station: string, within: string, types: string) => `Від ${station} ${within} не відправляється жоден потяг типу ${types}.`, capped: (more: number, until: string, limit: number, max: number) => `… і ще щонайменше ${more} до ${until} — табло показує перші ${limit}${limit < max ? `; з limit до ${max} більше` : ""}, або з when — з пізнішого часу.`, stationRead: (station: string, eva: string) => `Запитано вокзал: ${station} (номер вокзалу ${eva}).`, noDestination: "пункт призначення не вказано", platform: (p: string) => `колія ${p}`, platformChanged: (now: string, was: string) => `колія ${now} (замість ${was})`, cancelled: "скасовано", onTime: "вчасно", expected: "очікується", unavailable: "Дані залізниці зараз доступні не повністю.", }, ro: { needStation: 'Indicați numele unei gări (text liber) sau un eva_no. Dacă persoana nu a numit nicio gară, întrebați care. De exemplu {"station": "Hannover Hbf"}.', head: (station: string, window: string) => `Plecări din ${station} (${window}):`, headOfType: (station: string, window: string, types: string) => `Plecări din ${station} (${window}, doar ${types}):`, nextMinutes: (n: number) => `următoarele ${n} minute`, windowFromTo: (from: string, to: string) => `${from} – ${to}`, withinNext: (n: number) => `în următoarele ${n} minute`, withinSpan: (from: string, to: string) => `între ${from} și ${to}`, empty: (station: string, within: string) => `Niciun tren nu pleacă din ${station} ${within}.`, emptyOfType: (station: string, within: string, types: string) => `Niciun tren ${types} nu pleacă din ${station} ${within}.`, capped: (more: number, until: string, limit: number, max: number) => `… și încă cel puțin ${more} până la ${until} — tabela arată primele ${limit}${limit < max ? `; ridicați limit până la ${max} pentru mai multe` : ""}, sau setați when la o oră ulterioară.`, stationRead: (station: string, eva: string) => `Gara interogată: ${station} (numărul gării ${eva}).`, noDestination: "destinație neindicată", platform: (p: string) => `linia ${p}`, platformChanged: (now: string, was: string) => `linia ${now} (în loc de ${was})`, cancelled: "anulat", onTime: "la timp", expected: "estimat", unavailable: "Datele feroviare nu sunt complet accesibile acum.", }, tr: { needStation: 'Bir istasyon adı (serbest metin) veya eva_no verin. Kişi istasyon söylemediyse hangisi olduğunu sorun. Örneğin {"station": "Hannover Hbf"}.', head: (station: string, window: string) => `${station} kalkışları (${window}):`, headOfType: (station: string, window: string, types: string) => `${station} kalkışları (${window}, yalnızca ${types}):`, nextMinutes: (n: number) => `sonraki ${n} dakika`, windowFromTo: (from: string, to: string) => `${from} – ${to}`, withinNext: (n: number) => `sonraki ${n} dakika içinde`, withinSpan: (from: string, to: string) => `${from} ile ${to} arasında`, empty: (station: string, within: string) => `${station} istasyonundan ${within} tren kalkmıyor.`, emptyOfType: (station: string, within: string, types: string) => `${station} istasyonundan ${within} ${types} treni kalkmıyor.`, capped: (more: number, until: string, limit: number, max: number) => `… ve ${until} saatine kadar en az ${more} sefer daha — tablo ilk ${limit} seferi gösteriyor${limit < max ? `; daha fazlası için limit'i ${max} değerine kadar artırın` : ""} ya da when ile daha geç bir saat verin.`, stationRead: (station: string, eva: string) => `Sorgulanan istasyon: ${station} (istasyon numarası ${eva}).`, noDestination: "varış yeri belirtilmemiş", platform: (p: string) => `peron ${p}`, platformChanged: (now: string, was: string) => `peron ${now} (${was} yerine)`, cancelled: "iptal", onTime: "zamanında", expected: "beklenen", unavailable: "Demiryolu verilerine şu anda tam olarak erişilemiyor.", },
} as const;
}

/** Today's largest board (MAX_DEPARTURES), named by the capped line's "limit up to". */
const MAX_DEPARTURES = 15;

/** The asked train types as the answer names them: "ICE, IC" / "ICE/IC" (main typesOf). */
function typesOf(categories: readonly string[], language: Language): string {
  const list = categories.join(pick(language, { de: ", ", en: "/", ru: ", ", bg: ", ", uk: ", ", ro: ", ", tr: ", " }));
  return categories.includes("IC") ? `${list} ${pick(language, { de: "(IC mit EC, RJ, NJ, EN, TGV)", en: "(IC including EC, RJ, NJ, EN, TGV)", ru: `(IC вместе с EC, RJ, NJ, EN, TGV)`, bg: `(IC заедно с EC, RJ, NJ, EN, TGV)`, uk: `(IC разом з EC, RJ, NJ, EN, TGV)`, ro: `(IC inclusiv EC, RJ, NJ, EN, TGV)`, tr: `(EC, RJ, NJ, EN, TGV dahil IC)` })}` : list;
}

/** "18:42 ICE 594 → Berlin Hbf, Gleis 7, +12 min (ca. 18:54)": planned time first, then the track, then the state. */
function departureLine(d: T.TrainBoardDeparture, language: Language, now: Date): string {
  const c = COPY()[language];
  const parts: string[] = [];
  if (d.platform !== null) parts.push(d.platformChanged && d.plannedPlatform !== null ? c.platformChanged(d.platform, d.plannedPlatform) : c.platform(d.platform));
  if (d.cancelled) parts.push(c.cancelled);
  else if (d.delayMin > 0) parts.push(`+${d.delayMin} min (${c.expected} ${clockAt(d.expectedAt, now, language)})`);
  else parts.push(c.onTime);
  return `${clockAt(d.plannedAt, now, language)} ${lineOf(d)}${alsoNamed(d, language)} → ${d.destination ?? c.noDestination}, ${parts.join(", ")}`;
}

/** The sentence a board that is not fresh gets: when the newest board held was fetched, or that none is. */
function staleLine(station: string, b: T.TrainBoardData, outcome: Outcome, language: Language): string {
  const age = b.ageSeconds === null ? "" : pick(language, { de: ` (vor ${Math.round(b.ageSeconds / 60)} min)`, en: ` (${Math.round(b.ageSeconds / 60)} min ago)`, ru: ` (${Math.round(b.ageSeconds / 60)} мин назад)`, bg: ` (преди ${Math.round(b.ageSeconds / 60)} мин)`, uk: ` (${Math.round(b.ageSeconds / 60)} хв тому)`, ro: ` (acum ${Math.round(b.ageSeconds / 60)} min)`, tr: ` (${Math.round(b.ageSeconds / 60)} dk önce)` });
  const held =
    b.fetchedAt === null
      ? pick(language, { de: "es liegt noch keine vor.", en: "none is held yet.", ru: `её пока нет.`, bg: `все още няма такова.`, uk: `його поки немає.`, ro: `încă nu există niciuna.`, tr: `henüz yok.` })
      : pick(language, { de: `die neueste ist vom ${berlinDateTime(b.fetchedAt, language)}${age}.`, en: `the newest held was fetched at ${berlinDateTime(b.fetchedAt, language)}${age}.`, ru: `самое новое — от ${berlinDateTime(b.fetchedAt, language)}${age}.`, bg: `най-новото е от ${berlinDateTime(b.fetchedAt, language)}${age}.`, uk: `найновіше — від ${berlinDateTime(b.fetchedAt, language)}${age}.`, ro: `cel mai nou a fost preluat la ${berlinDateTime(b.fetchedAt, language)}${age}.`, tr: `en yenisi ${berlinDateTime(b.fetchedAt, language)}${age} tarihinde alındı.` });
  const why =
    outcome === "failed"
      ? pick(language, { de: " Die Live-Abfahrten der DB sind gerade nicht erreichbar.", en: " DB's live departures are not reachable right now.", ru: ` Живые отправления DB сейчас недоступны.`, bg: ` Заминаванията на живо на DB в момента не са достъпни.`, uk: ` Живі відправлення DB зараз недоступні.`, ro: ` Plecările live DB nu sunt accesibile acum.`, tr: ` DB'nin anlık kalkışlarına şu anda ulaşılamıyor.` })
      : outcome === "timed_out"
        ? pick(language, { de: " Die Aktualisierung läuft noch – bitte gleich noch einmal fragen.", en: " The refresh is still running – please ask again in a moment.", ru: ` Обновление ещё идёт — пожалуйста, спросите ещё раз чуть позже.`, bg: ` Обновяването още тече — моля, попитайте отново след малко.`, uk: ` Оновлення ще триває — будь ласка, запитайте ще раз трохи пізніше.`, ro: ` Reîmprospătarea încă rulează — vă rugăm să întrebați din nou peste puțin timp.`, tr: ` Güncelleme hâlâ sürüyor — lütfen birazdan yeniden sorun.` })
        : "";
  return `${pick(language, { de: `Für ${station} liegt gerade keine aktuelle Abfahrtstafel der DB vor; `, en: `There is no current DB departure board for ${station} right now; `, ru: `Для ${station} сейчас нет актуального табло отправлений DB; `, bg: `За ${station} в момента няма актуално табло за заминаващи на DB; `, uk: `Для ${station} зараз немає актуального табло відправлень DB; `, ro: `Nu există acum o tabelă de plecări DB actuală pentru ${station}; `, tr: `${station} için şu anda güncel bir DB kalkış tablosu yok; ` })}${held}${why}`;
}

/**
 * How far the boards were read, where that is before the asked window's end; null where the whole window was. The API
 * reads 120 minutes ahead at most and gives BOARD_ASK departures at most, in planned order with no next page: what its
 * limit cut (`capped`) leaves after the last departure it gave.
 */
function readUntil(boards: readonly T.TrainBoardData[], ask: BoardAsk, nowMs: number, until: number): string | null {
  const ends = boards.flatMap((b) => (b.capped === undefined || b.capped === null ? [] : [b.departures.at(-1)?.plannedAt ?? new Date(nowMs).toISOString()]));
  const reach = nowMs + ask.durationMin * 60_000;
  if (reach < until) ends.push(new Date(reach).toISOString());
  return ends.sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;
}

/** The board read ended at `end`, before the window: later trains may run; with none read in the window (`none`: where and when), whether one runs is not known. */
function cutLine(end: string, none: { station: string; within: string } | null, language: Language): string {
  const read = pick(language, { de: `Die Tafel wurde nur bis ${end} gelesen`, en: `The board was read only up to ${end}`, ru: `Табло прочитано только до ${end}`, bg: `Таблото е прочетено само до ${end}`, uk: `Табло прочитано лише до ${end}`, ro: `Tabela a fost citită numai până la ${end}`, tr: `Tablo yalnızca ${end} saatine kadar okundu` });
  if (none === null) return pick(language, { de: `${read}; danach können in der gefragten Zeit weitere Züge fahren. Dafür bitte später noch einmal fragen.`, en: `${read}; more trains may leave after that within the time asked. Please ask again later for those.`, ru: `${read}; позже в запрошенное время могут быть ещё поезда. О них спросите ещё раз позже.`, bg: `${read}; след това в питаното време може да има още влакове. За тях попитайте отново по-късно.`, uk: `${read}; пізніше в запитаний час можуть бути ще потяги. Про них запитайте ще раз пізніше.`, ro: `${read}; după aceea pot exista și alte trenuri în intervalul cerut. Pentru ele întrebați din nou mai târziu.`, tr: `${read}; sorulan sürede bundan sonra başka trenler olabilir. Onlar için lütfen daha sonra tekrar sorun.` });
  const { station, within } = none;
  return pick(language, { de: `${read}; ob ab ${station} ${within} ein Zug fährt, ist damit offen. Bitte näher an der Zeit noch einmal fragen.`, en: `${read}; whether a train leaves ${station} ${within} is therefore not known. Please ask again closer to the time.`, ru: `${read}; есть ли поезд от ${station} ${within}, поэтому неизвестно. Спросите ещё раз ближе ко времени.`, bg: `${read}; затова не е известно дали има влак от ${station} ${within}. Попитайте отново по-близо до часа.`, uk: `${read}; тому невідомо, чи є потяг від ${station} ${within}. Запитайте ще раз ближче до часу.`, ro: `${read}; prin urmare nu se știe dacă există un tren din ${station} ${within}. Întrebați din nou mai aproape de oră.`, tr: `${read}; bu nedenle ${station} istasyonundan ${within} tren olup olmadığı bilinmiyor. Lütfen saate daha yakın tekrar sorun.` });
}

/** None read in the window, and the board is not whole: whether a train runs is not known. */
function partlyHeldLine(station: string, within: string, language: Language): string {
  return pick(language, { de: `Die Abfahrtstafel der DB für ${station} ist unvollständig: Ob dort ${within} ein Zug fährt, ist nicht bekannt. Bitte gleich noch einmal fragen.`, en: `The DB departure board for ${station} is incomplete: whether a train leaves ${within} is not known. Please ask again in a moment.`, ru: `Табло отправлений DB для ${station} неполное: есть ли поезд ${within}, неизвестно. Спросите ещё раз чуть позже.`, bg: `Таблото за заминаващи на DB за ${station} е непълно: дали има влак ${within}, не е известно. Попитайте отново след малко.`, uk: `Табло відправлень DB для ${station} неповне: чи є потяг ${within}, невідомо. Запитайте ще раз трохи пізніше.`, ro: `Tabela de plecări DB pentru ${station} este incompletă: nu se știe dacă există un tren ${within}. Întrebați din nou peste puțin timp.`, tr: `${station} için DB kalkış tablosu eksik: ${within} tren olup olmadığı bilinmiyor. Lütfen birazdan tekrar sorun.` });
}

async function liveBoard(evas: readonly string[], stationName: string | null, args: Record<string, unknown>, ctx: ToolContext, metas: DataMeta[]): Promise<CallToolResult> {
  const { language } = ctx;
  const limit = num(args["limit"]) ?? 10;
  const categories = strs(args["categories"]);
  const when = str(args["when"]);
  const from = when === undefined ? new Date() : new Date(when);
  if (Number.isNaN(from.getTime())) return toolError(pick(language, { de: "when ist keine gültige Zeit.", en: "when is not a valid time.", ru: `when — недопустимое время.`, bg: `when не е валиден час.`, uk: `when — недопустимий час.`, ro: `when nu este o oră validă.`, tr: `when geçerli bir saat değil.` }), "invalid_input");
  const windowMin = num(args["duration_min"]) ?? 60;
  const until = from.getTime() + windowMin * 60_000;
  const asked = evas.slice(0, MAX_BOARD_PARTS);
  const station = stationName ?? asked.join(", ");
  const head = { station, evaNo: asked[0], evaNos: asked, windowMin, ...(categories === undefined ? {} : { categories: [...categories] }) };

  let parts: Part[];
  const askedAt = Date.now();
  const ask: BoardAsk = { durationMin: boardMinutes(until, askedAt), categories };
  try {
    parts = await Promise.all(asked.map((eva) => part(ctx, eva, ask)));
  } catch (err) {
    if (refusesValue(err, "eva")) {
      return toolError(pick(language, { de: `Die DB-Fahrplanschnittstelle kennt keinen Bahnhof mit der Nummer ${asked.join(", ")}. Bitte den Bahnhofsnamen nennen.`, en: `The DB timetable interface knows no station with the number ${asked.join(", ")}. Please give the station's name.`, ru: `Интерфейс расписания DB не знает вокзала с номером ${asked.join(", ")}. Пожалуйста, назовите вокзал по имени.`, bg: `Интерфейсът за разписания на DB не познава гара с номер ${asked.join(", ")}. Моля, посочете името на гарата.`, uk: `Інтерфейс розкладу DB не знає вокзалу з номером ${asked.join(", ")}. Будь ласка, назвіть вокзал на ім'я.`, ro: `Interfața de orare DB nu cunoaște nicio gară cu numărul ${asked.join(", ")}. Vă rugăm să dați numele gării.`, tr: `DB tarife arayüzü ${asked.join(", ")} numaralı bir istasyon bilmiyor. Lütfen istasyonun adını verin.` }), "not_found");
    }
    throw err;
  }

  const fresh = parts.filter((p) => p.board.data.fresh);
  if (fresh.length === 0) {
    const newest = parts.reduce((a, b) => ((b.board.data.fetchedAt ?? "") > (a.board.data.fetchedAt ?? "") ? b : a));
    const outcome: Outcome = parts.some((p) => p.outcome === "timed_out") ? "timed_out" : parts.every((p) => p.outcome === "failed") ? "failed" : newest.outcome;
    const text = staleLine(station, newest.board.data, outcome, language);
    if (outcome === "failed") return toolError(text, "unavailable");
    // The board's time is the answer's: the station read beside it is the daily register (db_stada, DELFI),
    // and toolResult would otherwise say the oldest of the reads, a board fetched a minute ago aged by a
    // register built at midnight (the freshness probe's 980 min, 2026-11-27).
    return toolResult(text, [...metas, { ...newest.board.meta, asOf: newest.board.data.fetchedAt }], language, {
      ...(newest.board.data.fetchedAt === null ? {} : { asOf: newest.board.data.fetchedAt }),
      structured: { ...head, departures: [], dbTimetables: { answered: false, reason: "unavailable" } },
    });
  }

  const seen = new Set<string>();
  const inWindow = fresh
    .flatMap((p) => p.board.data.departures)
    .filter((d) => {
      const at = new Date(d.cancelled ? d.plannedAt : d.expectedAt).getTime();
      return at >= from.getTime() && at <= until && (categories === undefined || (d.category !== null && categories.includes(d.category)));
    })
    .filter((d) => {
      const key = `${lineOf(d)}\u0000${d.plannedAt}\u0000${d.destination ?? ""}`;
      return seen.has(key) ? false : (seen.add(key), true);
    })
    .sort((a, b) => a.plannedAt.localeCompare(b.plannedAt) || a.expectedAt.localeCompare(b.expectedAt));
  const rows = inWindow.slice(0, limit);
  const c = COPY()[language];
  const now = new Date();
  const end = new Date(until).toISOString();
  const windowText = when === undefined ? c.nextMinutes(windowMin) : c.windowFromTo(datedClock(from.toISOString(), language), clockAt(end, from, language));
  const within = when === undefined ? c.withinNext(windowMin) : c.withinSpan(datedClock(from.toISOString(), language), clockAt(end, from, language));
  const types = categories === undefined ? null : typesOf(categories, language);
  const lines: string[] = [];
  // A part not current, or one the API read in part (a plan hour or the changes missing), leaves the board incomplete:
  // today's note, after the credit line. A number no board was ever held for, and whose refresh settled, is one DB does
  // not file trains under: nothing is said of it.
  const degraded = parts.some((p) => (p.board.data.fresh ? p.board.data.degraded === true : p.outcome !== "settled" || p.board.data.fetchedAt !== null));
  const readTo = readUntil(fresh.map((p) => p.board.data), ask, askedAt, until);
  if (rows.length === 0 && readTo !== null) {
    lines.push(cutLine(clockAt(readTo, now, language), { station, within }, language), c.stationRead(station, asked[0]!));
  } else if (rows.length === 0 && degraded) {
    lines.push(partlyHeldLine(station, within, language), c.stationRead(station, asked[0]!));
  } else if (rows.length === 0) {
    // Today's empty board names the station asked, by its number. Today's DELFI timetable reading beside it (a
    // train the timetable plans that DB does not carry) is not in the contract: api-gap.md, lane A.
    lines.push(types === null ? c.empty(station, within) : c.emptyOfType(station, within, types), c.stationRead(station, asked[0]!));
  } else {
    // How far the board was read stands before the trains: they are not all of the time asked.
    if (readTo !== null) lines.push(cutLine(clockAt(readTo, now, language), null, language));
    lines.push(types === null ? c.head(station, windowText) : c.headOfType(station, windowText, types), ...rows.map((d) => departureLine(d, language, now)));
    // A capped board says so. The board holds only the hours the API fetched, so the count is a floor.
    if (inWindow.length > rows.length) lines.push(c.capped(inWindow.length - rows.length, clockAt(end, now, language), limit, MAX_DEPARTURES));
  }
  const oldest = fresh.map((p) => p.board.data.fetchedAt).filter((x): x is string => x !== null).sort()[0] ?? null;
  // The oldest FRESH board is the answer's time, not the station register read beside it (see above).
  return toolResult(lines.join("\n"), [...metas, { ...fresh[0]!.board.meta, asOf: oldest }], language, {
    ...(oldest === null ? {} : { asOf: oldest }),
    structured: { ...head, departures: rows.map(departureStructured), ...(readTo === null ? {} : { readUntil: readTo }), ...(degraded ? { incomplete: true } : {}) },
    ...(degraded ? { note: c.unavailable } : {}),
  });
}

/**
 * A station name of station words alone ("Hauptbahnhof", "Hbf", "main station"): every town has one, so it names
 * no station, and the search's first answer (round Q87: Stuttgart Hbf) would be a guess.
 */
export function onlyStationWords(name: string): boolean {
  return /^(?:(?:haupt)?bahnhof|hbf|bhf|bf|(?:main|central|train|railway) station|station)$/iu.test(name.trim().replace(/\s+/gu, " "));
}

export const getTrainDepartures: Handler = async (args, ctx) => {
  const { language } = ctx;
  const eva = str(args["eva_no"]);
  const name = str(args["station"]);
  if (eva === undefined && name === undefined) return toolError(COPY()[language].needStation, "invalid_input");
  if (eva === undefined && name !== undefined && onlyStationWords(name)) {
    return toolError(pick(language, { de: `„${name}“ nennt keine Stadt, und fast jede Stadt hat einen. Welcher Bahnhof ist gemeint? Bitte die Person fragen und mit der Stadt erneut aufrufen, zum Beispiel {"station": "Köln Hbf"}.`, en: `"${name}" names no town, and almost every town has one. Which station is meant? Please ask the person and call again with the town, for example {"station": "Köln Hbf"}.`, ru: `«${name}» не называет города, а такой есть почти в каждом. Какой вокзал имеется в виду? Спросите человека и вызовите снова с городом, например {"station": "Köln Hbf"}.`, bg: `„${name}“ не посочва град, а почти всеки град има такава. Коя гара се има предвид? Попитайте човека и извикайте отново с града, например {"station": "Köln Hbf"}.`, uk: `«${name}» не називає міста, а такий є майже в кожному. Який вокзал мається на увазі? Запитайте людину й викличте знову з містом, наприклад {"station": "Köln Hbf"}.`, ro: `„${name}” nu numește un oraș, și aproape fiecare oraș are una. Care gară este? Întrebați persoana și apelați din nou cu orașul, de exemplu {"station": "Köln Hbf"}.`, tr: `"${name}" bir şehir adı içermiyor ve neredeyse her şehirde bir tane var. Hangi istasyon kastediliyor? Kişiye sorun ve şehirle yeniden çağırın, örneğin {"station": "Köln Hbf"}.` }), "invalid_input");
  }
  // Only the DB stations of a name, as today's server resolves a train station (the API's railway).
  if (eva !== undefined) {
    const known = await ctx.api.get<T.Station[]>("listStations", { code: eva, limit: 1, railway: "true" });
    return liveBoard([eva], known.data[0]?.name ?? null, args, ctx, [known.meta]);
  }
  const { station, meta: found, refusal } = await stationNamed(name!, ctx, true);
  if (refusal !== undefined) return refusal;
  if (station === undefined) {
    const q = name ?? "";
    return toolError(pick(language, { de: `Den Bahnhof "${q}" kenne ich nicht. Bitte den Namen so nennen, wie er am Bahnhof steht (z. B. "Hamburg Hbf", "Köln Hbf").`, en: `I do not know a station called "${q}". Please give the name as it appears at the station (e.g. "Hamburg Hbf", "Köln Hbf").`, ru: `Вокзал «${q}» мне не известен. Назовите его так, как написано на вокзале (напр. "Hamburg Hbf", "Köln Hbf").`, bg: `Не познавам гара „${q}“. Посочете името така, както е изписано на гарата (напр. "Hamburg Hbf", "Köln Hbf").`, uk: `Вокзал «${q}» мені не відомий. Назвіть його так, як написано на вокзалі (напр. "Hamburg Hbf", "Köln Hbf").`, ro: `Nu cunosc nicio gară numită „${q}”. Vă rugăm să dați numele așa cum apare la gară (de ex. "Hamburg Hbf", "Köln Hbf").`, tr: `"${q}" adlı bir istasyon bilmiyorum. Lütfen adı istasyonda yazdığı gibi verin (örn. "Hamburg Hbf", "Köln Hbf").` }), "not_found");
  }
  const evas = station.evaNumbers.length > 0 ? station.evaNumbers : station.eva === null ? [] : [station.eva];
  if (evas.length > 0) return liveBoard(evas, station.name, args, ctx, [found]);
  const r = await ctx.api.get<T.Board>("listStationDepartures", {
    stationId: station.id, from: str(args["when"]), duration_min: num(args["duration_min"]), categories: strs(args["categories"]), modes: ["rail"], limit: num(args["limit"]),
  });
  const rows = r.data.departures.map((d) => `- ${berlinTime(d.plannedAt)} ${d.line ?? d.category ?? ""}${alsoNamed(d, language)} → ${d.destination ?? "?"}${d.cancelled ? pick(language, { de: " · fällt aus", en: " · cancelled", ru: ` · отменён`, bg: ` · отменен`, uk: ` · скасовано`, ro: ` · anulat`, tr: ` · iptal` }) : d.delayMin ? ` · +${d.delayMin}` : ""}${d.platform === null ? "" : `${pick(language, { de: " · Gl. ", en: " · pl. ", ru: ` · путь `, bg: ` · кол. `, uk: ` · колія `, ro: ` · linia `, tr: ` · peron ` })}${d.platform}`}`);
  const beyond = beyondTimetable(r.data.window, r.data.station.name, r.data.departures, false, new Date(), language);
  const board = rows.length === 0 ? `${r.data.station.name}: ${pick(language, { de: "keine Abfahrten im Zeitfenster.", en: "no departures in the window.", ru: `нет отправлений в этом интервале.`, bg: `няма заминавания в интервала.`, uk: `немає відправлень у цьому інтервалі.`, ro: `nicio plecare în interval.`, tr: `zaman aralığında kalkış yok.` })}` : [`${r.data.station.name}:`, ...rows].join("\n");
  const body = beyond === undefined ? board : rows.length === 0 && noTimetable(r.data.window) ? beyond : `${beyond}\n${board}`;
  const categories = strs(args["categories"]);
  return toolResult(body, [found, r.meta], language, {
    structured: {
      station: r.data.station.name, evaNo: null, evaNos: [], windowMin: num(args["duration_min"]) ?? 60, ...(categories === undefined ? {} : { categories: [...categories] }),
      departures: r.data.departures.map((d) => ({
        line: d.line ?? d.category, category: d.category, destination: d.destination, plannedAt: d.plannedAt, expectedAt: d.expectedAt, delayMin: d.delayMin,
        platform: d.platform, plannedPlatform: d.plannedPlatform, platformChanged: d.platformChanged, cancelled: d.cancelled, ...(d.otherNames === undefined ? {} : { otherNames: d.otherNames }),
      })),
    },
  });
};
