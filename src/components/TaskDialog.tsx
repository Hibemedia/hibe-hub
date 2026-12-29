import { FilterChip } from "@/components/ui/filter-chip";
import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { UserAuth } from "@/context/AuthContext.jsx";
import { useClient } from "@/context/ClientContext";
import { useTeamMembers } from "@/hooks/useChat";
import { useMyTeamRole } from "@/hooks/useTeamRole";
import { UserAvatar } from "@/components/UserAvatar";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/lib/functions";
import { toast } from "sonner";
import { canAssignTo, type Task } from "@/lib/tasks";

const db = supabase as any;
export type TaskForm = { id?: string; title: string; notes: string; client_id: string; assignee_id: string; due_date: string; due_time: string; moment_id: string };
export const blankTask = (me: string, day = ""): TaskForm => ({ title: "", notes: "", client_id: "", assignee_id: me, due_date: day, due_time: "", moment_id: "" });
export const taskToForm = (t: Task): TaskForm => ({ id: t.id, title: t.title, notes: t.notes ?? "", client_id: t.client_id ?? "", assignee_id: t.assignee_id, due_date: t.due_date ?? "", due_time: t.due_time?.slice(0, 5) ?? "", moment_id: t.moment_id ?? "" });

/** Fields only — reused inside the agenda's "Nieuw" dialog. */
export function TaskFields({ form, setForm }: { form: TaskForm; setForm: (f: TaskForm) => void }) {
  const { data: team = [] } = useTeamMembers();
  const { clients } = useClient();
  const { role, me } = useMyTeamRole();
  const people = team.filter((t) => canAssignTo(role, me, t.id));
  return <>
    <div className="space-y-1.5"><Label htmlFor="tk-title">Taak</Label><Input id="tk-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Bijv. Script schrijven voor shoot" /></div>
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-1.5"><Label htmlFor="tk-date">Inplannen op</Label><Input id="tk-date" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
      <div className="space-y-1.5"><Label htmlFor="tk-time">Tijd (optioneel)</Label><Input id="tk-time" type="time" value={form.due_time} onChange={(e) => setForm({ ...form, due_time: e.target.value })} /></div>
    </div>
    <div className="space-y-1.5">
      <Label>Klant (optioneel)</Label>
      <Select value={form.client_id || "none"} onValueChange={(v) => setForm({ ...form, client_id: v === "none" ? "" : v, moment_id: "" })}>
        <SelectTrigger aria-label="Kies klant"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="none">Geen klant</SelectItem>{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
      </Select>
    </div>
    {form.client_id && <ShootPick clientId={form.client_id} value={form.moment_id} onChange={(v) => setForm({ ...form, moment_id: v })} />}
    <div className="space-y-1.5">
      <Label>Voor wie?</Label>
      <div className="flex flex-wrap gap-2">
        {people.map((t) => <FilterChip key={t.id} active={form.assignee_id === t.id} type="button" onClick={() => setForm({ ...form, assignee_id: t.id })}><UserAvatar userId={t.id} size={22} />{t.id === me ? "Ik" : t.name}</FilterChip>)}
      </div>
    </div>
    <div className="space-y-1.5"><Label htmlFor="tk-notes">Notities</Label><Textarea id="tk-notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
  </>;
}

/** Draaidag-keuze voor een taak: koppelt bijv. een script aan een shoot zodat het productieboard het meeneemt. */
function ShootPick({ clientId, value, onChange }: { clientId: string; value: string; onChange: (v: string) => void }) {
  const { data: shoots = [] } = useQuery({ queryKey: ["task-shoots", clientId], queryFn: async () => {
    const { data, error } = await db.from("content_moments").select("id,title,date").eq("client_id", clientId).eq("type", "shoot").order("date", { ascending: false }).limit(50);
    if (error) throw error; return (data ?? []) as { id: string; title: string; date: string | null }[];
  } });
  if (!shoots.length) return null;
  const fmtD = (d: string) => new Date(d + "T00:00").toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
  return (
    <div className="space-y-1.5">
      <Label>Draaidag (optioneel)</Label>
      <Select value={value || "none"} onValueChange={(v) => onChange(v === "none" ? "" : v)}>
        <SelectTrigger aria-label="Kies draaidag"><SelectValue /></SelectTrigger>
        <SelectContent className="max-h-72">
          <SelectItem value="none">Geen draaidag</SelectItem>
          {shoots.map((s) => <SelectItem key={s.id} value={s.id}>{s.date ? `${fmtD(s.date)} · ` : ""}{s.title}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

export async function saveTask(form: TaskForm, me: string) {
  if (!form.title.trim()) throw new Error("Geef de taak een naam");
  // Saving runs server-side so the person on the task gets a mail.
  const { error } = await supabase.functions.invoke("assign-task", {
    body: {
      id: form.id ?? null,
      title: form.title.trim(),
      notes: form.notes.trim() || null,
      client_id: form.client_id || null,
      assignee_id: form.assignee_id || me,
      due_date: form.due_date || null,
      due_time: form.due_time || null,
      moment_id: form.moment_id || null,
    },
  });
  if (error) throw new Error(await errorMessage(error));
}

export function TaskDialog({ initial, onClose }: { initial: TaskForm | null; onClose: () => void }) {
  const me = ((UserAuth() as any)?.user?.id as string) ?? "";
  const qc = useQueryClient();
  const [form, setForm] = useState<TaskForm | null>(initial);
  const [saving, setSaving] = useState(false);
  useEffect(() => setForm(initial), [initial]);
  const done = () => { qc.invalidateQueries({ queryKey: ["tasks"] }); qc.invalidateQueries({ queryKey: ["agenda"] }); onClose(); };
  const save = async () => {
    if (!form) return; setSaving(true);
    try { await saveTask(form, me); toast.success("Taak opgeslagen"); done(); } catch (e: any) { toast.error(e.message ?? "Opslaan mislukt"); } finally { setSaving(false); }
  };
  const remove = async () => {
    const { error } = await db.from("tasks").delete().eq("id", form!.id);
    if (error) { toast.error(error.message); return; } done();
  };
  return (
    <Dialog open={!!form} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        {form && <>
          <DialogHeader><DialogTitle>{form.id ? "Taak bewerken" : "Nieuwe taak"}</DialogTitle></DialogHeader>
          <div className="space-y-4"><TaskFields form={form} setForm={setForm} /></div>
          <DialogFooter className="gap-2 sm:justify-between">
            {form.id ? <Button variant="ghost" onClick={remove}><Trash2 className="mr-1 h-4 w-4" />Verwijderen</Button> : <span />}
            <Button onClick={save} disabled={saving}>{saving ? "Opslaan..." : "Opslaan"}</Button>
          </DialogFooter>
        </>}
      </DialogContent>
    </Dialog>
  );
}
