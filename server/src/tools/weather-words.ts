import { pick, roDe } from "../presentation.js";
/**
 * check_weather_warnings' head line and empty answers in today's server's words
 * (tools/check_weather_warnings.ts): how many official notices hold for the place and the highest level,
 * or, when none, that this is no all-clear, and when the caller's level hid some, how many it hid.
 * The level filter is applied here, over every warning the API holds for now and the look-ahead, so the
 * hidden ones can be counted. The body of each warning (the DWD's own wording) waits for the API's fields.
 */
import type { LatLon } from "../api/client.js";
import type { WeatherWarning } from "../api/types.js";
import type { DataMeta } from "../api/client.js";
import type { Language } from "../presentation.js";
import { pluralRules } from "../formatters.js";

/** Today's look-ahead: warnings in force now and those starting within these hours. */
export const LOOKAHEAD_HOURS = 24;
/** The lowest level asked by default (0 = the DWD's advance notices too). */
export const MIN_LEVEL = 0;

/** The place as today's server names it: its label, else the position to three decimals. */
export function aroundText(label: string | null, at: LatLon): string {
  return label ?? `${at.lat.toFixed(3)}, ${at.lon.toFixed(3)}`;
}

const warningsWord = (n: number, language: Language): string =>
  `${n} ${pick(language, { de: (n === 1 ? "Warnung" : "Warnungen"), en: n === 1 ? "warning" : "warnings", ru: ({ one: "предупреждение", few: "предупреждения", many: "предупреждений", other: "предупреждения" } as Record<string, string>)[pluralRules("ru").select(n)], bg: (n === 1 ? "предупреждение" : "предупреждения"), uk: ({ one: "попередження", few: "попередження", many: "попереджень", other: "попередження" } as Record<string, string>)[pluralRules("uk").select(n)], ro: (n === 1 ? "avertizare" : `${roDe(n)}avertizări`), tr: "uyarı" })}`;

/** The warnings at or above the level asked, highest level first, and how many the level hid. */
export function byLevel(all: readonly WeatherWarning[], minLevel: number): { shown: WeatherWarning[]; hidden: number } {
  const shown = all.filter((w) => w.level >= minLevel).sort((a, b) => b.level - a.level);
  return { shown, hidden: all.length - shown.length };
}

/** The sentence an answer with no warning at the level asked gives: never an all-clear. */
export function noWarning(language: Language, around: string, minLevel: number, hidden: number): string {
  if (hidden > 0) {
    return pick(language, { de: `Für ${around} liegen keine amtlichen Warnungen ab Stufe ${minLevel} vor. Es ${hidden === 1 ? "gilt" : "gelten"} aber ${warningsWord(hidden, language)} unterhalb dieser Stufe — ab Stufe ${MIN_LEVEL} gefragt, ${hidden === 1 ? "wird sie" : "werden sie"} angezeigt.`, en: `No official warnings at level ${minLevel} or above are in force for ${around}. ${warningsWord(hidden, language)} below that level ${hidden === 1 ? "is" : "are"} in force — asked from level ${MIN_LEVEL}, ${hidden === 1 ? "it is" : "they are"} shown.`, ru: `Для ${around} нет официальных предупреждений уровня ${minLevel} и выше. Но ниже этого уровня действует: ${warningsWord(hidden, language)} — если спросить с уровня ${MIN_LEVEL}, они будут показаны.`, bg: `За ${around} няма официални предупреждения от степен ${minLevel} нагоре. Но под тази степен важат: ${warningsWord(hidden, language)} — ако питате от степен ${MIN_LEVEL}, те ще бъдат показани.`, uk: `Для ${around} немає офіційних попереджень рівня ${minLevel} і вище. Але нижче цього рівня діє: ${warningsWord(hidden, language)} — якщо запитати з рівня ${MIN_LEVEL}, їх буде показано.`, ro: `Pentru ${around} nu există avertizări oficiale de nivel ${minLevel} sau mai mare. Sub acest nivel sunt însă în vigoare: ${warningsWord(hidden, language)} — cerute de la nivelul ${MIN_LEVEL}, sunt afișate.`, tr: `${around} için ${minLevel} veya üzeri seviyede resmî uyarı yok. Ancak bu seviyenin altında ${warningsWord(hidden, language)} yürürlükte — ${MIN_LEVEL} seviyesinden itibaren sorulursa gösterilir.` });
  }
  return pick(language, { de: `Für ${around} liegt derzeit keine amtliche Wetterwarnung des DWD vor (geprüft für jetzt und die nächsten ${LOOKAHEAD_HOURS} Stunden). Das ist keine Entwarnung für die weitere Strecke: Warnungen gelten je Gebiet und können kurzfristig neu herausgegeben werden.`, en: `No official DWD weather warning is currently in force for ${around} (checked for now and the next ${LOOKAHEAD_HOURS} hours). That is not an all-clear for the rest of the route: warnings are issued per area and can be published at short notice.`, ru: `Для ${around} сейчас нет официального предупреждения DWD о погоде (проверено на сейчас и следующие ${LOOKAHEAD_HOURS} ч). Это не отбой для остального маршрута: предупреждения действуют по территориям и могут быть выпущены в короткий срок.`, bg: `За ${around} в момента няма официално метеорологично предупреждение на DWD (проверено за сега и следващите ${LOOKAHEAD_HOURS} часа). Това не е отбой за останалата част от маршрута: предупрежденията важат по райони и могат да бъдат издадени в кратък срок.`, uk: `Для ${around} зараз немає офіційного погодного попередження DWD (перевірено на зараз і наступні ${LOOKAHEAD_HOURS} год). Це не відбій для решти маршруту: попередження діють за територіями й можуть бути видані за короткий час.`, ro: `Pentru ${around} nu este în vigoare acum nicio avertizare meteo oficială DWD (verificat pentru acum și următoarele ${LOOKAHEAD_HOURS} ${roDe(LOOKAHEAD_HOURS)}ore). Aceasta nu înseamnă că restul traseului este sigur: avertizările se emit pe zone și pot fi publicate cu puțin timp înainte.`, tr: `${around} için şu anda resmî bir DWD hava uyarısı yok (şu an ve sonraki ${LOOKAHEAD_HOURS} saat için kontrol edildi). Bu, güzergâhın geri kalanı için bir tehlike yok anlamına gelmez: uyarılar bölge bazında verilir ve kısa sürede yayımlanabilir.` });
}

/** "2 amtliche Meldungen für Dresden, höchste Stufe 3 von 4:"; a level 0 alone is an advance notice. */
export function warningsHead(language: Language, around: string, shown: readonly WeatherWarning[]): string {
  const n = shown.length;
  const worst = shown[0]?.level ?? MIN_LEVEL;
  return pick(language, { de: `${n === 1 ? "Eine amtliche Meldung" : `${n} amtliche Meldungen`} für ${around}${worst === 0 ? ", nur eine Vorabinformation" : `, höchste Stufe ${worst} von 4`}:`, en: `${n === 1 ? "One official notice" : `${n} official notices`} for ${around}${worst === 0 ? ", an advance notice only" : `, highest level ${worst} of 4`}:`, ru: `Официальных сообщений для ${around}: ${n}${worst === 0 ? ", только предварительная информация" : `, высший уровень ${worst} из 4`}:`, bg: `${n === 1 ? "Едно официално съобщение" : `${n} официални съобщения`} за ${around}${worst === 0 ? ", само предварителна информация" : `, най-висока степен ${worst} от 4`}:`, uk: `Офіційних повідомлень для ${around}: ${n}${worst === 0 ? ", лише попередня інформація" : `, найвищий рівень ${worst} з 4`}:`, ro: `${n === 1 ? "O notificare oficială" : `${n} ${roDe(n)}notificări oficiale`} pentru ${around}${worst === 0 ? ", doar o informare prealabilă" : `, nivelul maxim ${worst} din 4`}:`, tr: `${around} için ${n} resmî bildirim${worst === 0 ? ", yalnızca ön bilgilendirme" : `, en yüksek seviye ${worst} / 4`}:` });
}

/**
 * A weather source's credit where the answer says its data in our words. The DWD's terms (dwd.de/copyright, § 7
 * DWD-Gesetz): a warning shown altered loses its Quellvermerk, and the answer says "Datenbasis: Deutscher Wetterdienst,
 * zusammengefasst" instead, never both. So a "Quelle: …" line becomes that form, whoever it names, with what follows
 * the name kept ("Datenquelle: BMVBS …"); any other credit stands whole between the same two words.
 */
export function summaryCredit(text: string): string {
  const m = /^Quelle: (?<name>.*?)(?<rest>\. Datenquelle: .*)?$/su.exec(text);
  return m === null ? `Datenbasis: ${text}, zusammengefasst` : `Datenbasis: ${m.groups!["name"]!}, zusammengefasst${m.groups!["rest"] ?? ""}`;
}

/** The metas with the credits of the warnings (`warned`) in their summary form, each line once: one issuer's feeds are said once. */
export function asSummary(metas: readonly DataMeta[], warned: ReadonlySet<string>): DataMeta[] {
  return metas.map((m) => {
    const said = new Set<string>();
    return {
      ...m,
      attribution: (m.attribution ?? []).flatMap((a) => {
        if (!warned.has(a.family)) return [a];
        const text = summaryCredit(a.text);
        return said.has(text) ? [] : (said.add(text), [{ ...a, text }]);
      }),
    };
  });
}
