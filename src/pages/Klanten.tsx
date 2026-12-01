import { PageHeader, PrimaryAction } from "@/components/PageHeader";
import { Fragment, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MetricoolService } from "@/integrations/Metricool.service";
import { useSearchParams } from "react-router-dom";
import { useClient, ClientRow } from "@/context/ClientContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { clientGroupName } from "@/lib/workflow";
import { Archive, ArchiveRestore, Search, Link2 } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Building2, UserPlus } from "lucide-react";
import { InviteLinkDialog } from "@/components/InviteLinkDialog";
import { useMyTeamRole } from "@/hooks/useTeamRole";
import { toast } from "sonner";

interface Brand { id: number | string; label: string }
interface SyncRun { client_id: string; started_at: string; finished_at: string | null; status: string; days_count: number | null; videos_count: number | null; error: string | null }

export default function Klanten() {
  const { allClients, refreshClients } = useClient();
  const [query, setQuery] = useState("");
  const [state, setState] = useState("active");
  const [sort, setSort] = useState("az");
  const clients = useMemo(() => allClients.filter(c => (state === "all" || (state === "active" ? !c.archived_at : !!c.archived_at)) && c.name.toLowerCase().includes(query.toLowerCase())).sort((a,b) => {
    const grouped = clientGroupName(a.name).localeCompare(clientGroupName(b.name), "nl");
    return (sort === "za" ? -1 : 1) * (grouped || a.name.localeCompare(b.name, "nl"));
  }), [allClients, state, query, sort]);
  const toggleArchive = async (c: ClientRow) => {
    const archived_at = c.archived_at ? null : new Date().toISOString();
    const { error } = await supabase.from("clients").update({ archived_at } as any).eq("id", c.id);
    if (error) return toast.error("Opslaan mislukt: " + error.message);
    toast.success(archived_at ? `${c.name} gearchiveerd` : `${c.name} teruggezet`);
    await refreshClients();
  };
  const [brands, setBrands] = useState<Brand[]>([]);
  const [runs, setRuns] = useState<Record<string, SyncRun>>({});
  const [logos, setLogos] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Partial<ClientRow> | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkFor, setLinkFor] = useState<string | null>(null);
  const { role: myRole } = useMyTeamRole();
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const id = params.get("bewerken");
    const c = allClients.find(c => c.id === id);
    if (!c) return;
    setEditing({ ...c, video_only: false }); setLogoFile(null);
    setParams(previous => { const next = new URLSearchParams(previous); next.delete("bewerken"); return next; }, { replace: true });
  }, [params, allClients, setParams]);

  const loadRuns = async () => {
    const { data } = await supabase.from("sync_runs").select("client_id,started_at,finished_at,status,days_count,videos_count,error").order("started_at", { ascending: false }).limit(500);
    const map: Record<string, SyncRun> = {};
    for (const r of (data ?? []) as SyncRun[]) if (!map[r.client_id]) map[r.client_id] = r;
    setRuns(map);
  };

  useEffect(() => {
    MetricoolService.getFromMetricool("getBrands").then((b) => setBrands(Array.isArray(b) ? b : [])).catch(() => toast.error("Metricool-merken konden niet geladen worden"));
    loadRuns();
  }, []);

  useEffect(() => {
    const paths = clients.filter((c) => c.logo_url).map((c) => c.logo_url!) ;
    if (!paths.length) return;
    supabase.storage.from("client-logos").createSignedUrls(paths, 3600).then(({ data }) => {
      const m: Record<string, string> = {};
      data?.forEach((d) => { if (d.path && d.signedUrl) m[d.path] = d.signedUrl; });
      setLogos(m);
    });
  }, [clients]);

  const save = async () => {
    if (!editing) return;
    const name = (editing.name ?? "").trim();
    const blog = editing.metricool_blog_id ?? null;
    if (!name) return toast.error("Vul een naam in");
    const videoOnly = !!editing.video_only;
    if (!blog && !videoOnly) return toast.error("Kies een Metricool-merk");
    const dup = blog ? allClients.find((c) => c.metricool_blog_id === blog && c.id !== editing.id) : undefined;
    if (dup) return toast.error(`Dit Metricool-merk hoort al bij "${dup.name}"`);
    setBusy(true);
    try {
      const payload = { name, monthly_video_target: (editing as any).monthly_video_target === "" || (editing as any).monthly_video_target == null ? null : Math.max(0, Number((editing as any).monthly_video_target)), video_only: videoOnly, metricool_blog_id: blog, tiktok_handle: (editing.tiktok_handle ?? "").replace(/^@/, "").trim() || null, capcut_style: ((editing as any).capcut_style ?? "").trim() || null } as any;
      let id = editing.id;
      if (id) {
        const { error } = await supabase.from("clients").update(payload).eq("id", id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("clients").insert(payload).select("id").single();
        if (error) throw error;
        id = data.id;
      }
      if (logoFile && id) {
        const path = `${id}/${Date.now()}-${logoFile.name.replace(/[^a-zA-Z0-9.]/g, "_")}`;
        const { error: upErr } = await supabase.storage.from("client-logos").upload(path, logoFile, { upsert: true });
        if (upErr) throw upErr;
        await supabase.from("clients").update({ logo_url: path }).eq("id", id);
      }
      const brandChanged = !!editing.id && allClients.find((c) => c.id === editing.id)?.metricool_blog_id !== blog;
      if (brandChanged && id && blog) {
        // Old numbers were removed by the database; fetch history for the new brand.
        supabase.functions.invoke("metricool-sync", { body: { mode: "backfill", clientId: id } }).then(() => setTimeout(loadRuns, 3000));
        toast.success("Merk gewijzigd — oude cijfers verwijderd, historie wordt opnieuw opgehaald");
      } else if (!editing.id && id && blog) {
        // New client: start history sync from 2025-06-01 automatically.
        supabase.functions.invoke("metricool-sync", { body: { mode: "backfill", clientId: id } })
          .then(() => setTimeout(loadRuns, 3000));
        toast.success("Klant toegevoegd — historie wordt opgehaald");
      } else toast.success("Klant opgeslagen");
      setEditing(null); setLogoFile(null);
      await refreshClients();
    } catch (e: any) {
      toast.error(String(e?.message ?? e).includes("duplicate") ? "Dit Metricool-merk is al gekoppeld aan een klant" : "Opslaan mislukt: " + (e?.message ?? e));
    } finally { setBusy(false); }
  };

  const brandLabel = (id: string | null) => brands.find((b) => String(b.id) === id)?.label ?? id ?? "–";

  return (
    <div className="p-6 space-y-6 max-w-6xl">
      <PageHeader title="Klanten beheren" action={<PrimaryAction icon={Plus} onClick={() => { setEditing({}); setLogoFile(null); }}>Klant toevoegen</PrimaryAction>} />
      <div className="flex flex-wrap items-center gap-2">
        <Input aria-label="Zoek klant" placeholder="Zoek klant…" value={query} onChange={e => setQuery(e.target.value)} className="w-56" />
        <Select value={state} onValueChange={setState}><SelectTrigger aria-label="Klantstatus" className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Actief</SelectItem><SelectItem value="inactive">Inactief</SelectItem><SelectItem value="all">Alle klanten</SelectItem></SelectContent></Select>
        <Select value={sort} onValueChange={setSort}><SelectTrigger aria-label="Sorteer klanten" className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="az">Naam A–Z</SelectItem><SelectItem value="za">Naam Z–A</SelectItem></SelectContent></Select>
      </div>
      <Card><CardContent className="p-0">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Klant</TableHead><TableHead>Metricool-merk</TableHead><TableHead>TikTok</TableHead><TableHead>Laatste sync</TableHead><TableHead className="w-32" />
          </TableRow></TableHeader>
          <TableBody>
            {clients.length === 0 && <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">Voeg een klant toe om zijn Metricool-cijfers te synchroniseren. <Button size="sm" className="ml-2" onClick={() => { setEditing({}); setLogoFile(null); }}><Plus className="h-4 w-4" />Klant toevoegen</Button></TableCell></TableRow>}
            {clients.map((c, index) => {
              const r = runs[c.id];
              const group = clientGroupName(c.name);
              const grouped = allClients.filter(x => clientGroupName(x.name) === group).length > 1;
              return (<Fragment key={c.id}>
                {grouped && (index === 0 || clientGroupName(clients[index - 1].name) !== group) && <TableRow key={`group-${group}`}><TableCell colSpan={5} className="bg-muted text-sm font-semibold">{group} <span className="text-xs font-normal text-muted-foreground">· kanalen</span></TableCell></TableRow>}
                <TableRow key={c.id} className={c.archived_at ? "opacity-60" : undefined}>
                  <TableCell><div className="flex items-center gap-3">
                    {c.logo_url && logos[c.logo_url] ? <img src={logos[c.logo_url]} alt="" className="h-8 w-8 rounded object-cover" /> : <div className="h-8 w-8 rounded bg-muted" />}
                    <span className="font-medium">{c.name}</span>
                    {c.video_only && <Badge variant="outline">Alleen video's</Badge>}
                    {c.archived_at && <Badge variant="secondary">Gearchiveerd</Badge>}
                    {c.metricool_brand_label && <span className={c.metricool_brand_label.toLowerCase().includes(c.name.toLowerCase().slice(0, 4)) ? "text-xs text-muted-foreground" : "rounded-md border border-warning/50 bg-warning/10 px-1.5 text-xs"}>Metricool: {c.metricool_brand_label}</span>}</div></TableCell>
                  <TableCell>{c.metricool_blog_id ? <>{brandLabel(c.metricool_blog_id)} <span className="text-xs text-muted-foreground">({c.metricool_blog_id})</span></> : <Button size="sm" variant="outline" onClick={() => { setEditing({ ...c, video_only: false }); setLogoFile(null); }}><Link2 className="h-4 w-4" />Koppel kanaal</Button>}</TableCell>
                  <TableCell>{c.tiktok_handle ? `@${c.tiktok_handle}` : "–"}</TableCell>
                  <TableCell>
                    {!r ? <span className="text-muted-foreground text-sm">Nog niet gesynchroniseerd</span> : (
                      <div className="text-sm space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge variant={r.status === "fout" ? "destructive" : r.status === "ok" ? "secondary" : "outline"}>{r.status === "running" ? "bezig" : r.status}</Badge>
                          {new Date(r.finished_at ?? r.started_at).toLocaleString("nl-NL")}
                        </div>
                        {r.status === "ok" && <div className="text-xs text-muted-foreground">{r.days_count} dagen · {r.videos_count} video's</div>}
                        {r.error && <div className="text-xs text-destructive max-w-xs break-words">{r.error}</div>}
                      </div>
                    )}
                  </TableCell>
                  <TableCell><div className="flex justify-end">
                    {myRole === "beheerder" && !c.archived_at && <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" aria-label={`Uitnodigingslink voor ${c.name}`} onClick={() => setLinkFor(c.id)}><UserPlus className="h-4 w-4" /></Button></TooltipTrigger><TooltipContent>Uitnodigingslink</TooltipContent></Tooltip>}
                    <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" aria-label={c.archived_at ? "Terugzetten" : "Archiveren"} onClick={() => toggleArchive(c)}>{c.archived_at ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}</Button></TooltipTrigger><TooltipContent>{c.archived_at ? "Terugzetten" : "Archiveren"}</TooltipContent></Tooltip>
                    <Button variant="ghost" size="icon" aria-label="Bewerken" onClick={() => { setEditing(c); setLogoFile(null); }}><Pencil className="h-4 w-4" /></Button></div></TableCell>
                </TableRow></Fragment>
              );
            })}
          </TableBody>
        </Table>
      </CardContent></Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing?.id ? "Klant bewerken" : "Klant toevoegen"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label htmlFor="cname">Naam</Label><Input id="cname" value={editing?.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} maxLength={200} /></div>
            <label className="flex items-start gap-3 rounded-lg border border-border p-3">
              <Switch checked={!!editing?.video_only} onCheckedChange={(v) => setEditing({ ...editing, video_only: v })} />
              <span className="text-sm"><span className="font-medium">Alleen video's</span><span className="block text-muted-foreground">We posten niet voor deze klant: alleen video's bekijken, goedkeuren en downloaden, zonder cijfers.</span></span>
            </label>
            <div className="space-y-2"><Label>Metricool-merk{editing?.video_only ? " (optioneel)" : ""}</Label>
              <Select value={editing?.metricool_blog_id ?? ""} onValueChange={(v) => setEditing({ ...editing, metricool_blog_id: v })}>
                <SelectTrigger><SelectValue placeholder={brands.length ? "Kies een merk" : "Merken laden…"} /></SelectTrigger>
                <SelectContent>{brands.map((b) => {
                  const taken = allClients.find((c) => c.metricool_blog_id === String(b.id) && c.id !== editing?.id);
                  return <SelectItem key={b.id} value={String(b.id)} disabled={!!taken}>{b.label}{taken ? ` (al gekoppeld)` : ""}</SelectItem>;
                })}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label htmlFor="sla">SLA · video’s per maand</Label><Input id="sla" type="number" min="0" step="1" value={(editing as any)?.monthly_video_target ?? ""} onChange={e => setEditing({ ...editing, monthly_video_target: e.target.value } as any)} /></div>
            <div className="space-y-2"><Label htmlFor="tt">TikTok-handle</Label><Input id="tt" placeholder="bijv. dehollandsetulp" value={editing?.tiktok_handle ?? ""} onChange={(e) => setEditing({ ...editing, tiktok_handle: e.target.value })} maxLength={100} /></div>
            <div className="space-y-2"><Label htmlFor="capcut">CapCut-stijl</Label><textarea id="capcut" rows={4} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" placeholder={"Lettertype: Poppins\nGrootte: 8px\nKleur: #FFFFFF\nStroke: zwart, 40px"} value={(editing as any)?.capcut_style ?? ""} onChange={(e) => setEditing({ ...editing, capcut_style: e.target.value } as any)} maxLength={3000} /></div>
            <div className="space-y-2"><Label htmlFor="logo">Logo</Label><Input id="logo" type="file" accept="image/*" onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)} /></div>
          </div>
          <DialogFooter><Button onClick={save} disabled={busy}>Opslaan</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <InviteLinkDialog open={!!linkFor} onOpenChange={(o) => !o && setLinkFor(null)} defaultClient={linkFor ?? undefined} />
    </div>
  );
}
