import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ClientDraft, SClient, callSocials, clientDraftsError, moveDraft, socialNameKey, toDraft } from "@/lib/socials";

/** Gear dialog of the Socials checklist: which clients it shows, in what order, per day or per week, and the week target. */
export function SocialsSettings({ open, onOpenChange, clients, hibeClients }: { open: boolean; onOpenChange: (o: boolean) => void; clients: SClient[]; hibeClients: { id: string; name: string }[] }) {
  const qc = useQueryClient();
  const [drafts, setDrafts] = useState<ClientDraft[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  // Start from the live list each time the dialog opens; later refetches must not wipe what is being typed.
  useEffect(() => { if (open) { setDrafts(clients.map(toDraft)); setRemoved([]); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = (key: string, p: Partial<ClientDraft>) => setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, ...p } : d)));
  const add = () => setDrafts((ds) => [...ds, { key: crypto.randomUUID(), name: "", abbreviation: "", tracking_mode: "daily", weekly_target: 3, is_active: true }]);
  const remove = (d: ClientDraft) => {
    setDrafts((ds) => ds.filter((x) => x.key !== d.key));
    if (d.id) setRemoved((r) => [...r, d.id!]);
  };
  const known = new Set(hibeClients.map((h) => socialNameKey(h.name)));
  const error = clientDraftsError(drafts);

  const save = async () => {
    if (error) { toast.error(error); return; }
    setBusy(true);
    try {
      await callSocials({
        action: "save_clients",
        removed,
        clients: drafts.map((d) => ({ id: d.id, name: d.name.trim(), abbreviation: d.abbreviation.trim(), tracking_mode: d.tracking_mode, weekly_target: d.tracking_mode === "weekly" ? d.weekly_target : Math.min(50, Math.max(0, Math.floor(d.weekly_target) || 0)), is_active: d.is_active })),
      });
      await qc.invalidateQueries({ queryKey: ["socials"] });
      toast.success("Checklist bijgewerkt");
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Opslaan mislukt");
      // Part of the change may have landed; show what the checklist holds now.
      qc.invalidateQueries({ queryKey: ["socials"] });
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent className="flex max-h-[90vh] max-w-4xl flex-col gap-4">
        <DialogHeader>
          <DialogTitle>Checklist instellen</DialogTitle>
          <DialogDescription>Kies welke klanten in de checklist staan, in welke volgorde en of je per dag inplant of per week aflevert. Wijzigingen gelden ook in HIBE Review Hub.</DialogDescription>
        </DialogHeader>
        <datalist id="socials-hibe-clients">{hibeClients.map((h) => <option key={h.id} value={h.name} />)}</datalist>
        <ul className="-mx-1 min-h-0 flex-1 space-y-2 overflow-y-auto px-1">
          {drafts.map((d, i) => (
            <li key={d.key} className="rounded-control border border-border bg-card p-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex shrink-0 gap-1">
                  <button type="button" aria-label={`${d.name || "Nieuwe klant"} omhoog`} disabled={i === 0} onClick={() => setDrafts((ds) => moveDraft(ds, i, -1))} className="round-btn h-8 w-8 disabled:pointer-events-none disabled:opacity-40"><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" aria-label={`${d.name || "Nieuwe klant"} omlaag`} disabled={i === drafts.length - 1} onClick={() => setDrafts((ds) => moveDraft(ds, i, 1))} className="round-btn h-8 w-8 disabled:pointer-events-none disabled:opacity-40"><ArrowDown className="h-4 w-4" /></button>
                </div>
                <Input aria-label="Naam" placeholder="Naam van de klant" list="socials-hibe-clients" value={d.name} onChange={(e) => patch(d.key, { name: e.target.value })} className="h-9 min-w-[10rem] flex-1" />
                <Input aria-label={`Afkorting ${d.name}`} placeholder="Afk." title="Afkorting, zichtbaar op de telefoon" maxLength={12} value={d.abbreviation} onChange={(e) => patch(d.key, { abbreviation: e.target.value })} className="h-9 w-16 px-2" />
                <SegmentedControl label={`Soort ${d.name}`} value={d.tracking_mode} onChange={(v) => patch(d.key, { tracking_mode: v })} options={[{ value: "daily", label: "Inplannen" }, { value: "weekly", label: "Afleveren" }]} />
                {d.tracking_mode === "weekly" && (
                  <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Input aria-label={`Weekdoel ${d.name}`} type="number" min={1} max={50} value={Number.isFinite(d.weekly_target) ? d.weekly_target : ""} onChange={(e) => patch(d.key, { weekly_target: e.target.value === "" ? NaN : Number(e.target.value) })} className="h-9 w-14 px-2" />
                    per week
                  </label>
                )}
                <label className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Switch aria-label={`${d.name || "Nieuwe klant"} tonen`} checked={d.is_active} onCheckedChange={(v) => patch(d.key, { is_active: v })} />
                  {d.is_active ? "Zichtbaar" : "Verborgen"}
                </label>
                <button type="button" aria-label={`${d.name || "Nieuwe klant"} verwijderen`} title="Verwijderen" onClick={() => remove(d)} className="round-btn h-8 w-8 hover:!bg-destructive hover:!text-destructive-foreground"><Trash2 className="h-4 w-4" /></button>
              </div>
              {d.tracking_mode === "weekly" && d.name.trim() && !known.has(socialNameKey(d.name)) && (
                <p className="mt-1.5 text-xs text-muted-foreground">Er is geen klant met deze naam bij Klanten, dus video's uit Media tellen hier niet vanzelf mee.</p>
              )}
            </li>
          ))}
          {drafts.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">Nog geen klanten. Voeg er een toe.</li>}
        </ul>
        {removed.length > 0 && <p className="text-xs text-muted-foreground">{removed.length === 1 ? "1 klant wordt" : `${removed.length} klanten worden`} verwijderd bij opslaan. Een klant met planning kan alleen verborgen worden.</p>}
        <DialogFooter className="gap-2 sm:justify-between sm:space-x-0">
          <Button type="button" variant="outline" onClick={add}><Plus className="mr-1.5 h-4 w-4" />Klant toevoegen</Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Annuleren</Button>
            <Button type="button" disabled={busy} onClick={save}>{busy ? "Opslaan…" : "Opslaan"}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
