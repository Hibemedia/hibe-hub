import { describe, expect, it } from "vitest";

import { milestonePush, momentPush, monthlyPush, postPush, previousMonth, reviewPush, tokenIsGone, wantsPush } from "./reviewPush";

const base = { itemId: "11111111-1111-4111-8111-111111111111", clientId: "22222222-2222-4222-8222-222222222222" };

describe("melding bij een video die klaarstaat", () => {
  it("opent bij één wachtende video die video zelf en toont alleen de titel", () => {
    const p = reviewPush({ ...base, waiting: 1, title: " Zomeractie " });
    expect(p.title).toBe("Nieuwe video om te beoordelen");
    expect(p.body).toBe("Zomeractie");
    expect(p.data).toEqual({ kind: "review", id: base.itemId, count: 1 });
  });

  it("bundelt meerdere wachtende video's in één melding die de lijst opent", () => {
    const p = reviewPush({ ...base, waiting: 3, title: "Zomeractie" });
    expect(p.title).toBe("3 video's wachten op je");
    expect(p.data).toEqual({ kind: "review", id: null, count: 3 });
    expect(p.collapseId).toBe(reviewPush({ ...base, waiting: 1, title: "Andere" }).collapseId);
  });

  it("ruimt alleen toestellen op die Apple als afgemeld meldt", () => {
    expect(tokenIsGone(410, "Unregistered")).toBe(true);
    expect(tokenIsGone(400, "BadDeviceToken")).toBe(false);
    expect(tokenIsGone(429, "TooManyRequests")).toBe(false);
  });
});

describe("meldingen per soort", () => {
  const prefs = [
    { user_id: "a", new_video: false, chat: true, moment: true, post: true, monthly: true, milestone: true },
    { user_id: "b", new_video: true, chat: true, moment: true, post: false, monthly: false, milestone: true },
  ];
  it("slaat alleen accounts over die deze soort uitzetten; zonder keuze staat alles aan", () => {
    expect(wantsPush(["a", "b", "c"], prefs, "new_video")).toEqual(["b", "c"]);
    expect(wantsPush(["a", "b", "c"], prefs, "post")).toEqual(["a", "c"]);
    expect(wantsPush(["a", "b", "c"], prefs, "chat")).toEqual(["a", "b", "c"]);
  });
  it("meldt een bevestigd en een gewijzigd contentmoment met de titel", () => {
    expect(momentPush({ clientId: "k", title: " Draaidag ", changed: false })).toMatchObject({ title: "Contentmoment bevestigd", body: "Draaidag", data: { kind: "moment" } });
    expect(momentPush({ clientId: "k", title: null, changed: true }).title).toBe("Contentmoment gewijzigd");
  });
  it("meldt geplaatste posts in enkel- en meervoud", () => {
    expect(postPush({ clientId: "k", count: 1 }).title).toBe("Er is een post geplaatst");
    expect(postPush({ clientId: "k", count: 3 }).title).toBe("Er zijn 3 posts geplaatst");
  });
});

describe("maandelijkse samenvatting", () => {
  it("neemt de hele vorige maand, ook over de jaargrens", () => {
    expect(previousMonth(new Date("2027-01-01T08:00:00Z"))).toEqual({ start: "2026-12-01", end: "2026-12-31", name: "december" });
    expect(previousMonth(new Date("2027-03-01T08:00:00Z"))).toMatchObject({ start: "2027-02-01", end: "2027-02-28" });
  });
  it("noemt weergaven, volgersgroei en posts; laat weg wat er niet is", () => {
    expect(monthlyPush({ clientId: "k", month: "december", views: 44700, followersGrowth: 120, posts: 8 })).toMatchObject({
      title: "Je resultaten van december", body: "44.700 weergaven, +120 volgers, 8 posts", data: { kind: "results" },
    });
    expect(monthlyPush({ clientId: "k", month: "december", views: 900, followersGrowth: null, posts: 0 }).body).toBe("900 weergaven");
    expect(monthlyPush({ clientId: "k", month: "december", views: 10, followersGrowth: -5, posts: 1 }).body).toBe("10 weergaven, -5 volgers, 1 post");
  });
});

describe("mijlpaal", () => {
  it("zegt welke grens de video haalde en opent die mijlpaal", () => {
    expect(milestonePush({ clientId: "k", id: "m1", title: "Tulpenveld", threshold: 100_000 })).toMatchObject({
      title: "Je video heeft net 100.000 weergaven gehaald!", body: "Tulpenveld", data: { kind: "milestone", id: "m1" },
    });
    expect(milestonePush({ clientId: "k", id: "m1", title: " ", threshold: 1_000_000 }).title).toBe("Je video heeft net 1.000.000 weergaven gehaald!");
  });
});
