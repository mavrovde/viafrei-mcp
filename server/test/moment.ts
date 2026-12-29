import { onTestFinished, vi } from "vitest";

/** The rest of this test happens at `iso`, whatever the suite's clock says (test/suite-clock.ts). */
export function atMoment(iso: string): void {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(iso));
  onTestFinished(() => { vi.useRealTimers(); });
}
