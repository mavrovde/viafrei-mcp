import { localDay, type Language } from "../presentation.js";

/** A calendar day in the answer's language: "22.11.2026", "2026-11-22". */
export function calendarDay(day: string, language: Language): string {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(day)) return day;
  if (language === "de") return `${day.slice(8, 10)}.${day.slice(5, 7)}.${day.slice(0, 4)}`;
  return language === "en" ? day : localDay(`${day}T12:00:00Z`, language, true);
}
