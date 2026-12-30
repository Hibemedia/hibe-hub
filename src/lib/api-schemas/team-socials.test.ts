import { describe, expect, it } from "vitest";

import { isOpenStatus, movers, socialPickable, socialsToday, socialsWeek, type SocialsInput } from "./team-socials";

const client = (id: string, name: string, extra: object = {}) => ({ id, name, abbreviation: "", category: "", is_active: true, tracking_mode: "daily", weekly_target: 0, ...extra });
const post = (client_id: string, post_date: string, status: string, title: string | null = null) => ({ client_id, post_date, status, note: null, title }) as never;
// Wednesday 30 December 2026: the week runs from Monday 28 December to Sunday 3 January.
const base: SocialsInput = { today: "2026-12-30", day: "2026-12-30", clients: [], posts: [], weeks: [], links: [], videos: [], edits: [], delivered: [], hibeClients: [] };

describe("socials-checklist per week", () => {
  it("toont de week van maandag tot zondag, ook over de jaargrens", () => {
    const week = socialsWeek(base);
    expect(week.days.map((d) => `${d.weekday} ${d.day}`)).toEqual(["ma 28", "di 29", "wo 30", "do 31", "vr 1", "za 2", "zo 3"]);
    expect([week.weekStart, week.previousWeek, week.nextWeek]).toEqual(["2026-12-28", "2026-12-21", "2027-01-04"]);
    expect(week.weekLabel).toBe("Week 53 · 28 dec – 3 jan");
  });

  it("telt ingepland van alles wat gevuld is, en zet een stip op dagen met open werk", () => {
    const week = socialsWeek({
      ...base,
      clients: [client("a", "Atelier"), client("b", "Bakker"), client("h", "Verborgen", { is_active: false })],
      posts: [post("a", "2026-12-28", "scheduled"), post("a", "2026-12-30", "to_post", "Kerstactie"), post("b", "2026-12-30", "scheduled"), post("b", "2026-12-31", "client_check"), post("h", "2026-12-30", "to_post")],
    });
    expect([week.done, week.planned]).toEqual([2, 4]);
    expect(week.days.map((d) => d.open)).toEqual([0, 0, 1, 1, 0, 0, 0]);
    expect(week.posts.filter((p) => p.clientId === "h")).toEqual([]);
    expect(week.posts.find((p) => p.clientId === "a" && p.date === "2026-12-30")).toMatchObject({ title: "Kerstactie", status: "to_post", statusLabel: "Moet gepost", linked: false });
  });

  it("laat een gekoppelde video de status en de titel bepalen", () => {
    const week = socialsWeek({
      ...base,
      clients: [client("a", "Atelier")],
      posts: [post("a", "2026-12-30", "scheduled", "Oude titel")],
      links: [{ id: "l", social_client_id: "a", post_date: "2026-12-30", video_item_id: "v" }],
      videos: [{ id: "v", status: "client_review", title: "Zomeractie", client_id: "hc" }],
      hibeClients: [{ id: "hc", name: "Atelier", logo: "/logo" }],
    });
    expect(week.posts.find((p) => p.date === "2026-12-30")).toMatchObject({ title: "Zomeractie", status: "client_check", linked: true, logo: "/logo" });
    expect(week.done).toBe(0);
  });

  it("zet klanten met een weekdoel onder Afleveren, bijvoorbeeld 2 van 3", () => {
    const item = (id: string, status: string) => ({ id, title: id, status, note: "" });
    const week = socialsWeek({
      ...base,
      clients: [client("w", "Weekklant", { tracking_mode: "weekly", weekly_target: 3 })],
      weeks: [{ client_id: "w", week_start: "2026-12-28", count: 0, items: [item("een", "scheduled"), item("twee", "scheduled"), item("drie", "in_progress")] }] as never,
    });
    expect(week.posts).toEqual([]);
    expect(week.deliveries).toMatchObject([{ client: "Weekklant", done: 2, target: 3 }]);
    expect([week.done, week.planned]).toEqual([2, 3]);
  });

  it("schuift afleveringen boven het weekdoel door naar de volgende week", () => {
    const items = Array.from({ length: 4 }, (_, n) => ({ id: `i${n}`, title: "", status: "scheduled", note: "" }));
    const week = socialsWeek({
      ...base,
      clients: [client("w", "Weekklant", { tracking_mode: "weekly", weekly_target: 3 })],
      weeks: [{ client_id: "w", week_start: "2026-12-21", count: 0, items }] as never,
    });
    expect(week.deliveries[0]).toMatchObject({ done: 1, target: 3 });
  });
});

describe("socials vandaag op Home", () => {
  it("toont alleen wat vandaag gevuld is, open werk eerst", () => {
    const week = socialsWeek({
      ...base,
      clients: [client("a", "Atelier"), client("b", "Bakker"), client("c", "Café")],
      posts: [post("a", "2026-12-30", "scheduled"), post("b", "2026-12-30", "to_post"), post("c", "2026-12-29", "to_post")],
    });
    const today = socialsToday(week);
    expect(today.posts.map((p) => p.client)).toEqual(["Bakker", "Atelier"]);
    expect([today.done, today.planned]).toEqual([1, 3]);
  });
  it("noemt leeg en ingepland niet open", () => {
    expect(["none", "scheduled", "to_post", "to_schedule"].map(isOpenStatus)).toEqual([false, false, true, true]);
  });
});

describe("video koppelen", () => {
  const input = {
    checklistClient: "Atelier (niet inplannen)",
    own: true,
    q: "",
    hibeClients: [{ id: "hc", name: "Atelier" }, { id: "other", name: "Bakker" }],
    videos: [
      { id: "free", client_id: "hc", title: "Vrij", status: "approved_client" },
      { id: "planned", client_id: "hc", title: "Ingepland", status: "scheduled" },
      { id: "taken", client_id: "hc", title: "Al gekoppeld", status: "approved_client" },
      { id: "else", client_id: "other", title: "Andere klant", status: "approved_client" },
    ],
    edits: [{ id: "e1", client_id: "hc", title: "Open edit", status: "editing", video_item_id: null }],
    links: [{ id: "l", social_client_id: "x", post_date: "2026-01-05", video_item_id: "taken" }],
  };
  it("biedt geen ingeplande of al gekoppelde video aan", () => {
    const out = socialPickable(input);
    expect(out.videos.map((v) => v.id)).toEqual(["free"]);
    expect(out.edits.map((e) => e.id)).toEqual(["e1"]);
  });
  it("toont met Alles ook video's van andere klanten", () => {
    expect(socialPickable({ ...input, own: false }).videos.map((v) => v.id)).toEqual(["free", "else"]);
  });
});

describe("stijgers en dalers", () => {
  it("sorteert op het verschil en slaat klanten zonder vergelijking over", () => {
    const out = movers([{ n: "a", change: 12 }, { n: "b", change: -40 }, { n: "c", change: null }, { n: "d", change: 80 }, { n: "e", change: -5 }, { n: "f", change: 0 }]);
    expect(out.rising.map((r) => r.n)).toEqual(["d", "a"]);
    expect(out.falling.map((r) => r.n)).toEqual(["b", "e"]);
  });
});
