import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { shootRow } from "@/lib/agenda";
import { amsterdamDay, dayLabel, shortTime } from "@/lib/api-schemas/team";
import { Clock, Day, TeamMomentRow } from "@/lib/api-schemas/team-work";
import { momentStatus } from "@/lib/content-moment-list";
import { clientNames, requireTeam } from "@/lib/team.server";

const LABEL: Record<string, string> = { bevestigd: "Bevestigd", aangevraagd: "In optie", geannuleerd: "Geannuleerd", afgerond: "Afgerond" };
type Row = { id: string; title: string; client_id: string; date: string | null; start_time: string | null; location: string | null; status: string };
const shape = (m: Row, names: Map<string, string>, today: string) => ({
  id: m.id,
  title: m.title,
  client: names.get(m.client_id) ?? "Klant",
  date: m.date,
  day: m.date ? dayLabel(m.date) : "Datum volgt",
  time: shortTime(m.start_time),
  location: m.location?.trim() || null,
  status: LABEL[momentStatus(m, today)] ?? "In optie",
});
const COLUMNS = "id, title, client_id, date, start_time, location, status";

// Content moments on the phone: what is coming up, and adding one like the Agenda on the website does.
export const Route = createFileRoute("/api/public/team-moments")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTeamMoments",
        output: z.object({ moments: z.array(TeamMomentRow) }),
        handler: async ({ supabase, userId }) => {
          await requireTeam(supabase, userId);
          const today = amsterdamDay(new Date());
          const [moments, names] = await Promise.all([
            supabase.from("content_moments").select(COLUMNS).or(`date.gte.${today},date.is.null`).neq("status", "geannuleerd").order("date", { nullsFirst: false }).order("id").limit(300),
            clientNames(supabase),
          ]);
          if (moments.error) throw moments.error;
          return { moments: moments.data.map((m) => shape(m, names, today)) };
        },
      }),
      apiPost({
        name: "createTeamMoment",
        input: z.object({ clientId: z.uuid(), title: z.string().trim().min(1).max(200), date: Day, time: Clock.optional(), location: z.string().trim().max(200).optional(), option: z.boolean().optional() }),
        output: TeamMomentRow,
        handler: async ({ input, supabase, userId }) => {
          await requireTeam(supabase, userId);
          const row = shootRow({ title: input.title, client_id: input.clientId, date: input.date, start_time: input.time ?? "", location: input.location ?? "" }, userId);
          const { data, error } = await supabase.from("content_moments").insert({ ...row, status: input.option ? "aangevraagd" : row.status }).select(COLUMNS).single();
          if (error) throw error;
          return shape(data, await clientNames(supabase), amsterdamDay(new Date()));
        },
      }),
    ),
  },
});
