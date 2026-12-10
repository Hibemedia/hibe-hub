// @ts-ignore bun types not installed in app tsconfig
import { describe, expect, it } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { SOCIAL_QUERY_KEYS, deliveryWeeks, clientDraftsError, moveDraft, type ClientDraft, type DeliveredVideo } from "./socials";
import { mondayOf, weekDates, monthWeeks, isoWeek, ymd, statusOf, socialPreviewRows, filterPickableVideos, filterPickableEdits, socialVideos, socialLinkStatus, autoWeekItems, type SClient, type Post, type Week, type SocialVideoLink } from "./socials";
describe("checklist settings", () => {
  const d = (name: string, patch: Partial<ClientDraft> = {}): ClientDraft => ({ key: name, name, abbreviation: "", tracking_mode: "daily", weekly_target: 3, is_active: true, ...patch });
  it("needs a name and rejects the same client twice, also with a trailing note", () => {
    expect(clientDraftsError([d("GLU"), d("")])).toBe("Vul bij elke klant een naam in.");
    expect(clientDraftsError([d("Rocketshot"), d("rocketshot (niet inplannen)")])).toContain("twee keer");
    expect(clientDraftsError([d("GLU"), d("Feer")])).toBeNull();
  });
  it("a weekly client needs a week target of 1 to 50; a daily client does not", () => {
    expect(clientDraftsError([d("GLU", { tracking_mode: "weekly", weekly_target: 0 })])).toContain("weekdoel");
    expect(clientDraftsError([d("GLU", { tracking_mode: "weekly", weekly_target: 51 })])).toContain("weekdoel");
    expect(clientDraftsError([d("GLU", { tracking_mode: "weekly", weekly_target: 5 })])).toBeNull();
    expect(clientDraftsError([d("GLU", { weekly_target: 0 })])).toBeNull();
  });
  it("moves a client one place and stops at the ends", () => {
    expect(moveDraft(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    expect(moveDraft(["a", "b", "c"], 0, -1)).toEqual(["a", "b", "c"]);
    expect(moveDraft(["a", "b", "c"], 2, 1)).toEqual(["a", "b", "c"]);
  });
});
describe("socials", () => {
  const deliveryClient: SClient = { id: "glu", name: "GLU", abbreviation: "GLU", category: "", is_active: true, tracking_mode: "weekly", weekly_target: 3 };
  const batch = (n: number, date = "2026-12-07"): DeliveredVideo[] => Array.from({ length: n }, (_, i) => ({ id: `${date}-${i}`, client_id: "hibe-glu", title: `Video ${i}`, status: "approved_client", client_review_at: `${date}T10:00:00` }));
  const hibe = [{ id: "hibe-glu", name: "GLU" }];
  it("GLU's seven deliveries fill three weeks as 3/3, 3/3, 1/3", () => {
    const allocation = deliveryWeeks(deliveryClient, batch(7), hibe, []);
    expect(["2026-12-07", "2026-12-14", "2026-12-21"].map((ws) => allocation.get(ws)?.length)).toEqual([3, 3, 1]);
    expect([...allocation.values()].flat().map((i) => i.videoId)).toHaveLength(7);
    expect(allocation.get("2026-12-14")?.every((i) => i.sourceWeek === "2026-12-07")).toBe(true);
  });
  it("later deliveries use the remaining room, never count another client's videos", () => {
    const other = { ...batch(1)[0], id: "other", client_id: "another" };
    const allocation = deliveryWeeks(deliveryClient, [...batch(7), ...batch(3, "2026-12-14"), other], hibe, []);
    expect(["2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"].map((ws) => allocation.get(ws)?.length)).toEqual([3, 3, 3, 1]);
  });
  it("only completed deliveries roll forward; client review and feedback stay in their source week", () => {
    const pending = batch(2).map((v, i) => ({ ...v, id: `pending-${i}`, status: i ? "feedback" : "client_review" }));
    const allocation = deliveryWeeks(deliveryClient, [...batch(7), ...pending], hibe, []);
    expect(allocation.get("2026-12-07")?.filter((i) => i.status !== "scheduled").map((i) => i.videoId)).toEqual(["pending-0", "pending-1"]);
    expect(allocation.get("2026-12-14")?.every((i) => i.status === "scheduled")).toBe(true);
  });
  it("manual and automatic deliveries share the target and retain editable source rows across a year boundary", () => {
    const weeks: Week[] = [{ client_id: "glu", week_start: "2026-12-28", count: 4, items: null }];
    const before = JSON.stringify(weeks);
    const allocation = deliveryWeeks(deliveryClient, batch(3, "2026-12-28"), hibe, weeks);
    expect(["2026-12-28", "2027-01-04", "2027-01-11"].map((ws) => allocation.get(ws)?.length)).toEqual([3, 3, 1]);
    expect(allocation.get("2027-01-04")?.every((i) => !i.videoId && i.sourceWeek === "2026-12-28")).toBe(true);
    expect(JSON.stringify(weeks)).toBe(before);
  });
  it("without a weekly target all deliveries stay in their original week", () => {
    const allocation = deliveryWeeks({ ...deliveryClient, weekly_target: 0 }, batch(7), hibe, []);
    expect(allocation.size).toBe(1);
    expect(allocation.get("2026-12-07")).toHaveLength(7);
  });
  it("the dashboard counts the allocated week once, without adding manual sources again", () => {
    const weeks: Week[] = [{ client_id: "glu", week_start: "2026-12-07", count: 7, items: null }];
    const allocation = deliveryWeeks(deliveryClient, [], [], weeks);
    const ds = weekDates(new Date("2026-12-14T00:00:00"));
    const p = socialPreviewRows([deliveryClient], [], weeks, [], [], ds, ds[0], 6, [], (_, ws) => allocation.get(ws) ?? []);
    expect([p.rows[0].done, p.rows[0].target]).toEqual([3, 3]);
  });
  it("Media mutations invalidate the automatic Afleveren data", async () => {
    const qc = new QueryClient();
    qc.setQueryData(SOCIAL_QUERY_KEYS.delivered, [{ id: "v", status: "client_review" }]);
    await qc.invalidateQueries({ queryKey: ["video-items"] });
    expect(qc.getQueryState(SOCIAL_QUERY_KEYS.delivered)?.isInvalidated).toBe(true);
    qc.clear();
  });
  it("Edits mutations invalidate the checklist's linked edits", async () => {
    const qc = new QueryClient();
    qc.setQueryData(SOCIAL_QUERY_KEYS.edits, [{ id: "e", status: "editing" }]);
    await qc.invalidateQueries({ queryKey: ["edits"] });
    expect(qc.getQueryState(SOCIAL_QUERY_KEYS.edits)?.isInvalidated).toBe(true);
    qc.clear();
  });
  it("handmade deliveries refresh week, month and dashboard checklist caches together", async () => {
    const qc = new QueryClient();
    const keys = ["week", "month", "preview"].map((view) => ["socials", view, "2026-12-07"]);
    keys.forEach((key) => qc.setQueryData<{ weeks: Week[] }>(key, { weeks: [] }));
    await qc.invalidateQueries({ queryKey: ["socials"] });
    keys.forEach((key) => expect(qc.getQueryState(key)?.isInvalidated).toBe(true));
    qc.clear();
  });
  it("monday of a sunday is the previous monday", () => expect(ymd(mondayOf(new Date(2026, 10, 15)))).toBe("2026-11-09"));
  it("monday of a monday is itself", () => expect(ymd(mondayOf(new Date(2026, 10, 9)))).toBe("2026-11-09"));
  it("scheduled shows X", () => expect(statusOf("scheduled").symbol).toBe("X"));
  it("weekDates runs Monday to Sunday", () => {
    const d = weekDates(new Date(2026, 10, 11));
    expect(d).toHaveLength(7);
    expect(d[0]).toBe("2026-11-09");
    expect(d[6]).toBe("2026-11-15");
  });
  it("weekDates on a sunday gives that same week", () => {
    const d = weekDates(new Date(2026, 10, 15));
    expect(d[0]).toBe("2026-11-09");
    expect(d[6]).toBe("2026-11-15");
  });

  it("monthWeeks runs whole weeks, never a cut week", () => {
    const w = monthWeeks(new Date(2026, 10, 1)); // november 2026: 1st is a sunday, 30th a monday
    expect(w.map((x) => x.start)).toEqual(["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"]);
    expect(w[0].dates[0]).toBe("2026-10-26");
    expect(w[0].dates[6]).toBe("2026-11-01");
    expect(w[w.length - 1].end).toBe("2026-12-06");
    expect(w.every((x) => x.dates.length === 7 && ymd(mondayOf(new Date(x.start + "T00:00:00"))) === x.start)).toBe(true);
  });
  it("monthWeeks keeps a month that starts and ends mid-week whole", () => {
    const w = monthWeeks(new Date(2026, 9, 1)); // oktober 2026: 1st thursday, 31st saturday
    expect(w[0].start).toBe("2026-09-28");
    expect(w[w.length - 1].end).toBe("2026-11-01");
    expect(w.every((x) => x.dates[0] < x.dates[6])).toBe(true);
  });
  it("isoWeek numbers weeks Monday-based and equal for the whole week", () => {
    expect(isoWeek(new Date(2026, 10, 9))).toBe(46);
    expect(isoWeek(new Date(2026, 10, 15))).toBe(46);
    expect(isoWeek(new Date(2026, 10, 16))).toBe(47);
    expect(isoWeek(new Date(2026, 0, 1))).toBe(isoWeek(new Date(2026, 0, 4)));
  });

  const D = weekDates(new Date(2026, 10, 11)); // 2026-11-09 .. 2026-11-15
  const sc = (id: string, name: string, mode = "daily", weekly_target = 0): SClient =>
    ({ id, name, abbreviation: name, category: "", is_active: true, tracking_mode: mode, weekly_target });
  const post = (client_id: string, post_date: string, status: string): Post =>
    ({ client_id, post_date, status: status as Post["status"], note: null, title: null });

  it("preview puts open clients first, caps the list and totals all clients", () => {
    const clients = [sc("a", "Appelboom"), sc("b", "Bloom"), sc("c", "Cedar", "weekly", 2)];
    const posts = [post("a", D[0], "scheduled"), post("a", D[1], "to_post"), post("b", D[0], "scheduled"), post("b", D[1], "scheduled")];
    const weeks: Week[] = [{ client_id: "c", week_start: D[0], count: 0, items: [
      { id: "1", title: "Reel 1", status: "scheduled", note: "" },
      { id: "2", title: "Reel 2", status: "in_progress", note: "" },
    ] }];
    const r = socialPreviewRows(clients, posts, weeks, [], [], D, D[0], 2);
    expect(r.rows.map((x) => x.name)).toEqual(["Appelboom", "Cedar"]);
    expect(r.hidden).toBe(1);
    expect(r.done).toBe(4);
    expect(r.planned).toBe(6);
    expect(r.rows[1].done).toBe(1);
    expect(r.rows[1].target).toBe(2);
  });

  it("preview pads weekly slots to the target", () => {
    const clients = [sc("c", "Cedar", "weekly", 3)];
    const weeks: Week[] = [{ client_id: "c", week_start: D[0], count: 0, items: [{ id: "1", title: "Reel 1", status: "scheduled", note: "" }] }];
    const r = socialPreviewRows(clients, [], weeks, [], [], D, D[0], 6);
    expect(r.rows[0].cells.map((x) => x.status)).toEqual(["scheduled", "none", "none"]);
    expect(r.rows[0].done).toBe(1);
    expect(r.rows[0].target).toBe(3);
    expect(r.rows[0].open).toBe(true);
  });

  it("preview follows a linked video's status", () => {
    const clients = [sc("a", "Appelboom")];
    const posts = [post("a", D[0], "scheduled")];
    const links: SocialVideoLink[] = [{ id: "l1", social_client_id: "a", post_date: D[1], video_item_id: "v1" }];
    const r = socialPreviewRows(clients, posts, [], links, [{ id: "v1", status: "scheduled" }], D, D[0], 6);
    expect(r.rows[0].cells[1].status).toBe("scheduled");
    expect(r.rows[0].cells[1].linked).toBe(true);
    expect(r.rows[0].done).toBe(2);
    expect(r.rows[0].target).toBe(2);
    expect(r.rows[0].open).toBe(false);
  });

  const vid = (id: string, client_id: string, title: string, status = "approved_client") =>
    ({ id, client_id, title, status });
  const names = (id: string) => ({ a: "Appelboom", b: "Banaan" } as Record<string, string>)[id] ?? "Klant";

  it("allows every undelivered edit, including edits without an editor or file", () => {
    const edits = ["assign", "todo", "editing", "on_hold", "delivered"].map((status) => ({ ...vid(status, "a", status, status), video_item_id: null }));
    expect(filterPickableEdits(edits, "", names).map((e) => e.id)).toEqual(["assign", "todo", "editing", "on_hold"]);
    expect(filterPickableEdits(edits, "todo", names, "Appelboom").map((e) => e.id)).toEqual(["todo"]);
  });
  it("a planned unfinished edit counts as open montage, never as already scheduled", () => {
    const links: SocialVideoLink[] = [{ id: "l", social_client_id: "a", post_date: D[0], video_item_id: null, edit_id: "e" }];
    const edits = [{ ...vid("e", "a", "Montage", "editing"), video_item_id: null }];
    const r = socialPreviewRows([sc("a", "Appelboom")], [], [], links, [], D, D[0], 6, edits);
    expect(r.rows[0].cells[0]).toEqual({ date: D[0], status: "in_progress", linked: true });
    expect(r.done).toBe(0);
    expect(r.planned).toBe(1);
  });
  it("after delivery the same reservation follows the delivered video", () => {
    const link: SocialVideoLink = { id: "l", social_client_id: "a", post_date: D[0], video_item_id: "v", edit_id: null };
    expect(socialLinkStatus(link, [{ id: "v", status: "internal_review" }], [])).toBe("internal_check");
    expect(socialLinkStatus(link, [{ id: "v", status: "scheduled" }], [])).toBe("scheduled");
  });

  it("video picker hides archived and already scheduled videos, even without a checklist link", () => {
    const list = filterPickableVideos([
      vid("v1", "a", "Reel"),
      vid("v2", "a", "Oude take", "archived"),
      vid("v3", "a", "Al ingepland", "scheduled"),
    ], "", names, "Appelboom", []);
    expect(list.map((v) => v.id)).toEqual(["v1"]);
  });
  it("video picker searches title and client name", () => {
    const all = [vid("v1", "a", "Behind the scenes"), vid("v2", "b", "Kitchen loop"), vid("v3", "b", "Interview")];
    expect(filterPickableVideos(all, "kitch", names).map((v) => v.id)).toEqual(["v2"]);
    expect(filterPickableVideos(all, "bana", names).map((v) => v.id)).toEqual(["v2", "v3"]);
  });
  it("video picker can limit to one client", () => {
    const all = [vid("v1", "a", "Reel"), vid("v2", "b", "Loop")];
    expect(filterPickableVideos(all, "", names, "Banaan").map((v) => v.id)).toEqual(["v2"]);
    expect(filterPickableVideos(all, "reel", names, "Banaan")).toEqual([]);
    expect(filterPickableVideos(all, "", names, "banaan ").map((v) => v.id)).toEqual(["v2"]);
  });
  it("a checklist cell selects only its own client's videos and edits, also with a trailing note", () => {
    const all = [vid("v1", "a", "Reel"), vid("v2", "b", "Loop")];
    expect(filterPickableVideos(all, "", names, "Appelboom (niet inplannen)").map((v) => v.id)).toEqual(["v1"]);
    const edits = all.map((v) => ({ ...v, status: "editing", video_item_id: null }));
    expect(filterPickableEdits(edits, "", names, "Appelboom (niet inplannen)").map((e) => e.id)).toEqual(["v1"]);
  });
  it("a video reserved on any checklist date disappears until the reservation is removed", () => {
    const videos = [vid("v1", "a", "Reserved"), vid("v2", "a", "Available")];
    const links: SocialVideoLink[] = [{ id: "l", social_client_id: "social-a", post_date: "2027-01-12", video_item_id: "v1" }];
    expect(filterPickableVideos(videos, "", names, "Appelboom", links).map((v) => v.id)).toEqual(["v2"]);
    expect(filterPickableVideos(videos, "", names, null, links).map((v) => v.id)).toEqual(["v2"]);
    expect(filterPickableVideos(videos, "", names, "Appelboom", []).map((v) => v.id)).toEqual(["v1", "v2"]);
  });
  it("a reserved edit and its subsequently delivered video cannot be picked again", () => {
    const edits = [
      { ...vid("e1", "a", "Reserved edit", "editing"), video_item_id: null },
      { ...vid("e2", "a", "Available edit", "todo"), video_item_id: null },
      { ...vid("e3", "a", "Delivered edit", "delivered"), video_item_id: "v3" },
    ];
    const links: SocialVideoLink[] = [
      { id: "l1", social_client_id: "social-a", post_date: "2026-12-08", video_item_id: null, edit_id: "e1" },
      { id: "l2", social_client_id: "social-a", post_date: "2026-12-09", video_item_id: null, edit_id: "e3" },
    ];
    expect(filterPickableEdits(edits, "", names, "Appelboom", links).map((e) => e.id)).toEqual(["e2"]);
    expect(filterPickableVideos([vid("v3", "a", "Delivered"), vid("v4", "a", "Available")], "", names, "Appelboom", links, edits).map((v) => v.id)).toEqual(["v4"]);
    expect(filterPickableEdits(edits, "", names, "Appelboom", []).map((e) => e.id)).toEqual(["e1", "e2"]);
  });
  it("weekly clients count videos automatically in the week they went to the client", () => {
    const hibe = [{ id: "h1", name: "Rocketshot" }, { id: "h2", name: "Nargis" }];
    const vids = [
      { id: "a", client_id: "h1", title: "A", status: "approved_client", client_review_at: "2026-11-26T10:00:00" },
      { id: "b", client_id: "h1", title: "B", status: "client_review", client_review_at: "2026-11-29T23:00:00" },
      { id: "c", client_id: "h1", title: "C", status: "feedback", client_review_at: "2026-11-24T09:00:00" },
      { id: "d", client_id: "h1", title: "D", status: "archived", client_review_at: "2026-11-30T09:00:00" },
      { id: "e", client_id: "h2", title: "E", status: "scheduled", client_review_at: "2026-11-26T10:00:00" },
    ];
    const items = autoWeekItems({ name: "Rocketshot (niet inplannen)" }, "2026-11-23", vids, hibe);
    expect(items.map((i) => [i.videoId, i.status])).toEqual([["a", "scheduled"], ["b", "client_check"], ["c", "in_progress"]]);
    expect(autoWeekItems({ name: "Onbekend" }, "2026-11-23", vids, hibe)).toEqual([]);
  });
});

describe("socialVideos", () => {
  it("leaves trashed videos out of the picker and of linked cells", () => {
    const all = [
      { id: "v1", client_id: "a", title: "In prullenbak", status: "internal_review", trashed_at: "2026-12-01T10:00:00Z" },
      { id: "v2", client_id: "a", title: "Bij klant", status: "client_review", trashed_at: null },
    ];
    const live = socialVideos(all);
    expect(filterPickableVideos(live, "", () => "A").map((v) => v.id)).toEqual(["v2"]);
    const link: SocialVideoLink = { id: "l", social_client_id: "s", post_date: "2026-12-10", video_item_id: "v1" };
    expect(socialLinkStatus(link, live, [])).toBe("none");
  });
});
