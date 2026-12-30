import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Textarea } from "@/components/ui/textarea";
import { useClient } from "@/context/ClientContext";
import { useViewAs } from "@/context/ViewAs";
import { supabase } from "@/integrations/supabase/client";
import { monthTitle, noteSince } from "@/lib/api-schemas/client-results";

const MAX = 1200;

/**
 * HIBE's explanation of a month's figures. The team writes it here (this month or the one before);
 * the client reads the newest one here and in the phone app. Row-level security keeps writing to the team.
 */
export function MonthNote() {
  const { clientId, isAdmin } = useClient();
  const viewAs = useViewAs();
  const qc = useQueryClient();
  const canWrite = isAdmin && !viewAs;
  const today = new Date().toISOString().slice(0, 10);
  const thisMonth = `${today.slice(0, 7)}-01`;
  const lastMonth = noteSince(today);
  const [month, setMonth] = useState(thisMonth);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const { data: notes } = useQuery({
    queryKey: ["month-notes", clientId],
    enabled: !!clientId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_month_notes")
        .select("month, body")
        .eq("client_id", clientId!)
        .gte("month", lastMonth)
        .order("month", { ascending: false })
        .limit(3);
      if (error) throw error;
      return data ?? [];
    },
  });
  const saved = notes?.find((n) => n.month === month)?.body ?? "";
  useEffect(() => setText(saved), [saved, month]);

  if (!clientId || !notes) return null;

  if (!canWrite) {
    const note = notes.find((n) => n.body.trim());
    if (!note) return null;
    return (
      <section className="rounded-lg bg-card p-4 md:p-5">
        <h2 className="text-sm font-semibold text-muted-foreground">Uitleg van HIBE · {monthTitle(note.month)}</h2>
        <p className="mt-2 whitespace-pre-wrap text-base">{note.body.trim()}</p>
      </section>
    );
  }

  const body = text.trim();
  const save = async () => {
    setBusy(true);
    try {
      const { data: me } = await supabase.auth.getUser();
      const res = body
        ? await supabase
            .from("client_month_notes")
            .upsert({ client_id: clientId, month, body, author_id: me.user?.id ?? "", updated_at: new Date().toISOString() }, { onConflict: "client_id,month" })
        : await supabase.from("client_month_notes").delete().eq("client_id", clientId).eq("month", month);
      if (res.error) throw res.error;
      await qc.invalidateQueries({ queryKey: ["month-notes", clientId] });
      toast.success(body ? "Uitleg opgeslagen. De klant ziet hem bij Resultaten en in de app." : "Uitleg verwijderd.");
    } catch {
      toast.error("Opslaan is niet gelukt. Probeer het opnieuw.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3 rounded-lg bg-card p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Uitleg bij de maandcijfers</h2>
          <p className="text-sm text-muted-foreground">Een paar zinnen voor de klant: wat viel op en wat doen we ermee. Zichtbaar bij Resultaten en in de app.</p>
        </div>
        <SegmentedControl
          label="Maand"
          value={month}
          onChange={setMonth}
          options={[
            { value: thisMonth, label: monthTitle(thisMonth) },
            { value: lastMonth, label: monthTitle(lastMonth) },
          ]}
        />
      </div>
      <Textarea
        aria-label={`Uitleg bij ${monthTitle(month)}`}
        value={text}
        maxLength={MAX}
        rows={4}
        onChange={(e) => setText(e.target.value)}
        placeholder="Bijvoorbeeld: de video over de nieuwe collectie deed het erg goed op Instagram. Volgende maand maken we er twee in dezelfde stijl."
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          {text.length} / {MAX}
        </span>
        <Button onClick={() => void save()} disabled={busy || body === saved.trim()}>
          {busy ? "Opslaan…" : saved && !body ? "Verwijderen" : "Opslaan"}
        </Button>
      </div>
    </section>
  );
}
