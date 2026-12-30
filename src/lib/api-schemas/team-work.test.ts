import { describe, expect, it } from "vitest";

import { likePattern, toPostToday } from "./team-work";

const client = (id: string, name: string, extra: object = {}) => ({ id, name, abbreviation: "", category: "", is_active: true, tracking_mode: "daily", weekly_target: 0, ...extra });
const post = (client_id: string, status: string, title: string | null = null, post_date = "2026-12-30") => ({ client_id, post_date, status, note: null, title }) as never;

describe("vandaag nog te posten", () => {
  const base = { today: "2026-12-30", links: [], videos: [], edits: [] };
  it("toont wat vandaag gevuld is en nog niet is ingepland", () => {
    const out = toPostToday({ ...base, clients: [client("b", "Bakker"), client("a", "Atelier"), client("c", "Café")], posts: [post("a", "to_post", "Kerstactie"), post("b", "scheduled"), post("c", "none")] });
    expect(out).toEqual([{ id: "a", client: "Atelier", title: "Kerstactie", status: "Moet gepost" }]);
  });
  it("laat andere dagen, wekelijkse en verborgen klanten weg", () => {
    const clients = [client("a", "A"), client("w", "W", { tracking_mode: "weekly" }), client("h", "H", { is_active: false })];
    expect(toPostToday({ ...base, clients, posts: [post("a", "to_post", null, "2026-12-29"), post("w", "to_post"), post("h", "to_post")] })).toEqual([]);
  });
  it("volgt een gekoppelde video in plaats van de losse cel", () => {
    const clients = [client("a", "A")];
    const links = [{ id: "l", social_client_id: "a", post_date: "2026-12-30", video_item_id: "v" }];
    const waiting = toPostToday({ ...base, clients, posts: [post("a", "scheduled")], links, videos: [{ id: "v", status: "approved_client", title: "Zomeractie" }] });
    expect(waiting).toEqual([{ id: "a", client: "A", title: "Zomeractie", status: "Goedgekeurd (klant)" }]);
    expect(toPostToday({ ...base, clients, posts: [], links, videos: [{ id: "v", status: "scheduled", title: "Zomeractie" }] })).toEqual([]);
  });
});

describe("zoeken", () => {
  it("neemt jokertekens letterlijk", () => {
    expect(likePattern(" 100%_a,b ")).toBe("%100\\%\\_a b%");
  });
});
