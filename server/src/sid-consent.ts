/**
 * The truck-parking (SID) consent, asked by MCP elicitation, once per session. The API gates the
 * occupancy behind `accept_terms` and states the terms in `meta.terms`; the server passes the
 * acceptance only after the person accepted here, never on their behalf.
 */
import { ElicitResultSchema, type ClientCapabilities, type ElicitRequestFormParams, type ElicitResult } from "@modelcontextprotocol/sdk/types.js";
import { pick, type Language, type Words } from "./presentation.js";

export type ConsentOutcome = "accepted" | "declined" | "unsupported" | "not_answered";

export const SID_CONSENT_TIMEOUT_MS = 120_000;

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

const QUESTION: Readonly<Record<Language, string>> = {
  de: "Die Lkw-Stellplatzbelegung wird nur angezeigt, wenn Sie den Nutzungsbedingungen von ViaFrei, Abschnitt 2, zustimmen. Stimmen Sie zu?",
  en: "Truck-parking occupancy is shown only if you accept ViaFrei's terms of use, section 2. Do you accept these terms?", ru: `Сведения о загруженности стоянок для грузовиков показываются, только если вы принимаете условия использования ViaFrei, раздел 2 (действующий текст — на немецком языке). Вы согласны?`, bg: `Заетостта на паркингите за камиони се показва само ако приемете условията за ползване на ViaFrei, раздел 2 (валиден е текстът на немски език). Приемате ли?`, uk: `Відомості про зайнятість стоянок для вантажівок показуються, лише якщо ви приймаєте умови використання ViaFrei, розділ 2 (чинний текст — німецькою мовою). Ви погоджуєтеся?`, ro: `Gradul de ocupare a parcărilor pentru camioane este afișat numai dacă acceptați condițiile de utilizare ViaFrei, secțiunea 2 (textul în limba germană este cel valabil). Acceptați?`, tr: `Tır parkı doluluk bilgisi yalnızca ViaFrei kullanım koşullarının 2. bölümünü kabul ederseniz gösterilir (bağlayıcı olan Almanca metindir). Kabul ediyor musunuz?`,
};

export function sidElicitation(language: Language): ElicitRequestFormParams {
  return {
    message: `${SID_CONDITION_NOTE[language]}\n\n${QUESTION[language]}`,
    requestedSchema: {
      type: "object",
      properties: {
        accept: {
          type: "boolean",
          title: pick(language, { de: "Ich stimme den Nutzungsbedingungen, Abschnitt 2, zu", en: "I accept the terms of use, section 2", ru: `Я принимаю условия использования, раздел 2`, bg: `Приемам условията за ползване, раздел 2`, uk: `Я приймаю умови використання, розділ 2`, ro: `Accept condițiile de utilizare, secțiunea 2`, tr: `Kullanım koşullarının 2. bölümünü kabul ediyorum` }),
          description: pick(language, { de: "Ohne Zustimmung nennt ViaFrei die Lkw-Parkplätze ohne Belegung.", en: "Without acceptance ViaFrei names the truck parks without occupancy.", ru: `Без согласия ViaFrei называет стоянки для грузовиков без данных о загруженности.`, bg: `Без съгласие ViaFrei посочва паркингите за камиони без данни за заетост.`, uk: `Без згоди ViaFrei називає стоянки для вантажівок без даних про зайнятість.`, ro: `Fără acceptare, ViaFrei numește parcările pentru camioane fără grad de ocupare.`, tr: `Kabul edilmezse ViaFrei tır parklarını doluluk bilgisi olmadan listeler.` }),
        },
      },
      required: ["accept"],
    },
  };
}

export function outcomeOf(r: ElicitResult): "accepted" | "declined" | "not_answered" {
  if (r.action === "accept") {
    const box = r.content?.["accept"];
    if (box === true) return "accepted";
    return box === false ? "declined" : "not_answered";
  }
  if (r.action === "decline") return "declined";
  return "not_answered";
}

export type ElicitSender = (params: ElicitRequestFormParams) => Promise<ElicitResult>;

/** One session's answer, remembered for the session; a missed or timed-out question is asked again next time. */
export class SidConsent {
  private state: "accepted" | "declined" | undefined;
  private inFlight: Promise<ConsentOutcome> | undefined;

  constructor(private readonly capabilities: () => ClientCapabilities | undefined) {}

  supported(): boolean {
    const caps = this.capabilities();
    return caps !== undefined && typeof caps.elicitation === "object" && caps.elicitation !== null;
  }

  known(): ConsentOutcome | undefined {
    if (this.state !== undefined) return this.state;
    return this.supported() ? undefined : "unsupported";
  }

  async ask(language: Language, send: ElicitSender | undefined): Promise<ConsentOutcome> {
    const known = this.known();
    if (known !== undefined) return known;
    if (send === undefined) return "unsupported";
    if (this.inFlight !== undefined) return this.inFlight;
    this.inFlight = (async (): Promise<ConsentOutcome> => {
      try {
        const out = outcomeOf(await send(sidElicitation(language)));
        if (out !== "not_answered") this.state = out;
        return out;
      } catch {
        return "not_answered";
      } finally {
        this.inFlight = undefined;
      }
    })();
    return this.inFlight;
  }
}

export { ElicitResultSchema };
