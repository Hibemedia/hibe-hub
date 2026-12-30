import * as documents from "expo-document-picker";
import * as photos from "expo-image-picker";

import { apiFetch } from "@/lib/lovable-api";

export type PickedFile = { uri: string; name: string; type: string; size: number | null; image: boolean };
export type Picked = PickedFile | null | "unavailable" | "denied";
export const CHAT_FILE_MAX = 25 * 1024 * 1024;

export async function pickPhoto(): Promise<Picked> {
  const result = await photos.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8, allowsMultipleSelection: false });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const type = asset.mimeType ?? asset.file?.type ?? "image/jpeg";
  return { uri: asset.uri, name: asset.fileName ?? asset.file?.name ?? "foto.jpg", type, size: asset.fileSize ?? asset.file?.size ?? null, image: true };
}

/** Quick view: the browser offers its own camera or file chooser. */
export async function takePhoto(): Promise<Picked> {
  const result = await photos.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8 });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const type = asset.mimeType ?? asset.file?.type ?? "image/jpeg";
  return { uri: asset.uri, name: asset.fileName ?? asset.file?.name ?? "foto.jpg", type, size: asset.fileSize ?? asset.file?.size ?? null, image: true };
}

export async function pickDocument(): Promise<Picked> {
  const result = await documents.getDocumentAsync({ multiple: false });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const type = asset.mimeType ?? "application/octet-stream";
  return { uri: asset.uri, name: asset.name || "bestand", type, size: asset.size ?? null, image: /^image\/(jpeg|png|webp|gif)$/i.test(type) };
}

export function fileSize(bytes: number | null | undefined): string {
  if (bytes == null) return "";
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1024))} kB`;
}

export async function uploadChatFile(file: PickedFile, clientId?: string): Promise<{ path: string; name: string }> {
  const bytes = await (await fetch(file.uri)).arrayBuffer();
  if (bytes.byteLength > CHAT_FILE_MAX) throw new Error("too large");
  const res = await apiFetch(`/api/public/client-chat-file?name=${encodeURIComponent(file.name)}${clientId ? `&client=${encodeURIComponent(clientId)}` : ""}`, {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: bytes,
  });
  if (!res.ok) throw new Error(`upload ${res.status}`);
  return (await res.json()) as { path: string; name: string };
}

/** Sends the file to one team conversation's folder; the answer goes along with the message. */
export async function uploadRoomFile(file: PickedFile, roomId: string): Promise<{ path: string; name: string }> {
  const bytes = await (await fetch(file.uri)).arrayBuffer();
  if (bytes.byteLength > CHAT_FILE_MAX) throw new Error("too large");
  const res = await apiFetch(`/api/public/team-room-file?room=${encodeURIComponent(roomId)}&name=${encodeURIComponent(file.name)}`, {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: bytes,
  });
  if (!res.ok) throw new Error(`upload ${res.status}`);
  return (await res.json()) as { path: string; name: string };
}

export type OpenResult = "opened" | "unavailable";

/** Quick view: the browser saves the file. */
export async function openChatFile(url: string, name: string): Promise<OpenResult> {
  const res = await apiFetch(url);
  if (!res.ok) throw new Error(`download ${res.status}`);
  const link = document.createElement("a");
  const href = URL.createObjectURL(await res.blob());
  link.href = href;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
  return "opened";
}
