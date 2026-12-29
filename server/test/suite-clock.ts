/**
 * The suite's clock (vitest `setupFiles`): every test file starts at SUITE_NOW, whatever the day it is run on, and time
 * goes on from there. An answer writes a date with its year where that is not this one, and tells an age against now,
 * so a suite that read the calendar was right until New Year and red after it. A test that needs a moment of its own
 * sets it as before (`vi.setSystemTime`), and `vi.useRealTimers` comes back to this clock.
 * `scripts/shifted-clock.mjs` runs the suite as if on a later day, every night.
 */
export const SUITE_NOW = "2026-12-29T12:00:00Z";

// The calendar itself, also where the files of a run share a worker and this one is read again for each.
const Calendar = (globalThis.Date as DateConstructor & { calendar?: DateConstructor }).calendar ?? globalThis.Date;
const ahead = Calendar.parse(SUITE_NOW) - Calendar.now();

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
