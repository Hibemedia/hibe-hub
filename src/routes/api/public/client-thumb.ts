import { createFileRoute } from "@tanstack/react-router";

import { ApiAuthError, authenticateApiRequest } from "@/lib/api-auth.server";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, API-Version, App-Version, App-Platform",
};
const fail = (status: number, error: string) => Response.json({ error }, { status, headers: cors });

// A stored cover image for the phone app. It answers with the image itself, so it is not a JSON operation:
// the caller must be signed in and storage rules decide as that caller, so a client only ever gets its own folder.
export const Route = createFileRoute("/api/public/client-thumb")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
      GET: async ({ request }) => {
        try {
          const { getDataAccessToken } = await authenticateApiRequest(request);
          const token = await getDataAccessToken();
          const path = new URL(request.url).searchParams.get("p") ?? "";
          const parts = path.split("/");
          if (!token || parts.length < 2 || path.length > 500 || parts.some((s) => !s || s === "." || s === ".." || /[\\?#%]/.test(s))) {
            return fail(404, "Not found");
          }
          // Covers by default; b=logo reads the client's logo, b=avatar a profile photo. Storage rules decide per bucket what this caller may read.
          const b = new URL(request.url).searchParams.get("b");
          const bucket = b === "logo" ? "client-logos" : b === "avatar" ? "avatars" : "thumbnails";
          const base = process.env["SUPABASE_URL"];
          const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
          if (!base || !key) return fail(500, "Internal error");
          const res = await fetch(`${base}/storage/v1/object/authenticated/${bucket}/${parts.map(encodeURIComponent).join("/")}`, {
            headers: { Authorization: `Bearer ${token}`, apikey: key },
            signal: AbortSignal.timeout(15_000),
          });
          const type = res.headers.get("Content-Type") ?? "";
          // Someone else's file and a missing file answer alike.
          if (!res.ok || !res.body || !type.startsWith("image/")) return fail(404, "Not found");
          return new Response(res.body, {
            headers: { ...cors, "Content-Type": type, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" },
          });
        } catch (error) {
          if (error instanceof ApiAuthError) return fail(401, error.message);
          console.error("client-thumb failed", error);
          return fail(500, "Internal error");
        }
      },
    },
  },
});
