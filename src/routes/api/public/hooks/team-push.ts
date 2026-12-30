import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

const Body = z.object({ ticket: z.uuid() });

/**
 * Called by the database when something happens the HIBE team should hear about on the phone.
 * No user session exists there: the single-use ticket the trigger wrote proves the call came from the database.
 */
export const Route = createFileRoute("/api/public/hooks/team-push")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Unauthorized", { status: 401 });
        try {
          const { pushFromTeamTicket } = await import("@/lib/team-push.server");
          const result = await pushFromTeamTicket(parsed.data.ticket);
          if (!result) return new Response("Unauthorized", { status: 401 });
          return Response.json({ sent: result.sent, reason: result.reason ?? null });
        } catch (error) {
          console.error("team-push:", error);
          return new Response("Failed", { status: 500 });
        }
      },
    },
  },
});
