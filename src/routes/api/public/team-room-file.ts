import { createFileRoute } from "@tanstack/react-router";

import { ApiAuthError, authenticateApiRequest } from "@/lib/api-auth.server";
import { CHAT_FILE_MAX, isInlineImage } from "@/lib/api-schemas/client-chat";
import { ownRoomPath, ROOM_BUCKET, roomAttachment, roomFilePath } from "@/lib/api-schemas/team";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, API-Version, App-Version, App-Platform, App-Env",
};
const fail = (status: number, error: string) => Response.json({ error }, { status, headers: cors });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function signedIn(request: Request) {
  const { getDataAccessToken, userId } = await authenticateApiRequest(request);
  const token = await getDataAccessToken();
  const base = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!token || !userId || !base || !key) return null;
  return { base, userId, headers: { Authorization: `Bearer ${token}`, apikey: key } };
}

// Photos and files in the HIBE team chat, for the phone app. It carries the file itself, so it is not a JSON operation:
// the caller must be signed in and storage rules decide as that caller, so only members of the room reach its folder.
export const Route = createFileRoute("/api/public/team-room-file")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
      GET: async ({ request }) => {
        try {
          const auth = await signedIn(request);
          const path = new URL(request.url).searchParams.get("p") ?? "";
          const room = path.split("/")[0] ?? "";
          if (!auth || !UUID.test(room) || !ownRoomPath(path, room)) return fail(404, "Not found");
          const res = await fetch(`${auth.base}/storage/v1/object/authenticated/${ROOM_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`, {
            headers: auth.headers,
            signal: AbortSignal.timeout(30_000),
          });
          // Another room's file and a missing file answer alike.
          if (!res.ok || !res.body) return fail(404, "Not found");
          const type = res.headers.get("Content-Type") ?? "application/octet-stream";
          const inline = isInlineImage(type);
          const headers: Record<string, string> = {
            ...cors,
            // Anything but a plain picture is handed over as a download, never rendered by a browser.
            "Content-Type": inline ? type : "application/octet-stream",
            "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${roomAttachment(path).name.replace(/[^\w.\- ]+/g, "") || "bestand"}"`,
            "Cache-Control": "private, max-age=3600",
            "X-Content-Type-Options": "nosniff",
          };
          const length = res.headers.get("Content-Length");
          if (length) headers["Content-Length"] = length;
          return new Response(res.body, { headers });
        } catch (error) {
          if (error instanceof ApiAuthError) return fail(401, error.message);
          console.error("team-room-file read failed", error);
          return fail(500, "Internal error");
        }
      },
      // The body is the file; ?room= is the conversation and ?name= what the file is called. Answers with the path to send along with the message.
      POST: async ({ request }) => {
        try {
          const auth = await signedIn(request);
          if (!auth) return fail(401, "Sign in required");
          const size = Number(request.headers.get("Content-Length") ?? "0");
          if (size > CHAT_FILE_MAX) return fail(413, "Bestand is groter dan 25 MB");
          const url = new URL(request.url);
          const room = (url.searchParams.get("room") ?? "").toLowerCase();
          if (!UUID.test(room)) return fail(400, "Onbekend gesprek");
          const rpc = (fn: string, args: Record<string, string>) =>
            fetch(`${auth.base}/rest/v1/rpc/${fn}`, {
              method: "POST",
              headers: { ...auth.headers, "Content-Type": "application/json" },
              body: JSON.stringify(args),
              signal: AbortSignal.timeout(10_000),
            });
          // Only HIBE staff who are in this conversation; a room that does not exist answers the same.
          const member = await rpc("is_chat_member", { _room: room, _user: auth.userId });
          if (!member.ok || (await member.json()) !== true) return fail(403, "Je zit niet in dit gesprek");
          const bytes = await request.arrayBuffer();
          if (bytes.byteLength === 0) return fail(400, "Leeg bestand");
          if (bytes.byteLength > CHAT_FILE_MAX) return fail(413, "Bestand is groter dan 25 MB");
          const name = (url.searchParams.get("name") ?? "").trim().slice(0, 200) || "bestand";
          const path = roomFilePath(room, crypto.randomUUID(), name);
          if (!ownRoomPath(path, room)) return fail(400, "Ongeldige bestandsnaam");
          const type = (request.headers.get("Content-Type") ?? "").split(";")[0]!.trim();
          const res = await fetch(`${auth.base}/storage/v1/object/${ROOM_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`, {
            method: "POST",
            headers: { ...auth.headers, "Content-Type": /^[\w.+-]+\/[\w.+-]+$/.test(type) ? type : "application/octet-stream", "x-upsert": "false" },
            body: bytes,
            signal: AbortSignal.timeout(60_000),
          });
          if (!res.ok) {
            console.error("team-room-file upload refused", res.status);
            return fail(res.status === 413 ? 413 : res.status === 403 || res.status === 400 ? 403 : 502, "Uploaden is niet gelukt");
          }
          return Response.json({ path, name }, { headers: cors });
        } catch (error) {
          if (error instanceof ApiAuthError) return fail(401, error.message);
          console.error("team-room-file upload failed", error);
          return fail(500, "Internal error");
        }
      },
    },
  },
});
