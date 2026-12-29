// Loaded before everything else by scripts/shifted-clock.mjs: this process's Date is SHIFTED_CLOCK_DAYS ahead.
const Real = globalThis.Date;
const ahead = Number(process.env.SHIFTED_CLOCK_DAYS) * 86_400_000;
globalThis.Date = class extends Real {
  constructor(...args) {
    if (args.length === 0) super(Real.now() + ahead);
    else super(...args);
  }
  static now() {
    return Real.now() + ahead;
  }
};
