import { z } from "zod/v4";

import { hibeNext, type VideoKind, type VideoStatus } from "@/lib/videos";
import { WORKFLOW } from "@/lib/workflow";

// HIBE's own review of videos on the phone: the same steps and rules as Media Management on the website.

/** The steps the phone shows, in board order. Archive and trash stay on the website. */
export const TEAM_STEPS: VideoStatus[] = ["internal_review", "feedback", "approved_internal", "client_review", "approved_client"];
export const stepLabel = (status: string) => (WORKFLOW as Record<string, { label: string }>)[status]?.label ?? "Onbekend";

export const TeamVideoRow = z.object({
  id: z.uuid(),
  title: z.string(),
  client: z.string(),
  step: z.string(),
  // "Edit" or "CapCut"
  round: z.string(),
  // How long it has been in this step: "3 uur", "2 dagen".
  waiting: z.string(),
  late: z.boolean(),
  openComments: z.number(),
});

export const TeamVideoStep = z.object({ key: z.string(), label: z.string(), count: z.number() });

export const TeamVideoComment = z.object({
  id: z.uuid(),
  number: z.number(),
  timeSeconds: z.number(),
  text: z.string(),
  // Internal comments never reach the client.
  internal: z.boolean(),
  resolved: z.boolean(),
  author: z.string(),
  // Written on an earlier version and still open.
  earlier: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
});

export const TeamVideo = z.object({
  id: z.uuid(),
  title: z.string(),
  client: z.string(),
  step: z.string(),
  stepLabel: z.string(),
  round: z.string(),
  version: z.number(),
  playUrl: z.string().nullable(),
  comments: z.array(TeamVideoComment),
  // The one approval this step allows, or null (feedback is processed by a new upload on the website).
  approve: z.object({ label: z.string(), confirm: z.string().nullable() }).nullable(),
  // A comment written now sends the video to Feedback verwerken.
  commentMoves: z.boolean(),
});

/** What "Goedkeuren" does from this step, in the words of the website. */
export function approveAction(status: VideoStatus, kind: VideoKind, title: string): { to: VideoStatus; label: string; confirm: string | null } | null {
  // Planning a post (approved → scheduled) needs the website's planner.
  if (status === "approved_client") return null;
  const to = hibeNext(status, "approve", kind);
  if (!to) return null;
  if (to === "approved_client") return { to, label: "Goedkeuren namens klant", confirm: `Heeft de klant akkoord gegeven op "${title}"? Je keurt deze video namens de klant goed.` };
  if (to === "client_review") return { to, label: "Goedkeuren, naar klant", confirm: null };
  return { to, label: "Goedkeuren, naar CapCut", confirm: null };
}
