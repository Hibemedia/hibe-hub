import { z } from "zod/v4";

// The HIBE bell on the phone: the same notifications and read marks as the bell on the website.

export const TeamNotification = z.object({
  // "n:<id>" a HIBE notification, "c:<id>" a team chat one, "i:<event id>" an agenda invitation.
  id: z.string(),
  text: z.string(),
  detail: z.string().nullable(),
  at: z.iso.datetime({ offset: true }),
  read: z.boolean(),
  avatar: z.string().nullable(),
  // Where a tap goes: "video", "klantchat", "room", "today", "agenda", or "none" for what only the website shows.
  to: z.string(),
  targetId: z.string().nullable(),
});
export const TeamNotifications = z.object({ unread: z.number(), items: z.array(TeamNotification) });

/** The line and the detail under it for one HIBE notification, worded like the website's bell. */
export function hibeNoteText(kind: string, client: string, subject: string): { text: string; detail: string | null; to: string } {
  switch (kind) {
    case "account_delete":
      return { text: `${subject} (${client}) vraagt om het account te verwijderen.`, detail: "Afhandelen kan op de website.", to: "none" };
    case "client_chat":
      return { text: `${client} stuurde een bericht`, detail: subject, to: "klantchat" };
    case "crew_assigned":
      return { text: `Je staat op een draaidag bij ${client}`, detail: subject, to: "agenda" };
    case "edit_assigned":
      return { text: `Nieuwe edit voor jou bij ${client}`, detail: subject, to: "today" };
    case "client_feedback":
      return { text: `${client} heeft feedback gegeven`, detail: subject, to: "video" };
    case "client_approved":
      return { text: `${client} heeft goedgekeurd`, detail: subject, to: "video" };
    default:
      return { text: `Melding van ${client}`, detail: subject, to: "none" };
  }
}

const Time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const Kinds = z.object({
  clientChat: z.boolean(),
  teamChat: z.boolean(),
  clientVideo: z.boolean(),
  assigned: z.boolean(),
  internalReview: z.boolean(),
  request: z.boolean(),
  shootChange: z.boolean(),
  shootReminder: z.boolean(),
});
const Quiet = z.object({ on: z.boolean(), from: Time, to: Time, weekend: z.boolean() });
export const TeamPushSettings = z.object({ kinds: Kinds, quiet: Quiet });
export const TeamPushSettingsUpdate = z.object({ kinds: Kinds.partial().optional(), quiet: Quiet.partial().optional() });
