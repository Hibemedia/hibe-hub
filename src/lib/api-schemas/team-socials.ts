import { z } from "zod/v4";

import {
  deliveryWeeks, filterPickableEdits, filterPickableVideos, isoWeek, socialLinkStatus, socialNameKey, STATUSES, statusOf, weekDates, ymd,
  type DeliveredVideo, type Post, type PostStatus, type SClient, type SocialEdit, type SocialVideoLink, type Week,
} from "@/lib/socials";
import { EDIT_STATUS_LABEL, type EditStatus } from "@/lib/edits";
import { VIDEO_STATUS_LABEL } from "@/lib/videos";

// The Socials checklist on the phone: the same Review Hub rows, links and rules as the checklist on the website,
// laid out per day instead of as a wide table.

export const SocialDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const STATUS_KEYS = STATUSES.map((s) => s.key) as [PostStatus, ...PostStatus[]];
export const SocialStatusKey = z.enum(STATUS_KEYS);

export const SocialPost = z.object({
  clientId: z.string(),
  client: z.string(),
  logo: z.string().nullable(),
  date: SocialDay,
  title: z.string().nullable(),
  status: z.string(),
  statusLabel: z.string(),
  // A linked video or edit decides the status; its own status is shown underneath.
  linked: z.boolean(),
  linkedDetail: z.string().nullable(),
});
export const SocialDelivery = z.object({
  clientId: z.string(),
  client: z.string(),
  logo: z.string().nullable(),
  done: z.number(),
  target: z.number(),
  items: z.array(z.object({ id: z.string(), title: z.string(), status: z.string(), statusLabel: z.string() })),
});
export const SocialsWeek = z.object({
  today: SocialDay,
  weekStart: SocialDay,
  previousWeek: SocialDay,
  nextWeek: SocialDay,
  weekLabel: z.string(),
  // "11 van 19 ingepland deze week": counted exactly like the website's checklist.
  done: z.number(),
  planned: z.number(),
  days: z.array(z.object({ date: SocialDay, weekday: z.string(), day: z.number(), open: z.number() })),
  posts: z.array(SocialPost),
  deliveries: z.array(SocialDelivery),
  // The symbol is the mark the website draws in a cell of its week table.
  statuses: z.array(z.object({ key: z.string(), label: z.string(), symbol: z.string() })),
});
export const SocialsToday = z.object({ done: z.number(), planned: z.number(), posts: z.array(SocialPost) });

export const SocialPickable = z.object({
  videos: z.array(z.object({ id: z.uuid(), title: z.string(), client: z.string(), status: z.string(), statusLabel: z.string() })),
  edits: z.array(z.object({ id: z.uuid(), title: z.string(), client: z.string(), statusLabel: z.string() })),
});

const WEEKDAYS = ["ma", "di", "wo", "do", "vr", "za", "zo"];
const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const at = (day: string) => new Date(`${day}T00:00:00`);
const shift = (day: string, days: number) => {
  const d = at(day);
  d.setDate(d.getDate() + days);
  return ymd(d);
};
/** Still to do: filled in, but not yet "Ingepland". An empty cell is not open work. */
export const isOpenStatus = (status: string) => status !== "none" && status !== "scheduled";

/** The seven dates (Monday to Sunday) of the week a day falls in. */
export const socialWeekDates = (day: string) => weekDates(at(day));

export type SocialsInput = {
  today: string;
  /** Any day of the week to show. */
  day: string;
  clients: SClient[];
  posts: Post[];
  weeks: Week[];
  links: SocialVideoLink[];
  videos: { id: string; status: string; title: string; client_id: string }[];
  edits: SocialEdit[];
  delivered: DeliveredVideo[];
  hibeClients: { id: string; name: string; logo: string | null }[];
};

/** One week of the checklist: every daily client per day, the weekly clients under "Afleveren", and the week's progress. */
export function socialsWeek(i: SocialsInput): z.infer<typeof SocialsWeek> {
  const dates = socialWeekDates(i.day);
  const weekStart = dates[0]!;
  const active = i.clients.filter((c) => c.is_active);
  const logo = (c: SClient) => i.hibeClients.find((h) => socialNameKey(h.name) === socialNameKey(c.name))?.logo ?? null;
  const hibeName = (id: string) => i.hibeClients.find((h) => h.id === id)?.name ?? "Klant";

  const posts = active
    .filter((c) => c.tracking_mode !== "weekly")
    .flatMap((c) =>
      dates.map((date) => {
        const link = i.links.find((l) => l.social_client_id === c.id && l.post_date === date);
        const post = i.posts.find((p) => p.client_id === c.id && p.post_date === date);
        const edit = link ? i.edits.find((e) => e.id === link.edit_id) : undefined;
        const video = link ? i.videos.find((v) => v.id === (link.video_item_id ?? edit?.video_item_id)) : undefined;
        const status = link ? socialLinkStatus(link, i.videos, i.edits) : (post?.status ?? "none");
        const linkedDetail = !link
          ? null
          : video
            ? `${hibeName(video.client_id)} · ${VIDEO_STATUS_LABEL[video.status as keyof typeof VIDEO_STATUS_LABEL] ?? "Video"}`
            : edit
              ? `${hibeName(edit.client_id)} · ${EDIT_STATUS_LABEL[edit.status as EditStatus] ?? "Edit"}`
              : "Video staat niet meer in Media";
        return {
          clientId: c.id,
          client: c.name,
          logo: logo(c),
          date,
          title: (link ? (video?.title ?? edit?.title) : post?.title?.trim()) || null,
          status,
          statusLabel: statusOf(status).label,
          linked: !!link,
          linkedDetail,
        };
      }),
    );

  const deliveries = active
    .filter((c) => c.tracking_mode === "weekly")
    .map((c) => {
      const items = deliveryWeeks(c, i.delivered, i.hibeClients, i.weeks).get(weekStart) ?? [];
      return {
        clientId: c.id,
        client: c.name,
        logo: logo(c),
        done: items.filter((it) => it.status === "scheduled").length,
        target: c.weekly_target,
        items: items.map((it) => ({ id: it.id, title: it.title || "Naamloze video", status: it.status, statusLabel: statusOf(it.status).label })),
      };
    });

  const first = at(weekStart);
  const last = at(dates[6]!);
  return {
    today: i.today,
    weekStart,
    previousWeek: shift(weekStart, -7),
    nextWeek: shift(weekStart, 7),
    weekLabel: `Week ${isoWeek(first)} · ${first.getDate()} ${MONTHS[first.getMonth()]} – ${last.getDate()} ${MONTHS[last.getMonth()]}`,
    done: posts.filter((p) => p.status === "scheduled").length + deliveries.reduce((n, d) => n + d.done, 0),
    planned: posts.filter((p) => p.status !== "none").length + deliveries.reduce((n, d) => n + d.target, 0),
    days: dates.map((date, n) => ({ date, weekday: WEEKDAYS[n]!, day: at(date).getDate(), open: posts.filter((p) => p.date === date && isOpenStatus(p.status)).length })),
    posts,
    deliveries,
    statuses: STATUSES.map((s) => ({ key: s.key, label: s.label, symbol: s.symbol })),
  };
}

/** Home: what goes out today per client, with the week's progress. Empty cells are left out. */
export function socialsToday(week: z.infer<typeof SocialsWeek>): z.infer<typeof SocialsToday> {
  return {
    done: week.done,
    planned: week.planned,
    posts: week.posts.filter((p) => p.date === week.today && p.status !== "none").sort((a, b) => Number(isOpenStatus(b.status)) - Number(isOpenStatus(a.status)) || a.client.localeCompare(b.client, "nl")),
  };
}

/**
 * What can be linked to a cell: the website's own rule, so a video that is already planned or already linked
 * elsewhere never shows up again. `own` narrows to the checklist client's own videos, matched by name.
 */
export function socialPickable(i: {
  checklistClient: string;
  own: boolean;
  q: string;
  videos: { id: string; client_id: string; title: string; status: string }[];
  edits: SocialEdit[];
  links: SocialVideoLink[];
  hibeClients: { id: string; name: string }[];
}): z.infer<typeof SocialPickable> {
  const name = (id: string) => i.hibeClients.find((h) => h.id === id)?.name ?? "Klant";
  const only = i.own ? i.checklistClient : null;
  return {
    videos: filterPickableVideos(i.videos, i.q, name, only, i.links, i.edits)
      .slice(0, 100)
      .map((v) => ({ id: v.id, title: v.title || "Naamloze video", client: name(v.client_id), status: v.status, statusLabel: VIDEO_STATUS_LABEL[v.status as keyof typeof VIDEO_STATUS_LABEL] ?? "Video" })),
    edits: filterPickableEdits(i.edits, i.q, name, only, i.links)
      .slice(0, 100)
      .map((e) => ({ id: e.id, title: e.title || "Naamloze edit", client: name(e.client_id), statusLabel: EDIT_STATUS_LABEL[e.status as EditStatus] ?? "Edit" })),
  };
}

// Prestaties on Home: all clients together, as on the website's dashboard.
export const PerformancePeriod = z.enum(["7d", "30d", "90d"]);
const Mover = z.object({ clientId: z.uuid(), client: z.string(), logo: z.string().nullable(), views: z.number(), change: z.number() });
export const TeamPerformance = z.object({
  // Like the website: the totals are for beheerders.
  allowed: z.boolean(),
  from: z.string().nullable(),
  to: z.string().nullable(),
  views: z.number(),
  previousViews: z.number().nullable(),
  // Percent against the period before; null when there is nothing to compare with.
  change: z.number().nullable(),
  videos: z.array(z.object({ id: z.string(), title: z.string(), client: z.string(), views: z.number(), cover: z.string().nullable(), url: z.string().nullable() })),
  rising: z.array(Mover),
  falling: z.array(Mover),
});

/** The clients that moved most against the period before: the five strongest risers and the five strongest fallers. */
export function movers<T extends { change: number | null }>(rows: T[]): { rising: (T & { change: number })[]; falling: (T & { change: number })[] } {
  const known = rows.filter((r): r is T & { change: number } => r.change != null);
  return {
    rising: known.filter((r) => r.change > 0).sort((a, b) => b.change - a.change).slice(0, 5),
    falling: known.filter((r) => r.change < 0).sort((a, b) => a.change - b.change).slice(0, 5),
  };
}
