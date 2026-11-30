/**
 * stop_watch, in today's server's words (tools/stop_watch.ts, stop_watch.schema.ts): a watch is named by
 * its number, its uri, or its subject (kind and/or key) among this session's open watches only. One match
 * is stopped; several are listed and none is stopped; none says what is open. Nothing here reads the API
 * but the subject's resolution, the way watch_situation resolved it.
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { DataMeta } from "../api/client.js";
import { toolError, toolResult, type Language } from "../presentation.js";
import { isResult, num, str, type Handler, type ToolContext } from "./context.js";

/** The watch service's own credit: no provider data, every report names the source behind it. */
export const WATCH_CREDIT = {
  family: "viafrei_watch",
  text: "Beobachtung: ViaFrei, eigener Dienst — jede Meldung nennt die Quelle der Daten, die sie ausgelöst haben / Watch: ViaFrei, our own service — every report names the source of the data behind it",
  licence: "ViaFrei service metadata (no provider data)",
  // today's register row (own-content viafrei_watch) gives the service's own address, printed after the line
  termsUrl: "https://viafrei.de",
} as const;

export const watchUri = (id: number): string => `viafrei://watch/${id}`;

/** German in the accusative, after "für" (watch_situation.ts KIND_LABEL). */
export function KIND_LABEL(): Record<string, Record<Language, string>> {
  return {
  road: { de: "die Straße", en: "road", ru: `дорога`, bg: `път`, uk: `дорога`, ro: `drum`, tr: `yol` },
  station: { de: "die Haltestelle", en: "stop", ru: `остановка`, bg: `спирка`, uk: `зупинка`, ro: `stație`, tr: `durak` },
  region: { de: "die Region", en: "region", ru: `регион`, bg: `регион`, uk: `регіон`, ro: `regiune`, tr: `bölge` },
  place: { de: "den Ort", en: "place", ru: `место`, bg: `място`, uk: `місце`, ro: `loc`, tr: `yer` },
  weather: { de: "die Wetterlage für", en: "the weather warning cell", ru: `погодная ячейка`, bg: `метеорологична клетка`, uk: `погодна комірка`, ro: `celula de avertizare meteo`, tr: `hava uyarı hücresi` },
  charger: { de: "den Ladestandort", en: "charging site", ru: `зарядная станция`, bg: `зарядна станция`, uk: `зарядна станція`, ro: `stație de încărcare`, tr: `şarj noktası` },
};
}

function COPY() {
  return {
  de: {
    name: "Bitte die Beobachtung nennen, die beendet werden soll: `watch_id` (die Nummer), `uri` (\"viafrei://watch/12\") oder ihren Gegenstand als `kind` und/oder `key` (\"A8\"). viafrei://watches listet die offenen Beobachtungen dieser Sitzung.",
    idAndSubject: "Bitte entweder die Nummer der Beobachtung (`watch_id` oder `uri`) oder ihren Gegenstand (`kind`/`key`) angeben, nicht beides — widersprechen sich die beiden, würde eine Beobachtung beendet, die niemand genannt hat.",
    idAndUri: "Bitte entweder `watch_id` oder `uri` angeben, nicht beides — widersprechen sich die beiden, würde eine Beobachtung beendet, die niemand genannt hat.",
    stopped: (uri: string) => `Beobachtung beendet: ${uri}. Ich melde mich dazu nicht mehr.`,
    absent: (uri: string) => `Zu ${uri} läuft in dieser Sitzung keine Beobachtung — entweder ist sie schon beendet oder abgelaufen, oder diese Nummer gehört nicht zu diesem Gespräch. Die offenen Beobachtungen stehen in viafrei://watches.`,
    badUri: "Das ist keine Beobachtungs-Adresse. Erwartet wird \"viafrei://watch/12\" oder die Nummer in `watch_id`.",
    stoppedSubject: (what: string, uri: string) => `Beobachtung für ${what} beendet (${uri}). Ich melde mich dazu nicht mehr.`,
    noMatch: (open: string) => open === ""
      ? "Dazu läuft in dieser Sitzung keine Beobachtung — es ist gerade keine offen, also gibt es nichts zu beenden. Eine Beobachtung gehört zu der Sitzung, in der sie geöffnet wurde: Wurde die Verbindung seitdem neu aufgebaut, ist sie mit der alten Sitzung abgelaufen und meldet nichts mehr."
      : `Dazu läuft in dieser Sitzung keine Beobachtung. Offen sind: ${open}. Zum Beenden einer davon: stop_watch mit ihrer watch_id.`,
    several: (list: string) => `Dazu passen mehrere Beobachtungen, deshalb habe ich keine beendet: ${list}. Bitte eine wählen und stop_watch mit ihrer watch_id aufrufen.`,
    byKindOnly: (key: string, what: string, uri: string) => `Keine offene Beobachtung trägt den Schlüssel "${key}"; die einzige offene dieser Art ist die Beobachtung für ${what} (${uri}), deshalb habe ich sie beendet. Ich melde mich dazu nicht mehr.`,
    severalByKind: (key: string, list: string) => `Keine offene Beobachtung trägt den Schlüssel "${key}", und von dieser Art sind mehrere offen, deshalb habe ich keine beendet: ${list}. Bitte eine wählen und stop_watch mit ihrer watch_id aufrufen.`,
    on: "für",
  },
  en: {
    name: "Name the watch to stop: `watch_id` (the number), `uri` (\"viafrei://watch/12\"), or its subject as `kind` and/or `key` (\"A8\"). Read viafrei://watches to see this session's open watches.",
    idAndSubject: "Give either the watch's id (`watch_id` or `uri`) or its subject (`kind`/`key`), not both — if they disagree I would be stopping a watch nobody named.",
    idAndUri: "Give either `watch_id` or `uri`, not both — if they disagree I would be stopping a watch nobody named.",
    stopped: (uri: string) => `Watch ended: ${uri}. You will hear nothing further about it.`,
    absent: (uri: string) => `There is no watch at ${uri} in this session — it has already been stopped or has expired, or that number belongs to a different conversation. viafrei://watches lists the open ones.`,
    badUri: "That is not a watch address. Expected \"viafrei://watch/12\", or the number in `watch_id`.",
    stoppedSubject: (what: string, uri: string) => `Watch ended: ${what} (${uri}). You will hear nothing further about it.`,
    noMatch: (open: string) => open === ""
      ? "No watch on that is running in this session — none is open at all, so there is nothing to stop. A watch belongs to the session it was opened in: if the connection has been re-opened since, it expired with the old session and reports nothing more."
      : `No watch on that is running in this session. Open are: ${open}. To end one of them: stop_watch with its watch_id.`,
    several: (list: string) => `Several watches match, so I have stopped none: ${list}. Choose one and call stop_watch with its watch_id.`,
    byKindOnly: (key: string, what: string, uri: string) => `No open watch has the key "${key}"; the only open one of that kind is ${what} (${uri}), so I ended that. You will hear nothing further about it.`,
    severalByKind: (key: string, list: string) => `No open watch has the key "${key}", and several of that kind are open, so I have stopped none: ${list}. Choose one and call stop_watch with its watch_id.`,
    on: "on",
  }, ru: { name: "Назовите наблюдение, которое нужно завершить: `watch_id` (номер), `uri` (\"viafrei://watch/12\") или его предмет как `kind` и/или `key` (\"A8\"). viafrei://watches перечисляет открытые наблюдения этой сессии.", idAndSubject: "Укажите либо номер наблюдения (`watch_id` или `uri`), либо его предмет (`kind`/`key`), но не оба — если они противоречат друг другу, я завершил бы наблюдение, которое никто не называл.", idAndUri: "Укажите либо `watch_id`, либо `uri`, но не оба — если они противоречат друг другу, я завершил бы наблюдение, которое никто не называл.", stopped: (uri: string) => `Наблюдение завершено: ${uri}. Сообщений об этом больше не будет.`, absent: (uri: string) => `Для ${uri} в этой сессии нет наблюдения — оно уже завершено или истекло, либо этот номер относится к другому разговору. Открытые наблюдения перечислены в viafrei://watches.`, badUri: "Это не адрес наблюдения. Ожидается \"viafrei://watch/12\" или номер в `watch_id`.", stoppedSubject: (what: string, uri: string) => `Наблюдение завершено: ${what} (${uri}). Сообщений об этом больше не будет.`, noMatch: (open: string) => open === "" ? "Такого наблюдения в этой сессии нет — сейчас не открыто ни одного, завершать нечего. Наблюдение принадлежит сессии, в которой открыто: если соединение с тех пор переоткрыто, оно истекло вместе со старой сессией и больше ничего не сообщает." : `Такого наблюдения в этой сессии нет. Открыты: ${open}. Чтобы завершить одно из них: stop_watch с его watch_id.`, several: (list: string) => `Подходят несколько наблюдений, поэтому я не завершил ни одного: ${list}. Выберите одно и вызовите stop_watch с его watch_id.`, byKindOnly: (key: string, what: string, uri: string) => `Ни у одного открытого наблюдения нет ключа "${key}"; единственное открытое такого вида — ${what} (${uri}), поэтому я завершил его. Сообщений об этом больше не будет.`, severalByKind: (key: string, list: string) => `Ни у одного открытого наблюдения нет ключа "${key}", а такого вида открыто несколько, поэтому я не завершил ни одного: ${list}. Выберите одно и вызовите stop_watch с его watch_id.`, on: "для", }, bg: { name: "Посочете наблюдението, което да бъде прекратено: `watch_id` (номерът), `uri` (\"viafrei://watch/12\") или предметът му като `kind` и/или `key` (\"A8\"). viafrei://watches изброява отворените наблюдения на тази сесия.", idAndSubject: "Посочете или номера на наблюдението (`watch_id` или `uri`), или предмета му (`kind`/`key`), не и двете — ако си противоречат, бих прекратил наблюдение, което никой не е посочил.", idAndUri: "Посочете или `watch_id`, или `uri`, не и двете — ако си противоречат, бих прекратил наблюдение, което никой не е посочил.", stopped: (uri: string) => `Наблюдението е прекратено: ${uri}. Повече няма да съобщавам за него.`, absent: (uri: string) => `За ${uri} в тази сесия няма наблюдение — вече е прекратено или изтекло, или този номер принадлежи на друг разговор. Отворените наблюдения са във viafrei://watches.`, badUri: "Това не е адрес на наблюдение. Очаква се \"viafrei://watch/12\" или номерът в `watch_id`.", stoppedSubject: (what: string, uri: string) => `Наблюдението е прекратено: ${what} (${uri}). Повече няма да съобщавам за него.`, noMatch: (open: string) => open === "" ? "Такова наблюдение в тази сесия няма — в момента няма отворено, така че няма какво да се прекрати. Наблюдението принадлежи на сесията, в която е отворено: ако връзката е отворена наново оттогава, то е изтекло със старата сесия и вече не съобщава нищо." : `Такова наблюдение в тази сесия няма. Отворени са: ${open}. За прекратяване на едно от тях: stop_watch с неговия watch_id.`, several: (list: string) => `Подходящи са няколко наблюдения, затова не прекратих нито едно: ${list}. Изберете едно и извикайте stop_watch с неговия watch_id.`, byKindOnly: (key: string, what: string, uri: string) => `Никое отворено наблюдение няма ключ "${key}"; единственото отворено от този вид е ${what} (${uri}), затова го прекратих. Повече няма да съобщавам за него.`, severalByKind: (key: string, list: string) => `Никое отворено наблюдение няма ключ "${key}", а от този вид са отворени няколко, затова не прекратих нито едно: ${list}. Изберете едно и извикайте stop_watch с неговия watch_id.`, on: "за", }, uk: { name: "Назвіть спостереження, яке треба завершити: `watch_id` (номер), `uri` (\"viafrei://watch/12\") або його предмет як `kind` та/або `key` (\"A8\"). viafrei://watches перелічує відкриті спостереження цієї сесії.", idAndSubject: "Вкажіть або номер спостереження (`watch_id` чи `uri`), або його предмет (`kind`/`key`), але не обидва — якщо вони суперечать одне одному, я завершив би спостереження, якого ніхто не називав.", idAndUri: "Вкажіть або `watch_id`, або `uri`, але не обидва — якщо вони суперечать одне одному, я завершив би спостереження, якого ніхто не називав.", stopped: (uri: string) => `Спостереження завершено: ${uri}. Повідомлень про це більше не буде.`, absent: (uri: string) => `Для ${uri} у цій сесії немає спостереження — воно вже завершене чи минуло, або цей номер належить іншій розмові. Відкриті спостереження перелічено у viafrei://watches.`, badUri: "Це не адреса спостереження. Очікується \"viafrei://watch/12\" або номер у `watch_id`.", stoppedSubject: (what: string, uri: string) => `Спостереження завершено: ${what} (${uri}). Повідомлень про це більше не буде.`, noMatch: (open: string) => open === "" ? "Такого спостереження в цій сесії немає — зараз не відкрито жодного, тож завершувати нічого. Спостереження належить сесії, у якій його відкрито: якщо з'єднання відтоді відкрито знову, воно минуло разом зі старою сесією й більше нічого не повідомляє." : `Такого спостереження в цій сесії немає. Відкриті: ${open}. Щоб завершити одне з них: stop_watch з його watch_id.`, several: (list: string) => `Підходять кілька спостережень, тому я не завершив жодного: ${list}. Виберіть одне й викличте stop_watch з його watch_id.`, byKindOnly: (key: string, what: string, uri: string) => `Жодне відкрите спостереження не має ключа "${key}"; єдине відкрите такого виду — ${what} (${uri}), тому я його завершив. Повідомлень про це більше не буде.`, severalByKind: (key: string, list: string) => `Жодне відкрите спостереження не має ключа "${key}", а такого виду відкрито кілька, тому я не завершив жодного: ${list}. Виберіть одне й викличте stop_watch з його watch_id.`, on: "для", }, ro: { name: "Numiți urmărirea de oprit: `watch_id` (numărul), `uri` (\"viafrei://watch/12\") sau subiectul ei ca `kind` și/sau `key` (\"A8\"). viafrei://watches listează urmăririle deschise ale acestei sesiuni.", idAndSubject: "Indicați fie numărul urmăririi (`watch_id` sau `uri`), fie subiectul ei (`kind`/`key`), nu ambele — dacă se contrazic, aș opri o urmărire pe care nu a numit-o nimeni.", idAndUri: "Indicați fie `watch_id`, fie `uri`, nu ambele — dacă se contrazic, aș opri o urmărire pe care nu a numit-o nimeni.", stopped: (uri: string) => `Urmărire încheiată: ${uri}. Nu veți mai primi nimic despre ea.`, absent: (uri: string) => `Nu există nicio urmărire la ${uri} în această sesiune — a fost deja oprită sau a expirat, ori numărul aparține altei conversații. viafrei://watches le listează pe cele deschise.`, badUri: "Aceasta nu este o adresă de urmărire. Se așteaptă \"viafrei://watch/12\" sau numărul în `watch_id`.", stoppedSubject: (what: string, uri: string) => `Urmărire încheiată: ${what} (${uri}). Nu veți mai primi nimic despre ea.`, noMatch: (open: string) => open === "" ? "Nu rulează nicio astfel de urmărire în această sesiune — nu este deschisă niciuna, deci nu e nimic de oprit. O urmărire aparține sesiunii în care a fost deschisă: dacă între timp conexiunea a fost redeschisă, a expirat odată cu vechea sesiune și nu mai raportează nimic." : `Nu rulează nicio astfel de urmărire în această sesiune. Deschise sunt: ${open}. Pentru a opri una: stop_watch cu watch_id-ul ei.`, several: (list: string) => `Se potrivesc mai multe urmăriri, deci nu am oprit niciuna: ${list}. Alegeți una și apelați stop_watch cu watch_id-ul ei.`, byKindOnly: (key: string, what: string, uri: string) => `Nicio urmărire deschisă nu are cheia "${key}"; singura deschisă de acest tip este ${what} (${uri}), deci am încheiat-o. Nu veți mai primi nimic despre ea.`, severalByKind: (key: string, list: string) => `Nicio urmărire deschisă nu are cheia "${key}", iar de acest tip sunt deschise mai multe, deci nu am oprit niciuna: ${list}. Alegeți una și apelați stop_watch cu watch_id-ul ei.`, on: "pentru", }, tr: { name: "Sonlandırılacak izlemeyi belirtin: `watch_id` (numara), `uri` (\"viafrei://watch/12\") veya konusunu `kind` ve/veya `key` (\"A8\") olarak. viafrei://watches bu oturumun açık izlemelerini listeler.", idAndSubject: "İzlemenin numarasını (`watch_id` veya `uri`) ya da konusunu (`kind`/`key`) verin, ikisini birden değil — çelişirlerse kimsenin belirtmediği bir izlemeyi sonlandırırdım.", idAndUri: "`watch_id` veya `uri` verin, ikisini birden değil — çelişirlerse kimsenin belirtmediği bir izlemeyi sonlandırırdım.", stopped: (uri: string) => `İzleme sonlandırıldı: ${uri}. Bununla ilgili artık bildirim gelmeyecek.`, absent: (uri: string) => `Bu oturumda ${uri} için izleme yok — zaten sonlandırılmış veya süresi dolmuş, ya da bu numara başka bir konuşmaya ait. Açık izlemeler viafrei://watches içinde.`, badUri: "Bu bir izleme adresi değil. Beklenen: \"viafrei://watch/12\" veya `watch_id` içindeki numara.", stoppedSubject: (what: string, uri: string) => `İzleme sonlandırıldı: ${what} (${uri}). Bununla ilgili artık bildirim gelmeyecek.`, noMatch: (open: string) => open === "" ? "Bu oturumda böyle bir izleme yok — hiç açık izleme yok, yani sonlandırılacak bir şey yok. Bir izleme açıldığı oturuma aittir: bağlantı o zamandan beri yeniden açıldıysa, eski oturumla birlikte süresi dolmuştur ve artık bildirim yapmaz." : `Bu oturumda böyle bir izleme yok. Açık olanlar: ${open}. Birini sonlandırmak için: watch_id ile stop_watch.`, several: (list: string) => `Birden fazla izleme eşleşiyor, bu yüzden hiçbirini sonlandırmadım: ${list}. Birini seçin ve watch_id ile stop_watch çağırın.`, byKindOnly: (key: string, what: string, uri: string) => `Hiçbir açık izlemenin anahtarı "${key}" değil; bu türde açık tek izleme ${what} (${uri}), bu yüzden onu sonlandırdım. Bununla ilgili artık bildirim gelmeyecek.`, severalByKind: (key: string, list: string) => `Hiçbir açık izlemenin anahtarı "${key}" değil ve bu türde birden fazla açık izleme var, bu yüzden hiçbirini sonlandırmadım: ${list}. Birini seçin ve watch_id ile stop_watch çağırın.`, on: "için", },
} as const;
}

/** "A 8", "a8" and "A8" are one subject; so are "Fulda" and "fulda". Nothing looser. */
export const subjectKey = (s: string): string => s.normalize("NFC").toLocaleLowerCase("de-DE").replace(/\s+/g, "");
/** A road in any spelling watch_situation took: "A 7", "a7", "A07". */
const roadKey = (s: string): string => subjectKey(s).replace(/^([a-z])0+(\d)/u, "$1$2");

/** The kinds whose stored key is an identifier the platform resolved, not the person's words. */
const ID_KEYED = new Set(["station", "region", "weather", "charger"]);

type Open = { id: number; kind: string; key: string; said: string | undefined };

const parseUri = (uri: string): number | null => {
  const m = /^viafrei:\/\/watch\/(\d+)$/u.exec(uri.trim());
  return m === null ? null : Number(m[1]);
};

/** A watch's subject in a list or a sentence: "die Straße A8". */
const describe = (w: Open, language: Language): string => `${KIND_LABEL()[w.kind]?.[language] ?? w.kind} ${w.key}`;
const listOf = (rows: readonly Open[], language: Language): string =>
  rows.map((w) => `watch_id ${w.id} (${watchUri(w.id)}) ${COPY()[language].on} ${describe(w, language)}`).join("; ");
const brief = (w: Open): Record<string, unknown> => ({ uri: watchUri(w.id), watchId: w.id, kind: w.kind, key: w.key });

export function stopWatchHandler(resolve: (kind: string, key: string, ctx: ToolContext) => Promise<string | CallToolResult>): Handler {
  return async (args, ctx) => {
    const { language } = ctx;
    const c = COPY()[language];
    const watchId = num(args["watch_id"]);
    const uriArg = str(args["uri"]);
    const kind = str(args["kind"]);
    const key = str(args["key"]);
    const bySubject = kind !== undefined || key !== undefined;
    if (watchId === undefined && uriArg === undefined && !bySubject) return toolError(c.name, "invalid_input");
    if (bySubject && (watchId !== undefined || uriArg !== undefined)) return toolError(c.idAndSubject, "invalid_input");
    if (watchId !== undefined && uriArg !== undefined) return toolError(c.idAndUri, "invalid_input");
    const credit = (structured: Record<string, unknown>, text: string): CallToolResult => {
      const meta: DataMeta = { requestId: "", generatedAt: new Date().toISOString(), language, attribution: [WATCH_CREDIT] };
      return toolResult(text, [meta], language, { structured });
    };
    if (!bySubject) {
      // The session's own uri, or the platform's uri the watch was opened with.
      const id = watchId ?? parseUri(uriArg!) ?? ctx.watches.find((w) => w.uri === uriArg) ?? null;
      if (id === null) return toolError(c.badUri, "invalid_input");
      const uri = watchUri(id);
      const stopped = ctx.watches.remove(id);
      return credit({ uri, watchId: id, stopped, scope: "session" }, stopped ? c.stopped(uri) : c.absent(uri));
    }
    const open: Open[] = ctx.watches.list().map((w) => ({ id: w.id, kind: w.kind, key: w.key, said: ctx.watches.said(w.id) }));
    const ofKind = open.filter((w) => kind === undefined || w.kind === kind);
    const same = (w: Open): boolean => key === undefined
      || [w.key, w.said].some((k) => k !== undefined && (subjectKey(k) === subjectKey(key) || (w.kind === "road" && roadKey(k) === roadKey(key))));
    let matches = ofKind.filter(same);
    let resolved = false;
    // A name the watch was opened on is resolved the same way and matched on what it resolves to.
    const resolveKind = kind ?? (ofKind.some((w) => w.kind === "place") ? "place" : undefined);
    if (matches.length === 0 && key !== undefined && resolveKind !== undefined && resolveKind !== "road" && ofKind.length > 0) {
      const r = await resolve(resolveKind, key, ctx);
      if (!isResult(r)) {
        matches = ofKind.filter((w) => w.kind === resolveKind && subjectKey(w.key) === subjectKey(r));
        resolved = matches.length > 0;
      }
    }
    // An id-keyed watch is named by its kind alone; never a road or a place, where the key IS the subject.
    const byKindOnly = matches.length === 0 && kind !== undefined && ID_KEYED.has(kind) && key !== undefined && ofKind.length > 0;
    if (byKindOnly) matches = ofKind;
    const only = matches.length === 1 ? matches[0] : undefined;
    if (only === undefined) {
      const text = matches.length === 0 ? c.noMatch(listOf(open, language)) : byKindOnly ? c.severalByKind(key ?? "", listOf(matches, language)) : c.several(listOf(matches, language));
      return credit({ stopped: false, scope: "session", matched: matches.length, ...(byKindOnly ? { matchedBy: "kind" } : {}), candidates: (matches.length === 0 ? open : matches).map(brief) }, text);
    }
    const uri = watchUri(only.id);
    const stopped = ctx.watches.remove(only.id);
    const text = !stopped ? c.absent(uri) : byKindOnly ? c.byKindOnly(key ?? "", describe(only, language), uri) : c.stoppedSubject(describe(only, language), uri);
    return credit({ ...brief(only), stopped, scope: "session", matched: 1, matchedBy: byKindOnly ? "kind" : resolved ? "resolved" : "subject" }, text);
  };
}
