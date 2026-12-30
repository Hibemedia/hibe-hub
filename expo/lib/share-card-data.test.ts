import { describe, expect, it } from "bun:test";

import type { GetClientResultsOutput } from "@/lib/api.gen";

import { resultsCard } from "./share-card-data";

const results = (totals: Partial<GetClientResultsOutput["totals"]>, topViews: number | null = 44700): GetClientResultsOutput => ({
  state: "ready",
  period: "month",
  rangeLabel: "1 dec – 29 dec",
  shareLabel: "December 2026",
  totals: { followers: 12000, followersGrowth: 332, views: 247600, viewsChange: 18, interactions: 9100, interactionsChange: null, posts: 14, postsChange: null, ...totals },
  series: [],
  networks: [],
  topVideos: topViews == null ? [] : [{ id: "00000000-0000-4000-8000-000000000001", title: "Tulpen", label: "Instagram", views: topViews, url: null, thumb: "/api/public/client-thumb?x=1" }],
});

describe("resultsCard", () => {
  it("shows the period, the total and the three figures of that period", () => {
    const card = resultsCard(results({}), { clientName: " De Hollandse Tulp ", clientLogo: "/logo" });
    expect(card).toEqual({
      clientName: "De Hollandse Tulp",
      logo: "/logo",
      period: "December 2026",
      views: "247.600",
      best: { views: "44,7K", channel: "Instagram", cover: "/api/public/client-thumb?x=1" },
      stats: [
        { value: "+332", label: "nieuwe volgers" },
        { value: "9.100", label: "interacties" },
        { value: "14", label: "posts" },
      ],
    });
  });

  it("leaves out a figure that is missing, zero or negative", () => {
    const card = resultsCard(results({ followersGrowth: -40, interactions: 0, posts: 1, views: 0 }, 0), null);
    expect(card.stats).toEqual([{ value: "1", label: "post" }]);
    expect(card.views).toBeNull();
    expect(card.best).toBeNull();
    expect(resultsCard(results({ followersGrowth: null }), null).stats.map((s) => s.label)).toEqual(["interacties", "posts"]);
  });

  it("has no best video when none was published in the period", () => {
    expect(resultsCard(results({}, null), null).best).toBeNull();
  });
});
