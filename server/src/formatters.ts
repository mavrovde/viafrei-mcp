/**
 * The Intl formatters, one for each set of options, kept: the only place that makes one (test/formatters.test.ts).
 *
 * A formatter holds its data outside the JavaScript heap, some tens of kilobytes that Node does not count, so nothing
 * tells the garbage collector to run. Made anew for every date and number of a long answer, they grow the process by
 * hundreds of megabytes while the heap stays small, and no limit of the heap changes that.
 *
 * The options are written in the code and the locales are the seven languages', so what is kept is a short list. A value
 * of a question or of an answer has no business here; should one come, the oldest formatter goes for each beyond MOST_KEPT.
 */
export const MOST_KEPT = 256;
const kept = new Map<string, unknown>();

function one<F>(kind: string, locale: string, options: object | undefined, make: () => F): F {
  const key = `${kind} ${locale} ${options === undefined ? "" : JSON.stringify(options)}`;
  let formatter = kept.get(key) as F | undefined;
  if (formatter === undefined) {
    formatter = make();
    if (kept.size >= MOST_KEPT) kept.delete(kept.keys().next().value!);
    kept.set(key, formatter);
  }
  return formatter;
}

export const dateFormat = (locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => one("date", locale, options, () => new Intl.DateTimeFormat(locale, options));
export const numberFormat = (locale: string, options?: Intl.NumberFormatOptions): Intl.NumberFormat => one("number", locale, options, () => new Intl.NumberFormat(locale, options));
export const relativeTime = (locale: string, options?: Intl.RelativeTimeFormatOptions): Intl.RelativeTimeFormat => one("relative", locale, options, () => new Intl.RelativeTimeFormat(locale, options));
export const pluralRules = (locale: string): Intl.PluralRules => one("plural", locale, undefined, () => new Intl.PluralRules(locale));
export const displayNames = (locale: string, options: Intl.DisplayNamesOptions): Intl.DisplayNames => one("names", locale, options, () => new Intl.DisplayNames([locale], options));
export const collator = (locale: string, options?: Intl.CollatorOptions): Intl.Collator => one("order", locale, options, () => new Intl.Collator(locale, options));

/** How many are kept. */
export const formattersKept = (): number => kept.size;
