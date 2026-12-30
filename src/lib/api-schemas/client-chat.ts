import { z } from "zod/v4";

// One conversation per client with the whole HIBE team, the same on the phone and the website.
export const ClientChatMessage = z.object({
  id: z.uuid(),
  fromHibe: z.boolean(),
  // First name of the HIBE colleague or the client's own user; empty when unknown.
  senderName: z.string(),
  // Profile photo of the HIBE colleague who wrote it, through our own API; absent for the client's own messages.
  senderAvatar: z.string().nullable().optional(),
  mine: z.boolean(),
  text: z.string(),
  // One photo or file; `url` is a path on our own API that only answers the signed-in owner. `image`: shown in the conversation itself.
  attachment: z.object({ name: z.string(), type: z.string(), size: z.number().nullable(), url: z.string(), image: z.boolean() }).nullable().optional(),
  createdAt: z.iso.datetime({ offset: true }),
});

// Who the client talks to: first names and photos of the HIBE team.
export const ChatTeamMember = z.object({ name: z.string(), avatar: z.string().nullable() });

export const CHAT_BUCKET = "client-chat";
export const CHAT_FILE_MAX = 25 * 1024 * 1024;
const INLINE_IMAGES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"]);
export const isInlineImage = (type: string | null | undefined) => INLINE_IMAGES.has((type ?? "").toLowerCase().split(";")[0]!.trim());

/** A file name that is safe as the last part of a storage path; what it was called stays readable. */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize("NFKD")
    .replace(/[^\w.\- ]+/g, "")
    .replace(/\s+/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/^[.-]+/, "")
    .slice(-80);
  return cleaned || "bestand";
}

/** True when `path` is one file directly under this client's own chat folder: clientId/<upload id>/<file>. */
export function ownChatPath(path: string, clientId: string): boolean {
  const parts = path.split("/");
  return path.length <= 400 && parts.length === 3 && parts[0] === clientId && parts.every((s) => !!s && s !== "." && s !== ".." && !/[\\?#%]/.test(s));
}

export const chatFileUrl = (path: string) => `/api/public/client-chat-file?p=${encodeURIComponent(path)}`;

/** A HIBE profile photo for the phone: only through our own API with the phone's sign-in. */
export function avatarUrl(ref: string | null | undefined): string | null {
  const prefix = "storage:avatars/";
  return ref?.startsWith(prefix) ? `/api/public/client-thumb?b=avatar&p=${encodeURIComponent(ref.slice(prefix.length))}` : null;
}
export type ClientChatMessageValue = z.infer<typeof ClientChatMessage>;

export interface ChatRow {
  id: string;
  from_hibe: boolean;
  sender_id: string;
  body: string;
  created_at: string;
  attachment_path?: string | null;
  attachment_name?: string | null;
  attachment_type?: string | null;
  attachment_size?: number | null;
}

const firstName = (name: string | undefined) => name?.trim().split(/\s+/)[0] ?? "";

export function toChatMessage(row: ChatRow, userId: string, names: Map<string, string>, avatars: Map<string, string | null> = new Map()): ClientChatMessageValue {
  return {
    id: row.id,
    fromHibe: row.from_hibe,
    senderName: firstName(names.get(row.sender_id)),
    senderAvatar: row.from_hibe ? avatarUrl(avatars.get(row.sender_id)) : null,
    mine: row.sender_id === userId,
    text: row.body,
    attachment: row.attachment_path
      ? {
          name: row.attachment_name || "bestand",
          type: row.attachment_type || "application/octet-stream",
          size: row.attachment_size ?? null,
          url: chatFileUrl(row.attachment_path),
          image: isInlineImage(row.attachment_type),
        }
      : null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

/** Messages from HIBE the client has not opened yet. */
export function unreadFromHibe(rows: { from_hibe: boolean; created_at: string }[], lastReadAt: string | null): number {
  const since = lastReadAt ? Date.parse(lastReadAt) : 0;
  return rows.filter((r) => r.from_hibe && Date.parse(r.created_at) > since).length;
}
