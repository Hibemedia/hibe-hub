import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { ClientMoment, ClientMoments, MomentRequest, type MomentRow, toMoment } from "@/lib/api-schemas/client-app";
import { callerClient } from "@/lib/client-app.server";

const COLS = "id,title,type,status,date,start_time,location,attendees,script,notes";

// Content moments of the caller's own client. Crew comes from client_moment_crew(): first names only, and only where HIBE shows it.
export const Route = createFileRoute("/api/public/client-moments")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listClientMoments",
        output: ClientMoments,
        handler: async ({ supabase, userId }) => {
          const client = await callerClient(supabase, userId);
          if (!client) return { confirmed: 0, optional: 0, moments: [] };
          const [moments, crew, scripts] = await Promise.all([
            supabase.from("content_moments").select(COLS).eq("client_id", client.id).order("date", { ascending: true, nullsFirst: false }).order("id").limit(500),
            supabase.rpc("client_moment_crew"),
            supabase.from("scripts").select("id,title,body,moment_id").eq("client_id", client.id).eq("shared_with_client", true).not("moment_id", "is", null).order("created_at").limit(500),
          ]);
          if (moments.error) throw moments.error;
          if (scripts.error) throw scripts.error;
          // A crew lookup that fails leaves the names out; the moments still show.
          if (crew.error) console.error("client_moment_crew failed:", crew.error.message);
          const crewRows = (crew.data ?? []) as { moment_id: string; first_name: string }[];
          const list = ((moments.data ?? []) as MomentRow[]).map((m) =>
            toMoment(
              m,
              crewRows.filter((c) => c.moment_id === m.id).map((c) => c.first_name).filter(Boolean),
              (scripts.data ?? []).filter((s) => s.moment_id === m.id).map((s) => ({ id: s.id, title: s.title, body: s.body })),
            ),
          );
          return { confirmed: list.filter((m) => m.status === "bevestigd").length, optional: list.filter((m) => m.status === "aangevraagd").length, moments: list };
        },
      }),
      apiPost({
        name: "requestClientMoment",
        input: MomentRequest,
        output: z.object({ moment: ClientMoment }),
        handler: async ({ input, supabase, userId }) => {
          const client = await callerClient(supabase, userId);
          if (!client) throw apiError(403, "Je account is nog niet aan een klant gekoppeld");
          // A client can only ask: the moment starts as "aangevraagd" (In optie) until HIBE confirms it.
          const { data, error } = await supabase.from("content_moments").insert({
            client_id: client.id, requested_by: userId, status: "aangevraagd", title: input.title, type: input.type,
            date: input.date ?? null, start_time: input.startTime ?? null, location: input.location || null, notes: input.notes || null,
          }).select(COLS).single();
          if (error) throw error;
          return { moment: toMoment(data as MomentRow, [], []) };
        },
      }),
    ),
  },
});
