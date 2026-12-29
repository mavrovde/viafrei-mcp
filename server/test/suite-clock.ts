/**
 * The suite's clock (vitest `setupFiles`): every test file starts at the same moment, whatever the day it is run on, and
 * time goes on from there. That moment is SUITE_NOW, or SHIFTED_CLOCK_DAYS days later: so scripts/shifted-clock.mjs runs
 * the suite as if on a later day, every night, and a test that holds only on SUITE_NOW's day or in its year is red there.
 * An answer writes a date with its year where that is not this one, and tells an age against now: a test of such words
 * sets its own moment (`atMoment` of test/moment.ts, or `vi.setSystemTime`), and `vi.useRealTimers` comes back to this clock.
 */
export const SUITE_NOW = "2026-12-29T12:00:00Z";

const days = Number(process.env["SHIFTED_CLOCK_DAYS"] ?? 0);
if (!Number.isInteger(days) || days < 0) throw new Error("SHIFTED_CLOCK_DAYS is not a whole number of days");

// The calendar itself, also where the files of a run share a worker and this one is read again for each.
const Calendar = (globalThis.Date as DateConstructor & { calendar?: DateConstructor }).calendar ?? globalThis.Date;
/** The moment every file starts at. */
export const SUITE_START = Calendar.parse(SUITE_NOW) + days * 86_400_000;
const ahead = SUITE_START - Calendar.now();

globalThis.Date = class extends Calendar {
  static readonly calendar = Calendar;
  constructor(...args: unknown[]) {
    if (args.length === 0) super(Calendar.now() + ahead);
    else super(...(args as [number]));
  }
  static override now(): number {
    return Calendar.now() + ahead;
  }
} as unknown as DateConstructor;
