import { z } from "zod/v4";

const STORED_THUMB = "storage:thumbnails/";
/**
 * What the phone gets for a stored thumbnail reference: a path on this API that only answers the signed-in owner
 * (the phone adds its sign-in), or an external https cover as it is. Never a link that works without sign-in.
 */
export function thumbUrl(ref: string | null | undefined): string | null {
  if (!ref) return null;
  if (ref.startsWith(STORED_THUMB)) return `/api/public/client-thumb?p=${encodeURIComponent(ref.slice(STORED_THUMB.length))}`;
  return /^https:\/\//i.test(ref) ? ref : null;
}

/** A client's logo for the phone: only through our own API with the phone's sign-in, like a stored cover. */
export function logoUrl(path: string | null | undefined): string | null {
  return path ? `/api/public/client-thumb?b=logo&p=${encodeURIComponent(path)}` : null;
}

import { momentStatus } from "@/lib/content-moment-list";
import { almostThereRemaining, medalMaterial, MEDAL_TIER_LABELS } from "@/lib/medal-celebrations";
import type { Medal } from "@/lib/medals";
import { formatNumber, NETWORK_LABELS, type Network } from "@/lib/stats";
import type { FollowerGrowth, Wrapped, WrappedVideo } from "@/lib/wrapped";

// What a client sees on the phone outside video review: the same content and wording as the client pages on the website.

const NET: Record<string, string> = {
  ...NETWORK_LABELS, instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", facebook: "Facebook", linkedin: "LinkedIn",
  threads: "Threads", twitter: "X", pinterest: "Pinterest", gmb: "Google",
};
export const networkLabel = (n: string) => NET[n.toLowerCase()] ?? NETWORK_LABELS[n as Network] ?? n;
const MONTHS = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const DAYS = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
const whole = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "maandag 3 november 2026" from a YYYY-MM-DD date, without depending on the server's locale data. */
export function longDate(iso: string | null, withYear = true): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return "";
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${withYear ? ` ${d.getUTCFullYear()}` : ""}`;
}
export function shortDate(iso: string | null): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return "";
  return `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]?.slice(0, 3)} ${iso.slice(0, 4)}`;
}

// locked: outside a video-only package; empty: nothing to show yet.
export const SectionState = z.enum(["ready", "locked", "empty"]);

const PostedVideo = z.object({
  id: z.string(), title: z.string(), label: z.string(), views: z.number(), url: z.string().nullable(), thumb: z.string().nullable(),
});

/* ---------- Planning ---------- */
export const ClientPlanning = z.object({
  state: SectionState,
  days: z.array(z.object({
    label: z.string(),
    // The day itself (2026-12-31), so the phone can put posts and moments in one agenda; absent when unknown.
    date: z.string().nullable().optional(),
    posts: z.array(z.object({
      id: z.string(), time: z.string(), networks: z.array(z.string()), text: z.string(), image: z.string().nullable(), video: z.string().nullable(),
    })),
  })),
});
export type PlannedPost = { id: string; date: string | null; networks: string[]; text: string; image: string | null; video?: string | null };
const http = (u: string | null | undefined) => (u && /^https:\/\//i.test(u) ? u : null);
/** Groups the scheduled posts per day, in the order the website shows them. */
export function planningDays(posts: PlannedPost[]): z.infer<typeof ClientPlanning>["days"] {
  const days = new Map<string, PlannedPost[]>();
  for (const p of posts) { const k = p.date?.slice(0, 10) ?? "onbekend"; days.set(k, [...(days.get(k) ?? []), p]); }
  return [...days].map(([day, list]) => ({
    label: day === "onbekend" ? "Datum onbekend" : cap(longDate(day, false)),
    date: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null,
    posts: list.map((p) => ({
      id: p.id, time: p.date ? p.date.slice(11, 16) : "–", networks: p.networks.map(networkLabel), text: p.text || "Zonder tekst",
      image: http(p.image), video: http(p.video),
    })),
  }));
}

/* ---------- Milestones ---------- */
export const ClientMilestones = z.object({
  milestones: z.array(
    z.object({
      id: z.uuid(),
      // "100.000"
      reached: z.string(),
      reachedAt: z.string(),
      title: z.string(),
      label: z.string(),
      views: z.number(),
      url: z.string().nullable(),
      thumb: z.string().nullable(),
    }),
  ),
});

/* ---------- Medals ---------- */
export const ClientMedals = z.object({
  state: SectionState,
  medals: z.array(z.object({
    key: z.string(), title: z.string(), description: z.string(), value: z.string(), level: z.number(), tier: z.string().nullable(),
    reached: z.string(), next: z.string(), progress: z.number(), almost: z.string().nullable(), achieved: z.string().nullable(),
  })),
  week: z.array(PostedVideo),
  hall: z.array(PostedVideo),
});
const META: Record<Medal["key"], { title: string; unit: (n: number) => string; desc: string }> = {
  biggestVideo: { title: "Grootste video", unit: (n) => `${formatNumber(n)} weergaven`, desc: "Weergaven van je best bekeken video ooit" },
  totalFollowers: { title: "Volgers", unit: (n) => `${formatNumber(n)} volgers`, desc: "Totaal over alle kanalen" },
  totalViews: { title: "Totale weergaven", unit: (n) => `${formatNumber(n)} weergaven`, desc: "Alle weergaven sinds de start" },
  videosOver10k: { title: "Video's boven 10K", unit: (n) => `${formatNumber(n)} video's`, desc: "Aantal video's met meer dan 10.000 weergaven" },
  streakWeeks: { title: "Post-streak", unit: (n) => `${n} weken`, desc: "Weken op rij met minstens één post" },
};
/** One medal in the website's words: value, reached level, next level and how far along. */
export function medalCard(m: Medal): z.infer<typeof ClientMedals>["medals"][number] {
  const meta = META[m.key];
  const remaining = almostThereRemaining(m);
  return {
    key: m.key, title: meta.title, description: meta.desc, value: formatNumber(m.value), level: m.levelIndex + 1,
    tier: m.levelIndex >= 0 ? MEDAL_TIER_LABELS[medalMaterial(m.levelIndex)] : null,
    reached: m.reached != null ? `Behaald: ${meta.unit(m.reached)}` : "Eerste niveau nog niet behaald",
    next: m.next != null ? `Volgende: ${MEDAL_TIER_LABELS[medalMaterial(m.levelIndex + 1)]} · niveau ${m.levelIndex + 2} · ${meta.unit(m.next)}` : "Hoogste niveau behaald",
    progress: Math.round(m.progress),
    almost: remaining != null ? `Bijna behaald! Nog ${meta.unit(remaining)} te gaan` : null,
    achieved: m.achievedDate ? longDate(m.achievedDate).replace(/^\S+ /, "") : null,
  };
}

/* ---------- Wrapped ---------- */
const Slide = z.object({
  key: z.string(), tone: z.enum(["lime", "dark"]), label: z.string(), big: z.string(), sub: z.string(),
  title: z.string().nullable(), thumb: z.string().nullable(), rows: z.array(z.object({ label: z.string(), value: z.string() })),
});
// closed: outside December and January.
export const ClientWrapped = z.object({ state: z.enum(["ready", "locked", "empty", "closed"]), year: z.number().nullable(), slides: z.array(Slide) });
type SlideValue = z.infer<typeof Slide>;
/** The year review's slides, in the website's order and words. `thumb` holds the stored thumbnail reference until the route resolves it. */
export function wrappedSlides(w: Wrapped, growth: FollowerGrowth | null, name: string, now = new Date()): SlideValue[] {
  const days = now.getFullYear() === w.year ? Math.max(1, Math.ceil((now.getTime() - new Date(w.year, 0, 1).getTime()) / 86400000)) : 365;
  const t = w.totals, reactions = t.likes + t.comments + t.shares + t.saves;
  const s = (key: string, tone: "lime" | "dark", label: string, big: string, sub: string, extra: Partial<SlideValue> = {}): SlideValue =>
    ({ key, tone, label, big, sub, title: null, thumb: null, rows: [], ...extra });
  const video = (key: string, label: string, v: WrappedVideo | null, metric: "views" | "likes" | "shares" | "comments" | "saves", unit: string) =>
    v ? s(key, "dark", label, whole(v[metric]), `${unit} · ${v.networks.map(networkLabel).join(", ")}`, { title: v.title || "Zonder titel", thumb: v.thumbnail_url }) : null;
  const list: (SlideValue | null | false)[] = [
    s("intro", "lime", "HIBE Wrapped", `Jouw ${w.year}`, `${name}, dit was jullie jaar in video.`),
    s("count", "dark", "Dit jaar plaatsten we", whole(w.videoCount), `video${w.videoCount === 1 ? "" : "'s"} voor jullie${w.postCount > w.videoCount ? `, samen goed voor ${whole(w.postCount)} posts op al je kanalen` : ""}.`),
    t.views > 0 && s("views", "lime", "Samen goed voor", whole(t.views), `weergaven. Dat zijn er gemiddeld ${whole(t.views / days)} per dag.`),
    video("viewed", "Meest bekeken video", w.mostViewed, "views", "weergaven"),
    video("liked", "Meeste likes", w.mostLiked, "likes", "likes"),
    video("shared", "Meest gedeeld", w.mostShared, "shares", "keer gedeeld"),
    video("commented", "Meeste reacties", w.mostCommented, "comments", "reacties"),
    video("saved", "Meest opgeslagen", w.mostSaved, "saves", "keer opgeslagen"),
    w.topChannel && s("channel", "lime", "Je sterkste kanaal", networkLabel(w.topChannel.network), `${w.topChannel.share}% van al je weergaven kwam hiervandaan: ${whole(w.topChannel.views)} in totaal.`),
    w.bestMonth && s("month", "dark", "Je beste maand", cap(MONTHS[w.bestMonth.month] ?? ""), `De ${w.bestMonth.videos} video${w.bestMonth.videos === 1 ? "" : "'s"} uit die maand haalden samen ${whole(w.bestMonth.views)} weergaven.`),
    w.bestWeekday && s("weekday", "dark", "Je beste dag om te posten", cap(DAYS[w.bestWeekday.day] ?? ""), `Video's van die dag haalden gemiddeld ${whole(w.bestWeekday.avgViews)} weergaven.`),
    growth && growth.gained > 0 && s("followers", "lime", "Nieuwe volgers", `+${whole(growth.gained)}`, `Van ${whole(growth.start)} naar ${whole(growth.end)} volgers op al je kanalen samen.`,
      { rows: growth.channels.length > 1 ? growth.channels.map((c) => ({ label: networkLabel(c.network), value: whole(c.end) })) : [] }),
    reactions > 0 && s("reactions", "dark", "Je publiek deed mee", whole(reactions), "keer reageerde iemand op je video's.",
      { rows: ([["Likes", t.likes], ["Reacties", t.comments], ["Gedeeld", t.shares], ["Opgeslagen", t.saves]] as const).filter(([, n]) => n > 0).map(([label, n]) => ({ label, value: whole(n) })) }),
    w.top5.length > 1 && s("top5", "dark", `Je top ${w.top5.length}`, "", "", { rows: w.top5.map((v, i) => ({ label: `${i + 1}. ${v.title || "Zonder titel"}`, value: whole(v.views) })) }),
    s("outro", "lime", `Dat was ${w.year}`, "Bedankt", `Voor het vertrouwen en de mooie samenwerking. Op naar een nog mooier ${w.year + 1}.`),
  ];
  return list.filter((x): x is SlideValue => !!x);
}

/* ---------- Content moments ---------- */
const TYPES: Record<string, string> = { shoot: "Shoot", post: "Post", evenement: "Evenement", actie: "Actie", idee: "Idee" };
const STATUS: Record<string, string> = { bevestigd: "Bevestigd", aangevraagd: "In optie", afgerond: "Afgerond", geannuleerd: "Geannuleerd" };
export const MomentType = z.enum(["shoot", "post", "evenement", "actie", "idee"]);
export const ClientMoment = z.object({
  id: z.uuid(), title: z.string(), typeLabel: z.string(), status: z.enum(["bevestigd", "aangevraagd", "afgerond", "geannuleerd"]), statusLabel: z.string(),
  // Still to come: not finished and not cancelled.
  // `date`: the day itself (2026-12-31) for sorting in the agenda; null without a date.
  active: z.boolean(), dateLabel: z.string(), date: z.string().nullable().optional(), time: z.string().nullable(), location: z.string().nullable(), attendees: z.array(z.string()),
  script: z.string().nullable(), notes: z.string().nullable(), crew: z.array(z.string()),
  scripts: z.array(z.object({ id: z.uuid(), title: z.string(), body: z.string() })),
});
export const ClientMoments = z.object({ confirmed: z.number(), optional: z.number(), moments: z.array(ClientMoment) });
export type MomentRow = {
  id: string; title: string; type: string; status: string; date: string | null; start_time: string | null; location: string | null;
  attendees: string[] | null; script: string | null; notes: string | null;
};
/** A moment as the client reads it: a past date reads as finished, "gepland" as confirmed. */
export function toMoment(m: MomentRow, crew: string[], scripts: { id: string; title: string; body: string }[], today?: string): z.infer<typeof ClientMoment> {
  const raw = momentStatus(m, today);
  const status = (raw in STATUS ? raw : "bevestigd") as z.infer<typeof ClientMoment>["status"];
  return {
    id: m.id, title: m.title, typeLabel: TYPES[m.type] ?? "Moment", status, statusLabel: STATUS[status] ?? status,
    active: status !== "afgerond" && status !== "geannuleerd",
    dateLabel: m.date ? cap(longDate(m.date)) : "Nog geen datum", date: m.date ? m.date.slice(0, 10) : null, time: m.start_time ? m.start_time.slice(0, 5) : null,
    location: m.location || null, attendees: m.attendees ?? [], script: m.script || null, notes: m.notes || null, crew, scripts,
  };
}
export const MomentRequest = z.object({
  title: z.string().trim().min(1).max(200), type: MomentType,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(), startTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  location: z.string().trim().max(300).optional(), notes: z.string().trim().max(4000).optional(),
});
export const MomentComment = z.object({ id: z.uuid(), author: z.string(), mine: z.boolean(), text: z.string(), createdAt: z.iso.datetime({ offset: true }) });

/* ---------- Scripts ---------- */
export const ClientScript = z.object({
  id: z.uuid(), title: z.string(), body: z.string(), link: z.string().nullable(), day: z.string().nullable(), dateLabel: z.string(),
});

/* ---------- Branding & archive ---------- */
const CATS: Record<string, string> = { logos: "Logo's", brandbook: "Brandbook", fotos: "Foto's", videos: "Video's", overig: "Overig" };
export const categoryLabel = (c: string) => CATS[c] ?? "Overig";
export const fileSize = (b: number | null) => (b == null ? "" : b > 1e6 ? `${(b / 1e6).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1e3))} kB`);
export const ClientLibrary = z.object({
  archive: z.array(z.object({ id: z.uuid(), title: z.string(), dateLabel: z.string() })),
  posted: z.array(z.object({
    id: z.string(), title: z.string(), views: z.number(), dateLabel: z.string(), thumb: z.string().nullable(),
    posts: z.array(z.object({ label: z.string(), url: z.string().nullable() })),
  })),
  postedTotal: z.number(),
  files: z.array(z.object({ id: z.uuid(), name: z.string(), category: z.string(), description: z.string().nullable(), size: z.string(), image: z.boolean() })),
});

/* ---------- Account ---------- */
export const ClientAccount = z.object({
  email: z.string(), firstName: z.string(), lastName: z.string(), phone: z.string(), notifyNewVideo: z.boolean(),
});
export const ClientAccountUpdate = z.object({
  firstName: z.string().trim().max(80), lastName: z.string().trim().max(80),
  // Same check as the website: empty, or 6 to 20 digits, spaces, +, - and brackets.
  phone: z.string().trim().regex(/^$|^[+0-9 ()-]{6,20}$/), notifyNewVideo: z.boolean(),
});

/** Which notifications this account wants on its phones; each kind on its own switch, all on by default. */
export const PushChoices = z.object({ newVideo: z.boolean(), chat: z.boolean(), moment: z.boolean(), post: z.boolean(), monthly: z.boolean(), milestone: z.boolean() });
export const ClientSettings = z.object({
  push: PushChoices,
  /** When this account asked to be deleted, or null. HIBE handles the request by hand. */
  deletionRequestedAt: z.iso.datetime({ offset: true }).nullable(),
});
export const ClientSettingsUpdate = z.object({ push: PushChoices.partial() });

/** How a client reaches HIBE from the app; null hides that button. */
export const HIBE_CONTACT = { email: "info@hibemedia.com", phone: "+31 6 42940725" as string | null };
