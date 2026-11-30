/**
 * get_departures' one way in, as today's server refuses it (departuresInputError):
 * lat and lon together; exactly one of stop, stop_id, place or lat+lon; and around a place only the
 * nearest stops now, so a when, a duration, modes or a limit other than the default is refused with what to do.
 */
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { toolError, type Language, pick } from "../presentation.js";
import type { ToolErrorReason } from "../usage-names.js";

/** The catalogue's defaults: a default the client fills in is not the caller's own. */
const DEFAULT_DURATION_MIN = 60;
const DEFAULT_LIMIT = 10;

const refused = (text: string, reason?: ToolErrorReason): CallToolResult => toolError(text, "invalid_input", reason);

export function departuresRefusal(args: Record<string, unknown>, language: Language): CallToolResult | null {
  const has = (k: string): boolean => args[k] !== undefined && args[k] !== null;
  const hasName = has("stop"), hasId = has("stop_id"), hasPlace = has("place"), hasLat = has("lat");
  if (hasLat !== has("lon")) return refused(pick(language, { de: "lat und lon gehören zusammen: bitte beide angeben oder stattdessen place.", en: "lat and lon go together: give both, or give place instead.", ru: `lat и lon указываются вместе: укажите оба или вместо них place.`, bg: `lat и lon вървят заедно: посочете и двете или вместо тях place.`, uk: `lat і lon вказуються разом: вкажіть обидва або замість них place.`, ro: `lat și lon merg împreună: indicați-le pe amândouă sau, în schimb, place.`, tr: `lat ve lon birlikte verilir: ikisini de verin ya da bunun yerine place verin.` }), "half_coordinate");
  const near = hasPlace || hasLat;
  if (near && (hasName || hasId || (hasPlace && hasLat))) {
    return refused(pick(language, { de: "Bitte genau eines von stop, stop_id, place oder lat+lon angeben, nicht mehrere — sie können sich widersprechen.", en: "Give exactly one of stop, stop_id, place or lat+lon, not several — they can disagree.", ru: `Укажите ровно одно из stop, stop_id, place или lat+lon, не несколько — они могут противоречить друг другу.`, bg: `Посочете точно едно от stop, stop_id, place или lat+lon, не няколко — те могат да си противоречат.`, uk: `Вкажіть рівно одне з stop, stop_id, place або lat+lon, не кілька — вони можуть суперечити одне одному.`, ro: `Indicați exact unul dintre stop, stop_id, place sau lat+lon, nu mai multe — se pot contrazice.`, tr: `stop, stop_id, place veya lat+lon değerlerinden yalnızca birini verin, birkaçını değil — birbiriyle çelişebilirler.` }), hasPlace && hasLat && !hasName && !hasId ? "place_and_coords" : "two_ways_in");
  }
  if (near) {
    const given = { when: has("when"), duration_min: has("duration_min") && args["duration_min"] !== DEFAULT_DURATION_MIN, modes: has("modes"), limit: has("limit") && args["limit"] !== DEFAULT_LIMIT };
    const fixed = (Object.keys(given) as (keyof typeof given)[]).filter((k) => given[k]).join(", ");
    if (fixed === "") return null;
    return refused(pick(language, { de: `${fixed} gelten für eine benannte Haltestelle. Um einen Ort herum sind es die nächsten Haltestellen jetzt mit ihren nächsten Abfahrten, wie die Ortsseite von viafrei.de sie zeigt — ${fixed} bitte weglassen, oder mit stop oder stop_id nach einer Haltestelle fragen.`, en: `${fixed} apply to one named stop. Around a place the answer is the nearest stops now with their next departures, as viafrei.de's place page shows them — leave ${fixed} out, or ask about one stop with stop or stop_id.`, ru: `${fixed} относятся к одной названной остановке. Вокруг места ответ — ближайшие остановки сейчас с их ближайшими отправлениями, как их показывает страница места на viafrei.de — уберите ${fixed} или спросите об одной остановке через stop или stop_id.`, bg: `${fixed} се отнасят до една посочена спирка. Около място отговорът са най-близките спирки сега с най-близките им заминавания, както ги показва страницата на мястото във viafrei.de — махнете ${fixed} или попитайте за една спирка със stop или stop_id.`, uk: `${fixed} стосуються однієї названої зупинки. Навколо місця відповідь — найближчі зупинки зараз з їхніми найближчими відправленнями, як їх показує сторінка місця на viafrei.de — приберіть ${fixed} або запитайте про одну зупинку через stop чи stop_id.`, ro: `${fixed} se aplică unei singure stații numite. În jurul unui loc, răspunsul sunt stațiile cele mai apropiate acum, cu următoarele lor plecări, așa cum le arată pagina locului de pe viafrei.de — omiteți ${fixed} sau întrebați despre o stație cu stop sau stop_id.`, tr: `${fixed} yalnızca adı verilen tek bir durak için geçerlidir. Bir yerin çevresinde yanıt, viafrei.de yer sayfasının gösterdiği gibi şu anki en yakın duraklar ve sonraki kalkışlarıdır — ${fixed} değerini çıkarın ya da stop veya stop_id ile tek bir durağı sorun.` }));
  }
  if (hasName && hasId) return refused(pick(language, { de: "Bitte entweder stop oder stop_id angeben, nicht beides — die beiden können sich widersprechen.", en: "Give either stop or stop_id, not both — they can disagree.", ru: `Укажите либо stop, либо stop_id, но не оба — они могут противоречить друг другу.`, bg: `Посочете или stop, или stop_id, не и двете — те могат да си противоречат.`, uk: `Вкажіть або stop, або stop_id, але не обидва — вони можуть суперечити одне одному.`, ro: `Indicați fie stop, fie stop_id, nu pe amândouă — se pot contrazice.`, tr: `stop veya stop_id'den yalnızca birini verin, ikisini birden değil — birbiriyle çelişebilirler.` }), "two_ways_in");
  return null;
}
