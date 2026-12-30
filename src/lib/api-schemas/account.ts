import { z } from "zod/v4";

import { avatarUrl } from "./client-chat";

/** The signed-in person's own profile, for HIBE and clients alike. */
export const MyProfile = z.object({
  email: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  phone: z.string(),
  /** Job title, or the HIBE role (Beheerder, Editor) when none is set; empty for clients. */
  jobTitle: z.string(),
  /** The profile photo, read through client-thumb with the phone's sign-in; null shows the initials. */
  avatar: z.string().nullable(),
});
export type MyProfileValue = z.infer<typeof MyProfile>;

export const MyProfileUpdate = z.object({
  firstName: z.string().trim().max(80),
  lastName: z.string().trim().max(80),
  // Same check as the website: empty, or 6 to 20 digits, spaces, +, - and brackets.
  phone: z.string().trim().regex(/^$|^[+0-9 ()-]{6,20}$/),
});

/** The phone sends the photo already cropped and made small; anything larger is refused. */
export const AVATAR_UPLOAD_MAX = 600 * 1024;
export const AvatarUpload = z.object({ image: z.string().min(40).max(Math.ceil((AVATAR_UPLOAD_MAX * 4) / 3) + 100) });

/** Reads the uploaded picture; null unless it really is a PNG or JPEG within the size limit. */
export function avatarBytes(base64: string): { bytes: Uint8Array; type: "image/png" | "image/jpeg"; ext: "png" | "jpg" } | null {
  const clean = base64.replace(/^data:image\/(png|jpeg);base64,/, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) return null;
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(clean), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
  if (bytes.length < 16 || bytes.length > AVATAR_UPLOAD_MAX) return null;
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => bytes[i] === b);
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return png ? { bytes, type: "image/png", ext: "png" } : jpeg ? { bytes, type: "image/jpeg", ext: "jpg" } : null;
}

/** The stored file behind a profile photo, only when it sits in this person's own folder. */
export function ownAvatarPath(ref: string | null | undefined, userId: string): string | null {
  const prefix = `storage:avatars/${userId}/`;
  return ref?.startsWith(prefix) && !ref.includes("..") ? ref.slice("storage:avatars/".length) : null;
}

export type ProfileRow = { email: string | null; first_name: string | null; last_name: string | null; full_name: string | null; job_title: string | null; avatar_url: string | null };

export function toMyProfile(row: ProfileRow | null, phone: string | null | undefined, role: string): MyProfileValue {
  const [first, ...rest] = (row?.full_name ?? "").trim().split(/\s+/);
  return {
    email: row?.email ?? "",
    firstName: row?.first_name ?? first ?? "",
    lastName: row?.last_name ?? rest.join(" "),
    phone: phone ?? "",
    jobTitle: row?.job_title?.trim() || role,
    avatar: avatarUrl(row?.avatar_url),
  };
}
