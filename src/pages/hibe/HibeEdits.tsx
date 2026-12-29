import { safeUrl } from "@/lib/safeUrl";
import { Tag } from "@/components/ui/tag";
import { useEffect, useMemo, useState } from "react";
import { UserAvatar } from "@/components/UserAvatar";
import { Link, useSearchParams } from "@/lib/router-compat";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Plus, Upload, MessageSquareWarning, Film, Trash2, Link2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { UserAuth } from "@/context/AuthContext.jsx";
import { useClient } from "@/context/ClientContext";
import { PageHeader, PrimaryAction } from "@/components/PageHeader";
import { MediaNavSelect } from "@/components/videos/StepTabs";
import { useClientLogos, ClientMark } from "@/components/videos/parts";
import { validVideos } from "@/components/videos/UploadDialog";
import { startUpload, useUploads } from "@/lib/uploadStore";
import { Edit, EditStatus, EDIT_STATUSES, EDIT_STATUS_LABEL, EditFilters, filterEdits, parseTitles, progressLabel, statusAfterAssign, shootDays, shootDayOptions } from "@/lib/edits";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/lib/functions";
import { toast } from "sonner";

const db = supabase as any;
type Member = { id: string; name: string; avatar_url: string | null };
type Row = Edit & { video?: { status: string; trashed_at?: string | null } | null };

function useEdits() {
  return useQuery({
    queryKey: ["edits"],
    queryFn: async () => {
      const { data, error } = await db.from("edits").select("*, video:video_items(status,trashed_at)").order("created_at");
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });
}
function useTeam() {
  return useQuery({
    queryKey: ["hibe-team"],
    staleTime: 600_000,
    queryFn: async () => {
      const [{ data: roles }, { data: users }] = await Promise.all([
        supabase.from("user_roles").select("user_id").eq("role", "admin"),
        supabase.from("users").select("id,email,full_name,avatar_url"),
      ]);
      const ids = new Set((roles ?? []).map((r) => r.user_id));
      return (users ?? []).filter((u) => ids.has(u.id)).map((u) => ({ id: u.id, name: u.full_name || u.email.split("@")[0], avatar_url: u.avatar_url })) as Member[];
    },
  });
}

const KEY = "hibe.edits.filters";
const DEF: EditFilters = { client: "all", editor: "all", status: "all", mine: false, showDelivered: false };
function useFilters() {
  // Deliberately not remembered: filters start empty on every visit.
  const [f, setF] = useState<EditFilters>(DEF);
  useEffect(() => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }, []);
  return [f, (p: Partial<EditFilters>) => setF((o) => ({ ...o, ...p }))] as const;
}

function Avatar({ m, size = 24 }: { m?: Member | undefined; size?: number | undefined }) {
  if (!m) return <span className="shrink-0 rounded-full border border-dashed border-border" style={{ width: size, height: size }} />;
  return <UserAvatar userId={m.id} name={m.name} url={m.avatar_url} size={size} />;
}

const STATUS_CLS: Record<EditStatus, string> = {
  assign: "bg-tag-warning text-foreground", todo: "bg-tag-neutral text-foreground", editing: "bg-tag-neutral text-foreground", on_hold: "bg-tag-info text-foreground", delivered: "bg-tag-success text-foreground",
};
const fmtDeadline = (d: string) => new Date(d + "T00:00").toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
const overdue = (e: Edit) => !!e.deadline && e.status !== "delivered" && new Date(e.deadline + "T23:59") < new Date();

export default function HibeEdits() {
  const { clients } = useClient();
  const me = ((UserAuth() as any)?.user?.id as string) ?? null;
  const qc = useQueryClient();
  const logos = useClientLogos();
  const { data: edits = [], isLoading } = useEdits();
  const { data: team = [] } = useTeam();
  const [f, setF] = useFilters();
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [bulkEditor, setBulkEditor] = useState("none");
  const [bulkDeadline, setBulkDeadline] = useState("");
  const [bulkPlanned, setBulkPlanned] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [creating, setCreating] = useState(false);
  const [newFor, setNewFor] = useState("");
  const [newDay, setNewDay] = useState<{ date: string; momentId: string | null } | null>(null);
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (!params.has("nieuw") && !params.has("status") && !params.has("editor")) return;
    if (params.get("nieuw")) setCreating(true);
    const st = params.get("status"); if (st) setF({ status: st, client: "all", editor: "all", mine: false });
    if (params.get("editor") === "none") setF({ ...DEF, editor: "none" });
    setParams((previous) => { const next = new URLSearchParams(previous); next.delete("nieuw"); next.delete("status"); next.delete("editor"); return next; }, { replace: true });
  }, []);
  const [deliver, setDeliver] = useState<Row | null>(null);
  const [open, setOpen] = useState<Row | null>(null);
  useEffect(() => {
    const id = params.get("edit");
    if (!id || isLoading) return;
    const edit = edits.find((e) => e.id === id);
    if (edit) setOpen(edit);
    setParams((previous) => { const next = new URLSearchParams(previous); next.delete("edit"); return next; }, { replace: true });
  }, [params, edits, isLoading, setParams]);
  const member = (id: string | null) => team.find((t) => t.id === id);
  const clientName = (id: string) => clients.find((c) => c.id === id)?.name ?? "Klant";
  const refresh = () => qc.invalidateQueries({ queryKey: ["edits"] });

  const update = async (e: Row, p: Partial<Edit>) => {
    const next = "editor_id" in p ? { ...p, status: p.status ?? statusAfterAssign(e.status, p.editor_id ?? null) } : p;
    qc.setQueryData<Row[]>(["edits"], (l) => l?.map((x) => (x.id === e.id ? { ...x, ...next } : x)));
    const { error } = await db.from("edits").update(next).eq("id", e.id);
    if (error) toast.error(error.message);
    refresh();
  };

  // Choosing an editor runs server-side so that person gets a mail.
  const assignEditor = async (e: Row, editorId: string | null) => {
    const next = { editor_id: editorId, status: statusAfterAssign(e.status, editorId) };
    qc.setQueryData<Row[]>(["edits"], (l) => l?.map((x) => (x.id === e.id ? { ...x, ...next } : x)));
    const { error } = await supabase.functions.invoke("assign-edit-editor", { body: { edit_id: e.id, editor_id: editorId } });
    if (error) toast.error(await errorMessage(error));
    refresh();
  };

  const { data: closedDays = [] } = useQuery({
    queryKey: ["closed-shoot-days"],
    queryFn: async () => {
      const { data, error } = await db.from("closed_shoot_days").select("client_id,shoot_date");
      if (error) throw error;
      return (data ?? []) as { client_id: string; shoot_date: string }[];
    },
  });
  const everyone = f.editor === "all" && f.status === "all" && !f.mine;
  const daysOf = (g: { id: string; rows: Row[]; all: Row[] }) => shootDays(g.rows, g.all, { closedDates: new Set(closedDays.filter((c) => c.client_id === g.id).map((c) => c.shoot_date)), keepOpen: everyone });
  const setDayClosed = async (client: string, date: string, close: boolean) => {
    const q = close ? db.from("closed_shoot_days").upsert({ client_id: client, shoot_date: date }) : db.from("closed_shoot_days").delete().eq("client_id", client).eq("shoot_date", date);
    const { error } = await q;
    if (error) toast.error(error.message); else toast.success(close ? "Draaidag gesloten" : "Draaidag weer geopend");
    qc.invalidateQueries({ queryKey: ["closed-shoot-days"] });
  };

  const visible = filterEdits(edits, f, me) as Row[];
  const groups = useMemo(() => {
    // Without an editor/status filter every client is listed, so a client without edits can get its first one.
    const extra = everyone ? clients.filter((c) => f.client === "all" || c.id === f.client).map((c) => c.id) : [];
    const ids = [...new Set([...visible.map((e) => e.client_id), ...extra])];
    return ids.map((id) => ({ id, name: clientName(id), rows: visible.filter((e) => e.client_id === id), all: edits.filter((e) => e.client_id === id) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [visible, edits, clients, f.editor, f.status, f.mine, f.client]); // eslint-disable-line react-hooks/exhaustive-deps

  const applyBulk = async (kind: "editor" | "deadline" | "planned") => {
    setBulkBusy(true);
    let completed = 0;
    try {
      for (const e of visible.filter(e => selection.has(e.id))) {
        if (kind === "editor") {
          const { error, data } = await supabase.functions.invoke("assign-edit-editor", { body: { edit_id: e.id, editor_id: bulkEditor === "none" ? null : bulkEditor } });
          if (error || data?.error) throw new Error(data?.error ?? await errorMessage(error));
        } else {
          const patch = kind === "planned" ? { planned_date: bulkPlanned || null } : { deadline: bulkDeadline || null };
          const { error } = await db.from("edits").update(patch).eq("id", e.id);
          if (error) throw error;
        }
        completed++;
      }
      toast.success(`${completed} edits bijgewerkt`); setSelection(new Set());
    } catch { toast.error(`${completed} bijgewerkt; controleer de overige edits.`); }
    finally { setBulkBusy(false); refresh(); qc.invalidateQueries({ queryKey: ["agenda"] }); }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-8">
      <PageHeader title="Edits" action={<PrimaryAction icon={Plus} onClick={() => setCreating(true)}>Nieuwe edit</PrimaryAction>} />
      <MediaNavSelect />
      <div className="flex flex-wrap items-center gap-2 pb-1">
        <FSelect label="Klant" value={f.client} onChange={(v) => setF({ client: v })} options={[["all", "Alle klanten"], ...clients.map((c) => [c.id, c.name] as [string, string])]} />
        <FSelect label="Editor" value={f.editor} onChange={(v) => setF({ editor: v })} options={[["all", "Alle editors"], ["none", "Geen editor"], ...team.map((t) => [t.id, t.name] as [string, string])]} />
        <FSelect label="Status" value={f.status} onChange={(v) => setF({ status: v })} options={[["all", "Alle statussen"], ...EDIT_STATUSES.map((s) => [s, EDIT_STATUS_LABEL[s]] as [string, string])]} />
        <label className="flex items-center gap-2 text-sm"><Switch checked={f.mine} onCheckedChange={(v) => setF({ mine: v })} />Alleen mijn edits</label>
        <label className="flex items-center gap-2 text-sm"><Switch checked={f.showDelivered} onCheckedChange={(v) => setF({ showDelivered: v })} />Toon ingeleverd</label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => setSelection(new Set(visible.map(e => e.id)))} disabled={!visible.length}>Selecteer zichtbare edits</Button>
        <Button size="sm" variant="ghost" onClick={() => setClosed(Object.fromEntries(groups.flatMap(g => [[g.id, true], ...daysOf(g).map(d => [`${g.id}|${d.date ?? "none"}`, true])])))}>Alles inklappen</Button>
        <Button size="sm" variant="ghost" onClick={() => setClosed(Object.fromEntries(groups.flatMap(g => [[g.id, false], ...daysOf(g).map(d => [`${g.id}|${d.date ?? "none"}`, false])])))}>Alles uitklappen</Button>
      </div>
      {selection.size > 0 && <div className="flex flex-wrap items-center gap-2 border-y border-border py-3">
        <span className="text-sm font-medium">{visible.filter(e => selection.has(e.id)).length} geselecteerd</span>
        <FSelect label="Bulkeditor" value={bulkEditor} onChange={setBulkEditor} options={[["none", "Geen editor"], ...team.map(t => [t.id, t.name] as [string,string])]} />
        <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => applyBulk("editor")}>Toewijzen</Button>
        <Input aria-label="Bulkdeadline" type="date" value={bulkDeadline} onChange={e => setBulkDeadline(e.target.value)} className="w-44" />
        <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => applyBulk("deadline")}>Deadline toepassen</Button>
        <Input aria-label="Inplannen op" type="date" value={bulkPlanned} onChange={e => setBulkPlanned(e.target.value)} className="w-44" />
        <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => applyBulk("planned")}>Inplannen</Button>
        <Button size="sm" variant="ghost" disabled={bulkBusy} onClick={async () => {
          const ids = visible.filter(e => selection.has(e.id)).map(e => e.id);
          if (!ids.length || !confirm(`${ids.length} edit(s) verwijderen?`)) return;
          setBulkBusy(true);
          const { error } = await db.from("edits").delete().in("id", ids);
          setBulkBusy(false);
          if (error) toast.error("Verwijderen lukt niet"); else { toast.success(`${ids.length} edits verwijderd`); setSelection(new Set()); }
          refresh();
        }}><Trash2 className="mr-1 h-4 w-4" />Verwijderen</Button>
        <Button size="sm" variant="ghost" onClick={() => setSelection(new Set())}>Selectie wissen</Button>
      </div>}
      {isLoading ? <p className="text-sm text-muted-foreground">Laden…</p> : groups.length === 0 ? (
        <div className="rounded-lg border border-border bg-card flex flex-col items-start gap-3 p-6 text-sm text-muted-foreground">
          {edits.length ? "Geen edits voor deze filters." : "Nog geen edits. Plak een lijst titels om de montageplanning te starten."}
          <Button onClick={() => edits.length ? setF(DEF) : setCreating(true)}>{edits.length ? "Wis filters" : "Nieuwe edit"}</Button>
        </div>
      ) : groups.map((g) => (
        <section key={g.id} className="rounded-lg border border-border bg-card overflow-hidden p-0">
          <div className="flex items-center hover:bg-muted/50">
          <button onClick={() => setClosed((c) => ({ ...c, [g.id]: c[g.id] === false }))} aria-expanded={closed[g.id] === false} className="flex min-w-0 flex-1 items-center gap-3 py-4 pl-5 pr-3 text-left">
            <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", closed[g.id] !== false && "-rotate-90")} />
            <ClientMark id={g.id} name={g.name} url={logos[g.id]} size={28} />
            <span className="min-w-0 flex-1 truncate font-semibold">{g.name}</span>
            <span className="shrink-0 text-xs tabular text-muted-foreground">{g.all.length ? progressLabel(g.all) : "Nog geen edits"}</span>
          </button>
          <Button size="sm" variant="outline" className="mr-4 shrink-0" aria-label={`Edit toevoegen voor ${g.name}`} onClick={() => { setNewFor(g.id); setCreating(true); }}><Plus className="h-3.5 w-3.5 sm:mr-1" /><span className="hidden sm:inline">Edit</span></Button>
          </div>
          {closed[g.id] === false && (
            <div className="border-t border-border">
              {!daysOf(g).length && <p className="px-5 py-4 text-sm text-muted-foreground">{g.all.length ? "Alle edits van deze klant zijn ingeleverd." : "Nog geen edits voor deze klant."}</p>}
              {daysOf(g).map((d) => { const k = `${g.id}|${d.date ?? "none"}`; const isOpen = closed[k] === false; return (
                <div key={k} className="border-b border-border last:border-b-0">
                  <div className="flex items-center bg-muted/40 hover:bg-muted/70">
                  <button onClick={() => setClosed((c) => ({ ...c, [k]: c[k] === false }))} aria-expanded={isOpen} className="flex min-w-0 flex-1 items-center gap-2 py-2.5 pl-5 pr-2 text-left text-sm">
                    <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 transition-transform", !isOpen && "-rotate-90")} />
                    <span className="min-w-0 flex-1 truncate font-medium">{d.date ? `Draaidag ${fmtDeadline(d.date)}` : "Zonder draaidag"}</span>
                    {d.closed ? <Tag className="shrink-0 rounded-tag bg-tag-neutral px-2 py-0.5 text-xs text-foreground">Gesloten</Tag> : d.ready && <Tag className="shrink-0 rounded-tag bg-tag-success px-2 py-0.5 text-xs text-foreground">Alles ingeleverd</Tag>}
                    <span className="shrink-0 text-xs tabular text-muted-foreground">{d.delivered} van {d.total} ingeleverd</span>
                  </button>
                  {d.date && d.closed && <Button size="sm" variant="ghost" className="h-7 shrink-0 px-2" aria-label={`Draaidag ${fmtDeadline(d.date)} van ${g.name} heropenen`} onClick={() => setDayClosed(g.id, d.date!, false)}>Heropenen</Button>}
                  {d.date && d.ready && !d.closed && <Button size="sm" variant="outline" className="h-7 shrink-0 px-2" aria-label={`Draaidag ${fmtDeadline(d.date)} van ${g.name} sluiten`} onClick={() => setDayClosed(g.id, d.date!, true)}>Sluiten</Button>}
                  {d.date && <Button size="sm" variant="ghost" className="ml-1 mr-4 h-7 shrink-0 px-2" aria-label={`Edit toevoegen aan draaidag ${fmtDeadline(d.date)} van ${g.name}`} onClick={() => { setNewFor(g.id); setNewDay({ date: d.date!, momentId: d.momentId }); setCreating(true); }}><Plus className="h-3.5 w-3.5 sm:mr-1" /><span className="hidden sm:inline">Edit</span></Button>}
                  </div>
                  {isOpen && !d.rows.length && <p className="border-t border-border px-5 py-3 text-sm text-muted-foreground">Alle edits van deze draaidag zijn ingeleverd. Zet "Toon ingeleverd" aan om ze te zien, voeg nog een edit toe of sluit de draaidag.</p>}
                  {isOpen && d.rows.length > 0 && <ul className="divide-y divide-border border-t border-border">
                  {d.rows.map((e) => (
                <li key={e.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-3 lg:grid-cols-[minmax(0,1fr)_190px_160px_90px_130px]">
                  <div className="col-span-2 flex min-w-0 items-center gap-2 lg:col-span-1">
                    <Checkbox aria-label={`Selecteer edit ${e.title}`} checked={selection.has(e.id)} onCheckedChange={checked => setSelection(previous => { const next = new Set(previous); if (checked) next.add(e.id); else next.delete(e.id); return next; })} />
                    <button onClick={() => setOpen(e)} className="min-w-0 truncate text-left text-sm font-medium hover:underline">{e.title}</button>
                    {e.video?.status === "feedback" && !e.video.trashed_at && e.video_item_id && (
                      <Link to={`/hibe/videos/${e.video_item_id}`} className="ui-tag ui-tag-warning shrink-0"><MessageSquareWarning className="h-3 w-3" />Feedback</Link>
                    )}
                    {e.video_item_id && (e.video?.status !== "feedback" || e.video.trashed_at) && <Link to={`/hibe/videos/${e.video_item_id}`} aria-label="Open video" className="shrink-0 text-muted-foreground hover:text-foreground"><Film className="h-3.5 w-3.5" /></Link>}
                    {safeUrl(e.drive_link) && <a href={safeUrl(e.drive_link)!} target="_blank" rel="noopener noreferrer" aria-label="Google Drive-link" className="shrink-0 text-muted-foreground hover:text-foreground"><Link2 className="h-3.5 w-3.5" /></a>}
                    {e.planned_date && <Tag className="shrink-0 rounded-tag bg-foreground/10 px-2 py-0.5 text-xs">Montage {fmtDeadline(e.planned_date)}</Tag>}
                    {e.shoot_date && <Tag className="shrink-0 rounded-tag bg-muted px-2 py-0.5 text-xs text-muted-foreground">Draaidag {fmtDeadline(e.shoot_date)}</Tag>}
                  </div>
                  <Select value={e.editor_id ?? "none"} onValueChange={(v) => assignEditor(e, v === "none" ? null : v)}>
                    <SelectTrigger aria-label={`Editor voor ${e.title}`} className="h-8 border-transparent px-2 hover:border-border"><div className="flex min-w-0 items-center gap-2"><Avatar m={member(e.editor_id)} size={22} /><div className="truncate text-sm">{member(e.editor_id)?.name ?? "Geen editor"}</div></div></SelectTrigger>
                    <SelectContent><SelectItem value="none">Geen editor</SelectItem>{team.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                  </Select>
                  <Select value={e.status} onValueChange={(v) => update(e, { status: v as EditStatus })}>
                    <SelectTrigger aria-label={`Status voor ${e.title}`} className="h-8 w-fit border-transparent px-1 hover:border-border"><Tag className={cn("rounded-tag px-2.5 py-0.5 text-xs font-medium", STATUS_CLS[e.status])}>{EDIT_STATUS_LABEL[e.status]}</Tag></SelectTrigger>
                    <SelectContent>{EDIT_STATUSES.map((s) => <SelectItem key={s} value={s}>{EDIT_STATUS_LABEL[s]}</SelectItem>)}</SelectContent>
                  </Select>
                  <span className={cn("text-sm tabular", overdue(e) ? "font-medium text-destructive" : "text-muted-foreground")}>{e.deadline ? fmtDeadline(e.deadline) : "—"}</span>
                  {e.status === "delivered" ? <span className="text-right text-xs text-muted-foreground">Ingeleverd</span> :
                    <Button size="sm" variant="outline" onClick={() => setDeliver(e)} className="justify-self-end"><Upload className="mr-1 h-3.5 w-3.5" />Inleveren</Button>}
                </li>
                  ))}
                  </ul>}
                </div>
              ); })}
            </div>
          )}
        </section>
      ))}

      <NewEdits open={creating} onOpenChange={(o) => { setCreating(o); if (!o) { setNewFor(""); setNewDay(null); } }} defaultClient={newFor || (f.client !== "all" ? f.client : "")} defaultDay={newDay} edits={edits}
        onDone={async (client, date) => { if (date) { await db.from("closed_shoot_days").delete().eq("client_id", client).eq("shoot_date", date); qc.invalidateQueries({ queryKey: ["closed-shoot-days"] }); } setClosed((c) => ({ ...c, [client]: false, [`${client}|${date ?? "none"}`]: false })); refresh(); }} />
      {deliver && <DeliverDialog edit={deliver} uploader={deliver.editor_id ?? me ?? undefined} onClose={() => setDeliver(null)} onDone={refresh} />}
      {open && <EditDialog edit={open} onClose={() => setOpen(null)} onSave={async (p) => { await update(open, p); setOpen(null); }} onDelete={async () => { await db.from("edits").delete().eq("id", open.id); setOpen(null); refresh(); }} />}
    </div>
  );
}

function FSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="h-9 w-auto min-w-[140px]"><SelectValue /></SelectTrigger>
      <SelectContent>{options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
    </Select>
  );
}

function NewEdits({ open, onOpenChange, defaultClient, defaultDay, edits, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; defaultClient: string; defaultDay?: { date: string; momentId: string | null } | null; edits: Row[]; onDone: (client: string, date: string | null) => void }) {
  const { clients } = useClient();
  const [client, setClient] = useState(defaultClient);
  const [text, setText] = useState("");
  const [drive, setDrive] = useState("");
  // "none", "custom", "m:<moment id>" or "d:<date>".
  const [day, setDay] = useState("none");
  const [custom, setCustom] = useState("");
  const { data: shoots = [] } = useQuery({ queryKey: ["edit-shoots", client], enabled: open && !!client, queryFn: async () => {
    const { data, error } = await db.from("content_moments").select("id,title,date").eq("client_id", client).eq("type", "shoot").order("date", { ascending: false }).limit(50);
    if (error) throw error; return (data ?? []) as { id: string; title: string; date: string | null }[];
  } });
  const options = useMemo(() => shootDayOptions(shoots, edits.filter((e) => e.client_id === client)), [shoots, edits, client]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setClient(defaultClient); setText(""); setDrive(""); setCustom(""); setDay(defaultDay ? (defaultDay.momentId ? `m:${defaultDay.momentId}` : `d:${defaultDay.date}`) : "none"); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // A date that also has an agenda moment resolves to that moment.
  const chosen = options.find((o) => o.value === day) ?? (day.startsWith("d:") ? options.find((o) => o.date === day.slice(2)) : undefined);
  const shoot = day === "custom" ? custom : chosen?.date ?? (day.startsWith("d:") ? day.slice(2) : "");
  const titles = parseTitles(text);
  const save = async () => {
    setBusy(true);
    const { error } = await db.from("edits").insert(titles.map((title) => ({ client_id: client, title, status: "assign", drive_link: drive.trim() || null, shoot_date: shoot || null, moment_id: day === "custom" ? null : chosen?.momentId ?? null })));
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`${titles.length} edit${titles.length === 1 ? "" : "s"} toegevoegd`);
    onDone(client, shoot || null); onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
        <DialogHeader><DialogTitle>Nieuwe edit</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Klant</Label>
            <Select value={client} onValueChange={(v) => { setClient(v); setDay("none"); setCustom(""); }}><SelectTrigger aria-label="Klant"><SelectValue placeholder="Kies een klant" /></SelectTrigger>
              <SelectContent className="max-h-72">{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1.5"><Label htmlFor="titles">Titels, één per regel</Label>
            <Textarea id="titles" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Reel lancering\nBehind the scenes\nInterview deel 1"} /></div>
          <div className="space-y-1.5"><Label htmlFor="drive">Google Drive-link (materiaal voor de editor)</Label>
            <Input id="drive" type="url" value={drive} onChange={(e) => setDrive(e.target.value)} placeholder="https://drive.google.com/…" /></div>
          <div className="space-y-1.5"><Label>Draaidag</Label>
            <Select value={chosen?.value ?? day} onValueChange={setDay} disabled={!client}>
              <SelectTrigger aria-label="Draaidag"><SelectValue placeholder={client ? "Kies een draaidag" : "Kies eerst een klant"} /></SelectTrigger>
              <SelectContent className="max-h-72">
                <SelectItem value="none">Geen draaidag</SelectItem>
                {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.date ? `${fmtDeadline(o.date)} · ` : ""}{o.title}</SelectItem>)}
                <SelectItem value="custom">Andere datum…</SelectItem>
              </SelectContent></Select>
            {day === "custom" && <Input aria-label="Datum van de draaidag" type="date" value={custom} onChange={(e) => setCustom(e.target.value)} />}
            <p className="text-xs text-muted-foreground">Ook eerdere draaidagen kun je kiezen. Een gesloten draaidag gaat weer open zodra je er een edit bij zet.</p></div>
        </div>
        <DialogFooter><Button disabled={!client || !titles.length || busy || (day === "custom" && !custom)} onClick={save}>{titles.length > 1 ? `${titles.length} edits toevoegen` : "Edit toevoegen"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeliverDialog({ edit, uploader, onClose, onDone }: { edit: Row; uploader?: string; onClose: () => void; onDone: () => void }) {
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const job = useUploads().find((j) => j.id === jobId);
  const pick = (fl: FileList | null) => { if (fl) { const v = validVideos(fl); if (v[0]) setFile(v[0]); } };
  const go = () => {
    if (!file) return;
    setJobId(startUpload({ file, clientId: edit.client_id, title: edit.title, uploaderId: uploader, onDone: async (t) => {
      const { error } = await db.from("edits").update({ status: "delivered", video_item_id: t.item_id, ...(edit.editor_id || !uploader ? {} : { editor_id: uploader }) }).eq("id", edit.id);
      if (error) toast.error(error.message); else toast.success(`${edit.title} is ingeleverd en staat in Interne controle`);
      qc.invalidateQueries({ queryKey: ["video-items"] }); onDone(); onClose();
    } }));
  };
  const busy = job?.state === "uploading";
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Inleveren: {edit.title}</DialogTitle></DialogHeader>
        {job ? (
          <div className="space-y-2">
            <p className="truncate text-sm">{file?.name}</p>
            <Progress value={Math.round(job.progress * 100)} aria-label="Uploadvoortgang" />
            <p className="text-xs tabular text-muted-foreground">{job.state === "error" ? `Mislukt: ${job.error}` : job.state === "done" ? "Klaar" : `${Math.round(job.progress * 100)}% — je kunt dit venster sluiten, de upload loopt door.`}</p>
          </div>
        ) : (
          <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files); }}
            className={cn("flex h-36 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border px-4 text-center text-sm text-muted-foreground hover:bg-muted", over && "border-foreground bg-muted")}>
            <Upload className="h-5 w-5" />
            {file ? <span className="font-medium text-foreground">{file.name}</span> : "Sleep het videobestand hierheen of klik om te kiezen"}
            <input type="file" accept="video/*" className="hidden" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
          </label>
        )}
        <DialogFooter>
          {job?.state === "error" ? <Button onClick={() => setJobId(null)}>Opnieuw proberen</Button> :
            <Button disabled={!file || !!job} onClick={go}>{busy ? "Bezig met uploaden…" : "Uploaden en inleveren"}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditDialog({ edit, onClose, onSave, onDelete }: { edit: Row; onClose: () => void; onSave: (p: Partial<Edit>) => void; onDelete: () => void }) {
  const [title, setTitle] = useState(edit.title);
  const [deadline, setDeadline] = useState(edit.deadline ?? "");
  const [drive, setDrive] = useState(edit.drive_link ?? "");
  const [shoot, setShoot] = useState(edit.shoot_date ?? "");
  const [notes, setNotes] = useState(edit.notes ?? "");
  const [planned, setPlanned] = useState(edit.planned_date ?? "");
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Edit bewerken</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="et">Titel</Label><Input id="et" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="eplan">Montagedag (staat in de agenda)</Label><Input id="eplan" type="date" value={planned} onChange={(e) => setPlanned(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="ed">Deadline</Label><Input id="ed" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="edrive">Google Drive-link (materiaal voor de editor)</Label><Input id="edrive" type="url" value={drive} onChange={(e) => setDrive(e.target.value)} placeholder="https://drive.google.com/…" /></div>
          <div className="space-y-1.5"><Label htmlFor="eshoot">Draaidag</Label><Input id="eshoot" type="date" value={shoot} onChange={(e) => setShoot(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="en">Notities</Label><Textarea id="en" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="ghost" onClick={onDelete}><Trash2 className="mr-1 h-4 w-4" />Verwijderen</Button>
          <Button disabled={!title.trim()} onClick={() => onSave({ title: title.trim(), deadline: deadline || null, notes: notes.trim() || null, drive_link: drive.trim() || null, shoot_date: shoot || null, planned_date: planned || null })}>Opslaan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
