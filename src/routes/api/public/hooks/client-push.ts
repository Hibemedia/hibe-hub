import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

const Body = z.object({ ticket: z.uuid() });

/**
 * Called by the database when HIBE confirms or changes a content moment, or when new posts went live.
 * No user session exists there: the single-use ticket the trigger wrote proves the call came from the database.
 */
export const Route = createFileRoute("/api/public/hooks/client-push")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Unauthorized", { status: 401 });
        try {
          const { pushFromTicket } = await import("@/lib/client-video-push.server");
          const result = await pushFromTicket(parsed.data.ticket);
          if (!result) return new Response("Unauthorized", { status: 401 });
          return Response.json({ sent: result.sent, reason: result.reason ?? null });
        } catch (error) {
          console.error("client-push:", error);
          return new Response("Failed", { status: 500 });
        }
      },
    },
  },
});
