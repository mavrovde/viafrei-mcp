/**
 * The provider budget of the fuel refresh (stale fuel prices): at most one ask per place per window, over
 * the whole process (one budget in the deps, shared by every session). A place is its position rounded to
 * 0.01° (about 1 km), so two asks a street apart are one place. The map is bounded: entries past the window
 * are dropped once it holds FUEL_REFRESH_PRUNE_AT or more, and it never holds more than FUEL_REFRESH_CAP (both a
 * constructor bound, so a test proves the rule on a small map instead of 1e4 asks). Over all places, at most
 * PER_MINUTE asks leave the process in any minute; the provider's own etiquette rests on the API refresher's
 * guards (it coalesces asks by Gemeinde and spaces them), this ceiling only keeps one server from flooding it.
 */
export const FUEL_REFRESH_WINDOW_MS = 30 * 60 * 1000;
/** The process-wide ceiling: asks per rolling minute, whatever the place. */
export const FUEL_REFRESH_PER_MINUTE = 20;
/** The size at which entries past the window are dropped. */
export const FUEL_REFRESH_PRUNE_AT = 1e3;
/** The most places the map ever holds; past it the oldest asks go first. */
export const FUEL_REFRESH_CAP = 1e4;

export class RefreshBudget {
  private readonly asked = new Map<string, number>();
  /** The times of the asks of the last minute, oldest first. */
  private recent: number[] = [];

  constructor(
    private readonly windowMs: number = FUEL_REFRESH_WINDOW_MS,
    private readonly perMinute: number = FUEL_REFRESH_PER_MINUTE,
    private readonly pruneAt: number = FUEL_REFRESH_PRUNE_AT,
    private readonly cap: number = FUEL_REFRESH_CAP,
  ) {}

  /** The place's key: its position rounded to 0.01°. */
  static placeKey(at: { readonly lat: number; readonly lon: number }): string {
    return `${at.lat.toFixed(2)},${at.lon.toFixed(2)}`;
  }

  /** True, and the ask recorded, when this place was not asked within the window and the minute's ceiling has room; false otherwise. */
  take(key: string, now: number = Date.now()): boolean {
    const last = this.asked.get(key);
    if (last !== undefined && now - last < this.windowMs) return false;
    this.recent = this.recent.filter((t) => now - t < 60_000);
    if (this.recent.length >= this.perMinute) return false;
    this.recent.push(now);
    if (this.asked.size >= this.pruneAt) {
      for (const [k, t] of this.asked) if (now - t >= this.windowMs) this.asked.delete(k);
      // Still full: the oldest asks go first (a Map iterates in insertion order).
      for (const k of this.asked.keys()) { if (this.asked.size < this.cap) break; this.asked.delete(k); }
    }
    this.asked.delete(key);
    this.asked.set(key, now);
    return true;
  }

  /** How many places are held (for the bound's test). */
  get size(): number {
    return this.asked.size;
  }
}
