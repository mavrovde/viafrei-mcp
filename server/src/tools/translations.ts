/**
 * A publisher's German message in the answer's language, as the API translates it (MessageTranslation): only a finished
 * translation is said, and a machine's is always named as one. Names, roads and places stay as published in it.
 */
import type { MessageTranslation } from "../api/types.js";
import { pick, type Language } from "../presentation.js";

/** The finished translation in the answer's language; undefined for German, and while there is none: the German is said. */
export function translated(t: MessageTranslation | undefined, language: Language): string | undefined {
  if (language === "de" || t?.state !== "done" || t.language !== language) return undefined;
  const text = (t.text ?? "").trim();
  return text === "" ? undefined : text;
}

/** Whether that translation is said and a machine made it. */
export function byMachine(t: MessageTranslation | undefined, language: Language): boolean {
  return t?.machine === true && translated(t, language) !== undefined;
}

/** Who made that translation: a machine, or the API's own table of phrases; undefined where none is said. */
export function translator(t: MessageTranslation | undefined, language: Language): "machine" | "table" | undefined {
  if (translated(t, language) === undefined) return undefined;
  return t?.machine === true ? "machine" : "table";
}

/** Said once under a list with an entry a machine translated; nothing where there is none. */
export function machineNote(shown: boolean, language: Language): string[] {
  return !shown ? [] : [pick(language, {
    de: "Einträge, die nicht auf Deutsch sind, sind maschinelle Übersetzungen der deutschen Texte der Herausgeber.",
    en: "Entries in English are machine translations of the publishers' German texts.",
    ru: "Записи на русском языке — машинный перевод немецких текстов источников.",
    bg: "Записите на български са машинен превод на немските текстове на източниците.",
    uk: "Записи українською — машинний переклад німецьких текстів джерел.",
    ro: "Intrările în română sunt traduceri automate ale textelor germane ale surselor.",
    tr: "Türkçe kayıtlar, kaynakların Almanca metinlerinin makine çevirisidir.",
  })];
}

/** A publisher's text quoted in translation, and who translated it. */
export function translatedQuote(text: string, machine: boolean, language: Language): string {
  const label = machine
    ? pick(language, { de: "Meldungstext (maschinell übersetzt)", en: "Provider text (machine translation from German)", ru: "Текст поставщика (машинный перевод с немецкого)", bg: "Текст на доставчика (машинен превод от немски)", uk: "Текст постачальника (машинний переклад з німецької)", ro: "Textul furnizorului (traducere automată din germană)", tr: "Sağlayıcı metni (Almancadan makine çevirisi)" })
    : pick(language, { de: "Meldungstext (übersetzt)", en: "Provider text (translated from German)", ru: "Текст поставщика (перевод с немецкого)", bg: "Текст на доставчика (превод от немски)", uk: "Текст постачальника (переклад з німецької)", ro: "Textul furnizorului (tradus din germană)", tr: "Sağlayıcı metni (Almancadan çeviri)" });
  return `${label}: "${text}"`;
}
