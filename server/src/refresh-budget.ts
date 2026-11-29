/**
 * The provider budget of the fuel refresh (stale fuel prices): at most one ask per place per window, over
 * the whole process (one budget in the deps, shared by every session). A place is its position rounded to
 * 0.01° (about 1 km), so two asks a street apart are one place. The map is bounded: entries past the window
 * are dropped once it holds more than PRUNE_AT, and it never holds more than CAP.
 */
export const FUEL_REFRESH_WINDOW_MS = 30 * 60 * 1000;
const PRUNE_AT = 1e3;
const CAP = 1e4;

export class RefreshBudget {
  private readonly asked = new Map<string, number>();

  constructor(private readonly windowMs: number = FUEL_REFRESH_WINDOW_MS) {}

  /** The place's key: its position rounded to 0.01°. */
  static placeKey(at: { readonly lat: number; readonly lon: number }): string {
    return `${at.lat.toFixed(2)},${at.lon.toFixed(2)}`;
  }

  /** True, and the ask recorded, when this place was not asked within the window; false otherwise. */
  take(key: string, now: number = Date.now()): boolean {
    const last = this.asked.get(key);
    if (last !== undefined && now - last < this.windowMs) return false;
    if (this.asked.size >= PRUNE_AT) {
      for (const [k, t] of this.asked) if (now - t >= this.windowMs) this.asked.delete(k);
      // Still full: the oldest asks go first (a Map iterates in insertion order).
      for (const k of this.asked.keys()) { if (this.asked.size < CAP) break; this.asked.delete(k); }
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
