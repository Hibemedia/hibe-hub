import { describe, expect, it } from "vitest";

import type { DailyStat } from "@/lib/stats";

import { buildResults, viewSeries, noteSince, pickMonthNote } from "./client-results";

const row = (network: string, date: string, views: number | null, followers: number | null = null): DailyStat => ({
  network, date, views, followers, interactions: views == null ? null : views / 10, posts: 1,
});

describe("buildResults", () => {
  const stats = [
    // previous 7 days: 100 views
    row("ig", "2026-11-25", 100, 1000),
    // current 7 days (27 nov – 3 dec): 300 views
    row("ig", "2026-11-28", 200, 1010),
    row("tt", "2026-12-03", 100, 500),
    row("ig", "2026-12-03", null, 1050),
  ];

  it("gives the views of the newest calendar month so far, and nothing when the period does not reach its first day", () => {
    expect(buildResults(stats, [], "7d", "2026-12-03").month).toEqual({ label: "december", views: 100, change: null });
    const late = [row("ig", "2026-12-01", 40, 1000), row("ig", "2026-12-29", 60, 1010)];
    expect(buildResults(late, [], "30d", "2026-12-29").month).toEqual({ label: "december", views: 100, change: null });
    expect(buildResults(late, [], "7d", "2026-12-29").month).toBeNull();
  });

  it("compares this month so far with the same days of the month before", () => {
    // 1–29 december: 118 views; 1–29 november: 100 views; 30 november is outside the comparison.
    const rows = [row("ig", "2026-11-05", 100, 900), row("ig", "2026-11-30", 500, 950), row("ig", "2026-12-01", 58, 1000), row("ig", "2026-12-29", 60, 1010)];
    expect(buildResults(rows, [], "30d", "2026-12-29").month?.change).toBeCloseTo(18);
  });

  it("gives the share card one calendar month: 1st to the newest day, against the same days of the month before", () => {
    const rows = [row("ig", "2026-11-05", 100, 900), row("ig", "2026-11-30", 500, 950), row("ig", "2026-12-01", 58, 1000), row("ig", "2026-12-29", 60, 1010)];
    const r = buildResults(rows, [], "month", "2026-12-29");
    expect(r.shareLabel).toBe("December 2026");
    expect(r.rangeLabel).toBe("1 dec – 29 dec");
    expect(r.totals.views).toBe(118);
    expect(r.totals.viewsChange).toBeCloseTo(18);
    expect(r.totals.followersGrowth).toBe(60);
    expect(buildResults(rows, [], "30d", "2026-12-29").shareLabel).toBe("30 nov – 29 dec 2026");
  });

  it("sums the period and compares with the period before, like the website", () => {
    const r = buildResults(stats, [], "7d", "2026-12-03");
    expect(r.state).toBe("ready");
    expect(r.rangeLabel).toBe("27 nov – 3 dec");
    expect(r.totals.views).toBe(300);
    expect(r.totals.viewsChange).toBe(200);
    expect(r.totals.followers).toBe(1550);
    expect(r.totals.followersGrowth).toBe(50);
    expect(r.networks.map((n) => [n.network, n.views, n.followers])).toEqual([["ig", 200, 1050], ["tt", 100, 500]]);
  });

  it("is empty when the period has no figures", () => {
    expect(buildResults([row("ig", "2026-01-01", 5)], [], "7d", "2026-12-03").state).toBe("empty");
  });

  it("keeps at most five videos and names untitled ones", () => {
    const videos = Array.from({ length: 7 }, (_, i) => ({ id: `00000000-0000-4000-8000-00000000000${i}`, network: "tt", title: i ? `V${i}` : " ", views: 10 - i, url: null }));
    const r = buildResults(stats, videos, "7d", "2026-12-03");
    expect(r.topVideos).toHaveLength(5);
    expect(r.topVideos[0]).toMatchObject({ title: "Zonder titel", label: "TikTok", views: 10 });
  });
});

describe("viewSeries", () => {
  it("gives one point per day and leaves a day without figures as a gap", () => {
    const s = viewSeries([row("ig", "2026-12-01", 5), row("tt", "2026-12-01", 7)], "7d", "2026-11-27", "2026-12-03");
    expect(s).toHaveLength(7);
    expect(s[4]).toEqual({ label: "1 dec", tick: "1 dec", views: 12 });
    expect(s[0]?.views).toBeNull();
  });

  it("groups 90 days by week and 12 months by month", () => {
    expect(viewSeries([], "90d", "2026-09-05", "2026-12-03")).toHaveLength(13);
    const months = viewSeries([row("ig", "2026-03-10", 4), row("ig", "2026-03-20", 6)], "12m", "2025-12-04", "2026-12-03");
    expect(months).toHaveLength(13);
    expect(months.find((m) => m.label === "mrt 2026")?.views).toBe(10);
  });
});

describe("uitleg van HIBE bij de maandcijfers", () => {
  const names = new Map([["a", "Bram Dieperink"]]);
  it("counts from the first day of last month, also across the new year", () => {
    expect(noteSince("2026-12-30")).toBe("2026-11-01");
    expect(noteSince("2027-01-05")).toBe("2026-12-01");
  });
  it("shows the newest note of this month or the one before, with the writer's first name", () => {
    const rows = [
      { month: "2026-11-01", body: "November was rustig.", author_id: "a" },
      { month: "2026-12-01", body: "  December ging hard.  ", author_id: "a" },
    ];
    expect(pickMonthNote(rows, "2026-12-30", names)).toEqual({ month: "December 2026", text: "December ging hard.", author: "Bram" });
  });
  it("leaves out an older or blank note", () => {
    expect(pickMonthNote([{ month: "2026-10-01", body: "Oud", author_id: "a" }], "2026-12-30", names)).toBeNull();
    expect(pickMonthNote([{ month: "2026-12-01", body: "   ", author_id: "a" }], "2026-12-30", names)).toBeNull();
  });
});
