import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { TeamRequest } from "@/lib/api-schemas/team-work";
import { classifyRequests, type ContactRequest, KIND_LABEL } from "@/lib/contactRequests";
import { requireTeam } from "@/lib/team.server";

const SOURCE = "https://jtmevhiconjytjbqpvye.supabase.co/functions/v1/list-contact-requests";
const text = (v: unknown, max = 20_000) => (typeof v === "string" ? v.slice(0, max) : "");

// Requests from the HIBE site, fetched server-side with the shared key and sorted by the Aanvragen page's own rules.
export const Route = createFileRoute("/api/public/team-requests")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTeamRequests",
        input: z.object({ before: z.string().min(1).max(1000).regex(/^[^\x00-\x1f\x7f]+$/).optional() }),
        output: z.object({ requests: z.array(TeamRequest), next: z.string().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const key = process.env["HIBE_SPACE_KEY"];
          if (!key) throw apiError(503, "De aanvragenkoppeling is nog niet ingesteld");
          const url = new URL(SOURCE);
          url.searchParams.set("limit", "50");
          if (input.before) url.searchParams.set("before", input.before);
          const res = await fetch(url, { headers: { "x-hibe-space-key": key }, redirect: "error", signal: AbortSignal.timeout(15_000) }).catch(() => null);
          if (!res?.ok) throw apiError(502, "Aanvragen konden niet worden opgehaald");
          const body = (await res.json().catch(() => null)) as { requests?: unknown; next_before?: unknown } | null;
          const rows: ContactRequest[] = (Array.isArray(body?.requests) ? body.requests : [])
            .filter((r): r is Record<string, unknown> => !!r && typeof r === "object")
            .filter((r) => typeof r["id"] === "string" && Number.isFinite(Date.parse(text(r["created_at"]))))
            .slice(0, 50)
            .map((r) => ({
              id: text(r["id"], 200), name: text(r["name"], 300), email: text(r["email"], 300), phone: text(r["phone"], 100) || null, company: text(r["company"], 300) || null,
              message: text(r["message"]), ai_summary: text(r["ai_summary"]) || null, ai_summary_at: null, created_at: text(r["created_at"], 100),
            }));
          const verdicts = classifyRequests(rows);
          const next = typeof body?.next_before === "string" && body.next_before !== input.before ? body.next_before.slice(0, 1000) : null;
          return {
            requests: rows.map((r) => {
              const kind = verdicts.get(r.id)?.kind ?? "aanvraag";
              return { id: r.id, name: r.name, company: r.company, email: r.email, phone: r.phone, message: r.message, summary: r.ai_summary, at: new Date(r.created_at).toISOString(), kind, kindLabel: KIND_LABEL[kind] };
            }),
            next,
          };
        },
      }),
    ),
  },
});
