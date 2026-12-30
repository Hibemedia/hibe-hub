import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { logoUrl } from "@/lib/api-schemas/client-app";
import { socialWeekDates, type SocialsInput } from "@/lib/api-schemas/team-socials";
import { socialVideos, type DeliveredVideo, type Post, type SClient, type SocialEdit, type SocialVideoLink, type Week } from "@/lib/socials";
import { callTeamFunction } from "@/lib/team.server";

type Db = SupabaseClient<Database>;
type Hub = { clients: SClient[]; posts: Post[]; weeks: Week[] };
const PAGE = 1000;

/** The checklist rows of a date range, read live from the Review Hub through the website's own function. */
export const hubLoad = (supabase: Db, from: string, to: string, weekFrom: string) =>
  callTeamFunction<Hub>(supabase, "socials-proxy", { action: "load", from, to, weekFrom });

/** Every link between a checklist cell and a video or edit: a link on any date keeps its video reserved. */
export async function allSocialLinks(supabase: Db): Promise<SocialVideoLink[]> {
  const out: SocialVideoLink[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from("social_post_video_links").select("id, social_client_id, post_date, video_item_id, edit_id").order("id").range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < PAGE) return out;
  }
}

async function deliveredVideos(supabase: Db): Promise<DeliveredVideo[]> {
  const out: DeliveredVideo[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("video_items")
      .select("id, client_id, title, status, client_review_at")
      .not("client_review_at", "is", null)
      .is("trashed_at", null)
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...data.map((v) => ({ ...v, client_review_at: v.client_review_at ?? "" })));
    if (data.length < PAGE) return out;
  }
}

export async function hibeClients(supabase: Db): Promise<{ id: string; name: string; logo: string | null }[]> {
  const { data, error } = await supabase.from("clients").select("id, name, logo_url").order("id").limit(1000);
  if (error) throw error;
  return data.map((c) => ({ id: c.id, name: c.name, logo: logoUrl(c.logo_url) }));
}

/** Everything one week of the checklist is built from, read as the signed-in colleague. */
export async function loadSocialsWeek(supabase: Db, today: string, day: string): Promise<SocialsInput> {
  const dates = socialWeekDates(day);
  const [hub, links, delivered, clients] = await Promise.all([
    // Manual deliveries are read from the beginning, so overflow from earlier weeks lands in this one as on the website.
    hubLoad(supabase, dates[0]!, dates[6]!, "0001-01-01"),
    supabase.from("social_post_video_links").select("id, social_client_id, post_date, video_item_id, edit_id").gte("post_date", dates[0]!).lte("post_date", dates[6]!).order("id").limit(PAGE),
    deliveredVideos(supabase),
    hibeClients(supabase),
  ]);
  if (links.error) throw links.error;
  const editIds = links.data.map((l) => l.edit_id).filter((id): id is string => !!id);
  const edits = editIds.length ? await supabase.from("edits").select("id, client_id, title, status, video_item_id").in("id", editIds) : { data: [] as SocialEdit[], error: null };
  if (edits.error) throw edits.error;
  const videoIds = [...links.data.map((l) => l.video_item_id), ...(edits.data ?? []).map((e) => e.video_item_id)].filter((id): id is string => !!id);
  const videos = videoIds.length ? await supabase.from("video_items").select("id, client_id, status, title, trashed_at").in("id", videoIds) : { data: [], error: null };
  if (videos.error) throw videos.error;
  return {
    today,
    day,
    clients: hub.clients ?? [],
    posts: hub.posts ?? [],
    weeks: hub.weeks ?? [],
    links: links.data,
    // A trashed video is no longer known to the checklist.
    videos: socialVideos(videos.data ?? []),
    edits: edits.data ?? [],
    delivered,
    hibeClients: clients,
  };
}
