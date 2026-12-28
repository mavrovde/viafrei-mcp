/**
 * watch_situation's opened-watch answer in today's server's words (tools/watch_situation.ts): what is
 * watched, what the person's words became, the condition applied with its defaults said back, the end,
 * the slots in use, that it lives in this chat only, and how to end it. A watch shows no provider data,
 * so it credits the watch service alone (and the place search where a name was resolved).
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { DataMeta } from "../api/client.js";
import { standTime, toolResult, type Language, pick } from "../presentation.js";
import { KIND_LABEL, WATCH_CREDIT, watchUri } from "./stop-watch.js";

export const MAX_WATCHES = 10;

/** The condition keys each kind takes (today's WATCH_CONDITION_KEYS). */
const CONDITION_KEYS = (): Record<string, readonly string[]> => ({
  road: ["event", "events"], station: ["delay_min"], region: ["late_share", "delay_min", "min_trips"],
  place: ["radius_km"], weather: ["min_level"], charger: ["point_id"],
});

/**
 * A watch refused before anything is read, in today's words (conditionKeyError, roadKeyError):
 * a condition key the kind does not take; a road watch keyed on a word with no digit (every road number has one,
 * "A7", "B 5", "L1001"), which is a town and could never fire.
 */
export function watchKeyError(kind: string, key: string, condition: unknown, language: Language): string | null {
  const allowed = CONDITION_KEYS()[kind];
  const given = condition !== null && typeof condition === "object" ? Object.keys(condition) : [];
  const wrong = allowed === undefined ? [] : given.filter((k) => !allowed.includes(k));
  if (allowed !== undefined && wrong.length > 0) {
    const list = allowed.length === 0 ? (pick(language, { de: "keine", en: "none", ru: `никаких`, bg: `никакви`, uk: `жодних`, ro: `niciuna`, tr: `yok` })) : allowed.join(", ");
    return pick(language, { de: `condition ${wrong.map((w) => `„${w}“`).join(", ")} passt nicht zu einer Beobachtung der Art „${kind}“ — diese Art nimmt: ${list}. Keine Beobachtung geöffnet.`, en: `condition ${wrong.map((w) => `"${w}"`).join(", ")} does not fit a "${kind}" watch — that kind takes: ${list}. No watch was opened.`, ru: `condition ${wrong.map((w) => `«${w}»`).join(", ")} не подходит к наблюдению вида «${kind}» — этот вид принимает: ${list}. Наблюдение не открыто.`, bg: `condition ${wrong.map((w) => `„${w}“`).join(", ")} не подхожда за наблюдение от вида „${kind}“ — този вид приема: ${list}. Не е отворено наблюдение.`, uk: `condition ${wrong.map((w) => `«${w}»`).join(", ")} не підходить до спостереження виду «${kind}» — цей вид приймає: ${list}. Спостереження не відкрито.`, ro: `condition ${wrong.map((w) => `„${w}”`).join(", ")} nu se potrivește unei urmăriri de tipul „${kind}” — acest tip acceptă: ${list}. Nu a fost deschisă nicio urmărire.`, tr: `condition ${wrong.map((w) => `"${w}"`).join(", ")} "${kind}" türündeki bir izlemeye uymuyor — bu tür şunları alır: ${list}. İzleme açılmadı.` });
  }
  if (kind !== "road" || /\d/u.test(key)) return null;
  return pick(language, { de: `„${key}“ ist keine Straßennummer — eine road-Beobachtung braucht eine wie „A7“ oder „B5“. Für einen Ort: kind „place“ mit key „${key}“. Keine Beobachtung geöffnet.`, en: `"${key}" is not a road number — a road watch needs one such as "A7" or "B5". For a town use kind "place" with key "${key}". No watch was opened.`, ru: `«${key}» — не номер дороги: наблюдению road нужен номер вроде «A7» или «B5». Для населённого пункта: kind «place» с key «${key}». Наблюдение не открыто.`, bg: `„${key}“ не е номер на път — наблюдение road се нуждае от номер като „A7“ или „B5“. За населено място: kind „place“ с key „${key}“. Не е отворено наблюдение.`, uk: `«${key}» — не номер дороги: спостереженню road потрібен номер на кшталт «A7» або «B5». Для населеного пункту: kind «place» з key «${key}». Спостереження не відкрито.`, ro: `„${key}” nu este un număr de drum — o urmărire road are nevoie de unul precum „A7” sau „B5”. Pentru un oraș folosiți kind „place” cu key „${key}”. Nu a fost deschisă nicio urmărire.`, tr: `"${key}" bir yol numarası değil — road izlemesi "A7" veya "B5" gibi bir numara gerektirir. Bir şehir için kind "place" ve key "${key}" kullanın. İzleme açılmadı.` });
}

/** The condition the platform applies when the request sets none (getWatch's `condition`). */
const DEFAULTS: Record<string, Record<string, unknown>> = {
  road: { event: "any", events: ["restrictions"] },
  place: { radius_km: 25 },
  station: { delay_min: 10 },
  region: { late_share: 0.25, delay_min: 5, min_trips: 10 },
  weather: { min_level: 2 },
  charger: {},
};

/** The condition the watch applies, said back with its defaults filled in, never a promise wider than it. */
export function conditionSentence(kind: string, stored: Readonly<Record<string, unknown>> | null | undefined, language: Language): string {
  const c: Record<string, unknown> = { ...(DEFAULTS[kind] ?? {}), ...(stored ?? {}) };
  const n = (v: unknown): string => (pick(language, { de: String(v).replace(".", ","), en: String(v), ru: String(v).replace(".", ","), bg: String(v).replace(".", ","), uk: String(v).replace(".", ","), ro: String(v).replace(".", ","), tr: String(v).replace(".", ",") }));
  const pct = (x: unknown): string => `${n(Math.round(Number(x) * 1000) / 10)} %`;
  switch (kind) {
    case "road": {
      const reopen = c["event"] === "reopen";
      const events = Array.isArray(c["events"]) ? (c["events"] as unknown[]) : [];
      const restrictions = events.includes("restrictions");
      const jams = events.includes("jams");
      const what = pick(language, { de: [restrictions ? "eine Sperrung oder Einschränkung" : null, jams ? "ein Stau (gemeldet von der Autobahn GmbH oder der Polizei)" : null].filter((x) => x !== null).join(" oder "), en: [restrictions ? "a closure or restriction" : null, jams ? "a jam (reported by the Autobahn GmbH or the police)" : null].filter((x) => x !== null).join(" or "), ru: [restrictions ? "перекрытие или ограничение" : null, jams ? "пробка (по сообщению Autobahn GmbH или полиции)" : null].filter((x) => x !== null).join(" или "), bg: [restrictions ? "затваряне или ограничение" : null, jams ? "задръстване (съобщено от Autobahn GmbH или полицията)" : null].filter((x) => x !== null).join(" или "), uk: [restrictions ? "перекриття або обмеження" : null, jams ? "затор (за повідомленням Autobahn GmbH або поліції)" : null].filter((x) => x !== null).join(" або "), ro: [restrictions ? "o închidere sau restricție" : null, jams ? "un ambuteiaj (raportat de Autobahn GmbH sau de poliție)" : null].filter((x) => x !== null).join(" sau "), tr: [restrictions ? "bir kapanma veya kısıtlama" : null, jams ? "bir trafik sıkışıklığı (Autobahn GmbH veya polis tarafından bildirilen)" : null].filter((x) => x !== null).join(" veya ") });
      if (!jams) {
        return reopen
          ? pick(language, { de: "Bedingung: nur wenn eine Sperrung oder Einschränkung aufgehoben wird.", en: "Condition: only when a closure or restriction is lifted.", ru: `Условие: только когда перекрытие или ограничение снимается.`, bg: `Условие: само когато затваряне или ограничение бъде отменено.`, uk: `Умова: лише коли перекриття або обмеження знімається.`, ro: `Condiție: doar când o închidere sau restricție este ridicată.`, tr: `Koşul: yalnızca bir kapanma veya kısıtlama kaldırıldığında.` })
          : pick(language, { de: "Bedingung: wenn eine Sperrung oder Einschränkung neu auftritt oder aufgehoben wird.", en: "Condition: when a closure or restriction appears or is lifted.", ru: `Условие: когда перекрытие или ограничение появляется или снимается.`, bg: `Условие: когато се появи или бъде отменено затваряне или ограничение.`, uk: `Умова: коли перекриття або обмеження з'являється чи знімається.`, ro: `Condiție: când o închidere sau restricție apare sau este ridicată.`, tr: `Koşul: bir kapanma veya kısıtlama ortaya çıktığında ya da kaldırıldığında.` });
      }
      if (reopen) return pick(language, { de: `Bedingung: nur wenn ${what} aufgehoben wird oder sich auflöst.`, en: `Condition: only when ${what} is lifted or clears.`, ru: `Условие: только когда ${what} снимается или рассасывается.`, bg: `Условие: само когато ${what} бъде отменено или се разсее.`, uk: `Умова: лише коли ${what} знімається або розсмоктується.`, ro: `Condiție: doar când ${what} este ridicată sau se dizolvă.`, tr: `Koşul: yalnızca ${what} kaldırıldığında veya açıldığında.` });
      return pick(language, { de: `Bedingung: wenn ${what} neu auftritt, aufgehoben wird oder sich auflöst.`, en: `Condition: when ${what} appears, is lifted or clears.`, ru: `Условие: когда ${what} появляется, снимается или рассасывается.`, bg: `Условие: когато ${what} се появи, бъде отменено или се разсее.`, uk: `Умова: коли ${what} з'являється, знімається або розсмоктується.`, ro: `Condiție: când ${what} apare, este ridicată sau se dizolvă.`, tr: `Koşul: ${what} ortaya çıktığında, kaldırıldığında veya açıldığında.` });
    }
    case "station":
      return pick(language, { de: `Bedingung: Abfahrten mit ${n(c["delay_min"])} Minuten Verspätung oder mehr.`, en: `Condition: departures running ${n(c["delay_min"])} minutes late or more.`, ru: `Условие: отправления с задержкой ${n(c["delay_min"])} мин или больше.`, bg: `Условие: заминавания със закъснение ${n(c["delay_min"])} минути или повече.`, uk: `Умова: відправлення із затримкою ${n(c["delay_min"])} хв або більше.`, ro: `Condiție: plecări cu ${n(c["delay_min"])} minute întârziere sau mai mult.`, tr: `Koşul: ${n(c["delay_min"])} dakika veya daha fazla gecikmeli kalkışlar.` });
    case "region":
      return pick(language, { de: `Bedingung: mindestens ${pct(c["late_share"])} der beobachteten Fahrten mit ${n(c["delay_min"])} Minuten Verspätung oder mehr, bei mindestens ${n(c["min_trips"])} Fahrten.`, en: `Condition: at least ${pct(c["late_share"])} of observed trips running ${n(c["delay_min"])} minutes late or more, over at least ${n(c["min_trips"])} trips.`, ru: `Условие: не менее ${pct(c["late_share"])} наблюдаемых поездок с задержкой ${n(c["delay_min"])} мин или больше, минимум из ${n(c["min_trips"])} поездок.`, bg: `Условие: поне ${pct(c["late_share"])} от наблюдаваните пътувания със закъснение ${n(c["delay_min"])} минути или повече, при поне ${n(c["min_trips"])} пътувания.`, uk: `Умова: щонайменше ${pct(c["late_share"])} спостережених поїздок із затримкою ${n(c["delay_min"])} хв або більше, мінімум із ${n(c["min_trips"])} поїздок.`, ro: `Condiție: cel puțin ${pct(c["late_share"])} din cursele observate cu ${n(c["delay_min"])} minute întârziere sau mai mult, din cel puțin ${n(c["min_trips"])} curse.`, tr: `Koşul: en az ${n(c["min_trips"])} sefer üzerinden, gözlenen seferlerin en az ${pct(c["late_share"])} kadarı ${n(c["delay_min"])} dakika veya daha fazla gecikmeli.` });
    case "place":
      return pick(language, { de: `Bedingung: neue Sperrungen oder Einschränkungen im Umkreis von ${n(c["radius_km"])} km.`, en: `Condition: new closures or restrictions within ${n(c["radius_km"])} km.`, ru: `Условие: новые перекрытия или ограничения в радиусе ${n(c["radius_km"])} км.`, bg: `Условие: нови затваряния или ограничения в радиус от ${n(c["radius_km"])} км.`, uk: `Умова: нові перекриття або обмеження в радіусі ${n(c["radius_km"])} км.`, ro: `Condiție: închideri sau restricții noi pe o rază de ${n(c["radius_km"])} km.`, tr: `Koşul: ${n(c["radius_km"])} km yarıçapta yeni kapanmalar veya kısıtlamalar.` });
    case "weather":
      return pick(language, { de: `Bedingung: amtliche DWD-Warnungen ab Warnstufe ${n(c["min_level"])}.`, en: `Condition: official DWD warnings of level ${n(c["min_level"])} or higher.`, ru: `Условие: официальные предупреждения DWD уровня ${n(c["min_level"])} и выше.`, bg: `Условие: официални предупреждения на DWD от ниво ${n(c["min_level"])} нагоре.`, uk: `Умова: офіційні попередження DWD рівня ${n(c["min_level"])} і вище.`, ro: `Condiție: avertizări oficiale DWD de nivel ${n(c["min_level"])} sau mai mare.`, tr: `Koşul: ${n(c["min_level"])} veya daha yüksek seviyede resmî DWD uyarıları.` });
    default:
      return typeof c["point_id"] === "string"
        ? pick(language, { de: `Bedingung: wenn der Ladepunkt ${c["point_id"]} frei wird.`, en: `Condition: when charge point ${c["point_id"]} becomes free.`, ru: `Условие: когда зарядная точка ${c["point_id"]} освободится.`, bg: `Условие: когато точката за зареждане ${c["point_id"]} се освободи.`, uk: `Умова: коли зарядна точка ${c["point_id"]} звільниться.`, ro: `Condiție: când punctul de încărcare ${c["point_id"]} devine liber.`, tr: `Koşul: ${c["point_id"]} şarj noktası boşaldığında.` })
        : pick(language, { de: "Bedingung: wenn ein Ladepunkt des Standorts frei wird.", en: "Condition: when a charge point of the site becomes free.", ru: `Условие: когда освободится любая зарядная точка станции.`, bg: `Условие: когато се освободи точка за зареждане на станцията.`, uk: `Умова: коли звільниться будь-яка зарядна точка станції.`, ro: `Condiție: când un punct de încărcare al stației devine liber.`, tr: `Koşul: istasyonun bir şarj noktası boşaldığında.` });
  }
}

const COPY = {
  de: {
    head: (kind: string, key: string) => `Ich beobachte ${kind} ${key} und melde mich hier.`,
    until: (t: string) => `Läuft bis ${t}.`,
    slots: (open: number) => `${open} von ${MAX_WATCHES} Beobachtungen dieser Sitzung belegt.`,
    scope: "Nur in diesem Chat: Ich kann keine E-Mail, keine Nachricht und keinen Alarm außerhalb dieses Gesprächs schicken. Wenn die Sitzung endet, endet die Beobachtung.",
    stop: (uri: string) => `Zum Beenden: stop_watch mit ${uri}.`,
    resolved: (from: string, what: string) => `Aus "${from}" aufgelöst: ${what}.`,
  },
  en: {
    head: (kind: string, key: string) => `I am watching ${kind} ${key} and will tell you here.`,
    until: (t: string) => `It runs until ${t}.`,
    slots: (open: number) => `${open} of ${MAX_WATCHES} watches in use for this session.`,
    scope: "In this chat only: I cannot send an e-mail, a message or any alert outside this conversation. When the session ends, the watch ends with it.",
    stop: (uri: string) => `To end it: stop_watch with ${uri}.`,
    resolved: (from: string, what: string) => `Resolved from "${from}": ${what}.`,
  }, ru: { head: (kind: string, key: string) => `Я наблюдаю: ${kind} ${key} и сообщу здесь.`, until: (t: string) => `Действует до ${t}.`, slots: (open: number) => `Занято наблюдений этой сессии: ${open} из ${MAX_WATCHES}.`, scope: "Только в этом чате: я не могу отправить e-mail, сообщение или оповещение вне этого разговора. Когда сессия заканчивается, заканчивается и наблюдение.", stop: (uri: string) => `Чтобы завершить: stop_watch с ${uri}.`, resolved: (from: string, what: string) => `Определено из "${from}": ${what}.`, }, bg: { head: (kind: string, key: string) => `Наблюдавам: ${kind} ${key} и ще съобщя тук.`, until: (t: string) => `Важи до ${t}.`, slots: (open: number) => `${open} от ${MAX_WATCHES} наблюдения на тази сесия са заети.`, scope: "Само в този чат: не мога да изпратя имейл, съобщение или известие извън този разговор. Когато сесията приключи, приключва и наблюдението.", stop: (uri: string) => `За прекратяване: stop_watch с ${uri}.`, resolved: (from: string, what: string) => `Определено от "${from}": ${what}.`, }, uk: { head: (kind: string, key: string) => `Я спостерігаю: ${kind} ${key} і повідомлю тут.`, until: (t: string) => `Діє до ${t}.`, slots: (open: number) => `Зайнято спостережень цієї сесії: ${open} з ${MAX_WATCHES}.`, scope: "Лише в цьому чаті: я не можу надіслати e-mail, повідомлення чи сповіщення поза цією розмовою. Коли сесія закінчується, закінчується й спостереження.", stop: (uri: string) => `Щоб завершити: stop_watch з ${uri}.`, resolved: (from: string, what: string) => `Визначено з "${from}": ${what}.`, }, ro: { head: (kind: string, key: string) => `Urmăresc ${kind} ${key} și vă anunț aici.`, until: (t: string) => `Rulează până la ${t}.`, slots: (open: number) => `${open} din ${MAX_WATCHES} urmăriri folosite în această sesiune.`, scope: "Doar în acest chat: nu pot trimite un e-mail, un mesaj sau o alertă în afara acestei conversații. Când sesiunea se încheie, urmărirea se încheie odată cu ea.", stop: (uri: string) => `Pentru a o încheia: stop_watch cu ${uri}.`, resolved: (from: string, what: string) => `Rezolvat din "${from}": ${what}.`, }, tr: { head: (kind: string, key: string) => `${kind} ${key} izleniyor; burada bildireceğim.`, until: (t: string) => `${t} tarihine kadar sürer.`, slots: (open: number) => `Bu oturumda ${MAX_WATCHES} izlemeden ${open} tanesi kullanımda.`, scope: "Yalnızca bu sohbette: bu konuşmanın dışına e-posta, mesaj veya uyarı gönderemem. Oturum bittiğinde izleme de biter.", stop: (uri: string) => `Sonlandırmak için: ${uri} ile stop_watch.`, resolved: (from: string, what: string) => `"${from}" ifadesinden çözümlendi: ${what}.`, },
} as const;

/** What the person's words became, said as today's server says it; absent when they were the key. */
export type Resolved = { from: string; label: string; what: Record<Language, string> };

export function watchOpened(o: {
  language: Language; id: number; kind: string; key: string; condition: Readonly<Record<string, unknown>> | null | undefined;
  until: string; open: number; resolved?: Resolved; note: string | null;
  /** How the head names what is watched when it is not the key (a station by its name); structuredContent.key stays the key. */
  label?: string;
}): CallToolResult {
  const { language } = o;
  const c = COPY[language];
  const uri = watchUri(o.id);
  const now = new Date();
  const text = [
    o.note,
    c.head(KIND_LABEL()[o.kind]?.[language] ?? o.kind, o.label ?? o.key),
    o.resolved === undefined ? null : c.resolved(o.resolved.from, o.resolved.what[language]),
    conditionSentence(o.kind, o.condition, language),
    c.until(standTime(o.until, language, now)),
    c.slots(o.open),
    c.scope,
    c.stop(uri),
  ].filter((l): l is string => l !== null).join(" ");
  const meta: DataMeta = { requestId: "", generatedAt: now.toISOString(), language, attribution: [WATCH_CREDIT] };
  const result = toolResult(text, [meta], language, {
    structured: {
      uri, watchId: o.id, kind: o.kind, key: o.key, condition: { ...(DEFAULTS[o.kind] ?? {}), ...(o.condition ?? {}) },
      expiresAt: new Date(o.until).toISOString(), openWatches: o.open, maxWatches: MAX_WATCHES, scope: "session", externalChannels: false,
      ...(o.resolved === undefined ? {} : { resolvedFrom: o.resolved.from, resolvedLabel: o.resolved.label }),
    },
  });
  // A thing asked for that this watch does not report is said first, inline, and carried as the condition note.
  if (o.note !== null) result._meta = { ...result._meta, conditionNote: o.note };
  return result;
}
