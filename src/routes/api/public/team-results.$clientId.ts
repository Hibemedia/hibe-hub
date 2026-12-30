import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPut } from "@/lib/api-route";
import { logoUrl } from "@/lib/api-schemas/client-app";
import { ResultsPeriod } from "@/lib/api-schemas/client-results";
import { InternalNote, InternalNoteInput, TeamClientResults } from "@/lib/api-schemas/team-results";
import { readClientResults } from "@/lib/client-results.server";
import { requireTeam } from "@/lib/team.server";

type Db = Parameters<typeof requireTeam>[0];

async function readNote(supabase: Db, clientId: string) {
  const [note, people] = await Promise.all([
    supabase.from("client_internal_notes").select("body, updated_by, updated_at").eq("client_id", clientId).maybeSingle(),
    supabase.rpc("visible_profiles"),
  ]);
  if (note.error) throw note.error;
  if (!note.data || !note.data.body.trim()) return null;
  const author = (people.data ?? []).find((p) => p.id === note.data!.updated_by)?.name?.trim().split(/\s+/)[0] ?? "";
  return { text: note.data.body, updatedAt: new Date(note.data.updated_at).toISOString(), author };
}

// One client's results as HIBE sees them: the client's own Resultaten, plus what only HIBE gets (the internal note, the last sync).
export const Route = createFileRoute("/api/public/team-results/$clientId")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getTeamClientResults",
        input: z.object({ clientId: z.uuid(), period: ResultsPeriod.optional() }),
        output: TeamClientResults,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const [client, sync, results, internalNote] = await Promise.all([
            supabase.from("clients").select("id, name, logo_url, video_only, metricool_blog_id").eq("id", input.clientId).maybeSingle(),
            supabase.from("sync_runs").select("finished_at").eq("client_id", input.clientId).eq("status", "ok").not("finished_at", "is", null).order("finished_at", { ascending: false }).limit(1).maybeSingle(),
            readClientResults(supabase, input.clientId, input.period ?? "30d"),
            readNote(supabase, input.clientId),
          ]);
          if (client.error) throw client.error;
          if (sync.error) throw sync.error;
          if (!client.data) throw apiError(404, "Klant niet gevonden");
          return {
            client: { id: client.data.id, name: client.data.name, logo: logoUrl(client.data.logo_url), videoOnly: client.data.video_only, linked: !!client.data.metricool_blog_id },
            updatedAt: sync.data?.finished_at ? new Date(sync.data.finished_at).toISOString() : null,
            results,
            internalNote,
          };
        },
      }),
      apiPut({
        name: "saveTeamClientNote",
        input: InternalNoteInput,
        output: z.object({ internalNote: InternalNote.nullable() }),
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          // Written as the colleague: the database only lets HIBE in, and only under their own name.
          const { error } = await supabase
            .from("client_internal_notes")
            .upsert({ client_id: input.clientId, body: input.text.trim(), updated_by: userId, updated_at: new Date().toISOString() }, { onConflict: "client_id" });
          if (error) throw error;
          return { internalNote: await readNote(supabase, input.clientId) };
        },
      }),
    ),
  },
});
