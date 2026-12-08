// @ts-ignore project tests run with Bun
import { describe, expect, test } from "bun:test";
import { buildWrapped, followerGrowth, wrappedYear, type WrappedRow } from "./wrapped";

const row = (o: Partial<WrappedRow> & { id: string }): WrappedRow => ({ network: "ig", title: o.id, views: 0, likes: 0, comments: 0, shares: 0, saves: null, published_at: "2026-03-02T10:00:00Z", url: null, thumbnail_url: null, ...o });

describe("wrappedYear", () => {
  test("appears every December for that year", () => {
    expect(wrappedYear(new Date(2026, 11, 1))).toBe(2026);
    expect(wrappedYear(new Date(2027, 11, 31))).toBe(2027);
  });
  test("stays through January for the year before, then disappears", () => {
    expect(wrappedYear(new Date(2027, 0, 20))).toBe(2026);
    expect(wrappedYear(new Date(2027, 1, 1))).toBeNull();
    expect(wrappedYear(new Date(2026, 10, 30))).toBeNull();
  });
});

describe("buildWrapped", () => {
  const rows = [
    row({ id: "a", views: 1000, likes: 10, shares: 1 }),
    row({ id: "b", views: 500, likes: 90, shares: 2 }),
    row({ id: "c", views: 200, likes: 5, shares: 40, comments: 7 }),
    row({ id: "old", views: 999999, likes: 9999, shares: 9999, published_at: "2025-12-30T10:00:00Z" }),
  ];
  const w = buildWrapped(rows, 2026);
  test("most viewed, most liked and most shared are separate winners", () => {
    expect(w.mostViewed?.id).toBe("a");
    expect(w.mostLiked?.id).toBe("b");
    expect(w.mostShared?.id).toBe("c");
    expect(w.mostCommented?.id).toBe("c");
  });
  test("only videos of that year count", () => {
    expect(w.videoCount).toBe(3);
    expect(w.totals.views).toBe(1700);
  });
  test("a metric nobody scored on has no winner", () => expect(w.mostSaved).toBeNull());
  test("the same video on two channels counts once with its numbers summed", () => {
    const g = buildWrapped([row({ id: "x", title: "Zelfde video", network: "ig", views: 100, likes: 4 }), row({ id: "y", title: "Zelfde video", network: "tt", views: 300, likes: 6 })], 2026);
    expect(g.videoCount).toBe(1);
    expect(g.postCount).toBe(2);
    expect(g.mostLiked?.likes).toBe(10);
    expect(g.topChannel).toEqual({ network: "tt", views: 300, share: 75 });
  });
});

test("followerGrowth sums first and last count per channel", () => {
  expect(followerGrowth([{ network: "ig", followers: 100 }, { network: "tt", followers: 50 }, { network: "ig", followers: 120 }], [{ network: "ig", followers: 400 }, { network: "tt", followers: 80 }])).toEqual({ start: 150, end: 480, gained: 330, channels: [{ network: "ig", start: 100, end: 400 }, { network: "tt", start: 50, end: 80 }] });
  // A channel whose history starts months later (rows of the whole year, oldest first) still counts.
  const year = [{ network: "tt", followers: 4825 }, { network: "ig", followers: null }, { network: "tt", followers: 6000 }, { network: "ig", followers: 1089 }, { network: "tt", followers: 7003 }, { network: "ig", followers: 12216 }];
  expect(followerGrowth(year, [...year].reverse())).toMatchObject({ start: 5914, end: 19219, gained: 13305 });
  expect(followerGrowth([], [{ network: "ig", followers: 4 }])).toBeNull();
});
