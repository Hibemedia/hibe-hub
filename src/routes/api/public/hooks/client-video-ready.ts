import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

const Body = z.object({ ticket: z.uuid() });

/**
 * Called by the video_items database trigger when a video moves to "Ter controle bij klant".
 * No user session exists there: the single-use ticket the trigger wrote proves the call came from the database.
 */
export const Route = createFileRoute("/api/public/hooks/client-video-ready")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Unauthorized", { status: 401 });
        try {
          const { claimPushTicket, pushVideoReady } = await import("@/lib/client-video-push.server");
          const itemId = await claimPushTicket(parsed.data.ticket);
          if (!itemId) return new Response("Unauthorized", { status: 401 });
          const result = await pushVideoReady(itemId);
          return Response.json({ sent: result.sent, reason: result.reason ?? null });
        } catch (error) {
          console.error("client-video-ready:", error);
          return new Response("Failed", { status: 500 });
        }
      },
    },
  },
});
