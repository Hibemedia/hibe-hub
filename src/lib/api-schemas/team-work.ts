import { z } from "zod/v4";

import { EDIT_STATUS_LABEL, EDIT_STATUSES, type EditStatus } from "@/lib/edits";

// Working from the phone as HIBE: the same edits, clients, moments, scripts and requests as on the website.

export const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const Clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const TeamCounters = z.object({ toReview: z.number(), atClient: z.number(), feedback: z.number(), unassignedEdits: z.number() });
export const TeamToPost = z.object({ id: z.string(), client: z.string(), title: z.string().nullable(), status: z.string() });

export const Choice = z.object({ id: z.string(), name: z.string() });
export const TeamLookups = z.object({ clients: z.array(Choice), people: z.array(Choice), canAssignTasks: z.boolean() });

export const EditStatusKey = z.enum(EDIT_STATUSES as [EditStatus, ...EditStatus[]]);
export const editStatusLabel = (s: string) => EDIT_STATUS_LABEL[s as EditStatus] ?? "Onbekend";
export const TeamEditRow = z.object({
  id: z.uuid(),
  title: z.string(),
  clientId: z.uuid(),
  client: z.string(),
  editorId: z.uuid().nullable(),
  editor: z.string().nullable(),
  status: z.string(),
  statusLabel: z.string(),
  deadline: z.string().nullable(),
  late: z.boolean(),
});
export const TeamEdits = z.object({ edits: z.array(TeamEditRow), statuses: z.array(z.object({ key: z.string(), label: z.string() })) });

export const TeamMomentRow = z.object({
  id: z.uuid(),
  title: z.string(),
  client: z.string(),
  date: z.string().nullable(),
  day: z.string(),
  time: z.string().nullable(),
  location: z.string().nullable(),
  status: z.string(),
});

export const TeamClientRow = z.object({ id: z.uuid(), name: z.string(), logo: z.string().nullable(), videoOnly: z.boolean(), toReview: z.number(), atClient: z.number() });
export const TeamClientDetail = TeamClientRow.extend({
  brief: z.string().nullable(),
  nextMoment: z.string().nullable(),
  videos: z.array(z.object({ id: z.uuid(), title: z.string(), step: z.string(), waiting: z.string() })),
});

export const TeamScriptRow = z.object({ id: z.uuid(), title: z.string(), client: z.string(), updated: z.string(), shared: z.boolean() });
export const TeamScript = TeamScriptRow.extend({ body: z.string(), link: z.string().nullable() });

export const TeamRequest = z.object({
  id: z.string(),
  name: z.string(),
  company: z.string().nullable(),
  email: z.string(),
  phone: z.string().nullable(),
  message: z.string(),
  summary: z.string().nullable(),
  at: z.iso.datetime({ offset: true }),
  // "aanvraag", "aanbod", "spam" or "test", sorted by the same rules as the Aanvragen page.
  kind: z.string(),
  kindLabel: z.string(),
});

export const TeamSearch = z.object({
  clients: z.array(z.object({ id: z.uuid(), name: z.string() })),
  videos: z.array(z.object({ id: z.uuid(), title: z.string(), client: z.string(), step: z.string() })),
});

/** A search word as a safe ILIKE pattern: wildcards and the filter separators mean nothing special. */
export const likePattern = (q: string) => `%${q.trim().replace(/[\\%_]/g, (m) => `\\${m}`).replace(/[,()]/g, " ")}%`;

export const TeamUpload = z.object({ itemId: z.uuid(), versionId: z.uuid(), partSize: z.number(), urls: z.array(z.string()) });
