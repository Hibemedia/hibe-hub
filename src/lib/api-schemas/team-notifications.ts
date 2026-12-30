import { z } from "zod/v4";

import { AppNotifications } from "./notifications";

// The HIBE bell on the phone: the same notifications and read marks as the bell on the website.

// One row shape for HIBE and for clients; the fields the first builds read (id, text, detail, at, read, avatar, to, targetId) stay as they were.
export const TeamNotifications = AppNotifications;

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
