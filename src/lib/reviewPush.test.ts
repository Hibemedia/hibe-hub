import { describe, expect, it } from "vitest";

import { momentPush, postPush, reviewPush, tokenIsGone, wantsPush } from "./reviewPush";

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
    { user_id: "a", new_video: false, chat: true, moment: true, post: true },
    { user_id: "b", new_video: true, chat: true, moment: true, post: false },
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
