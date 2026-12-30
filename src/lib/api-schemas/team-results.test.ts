import { describe, expect, it } from "vitest";

import { buildResults } from "./client-results";
import { overviewClient, overviewRange, overviewTotal } from "./team-results";

const row = (date: string, views: number | null, network = "instagram") => ({ network, date, followers: 100, views, interactions: 0, posts: 0 });
const days = (from: string, n: number, views: number) => Array.from({ length: n }, (_, i) => row(new Date(Date.parse(`${from}T00:00:00Z`) + i * 86400e3).toISOString().slice(0, 10), views));

describe("overviewRange", () => {
  it("vorige maand: the whole month before, against the month before that", () => {
    expect(overviewRange("prev_month", "2026-12-30")).toEqual({ start: "2026-11-01", end: "2026-11-30", prevStart: "2026-10-01", prevEnd: "2026-10-31" });
    expect(overviewRange("prev_month", "2026-01-10")).toEqual({ start: "2025-12-01", end: "2025-12-31", prevStart: "2025-11-01", prevEnd: "2025-11-30" });
  });
  it("deze maand: from the 1st to the newest day, against the same days of the month before", () => {
    expect(overviewRange("month", "2026-12-30")).toEqual({ start: "2026-12-01", end: "2026-12-30", prevStart: "2026-11-01", prevEnd: "2026-11-30" });
  });
});

describe("overviewClient", () => {
  const stats = [...days("2026-11-01", 30, 200), ...days("2026-12-01", 30, 100)];
  it("shows the same views and change as the client's own Resultaten screen", () => {
    for (const period of ["7d", "30d", "month"] as const) {
      const own = buildResults(stats, [], period, "2026-12-30");
      const line = overviewClient(stats, period, true);
      expect(line.views).toBe(own.totals.views);
      expect(line.change).toBe(own.totals.viewsChange);
    }
  });
  it("marks a fall of more than 25% and a week without posts", () => {
    const line = overviewClient(stats, "30d", false);
    expect(line.change).toBe(-50);
    expect(line.drop).toBe(true);
    expect(line.quiet).toBe(true);
    expect(overviewClient([...days("2026-11-01", 30, 120), ...days("2026-12-01", 30, 100)], "30d", true).drop).toBe(false);
  });
  it("has no numbers without figures: not linked, never a 0", () => {
    expect(overviewClient([], "30d", false)).toEqual({ linked: false, views: null, previous: null, change: null, spark: [], drop: false, quiet: false });
    // Figures exist, but none in the chosen period.
    expect(overviewClient(days("2026-12-01", 30, 100), "prev_month", true).linked).toBe(false);
  });
  it("draws one point per day and leaves a gap where a day has no figure", () => {
    const line = overviewClient([...days("2026-12-24", 3, 10), ...days("2026-12-28", 3, 10)], "7d", true);
    expect(line.spark).toEqual([10, 10, 10, null, 10, 10, 10]);
  });
});

describe("overviewTotal", () => {
  it("adds up the lines and compares against the summed period before", () => {
    // 400 against 350; the client without an earlier period counts in the total, not in the comparison.
    const t = overviewTotal([{ views: 100, previous: 200 }, { views: 300, previous: 150 }, { views: 50, previous: null }, { views: null, previous: null }]);
    expect(t.views).toBe(450);
    expect(t.change).toBeCloseTo((50 / 350) * 100, 6);
  });
  it("has no total when no client has figures", () => {
    expect(overviewTotal([{ views: null, previous: null }])).toEqual({ views: null, change: null });
  });
});
