import { createFileRoute } from "@tanstack/react-router";

import { ApiAuthError, authenticateApiRequest } from "@/lib/api-auth.server";
import { CHAT_BUCKET, CHAT_FILE_MAX, isInlineImage, ownChatPath, safeFileName } from "@/lib/api-schemas/client-chat";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, API-Version, App-Version, App-Platform, App-Env",
};
const fail = (status: number, error: string) => Response.json({ error }, { status, headers: cors });

async function signedIn(request: Request) {
  const { getDataAccessToken, userId } = await authenticateApiRequest(request);
  const token = await getDataAccessToken();
  const base = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!token || !userId || !base || !key) return null;
  return { base, userId, headers: { Authorization: `Bearer ${token}`, apikey: key } };
}

// Photos and files in the client's chat with HIBE, for the phone app. It carries the file itself, so it is not a JSON
// operation: the caller must be signed in and storage rules decide as that caller, so a client only reaches its own folder.
export const Route = createFileRoute("/api/public/client-chat-file")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
      GET: async ({ request }) => {
        try {
          const auth = await signedIn(request);
          const path = new URL(request.url).searchParams.get("p") ?? "";
          const parts = path.split("/");
          if (!auth || path.length > 400 || parts.length !== 3 || parts.some((s) => !s || s === "." || s === ".." || /[\\?#%]/.test(s))) return fail(404, "Not found");
          const res = await fetch(`${auth.base}/storage/v1/object/authenticated/${CHAT_BUCKET}/${parts.map(encodeURIComponent).join("/")}`, {
            headers: auth.headers,
            signal: AbortSignal.timeout(30_000),
          });
          // Someone else's file and a missing file answer alike.
          if (!res.ok || !res.body) return fail(404, "Not found");
          const type = res.headers.get("Content-Type") ?? "application/octet-stream";
          const inline = isInlineImage(type);
          const headers: Record<string, string> = {
            ...cors,
            // Anything but a plain picture is handed over as a download, never rendered by a browser.
            "Content-Type": inline ? type : "application/octet-stream",
            "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${safeFileName(parts[2] ?? "")}"`,
            "Cache-Control": "private, max-age=3600",
            "X-Content-Type-Options": "nosniff",
          };
          const length = res.headers.get("Content-Length");
          if (length) headers["Content-Length"] = length;
          return new Response(res.body, { headers });
        } catch (error) {
          if (error instanceof ApiAuthError) return fail(401, error.message);
          console.error("client-chat-file read failed", error);
          return fail(500, "Internal error");
        }
      },
      // The body is the file; ?name= is what it is called. Answers with the path to send along with the message.
      POST: async ({ request }) => {
        try {
          const auth = await signedIn(request);
          if (!auth) return fail(401, "Sign in required");
          const size = Number(request.headers.get("Content-Length") ?? "0");
          if (size > CHAT_FILE_MAX) return fail(413, "Bestand is groter dan 25 MB");
          const rpc = (fn: string, args: Record<string, string>) =>
            fetch(`${auth.base}/rest/v1/rpc/${fn}`, {
              method: "POST",
              headers: { ...auth.headers, "Content-Type": "application/json" },
              body: JSON.stringify(args),
              signal: AbortSignal.timeout(10_000),
            });
          // ?client= is HIBE answering in that client's chat: only staff may name a client, everyone else gets their own.
          const named = new URL(request.url).searchParams.get("client");
          let clientId: unknown = null;
          if (named) {
            if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(named)) return fail(400, "Onbekende klant");
            const staff = await rpc("has_role", { _user_id: auth.userId, _role: "admin" });
            if (!staff.ok || (await staff.json()) !== true) return fail(403, "Alleen voor het HIBE-team");
            clientId = named.toLowerCase();
          } else {
            const who = await rpc("current_client_id", {});
            clientId = who.ok ? await who.json() : null;
          }
          if (typeof clientId !== "string" || !clientId) return fail(403, "Je account is niet aan een klant gekoppeld");
          const bytes = await request.arrayBuffer();
          if (bytes.byteLength === 0) return fail(400, "Leeg bestand");
          if (bytes.byteLength > CHAT_FILE_MAX) return fail(413, "Bestand is groter dan 25 MB");
          const name = (new URL(request.url).searchParams.get("name") ?? "").trim().slice(0, 200) || "bestand";
          const path = `${clientId}/${crypto.randomUUID()}/${safeFileName(name)}`;
          if (!ownChatPath(path, clientId)) return fail(400, "Ongeldige bestandsnaam");
          const type = (request.headers.get("Content-Type") ?? "").split(";")[0]!.trim();
          const res = await fetch(`${auth.base}/storage/v1/object/${CHAT_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`, {
            method: "POST",
            headers: { ...auth.headers, "Content-Type": /^[\w.+-]+\/[\w.+-]+$/.test(type) ? type : "application/octet-stream", "x-upsert": "false" },
            body: bytes,
            signal: AbortSignal.timeout(60_000),
          });
          if (!res.ok) {
            console.error("client-chat-file upload refused", res.status);
            return fail(res.status === 413 ? 413 : res.status === 403 || res.status === 400 ? 403 : 502, "Uploaden is niet gelukt");
          }
          return Response.json({ path, name }, { headers: cors });
        } catch (error) {
          if (error instanceof ApiAuthError) return fail(401, error.message);
          console.error("client-chat-file upload failed", error);
          return fail(500, "Internal error");
        }
      },
    },
  },
});
