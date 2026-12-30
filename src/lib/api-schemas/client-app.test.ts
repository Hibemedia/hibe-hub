import { describe, expect, it } from "vitest";

import { computeMedals } from "@/lib/medals";
import { buildWrapped } from "@/lib/wrapped";

import { ClientAccountUpdate, medalCard, MomentRequest, planningDays, toMoment, wrappedSlides } from "./client-app";

const moment = (over: Partial<Parameters<typeof toMoment>[0]> = {}) => ({
  id: "0f5b8bf8-1472-448a-a121-de8b4878a177", title: "Shoot", type: "shoot", status: "bevestigd", date: "2026-12-30", start_time: "09:30:00",
  location: null, attendees: null, script: null, notes: null, ...over,
});

describe("toMoment", () => {
  it("reads a past moment as finished and 'gepland' as confirmed, like the website", () => {
    expect(toMoment(moment({ date: "2026-12-01" }), [], [], "2026-12-29")).toMatchObject({ status: "afgerond", active: false });
    expect(toMoment(moment({ status: "gepland" }), [], [], "2026-12-29")).toMatchObject({ status: "bevestigd", statusLabel: "Bevestigd", active: true, time: "09:30" });
    expect(toMoment(moment({ status: "aangevraagd" }), [], [], "2026-12-29")).toMatchObject({ statusLabel: "In optie", dateLabel: "Woensdag 30 december 2026" });
    expect(toMoment(moment({ status: "geannuleerd", date: null }), [], [], "2026-12-29")).toMatchObject({ active: false, dateLabel: "Nog geen datum" });
  });
});

describe("planningDays", () => {
  it("groups posts per day and only passes on https media", () => {
    const days = planningDays([
      { id: "1", date: "2026-12-30T09:00:00", networks: ["instagram", "tiktok"], text: "", image: "http://x/a.jpg" },
      { id: "2", date: "2026-12-30T18:30:00", networks: ["gmb"], text: "Hoi", image: "https://x/a.jpg", video: "https://x/a.mp4" },
      { id: "3", date: null, networks: [], text: "Later", image: null },
    ]);
    expect(days.map((d) => d.label)).toEqual(["Woensdag 30 december", "Datum onbekend"]);
    expect(days[0]?.posts[0]).toEqual({ id: "1", time: "09:00", networks: ["Instagram", "TikTok"], text: "Zonder tekst", image: null, video: null });
    expect(days[0]?.posts[1]).toMatchObject({ time: "18:30", networks: ["Google"], image: "https://x/a.jpg", video: "https://x/a.mp4" });
  });
});

describe("medalCard", () => {
  it("uses the website's levels and wording", () => {
    const medals = computeMedals([{ id: "a", title: "A", views: 60_000, published_at: "2026-03-02T10:00:00Z", network: "ig" }], []);
    const biggest = medalCard(medals.find((m) => m.key === "biggestVideo")!);
    expect(biggest).toMatchObject({ title: "Grootste video", level: 2, tier: "Brons", reached: "Behaald: 50K weergaven", achieved: "2 maart 2026" });
    expect(biggest.next).toBe("Volgende: Zilver · niveau 3 · 100K weergaven");
    const followers = medalCard(medals.find((m) => m.key === "totalFollowers")!);
    expect(followers).toMatchObject({ level: 0, tier: null, reached: "Eerste niveau nog niet behaald", progress: 0 });
  });
});

describe("wrappedSlides", () => {
  it("opens and closes with the year and skips slides without figures", () => {
    const w = buildWrapped([
      { id: "a", network: "ig", title: "Eerste", views: 1000, likes: 10, comments: 0, shares: 0, saves: 0, published_at: "2026-05-04T10:00:00Z", url: null, thumbnail_url: "storage:thumbnails/c/a.jpg" },
    ], 2026);
    const slides = wrappedSlides(w, null, "Tulp", new Date("2026-12-29T12:00:00Z"));
    expect(slides.map((s) => s.key)).toEqual(["intro", "count", "views", "viewed", "liked", "channel", "month", "reactions", "outro"]);
    expect(slides[0]).toMatchObject({ big: "Jouw 2026", sub: "Tulp, dit was jullie jaar in video." });
    expect(slides.find((s) => s.key === "viewed")).toMatchObject({ big: "1.000", title: "Eerste", sub: "weergaven · Instagram", thumb: "storage:thumbnails/c/a.jpg" });
    expect(slides.at(-1)?.sub).toContain("2027");
  });
});

describe("input rules", () => {
  it("accepts the same phone numbers as the website", () => {
    const base = { firstName: "A", lastName: "B", notifyNewVideo: true };
    expect(ClientAccountUpdate.safeParse({ ...base, phone: "" }).success).toBe(true);
    expect(ClientAccountUpdate.safeParse({ ...base, phone: "+31 6 12345678" }).success).toBe(true);
    expect(ClientAccountUpdate.safeParse({ ...base, phone: "bel mij" }).success).toBe(false);
  });
  it("needs a title for a requested moment", () => {
    expect(MomentRequest.safeParse({ title: "  ", type: "shoot" }).success).toBe(false);
    expect(MomentRequest.safeParse({ title: "Open dag", type: "evenement", date: "2027-01-15" }).success).toBe(true);
  });
});

describe("cover images for the phone app", () => {
  it("never hands out a stored cover as a link that works without sign-in", async () => {
    const { thumbUrl } = await import("./client-app");
    expect(thumbUrl("storage:thumbnails/c1/a b.jpg")).toBe("/api/public/client-thumb?p=c1%2Fa%20b.jpg");
    const { logoUrl } = await import("./client-app");
    expect(logoUrl("c1/logo 1.png")).toBe("/api/public/client-thumb?b=logo&p=c1%2Flogo%201.png");
    expect(logoUrl(null)).toBeNull();
    expect(thumbUrl("https://cdn.example/a.jpg")).toBe("https://cdn.example/a.jpg");
    expect(thumbUrl("http://cdn.example/a.jpg")).toBeNull();
    expect(thumbUrl(null)).toBeNull();
  });
});
