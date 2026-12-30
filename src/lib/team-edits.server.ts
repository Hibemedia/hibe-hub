import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { amsterdamDay, dueLabel } from "@/lib/api-schemas/team";
import { editStatusLabel } from "@/lib/api-schemas/team-work";
import { clientNames, teamPeople } from "@/lib/team.server";

type Row = { id: string; title: string; client_id: string; editor_id: string | null; status: string; deadline: string | null };

export async function editRows(supabase: SupabaseClient<Database>, rows: Row[]) {
  const [names, people] = await Promise.all([clientNames(supabase), teamPeople(supabase)]);
  const person = new Map(people.map((p) => [p.id, p.name]));
  const today = amsterdamDay(new Date());
  return rows.map((e) => ({
    id: e.id,
    title: e.title,
    clientId: e.client_id,
    client: names.get(e.client_id) ?? "Klant",
    editorId: e.editor_id,
    editor: e.editor_id ? (person.get(e.editor_id) ?? "Collega") : null,
    status: e.status,
    statusLabel: editStatusLabel(e.status),
    deadline: dueLabel(e.deadline, today),
    late: e.status !== "delivered" && !!e.deadline && e.deadline < today,
  }));
}
