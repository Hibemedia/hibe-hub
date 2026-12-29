import { z } from "zod/v4";

// What a client sees of a video on the phone: only the title and where it stands, never versions or internal labels.
export const ClientVideoState = z.enum(["review", "waiting", "approved"]);
export type ClientVideoStateValue = z.infer<typeof ClientVideoState>;

export const ClientVideoSummary = z.object({
  id: z.uuid(),
  title: z.string(),
  state: ClientVideoState,
  changedAt: z.iso.datetime({ offset: true }),
});

export const ClientVideoComment = z.object({
  id: z.uuid(),
  number: z.number(),
  timeSeconds: z.number(),
  text: z.string(),
  kind: z.enum(["edit", "subtitle"]).nullable(),
  resolved: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
});

export const ClientVideoDetail = ClientVideoSummary.extend({
  // Short-lived link to watch the version the client may see; null when no playable version exists.
  playUrl: z.string().nullable(),
  comments: z.array(ClientVideoComment),
  earlierComments: z.array(ClientVideoComment),
});

type Row = { status: string; current_version: number; client_feedback_version: number | null };
const VISIBLE = ["client_review", "approved_client", "scheduled", "archived"];

/** Same rules as clientSees/clientWaiting/clientVersion in src/lib/videos.ts. */
export function clientState(row: Row): ClientVideoStateValue | null {
  if (row.status === "client_review") return "review";
  if (row.status === "approved_client" || row.status === "scheduled") return "approved";
  if (!VISIBLE.includes(row.status) && row.client_feedback_version != null) return "waiting";
  return null;
}
export function clientVersionNo(row: Row): number {
  return clientState(row) === "waiting" ? Math.min(row.current_version, row.client_feedback_version ?? row.current_version) : row.current_version;
}

type CommentRow = { id: string; number: number; time_seconds: number; text: string; kind: string | null; resolved: boolean; created_at: string };
export const toComment = (c: CommentRow) => ({
  id: c.id,
  number: c.number,
  timeSeconds: Number(c.time_seconds),
  text: c.text,
  kind: c.kind === "edit" || c.kind === "subtitle" ? (c.kind as "edit" | "subtitle") : null,
  resolved: c.resolved,
  createdAt: new Date(c.created_at).toISOString(),
});
