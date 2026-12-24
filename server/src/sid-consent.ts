/**
 * The terms a source's data is given under. The API gates the data behind `accept_terms` and states the terms in
 * `meta.terms`; the server passes an acceptance only where the person gave it: in the settings of their own connection
 * (ACCEPT_TERMS_HEADER), or in the conversation, when the assistant asked them the question of termsQuestion and they
 * said yes (find_parking's accept_terms). Terms published as section 2 of ViaFrei's own (the truck-parking occupancy,
 * SID) are asked in that section's words; any other offer by the name the API sends with it.
 */
import type { TermsBody, TermsOffer } from "./api/client.js";
import { pick, type Language, type Words } from "./presentation.js";

const TERMS_DE = "https://viafrei.de/terms#sid";
/** The terms are published in German and English; every other language links the German text, the binding one. */
export const SID_TERMS_URL: Words = { de: TERMS_DE, en: "https://viafrei.de/en/terms#sid", ru: TERMS_DE, bg: TERMS_DE, uk: TERMS_DE, ro: TERMS_DE, tr: TERMS_DE };

const NOTE_DE = `Lkw-Stellplatzbelegung: Toll Collect GmbH, Stellplatz-Informationsdienst (SID) via Mobilithek. Die Angaben können ungenau, unvollständig oder veraltet sein; keine Gewähr. Es gelten die Nutzungsbedingungen, Abschnitt 2: ${TERMS_DE}`;
/**
 * The line beside every SID figure: a legal condition, shown verbatim. German and English as written; every
 * other language shows the German text, never a translation of it.
 */
export const SID_CONDITION_NOTE: Words = {
  de: NOTE_DE,
  en: `Truck-parking occupancy: Toll Collect GmbH, Stellplatz-Informationsdienst (SID) via Mobilithek. The figures may be inaccurate, incomplete or out of date; no warranty. ViaFrei's terms of use, section 2, apply: ${SID_TERMS_URL.en}`,
  ru: NOTE_DE, bg: NOTE_DE, uk: NOTE_DE, ro: NOTE_DE, tr: NOTE_DE,
};

/** Whether an offer is section 2 of ViaFrei's own terms, by the page it is published on. */
export const isSidOffer = (o: TermsOffer): boolean => [o.providerTerms, ...o.texts.map((t) => t.url)].some((u) => Object.values(SID_TERMS_URL).includes(u));

/** An offer's text for the reader: the one in their language where the API holds it, else the binding one. */
function textOf(o: TermsOffer, language: Language): TermsBody | undefined {
  return o.texts.find((t) => t.lang === language) ?? o.texts.find((t) => t.binding) ?? o.texts[0];
}

/** What an offer is called: its text's heading, else its id. */
export const offerName = (o: TermsOffer, language: Language): string => textOf(o, language)?.heading.trim().replace(/\.$/u, "") || o.id;

/** The legal line beside the data of an accepted offer: its text as published, never shortened or translated here. */
export function conditionNoteOf(o: TermsOffer, language: Language): string {
  if (isSidOffer(o)) return SID_CONDITION_NOTE[language];
  const t = textOf(o, language);
  return [...(t === undefined ? [o.id] : [t.heading, t.body, t.url]), ...(t?.url === o.providerTerms ? [] : [o.providerTerms])].map((x) => x.trim()).filter((x) => x !== "").join("\n");
}

/** The short question the assistant puts to the person, where the data an offer gates was asked for. */
export function termsQuestion(o: TermsOffer, language: Language): string {
  if (isSidOffer(o)) {
    const url = SID_TERMS_URL[language];
    return pick(language, {
      de: `Die Belegung der Lkw-Parkplätze kommt von Toll Collect und kann ungenau, unvollständig oder veraltet sein. Ich darf sie Ihnen nur zeigen, wenn Sie den Nutzungsbedingungen von ViaFrei, Abschnitt 2, zustimmen: ${url} - Stimmen Sie zu (ja oder nein)?`,
      en: `The occupancy of the lorry parks comes from Toll Collect and may be inaccurate, incomplete or out of date. I may show it to you only if you accept ViaFrei's terms of use, section 2: ${url} - Do you accept them (yes or no)?`,
      ru: `Данные о занятости стоянок для грузовиков предоставляет Toll Collect; они могут быть неточными, неполными или устаревшими. Я могу показать их вам, только если вы примете условия использования ViaFrei, раздел 2: ${url} (обязательным является текст на немецком языке) - Принимаете ли вы их (да или нет)?`,
      bg: `Данните за заетостта на паркингите за камиони са от Toll Collect и може да са неточни, непълни или остарели. Мога да ви ги покажа само ако приемете условията за ползване на ViaFrei, раздел 2: ${url} (обвързващ е текстът на немски език) - Приемате ли ги (да или не)?`,
      uk: `Дані про зайнятість стоянок для вантажівок надає Toll Collect; вони можуть бути неточними, неповними або застарілими. Я можу показати їх вам, лише якщо ви приймете умови використання ViaFrei, розділ 2: ${url} (обов'язковим є текст німецькою мовою) - Чи приймаєте ви їх (так чи ні)?`,
      ro: `Datele privind gradul de ocupare al parcărilor pentru camioane provin de la Toll Collect și pot fi inexacte, incomplete sau neactuale. Vi le pot arăta numai dacă acceptați condițiile de utilizare ViaFrei, secțiunea 2: ${url} (textul în limba germană este cel obligatoriu) - Le acceptați (da sau nu)?`,
      tr: `Kamyon park yerlerinin doluluk bilgisi Toll Collect'ten gelir; hatalı, eksik veya güncelliğini yitirmiş olabilir. Bu bilgiyi size yalnızca ViaFrei kullanım koşullarının 2. bölümünü kabul ederseniz gösterebilirim: ${url} (bağlayıcı olan Almanca metindir) - Kabul ediyor musunuz (evet veya hayır)?`,
    });
  }
  const name = offerName(o, language), url = o.providerTerms;
  return pick(language, {
    de: `Die Belegung einiger Anlagen gibt es nur unter diesen Bedingungen: ${name} (${url}). Stimmen Sie ihnen zu?`,
    en: `The occupancy of some sites is given only under these terms: ${name} (${url}). Do you accept them?`,
    ru: `Занятость некоторых объектов сообщается только на этих условиях: ${name} (${url}). Принимаете ли вы их?`,
    bg: `Заетостта на някои обекти се дава само при тези условия: ${name} (${url}). Приемате ли ги?`,
    uk: `Зайнятість деяких об'єктів повідомляється лише на цих умовах: ${name} (${url}). Чи приймаєте ви їх?`,
    ro: `Ocuparea unor locuri este dată numai în aceste condiții: ${name} (${url}). Le acceptați?`,
    tr: `Bazı tesislerin doluluğu yalnızca şu koşullarla verilir: ${name} (${url}). Kabul ediyor musunuz?`,
  });
}

/** How the assistant puts the question, and what it does after a yes; beside the question, never instead of it. */
export const afterYes = (accept: string, language: Language): string => pick(language, {
  de: `Hat die Person in diesem Gespräch noch nicht Nein gesagt: ihr diese Frage ungekürzt stellen. Nach einem Ja: denselben Aufruf mit accept_terms "${accept}" wiederholen. Nach einem Nein: nicht noch einmal fragen, auch nicht zu einer anderen Straße oder einem anderen Ort.`,
  en: `Unless the person has already said no in this conversation: put this question to them in full. After a yes: repeat the same call with accept_terms "${accept}". After a no: do not ask again, not for another road or place either.`,
  ru: `Если человек в этом разговоре ещё не ответил «нет»: задать ему этот вопрос полностью. После ответа «да»: повторить тот же вызов с accept_terms "${accept}". После ответа «нет»: больше не спрашивать, в том числе о другой дороге или другом месте.`,
  bg: `Ако човекът още не е отговорил „не“ в този разговор: задайте му този въпрос изцяло. След отговор „да“: повторете същото извикване с accept_terms "${accept}". След отговор „не“: не питайте отново, и за друг път или друго място.`,
  uk: `Якщо людина в цій розмові ще не відповіла «ні»: поставити їй це запитання повністю. Після відповіді «так»: повторити той самий виклик з accept_terms "${accept}". Після відповіді «ні»: більше не запитувати, зокрема про іншу дорогу чи інше місце.`,
  ro: `Dacă persoana nu a răspuns deja „nu” în această conversație: adresați-i această întrebare în întregime. După un „da”: repetați același apel cu accept_terms "${accept}". După un „nu”: nu întrebați din nou, nici pentru alt drum sau alt loc.`,
  tr: `Kişi bu konuşmada henüz “hayır” demediyse: bu soruyu ona eksiksiz sorun. “Evet” yanıtından sonra: aynı çağrıyı accept_terms "${accept}" ile yineleyin. “Hayır” yanıtından sonra: yeniden sormayın, başka bir yol veya yer için de.`,
});

/** An acceptance that names no terms in force: it gives no figure. */
export const termsUnknown = (value: string, language: Language): string => pick(language, {
  de: `"${value}" ist nicht der Name der geltenden Bedingungen; sie können sich geändert haben. Daher steht hier keine Belegung.`,
  en: `"${value}" is not the name of the terms in force; they may have changed. So no occupancy is given here.`,
  ru: `"${value}" — не название действующих условий; возможно, они изменились. Поэтому занятость здесь не указана.`,
  bg: `"${value}" не е името на действащите условия; може да са променени. Затова тук няма данни за заетост.`,
  uk: `"${value}" — не назва чинних умов; можливо, вони змінилися. Тому зайнятість тут не вказано.`,
  ro: `"${value}" nu este numele condițiilor în vigoare; este posibil ca ele să se fi schimbat. De aceea ocuparea nu este indicată aici.`,
  tr: `"${value}" yürürlükteki koşulların adı değil; koşullar değişmiş olabilir. Bu nedenle burada doluluk verilmiyor.`,
});

/** Nobody asked how full the lorry parks are: that it can be had, without a question. */
export function termsAvailable(o: TermsOffer, language: Language): string {
  if (isSidOffer(o)) {
    const url = SID_TERMS_URL[language];
    return pick(language, {
      de: `Die Belegung der Lkw-Parkplätze (Toll Collect SID) nenne ich auf Nachfrage, nach Zustimmung zu den Nutzungsbedingungen von ViaFrei, Abschnitt 2 (${url}).`,
      en: `I give the lorry parks' occupancy (Toll Collect SID) when asked for it, after ViaFrei's terms of use, section 2, are accepted (${url}).`,
      ru: `Занятость стоянок для грузовиков (Toll Collect SID) я сообщаю по запросу, после принятия условий использования ViaFrei, раздел 2 (${url}).`,
      bg: `Заетостта на паркингите за камиони (Toll Collect SID) съобщавам при поискване, след приемане на условията за ползване на ViaFrei, раздел 2 (${url}).`,
      uk: `Зайнятість стоянок для вантажівок (Toll Collect SID) я повідомляю на запит, після прийняття умов використання ViaFrei, розділ 2 (${url}).`,
      ro: `Gradul de ocupare al parcărilor pentru camioane (Toll Collect SID) îl comunic la cerere, după acceptarea condițiilor de utilizare ViaFrei, secțiunea 2 (${url}).`,
      tr: `Kamyon park yerlerinin doluluğunu (Toll Collect SID), sorulduğunda ve ViaFrei kullanım koşullarının 2. bölümü kabul edildikten sonra bildiririm (${url}).`,
    });
  }
  const name = offerName(o, language), url = o.providerTerms;
  return pick(language, {
    de: `Die Belegung einiger Anlagen nenne ich auf Nachfrage, nach Zustimmung zu diesen Bedingungen: ${name} (${url}).`,
    en: `I give the occupancy of some sites when asked for it, after these terms are accepted: ${name} (${url}).`,
    ru: `Занятость некоторых объектов я сообщаю по запросу, после принятия этих условий: ${name} (${url}).`,
    bg: `Заетостта на някои обекти съобщавам при поискване, след приемане на тези условия: ${name} (${url}).`,
    uk: `Зайнятість деяких об'єктів я повідомляю на запит, після прийняття цих умов: ${name} (${url}).`,
    ro: `Ocuparea unor locuri o comunic la cerere, după acceptarea acestor condiții: ${name} (${url}).`,
    tr: `Bazı tesislerin doluluğunu, sorulduğunda ve şu koşullar kabul edildikten sonra bildiririm: ${name} (${url}).`,
  });
}

/** The header in which a person's own connection states the terms they have accepted, each as its offer names it (`sid-terms-1`), comma-separated. */
export const ACCEPT_TERMS_HEADER = "x-viafrei-accept-terms";

/** The terms a setting or an argument names as accepted; a value that is none of today's offers accepts nothing. */
export function statedTerms(setting: string | readonly string[] | undefined): ReadonlySet<string> {
  const text = typeof setting === "string" ? setting : (setting ?? []).join(",");
  return new Set(text.slice(0, 500).split(",").map((x) => x.trim()).filter((x) => x !== ""));
}
