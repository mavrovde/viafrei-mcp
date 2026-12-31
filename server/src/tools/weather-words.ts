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
import { doubtWords, type Doubt } from "./certainty.js";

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

/** Whether a place's kind is an area: the DWD warns by municipality and coast, a large city by its parts, so one point does not speak for it. */
export const isArea = (kind: string | undefined): boolean => ["municipality", "district", "region", "island", "state"].includes(kind ?? "");

/** What an answer about an area asked at one point says of the rest of it. */
export const onePointOf = (language: Language, name: string): string => pick(language, {
  de: `Geprüft an einem Punkt von ${name}: Der DWD warnt je Gemeinde, in großen Städten je Stadtteil. Anderswo in ${name} können andere Warnungen gelten; eine genaue Adresse oder ein Ortsteil gibt die Antwort dafür.`,
  en: `Checked at one point of ${name}: the DWD warns by municipality, in large cities by city district. Elsewhere in ${name} other warnings may be in force; an exact address or a district gives the answer for it.`,
  ru: `Проверено в одной точке (${name}): DWD предупреждает по общинам, в больших городах — по районам. В других частях могут действовать другие предупреждения; для них назовите точный адрес или часть города.`,
  bg: `Проверено в една точка (${name}): DWD предупреждава по общини, в големите градове — по квартали. На други места там може да са в сила други предупреждения; за тях посочете точен адрес или квартал.`,
  uk: `Перевірено в одній точці (${name}): DWD попереджає за громадами, у великих містах — за районами. В інших частинах можуть діяти інші попередження; для них назвіть точну адресу або частину міста.`,
  ro: `Verificat într-un singur punct (${name}): DWD avertizează pe comune, iar în orașele mari pe cartiere. În alte părți pot fi în vigoare alte avertizări; pentru ele indicați o adresă exactă sau un cartier.`,
  tr: `Tek bir noktada kontrol edildi (${name}): DWD belediyelere, büyük şehirlerde semtlere göre uyarı verir. Diğer yerlerinde başka uyarılar geçerli olabilir; onlar için tam bir adres ya da semt belirtin.`,
});

/** A point that may lie outside Germany: the warnings held are Germany's, and none there says nothing. */
export const outsideCoverage = (language: Language, around: string): string => pick(language, {
  de: `${around} liegt möglicherweise außerhalb Deutschlands. Die amtlichen Warnungen des DWD gelten nur für Deutschland; ob dort eine Wetterwarnung gilt, kann ich nicht sagen. Das ist keine Entwarnung: Bitte den Wetterdienst des Landes fragen.`,
  en: `${around} may lie outside Germany. The DWD's official warnings cover Germany only, so I cannot say whether a weather warning is in force there. This is not an all-clear: please ask that country's weather service.`,
  ru: `${around}: эта точка, возможно, находится за пределами Германии. Официальные предупреждения DWD действуют только для Германии, поэтому я не могу сказать, есть ли там предупреждение о погоде. Это не означает, что опасности нет: спросите метеослужбу той страны.`,
  bg: `${around}: тази точка може да е извън Германия. Официалните предупреждения на DWD важат само за Германия, затова не мога да кажа дали там е в сила предупреждение за времето. Това не означава, че няма опасност: попитайте метеорологичната служба на съответната страна.`,
  uk: `${around}: ця точка, можливо, лежить за межами Німеччини. Офіційні попередження DWD діють лише для Німеччини, тому я не можу сказати, чи є там попередження про погоду. Це не означає, що небезпеки немає: запитайте метеослужбу тієї країни.`,
  ro: `${around}: acest punct se poate afla în afara Germaniei. Avertizările oficiale DWD sunt valabile numai pentru Germania, așa că nu pot spune dacă acolo este în vigoare o avertizare meteo. Aceasta nu înseamnă că nu există pericol: întrebați serviciul meteorologic al țării respective.`,
  tr: `${around}: bu nokta Almanya dışında olabilir. DWD'nin resmî uyarıları yalnızca Almanya için geçerlidir; bu yüzden orada bir hava uyarısı olup olmadığını söyleyemem. Bu, tehlike yok demek değildir: lütfen o ülkenin meteoroloji servisine sorun.`,
});

/** Beside the warnings shown, where the data behind them is old or was read in part. */
export const maybeMore = (language: Language, doubt: Doubt): string => {
  const why = doubtWords(doubt, language);
  return pick(language, {
    de: `Es kann weitere Warnungen geben: ${why}.`, en: `There may be more warnings: ${why}.`, ru: `Предупреждений может быть больше: ${why}.`, bg: `Възможно е да има още предупреждения: ${why}.`,
    uk: `Попереджень може бути більше: ${why}.`, ro: `Pot exista și alte avertizări: ${why}.`, tr: `Başka uyarılar da olabilir: ${why}.`,
  });
};

/** What an answer that shows no warning says: `none` where the data is current and whole, else that the present state is not known; `below` is the line for what the level asked hides. */
export function noneShown(language: Language, around: string, minLevel: number, doubt: Doubt | undefined, none: string, below: string | null): string[] {
  if (doubt === undefined) return [none];
  const why = doubtWords(doubt, language);
  const least = minLevel > 1 ? pick(language, { de: ` ab Stufe ${minLevel}`, en: ` at level ${minLevel} or above`, ru: ` уровня ${minLevel} и выше`, bg: ` от ниво ${minLevel} нагоре`, uk: ` рівня ${minLevel} і вище`, ro: ` de la nivelul ${minLevel} în sus`, tr: ` (${minLevel}. seviye ve üzeri)` }) : "";
  return [pick(language, {
    de: `Ob für ${around} gerade eine amtliche Wetterwarnung des DWD${least} gilt, kann ich nicht sagen: ${why}. Das ist keine Entwarnung; den aktuellen Stand zeigt der DWD selbst (dwd.de).`,
    en: `I cannot say whether an official DWD weather warning${least} is in force for ${around} at present: ${why}. This is not an all-clear; the DWD itself shows the current state (dwd.de).`,
    ru: `Я не могу сказать, действует ли сейчас официальное предупреждение DWD о погоде${least} (${around}): ${why}. Это не означает, что опасности нет; текущее состояние показывает сама DWD (dwd.de).`,
    bg: `Не мога да кажа дали в момента е в сила официално предупреждение на DWD за времето${least} (${around}): ${why}. Това не означава, че няма опасност; актуалното състояние показва самата DWD (dwd.de).`,
    uk: `Я не можу сказати, чи діє зараз офіційне попередження DWD про погоду${least} (${around}): ${why}. Це не означає, що небезпеки немає; поточний стан показує сама DWD (dwd.de).`,
    ro: `Nu pot spune dacă în prezent este în vigoare o avertizare meteo oficială DWD${least} (${around}): ${why}. Aceasta nu înseamnă că nu există pericol; starea actuală o arată DWD (dwd.de).`,
    tr: `Şu anda resmî bir DWD hava uyarısı${least} olup olmadığını söyleyemem (${around}): ${why}. Bu, tehlike yok demek değildir; güncel durumu DWD'nin kendisi gösterir (dwd.de).`,
  }), ...(below === null ? [] : [below])];
}

/** How many warnings of a point the level asked hides, where the rest is not known. */
export const belowLevel = (language: Language, hidden: number, minLevel: number): string => pick(language, {
  de: `Bekannte Warnungen unterhalb der Stufe ${minLevel}, hier nicht gezeigt: ${hidden}.`, en: `Warnings known below level ${minLevel}, not shown here: ${hidden}.`, ru: `Известных предупреждений ниже уровня ${minLevel}, здесь не показано: ${hidden}.`,
  bg: `Известни предупреждения под ниво ${minLevel}, непоказани тук: ${hidden}.`, uk: `Відомих попереджень нижче рівня ${minLevel}, тут не показано: ${hidden}.`, ro: `Avertizări cunoscute sub nivelul ${minLevel}, neafișate aici: ${hidden}.`,
  tr: `${minLevel}. seviyenin altında bilinen, burada gösterilmeyen uyarılar: ${hidden}.`,
});

/** The head of a whole Land's answer. */
export const landHead = (language: Language, land: string, events: number, minLevel: number): string => {
  const least = Math.max(minLevel, 1);
  return events === 0 ? pick(language, {
    de: `${land}, das ganze Land: Zurzeit gilt keine amtliche Wetterwarnung des DWD ab Stufe ${least}.`,
    en: `${land}, the whole Land: no official DWD weather warning at level ${least} or above is in force at present.`,
    ru: `${land}, вся земля: сейчас не действует ни одно официальное предупреждение DWD о погоде уровня ${least} и выше.`,
    bg: `${land}, цялата провинция: в момента не е в сила официално предупреждение на DWD за времето от ниво ${least} нагоре.`,
    uk: `${land}, уся земля: зараз не діє жодне офіційне попередження DWD про погоду рівня ${least} і вище.`,
    ro: `${land}, întregul land: în prezent nu este în vigoare nicio avertizare meteo oficială DWD de la nivelul ${least} în sus.`,
    tr: `${land}, eyaletin tamamı: şu anda ${least}. seviye ve üzerinde resmî bir DWD hava uyarısı yürürlükte değil.`,
  }) : pick(language, {
    de: `${land}, das ganze Land: amtliche Wetterwarnungen des DWD, die jetzt gelten, nach Ereignis:`,
    en: `${land}, the whole Land: the official DWD weather warnings in force now, by event:`,
    ru: `${land}, вся земля: официальные предупреждения DWD о погоде, действующие сейчас, по видам:`,
    bg: `${land}, цялата провинция: официалните предупреждения на DWD за времето, които са в сила сега, по вид:`,
    uk: `${land}, уся земля: офіційні попередження DWD про погоду, що діють зараз, за видами:`,
    ro: `${land}, întregul land: avertizările meteo oficiale DWD în vigoare acum, pe fenomene:`,
    tr: `${land}, eyaletin tamamı: şu anda yürürlükte olan resmî DWD hava uyarıları, olaya göre:`,
  });
};

/** One event of a Land: its name, the highest level of its warnings, how many of them and warn cells, whatever their level, and the latest end. */
export const landEventWords = (language: Language, event: string | null, e: { level: number; notices: number; cells: number }, until: string | null): string => {
  const name = event ?? pick(language, { de: "ohne Angabe des Ereignisses", en: "event not named", ru: "вид не указан", bg: "видът не е посочен", uk: "вид не вказано", ro: "fenomen nespecificat", tr: "olay belirtilmemiş" });
  const end = until === null ? "" : pick(language, { de: `, längstens bis ${until}`, en: `, at the latest until ${until}`, ru: `, самое позднее до ${until}`, bg: `, най-късно до ${until}`, uk: `, щонайпізніше до ${until}`, ro: `, cel târziu până la ${until}`, tr: `, en geç ${until} saatine kadar` });
  return `${name}: ${pick(language, {
    de: `höchste Stufe ${e.level} von 4; Warnungen aller Stufen: ${e.notices}, Warnzellen (Gemeinden, Stadtteile): ${e.cells}`,
    en: `highest level ${e.level} of 4; warnings of every level: ${e.notices}, warn cells (municipalities, city districts): ${e.cells}`,
    ru: `наивысший уровень ${e.level} из 4; предупреждений всех уровней: ${e.notices}, ячеек предупреждений (общин, районов города): ${e.cells}`,
    bg: `най-високо ниво ${e.level} от 4; предупреждения от всички нива: ${e.notices}, клетки за предупреждения (общини, квартали): ${e.cells}`,
    uk: `найвищий рівень ${e.level} з 4; попереджень усіх рівнів: ${e.notices}, комірок попереджень (громад, районів міста): ${e.cells}`,
    ro: `cel mai înalt nivel ${e.level} din 4; avertizări de toate nivelurile: ${e.notices}, celule de avertizare (comune, cartiere): ${e.cells}`,
    tr: `en yüksek seviye ${e.level}/4; tüm seviyelerdeki uyarılar: ${e.notices}, uyarı hücreleri (belediye, semt): ${e.cells}`,
  })}${end}`;
};

/** How many events the level asked hides: those whose highest level lies below it. */
export const landHidden = (language: Language, hidden: number, minLevel: number): string => pick(language, {
  de: `Ereignisse, deren höchste Stufe unter ${minLevel} liegt, hier nicht gezeigt: ${hidden}.`, en: `Events whose highest level is below ${minLevel}, not shown here: ${hidden}.`, ru: `Видов, наивысший уровень которых ниже ${minLevel}, здесь не показано: ${hidden}.`,
  bg: `Видове, чието най-високо ниво е под ${minLevel}, непоказани тук: ${hidden}.`, uk: `Видів, найвищий рівень яких нижчий за ${minLevel}, тут не показано: ${hidden}.`,
  ro: `Fenomene al căror nivel maxim este sub ${minLevel}, neafișate aici: ${hidden}.`, tr: `En yüksek seviyesi ${minLevel} altında kalan, burada gösterilmeyen olaylar: ${hidden}.`,
});

/** What a Land's answer does not hold, and where the detail is. */
export const landNote = (language: Language): string => pick(language, {
  de: "Nicht enthalten: Vorabinformationen (Stufe 0) und Warnungen, die erst später beginnen. Das ist keine Entwarnung; eine Frage nach einem Ort zeigt, was dort gilt und in den nächsten 24 Stunden beginnt.",
  en: "Not included: advance notices (level 0) and warnings that begin later. This is not an all-clear; a question about one town shows what is in force there and what begins in the next 24 hours.",
  ru: "Не включены предварительные сообщения (уровень 0) и предупреждения, которые начнутся позже. Это не означает, что опасности нет; вопрос об одном городе покажет, что действует там и что начнётся в ближайшие 24 часа.",
  bg: "Не са включени предварителните съобщения (ниво 0) и предупрежденията, които започват по-късно. Това не означава, че няма опасност; въпрос за един град показва какво е в сила там и какво започва в следващите 24 часа.",
  uk: "Не враховано попередні повідомлення (рівень 0) і попередження, які почнуться пізніше. Це не означає, що небезпеки немає; запитання про одне місто покаже, що діє там і що почнеться в найближчі 24 години.",
  ro: "Nu sunt incluse informările prealabile (nivelul 0) și avertizările care încep mai târziu. Aceasta nu înseamnă că nu există pericol; o întrebare despre o localitate arată ce este în vigoare acolo și ce începe în următoarele 24 de ore.",
  tr: "Ön bilgiler (0. seviye) ve daha sonra başlayacak uyarılar dahil değildir. Bu, tehlike yok demek değildir; tek bir yer sorulursa orada neyin geçerli olduğu ve önümüzdeki 24 saatte neyin başlayacağı görülür.",
});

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
