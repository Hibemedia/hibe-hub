import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "@/lib/router-compat";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { Edit, upcomingForCapcut } from "@/lib/edits";
import { Upload, MessageSquare, MoreHorizontal, Search, Send, Trash2, RotateCcw, Download, Loader2, Check } from "lucide-react";
import { PageHeader, PrimaryAction } from "@/components/PageHeader";
import { useMedia, useMediaFilters, useUploader } from "@/components/videos/useMedia";
import { VideoThumb } from "@/components/videos/parts";
import { FeedbackEditor } from "@/components/videos/FeedbackEditor";
import { CapcutEditor } from "@/components/videos/CapcutEditor";
import { CapcutStylePanel } from "@/components/videos/CapcutStylePanel";
import { useSendToClient, copyText, portalLink } from "@/components/videos/SendDialog";
import { UploadProgress } from "@/components/UploadProgress";
import { EmptyState } from "@/components/StatsOverview";
import { BoardItem, setVideoStatus, renameVideo, trashVideo } from "@/hooks/useVideos";
import { invokeVideo, forgetResume } from "@/lib/r2Upload";
import { startUpload } from "@/lib/uploadStore";
import { STEPS, STEP_SLUG, STEP_HINT, STEP_ACTION, VIDEO_STATUS_LABEL, VideoStatus, statusFromSlug, ageTone, fmtSize, fmtStamp, missingFeedbackEditors, capcutEditorOf, feedbackEditorFor, videoKind, kindFromParam, VIDEO_KIND_LABEL, hibeNext, clientApprovalBatch } from "@/lib/videos";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tag } from "@/components/ui/tag";
import { WORKFLOW, WAIT_CLS, waitDays, waitTone, trashDaysLeft, sortNewestFirst, sortArchived, archivedAt } from "@/lib/workflow";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { StepTabs, MediaNavSelect } from "@/components/videos/StepTabs";
import { toast } from "sonner";
import { deliverFile, prepareVideoZip, selectedZipVideos } from "@/lib/videoZip";

const ALL: VideoStatus[] = [...STEPS, "archived"];
const toneCls = { ok: "text-muted-foreground", warn: "text-warning font-medium", late: "text-destructive font-medium" };
const typeOf = (m: string | null, n: string | null) => (m?.split("/")[1] ?? n?.split(".").pop() ?? "").toUpperCase();

export async function downloadVideo(versionId: string | null, name: string) {
  if (!versionId) { toast.error("Nog geen versie beschikbaar"); return; }
  try { const { url } = await invokeVideo<{ url: string }>({ action: "play_url", version_id: versionId }); const a = document.createElement("a"); a.href = url; a.download = name; a.target = "_blank"; a.click(); }
  catch (e: any) { toast.error(e.message); }
}

export default function MediaStep() {
  const { step } = useParams();
  const trashView = step === "prullenbak";
  const status = statusFromSlug(step);
  const nav = useNavigate();
  const [params] = useSearchParams();
  /** Feedback is split by round, so editors and the CapCut person each see only their own. */
  const kind = status === "feedback" || status === "internal_review" ? kindFromParam(params.get("soort")) : null;
  const qc = useQueryClient();
  const m = useMedia(status === "archived" || trashView);
  const [f, setF] = useMediaFilters(step ?? "");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [approvingBatch, setApprovingBatch] = useState(false);
  const [preparedZip, setPreparedZip] = useState<{ blob: Blob; name: string } | null>(null);
  const [zipProgress, setZipProgress] = useState<string | null>(null);
  const [savingEditors, setSavingEditors] = useState<Set<string>>(new Set());
  useEffect(() => { setSel(new Set()); }, [step, kind]);
  useEffect(() => { setPreparedZip(null); }, [sel]);
  const editorSaving = (id: string, saving: boolean) => setSavingEditors((previous) => {
    const next = new Set(previous);
    if (saving) next.add(id); else next.delete(id);
    return next;
  });
  const up = useUploader(f.client !== "all" ? f.client : undefined, status && status !== "approved_internal" ? status : undefined, status && status !== "approved_internal" ? VIDEO_STATUS_LABEL[status] : undefined);
  const sender = useSendToClient();
  const verInput = useRef<HTMLInputElement>(null);
  const [clearing, setClearing] = useState(false);
  const [verFor, setVerFor] = useState<BoardItem | null>(null);
  const [styleFor, setStyleFor] = useState<BoardItem | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["video-items"] });
  const capcutBy = (i: BoardItem) => capcutEditorOf(i);

  const { data: edits = [] } = useQuery({
    queryKey: ["edits", "capcut-upcoming"], enabled: status === "approved_internal",
    queryFn: async () => { const { data, error } = await (supabase as any).from("edits").select("id,client_id,title,editor_id,status,deadline,notes,video_item_id,shoot_date,created_at").order("created_at", { ascending: false }); if (error) throw error; return (data ?? []) as Edit[]; },
  });
  const stepItems = m.live.filter((i) => i.status === status && (!kind || videoKind(i) === kind));
  // The other tab of a split step: an empty tab points to it, so nothing waits unseen.
  const otherKindCount = kind && !trashView ? m.live.filter((i) => i.status === status && videoKind(i) !== kind).length : 0;
  const stepKindUrl = (st: VideoStatus, k: "edit" | "capcut") => `/hibe/videos/stap/${STEP_SLUG[st]}${k === "capcut" ? "?soort=capcut" : ""}`;
  const base = trashView ? m.trash : status === "scheduled" || status === "client_review" ? sortNewestFirst(stepItems) : status === "archived" ? sortArchived(stepItems) : stepItems;
  const filtering = f.client !== "all" || f.uploader !== "all" || !!f.q;
  const uploaders = useMemo(() => [...new Set(base.map((i) => i.uploader).filter(Boolean) as string[])], [base]);
  const list = base.filter((i) => (f.client === "all" || i.client_id === f.client) && (f.uploader === "all" || i.uploader === f.uploader) && (!f.q || i.title.toLowerCase().includes(f.q.toLowerCase())));
  const selectedItems = selectedZipVideos(trashView ? m.trash : m.live, sel);
  const ready = status === "ready_for_client" ? [...new Set(m.live.filter((i) => i.status === "ready_for_client").map((i) => i.client_id))] : [];

  const move = async (ids: string[], to: VideoStatus) => {
    if (ids.some((id) => savingEditors.has(id))) { toast.error("Wacht tot de editor is opgeslagen"); return; }
    if (to === "feedback") {
      const missing = missingFeedbackEditors([...m.live, ...m.trash].filter((item) => ids.includes(item.id)));
      if (missing.length) { toast.error(`Kies eerst een editor voor ${missing.map((item) => `“${item.title}”`).join(", ")}`); return; }
    }
    try { for (const id of ids) await setVideoStatus(id, to); toast.success(`${ids.length > 1 ? `${ids.length} video's` : "Video"} naar ${VIDEO_STATUS_LABEL[to]}`); } catch (e: any) { toast.error(e.message); }
    setSel(new Set()); refresh();
  };
  const act = (i: BoardItem) => {
    const a = status ? STEP_ACTION[status] : undefined; if (!a) return;
    if (a.kind === "review") nav(`/hibe/videos/${i.id}`);
    else if (a.kind === "new_version") { setVerFor(i); verInput.current?.click(); }
    else if (a.kind === "move" && a.to) move([i.id], a.to);
    else if (a.kind === "remind") copyText(`Hoi ${m.clientName(i.client_id)}! Een herinnering: "${i.title}" wacht nog op je beoordeling. ${portalLink()}`);
  };
  const approveForClient = (i: BoardItem) => {
    const target = hibeNext(i.status, "approve", videoKind(i));
    if (i.status !== "client_review" || target !== "approved_client") return;
    if (window.confirm(`Heeft de klant akkoord gegeven op “${i.title}”? Je keurt deze video namens de klant goed.`)) void move([i.id], target);
  };
  const approveSelection = async () => {
    if (approvingBatch) return;
    const batch = clientApprovalBatch(m.live, sel);
    if (!batch.length || batch.length !== sel.size) { toast.error("Niet alle geselecteerde video's staan nog bij Ter controle bij klant. Vernieuw de pagina."); return; }
    if (batch.some(i => savingEditors.has(i.id))) { toast.error("Wacht tot de editor is opgeslagen"); return; }
    if (!window.confirm(`Hebben de klanten akkoord gegeven op alle ${batch.length} geselecteerde video's? Je keurt deze batch namens hen goed en verplaatst die naar Goedgekeurd.`)) return;
    setApprovingBatch(true);
    const completed = new Set<string>();
    try {
      for (const i of batch) { await setVideoStatus(i.id, "approved_client"); completed.add(i.id); }
      toast.success(`${completed.size} video's namens klant goedgekeurd`);
    } catch (e: any) { toast.error(`${completed.size} van ${batch.length} goedgekeurd. ${e.message}`); }
    finally {
      setSel(previous => new Set([...previous].filter(id => !completed.has(id))));
      refresh();
      setApprovingBatch(false);
    }
  };
  const rename = async (i: BoardItem) => { const t = window.prompt("Nieuwe titel", i.title)?.trim(); if (!t || t === i.title) return; try { await renameVideo(i.id, t); refresh(); } catch (e: any) { toast.error(e.message); } };
  const trash = async (i: BoardItem, on: boolean) => { try { await trashVideo(i.id, on); toast.success(on ? "Naar prullenbak" : "Teruggezet"); refresh(); } catch (e: any) { toast.error(e.message); } };
  const destroy = async (i: BoardItem) => { if (!window.confirm(`"${i.title}" definitief verwijderen, ook uit de opslag?`)) return; try { await invokeVideo({ action: "delete_item", item_id: i.id }); forgetResume(i.id); refresh(); } catch (e: any) { toast.error(e.message); } };

  const prepareZip = async () => {
    if (selectedItems.length !== sel.size) {
      toast.error("Niet alle geselecteerde video's zijn meer beschikbaar. Vernieuw de pagina en probeer opnieuw.");
      return;
    }
    setPreparedZip(null);
    setZipProgress("Voorbereiden…");
    try {
      const blob = await prepareVideoZip(selectedItems, setZipProgress);
      setPreparedZip({ blob, name: `hibe-videos-${new Date().toISOString().slice(0, 10)}.zip` });
      setZipProgress(null);
      toast.success("ZIP staat klaar. Klik op ZIP downloaden.");
    } catch (e: any) {
      setZipProgress(null);
      toast.error(`ZIP maken mislukt: ${e?.message ?? e}`);
    }
  };

  const clearTrash = async () => {
    if (!m.trash.length || !window.confirm(`Alle ${m.trash.length} video's in de prullenbak definitief verwijderen, inclusief bestanden? Dit kan niet ongedaan worden gemaakt.`)) return;
    setClearing(true);
    let removed = 0;
    try {
      for (const item of m.trash) { await invokeVideo({ action: "delete_item", item_id: item.id }); forgetResume(item.id); removed++; }
      toast.success("Prullenbak geleegd");
    } catch { toast.error(`${removed} verwijderd; de rest is blijven staan. Probeer opnieuw.`); }
    finally { setClearing(false); refresh(); }
  };

  if (!status && !trashView) return <div className="p-8"><EmptyState text="Deze stap bestaat niet." /></div>;
  const title = trashView ? "Prullenbak" : status === "archived" ? "Archief" : status === "internal_review" ? (kind === "capcut" ? "Interne controle: CapCut edits" : "Interne controle: Edits") : kind ? (kind === "capcut" ? "Feedback: CapCut" : "Feedback: Edits") : VIDEO_STATUS_LABEL[status!];
  const hint = trashView ? "Video's worden na één maand in de prullenbak automatisch definitief verwijderd." : status === "internal_review" ? (kind === "capcut" ? "CapCut edits die klaarstaan voor de interne controle. Goedkeuren stuurt ze naar de klant; schrijf je feedback, dan gaan ze naar Feedback: CapCut." : "Edits die klaarstaan voor de interne controle. Goedkeuren stuurt ze door naar CapCut; schrijf je feedback, dan gaan ze naar Feedback: Edits.") : kind === "capcut" ? "Feedback op de CapCut-versie: pas ondertiteling, titels of export aan en upload de nieuwe versie bij de video. Was de video al bij de klant, dan gaat hij daarna direct terug naar Ter controle bij klant." : kind === "edit" ? "Feedback op de montage: bekijk de feedback, maak een nieuwe versie en upload die bij de video. Was de video al bij de klant, dan gaat hij daarna direct terug naar Ter controle bij klant." : STEP_HINT[status!];
  const all = list.length > 0 && list.every((i) => sel.has(i.id));

  return (
    <div className="space-y-4 p-4 md:p-8" {...up.dropProps}>
      <PageHeader title={title} action={<PrimaryAction icon={Upload} onClick={up.openPicker}>Video uploaden</PrimaryAction>} />
      <MediaNavSelect />
      {!trashView && status === "internal_review" && <StepTabs set="internal" />}
      {!trashView && status === "feedback" && <StepTabs set="feedback" />}
      {!trashView && (status === "approved_client" || status === "scheduled") && <StepTabs set="planned" />}
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold">{title}</h1><p className="text-sm text-muted-foreground">{hint}</p></div>{trashView && <Button variant="outline" onClick={clearTrash} disabled={clearing || !m.trash.length}><Trash2 className="h-4 w-4" />{clearing ? "Prullenbak legen…" : "Prullenbak legen"}</Button>}</div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input value={f.q} onChange={(e) => setF({ q: e.target.value })} placeholder="Zoek op titel" aria-label="Zoek op titel" className="h-9 w-56 pl-8" /></div>
        <Select value={f.client} onValueChange={(v) => setF({ client: v })}><SelectTrigger aria-label="Filter op klant" className="h-9 w-auto min-w-40"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Alle klanten</SelectItem>{m.clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>
        <Select value={f.uploader} onValueChange={(v) => setF({ uploader: v })}><SelectTrigger aria-label="Filter op uploader" className="h-9 w-auto min-w-40"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Alle uploaders</SelectItem>{(f.uploader !== "all" && !uploaders.includes(f.uploader) ? [...uploaders, f.uploader] : uploaders).map((u) => <SelectItem key={u} value={u}>{m.names[u] ?? "Onbekend"}</SelectItem>)}</SelectContent></Select>
        {sel.size > 0 && (
          <div className="ml-auto flex max-w-full flex-wrap items-center gap-2">
            <span className="text-sm">{sel.size} geselecteerd</span>
            {preparedZip ? (
              <Button size="sm" variant="outline" onClick={() => { void deliverFile(preparedZip.blob, preparedZip.name); }}><Download />ZIP downloaden</Button>
            ) : (
              <Button size="sm" variant="outline" disabled={zipProgress !== null || approvingBatch} onClick={() => void prepareZip()} aria-live="polite">
                {zipProgress ? <Loader2 className="animate-spin" /> : <Download />}{zipProgress ?? "Download als ZIP"}
              </Button>
            )}
            {!trashView && status === "client_review" && <Button size="sm" disabled={approvingBatch || zipProgress !== null || [...sel].some(id => savingEditors.has(id))} onClick={() => void approveSelection()}>{approvingBatch ? <Loader2 className="animate-spin" /> : <Check />}{approvingBatch ? "Batch goedkeuren…" : "Selectie goedkeuren namens klant"}</Button>}
            <Select disabled={zipProgress !== null || approvingBatch} onValueChange={(v) => move([...sel], v as VideoStatus)}><SelectTrigger aria-label="Verplaats selectie" className="h-9 w-auto min-w-44"><SelectValue placeholder="Verplaats naar…" /></SelectTrigger>
              <SelectContent>{ALL.filter((s) => s !== status).map((s) => <SelectItem key={s} value={s}>{VIDEO_STATUS_LABEL[s]}</SelectItem>)}</SelectContent></Select>
          </div>
        )}
      </div>

      {ready.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {ready.map((cid) => { const batch = m.live.filter((i) => i.status === "ready_for_client" && i.client_id === cid); return (
            <div key={cid} className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2">
              {m.mark(cid, 24)}<span className="text-sm font-medium">{m.clientName(cid)}</span>
              <Button size="sm" disabled={sender.busy} onClick={() => sender.send(m.clientName(cid), batch)}><Send />Stuur {batch.length} naar klant</Button>
            </div>); })}
        </div>
      )}
      {status === "client_review" && <div className="flex flex-wrap gap-2">{[...new Set(list.map(i => i.client_id))].map(cid => {
        const items = base.filter(i => i.client_id === cid);
        return <Button key={cid} variant="outline" size="sm" onClick={() => copyText(`Hoi ${m.clientName(cid)}! Deze ${items.length} video's wachten nog op je beoordeling:\n${items.map(i => `• ${i.title}`).join("\n")}\n${portalLink()}`)}><Send className="h-4 w-4" />Herinner alle · {m.clientName(cid)} ({items.length})</Button>;
      })}</div>}
      <UploadProgress />

      <section className="overflow-hidden rounded-lg border border-border bg-card">
        {m.isLoading ? <EmptyState text="Laden…" /> : list.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center text-sm text-muted-foreground">
            {status === "internal_review" ? (kind === "capcut" ? "Geen CapCut edits te beoordelen. Zodra er een CapCut-versie is geüpload, verschijnt hij hier." : "Geen edits te beoordelen. Zodra er een edit is geüpload, verschijnt hij hier.") : trashView ? "De prullenbak is leeg." : kind === "capcut" ? "Geen feedback op CapCut-versies." : kind === "edit" ? "Geen feedback op edits." : status === "approved_internal" ? "Nog niets klaar voor CapCut. Wat eraan komt, staat hieronder." : "Geen video's in deze stap."}
            {otherKindCount > 0 && kind && <Button onClick={() => nav(kind === "capcut" ? stepKindUrl(status!, "edit") : stepKindUrl(status!, "capcut"))}>{kind === "capcut" ? `Bekijk ${otherKindCount} edit${otherKindCount === 1 ? "" : "s"}` : `Bekijk ${otherKindCount} CapCut edit${otherKindCount === 1 ? "" : "s"}`}</Button>}
            {status === "internal_review" && <Button variant={otherKindCount > 0 ? "outline" : "default"} onClick={up.openPicker}><Upload />Video uploaden</Button>}
            {status !== "internal_review" && <Button variant="outline" onClick={() => nav("/hibe/videos")}>Open Media</Button>}
          </div>
        ) : (
          <ul className="divide-y divide-border">
            <li className="flex items-center gap-3 px-4 py-2 text-xs text-muted-foreground">
              <Checkbox checked={all} disabled={zipProgress !== null || approvingBatch} onCheckedChange={(v) => setSel(v ? new Set(list.map((i) => i.id)) : new Set())} aria-label="Alles selecteren" />
              {status && !trashView && <Tag className={WORKFLOW[status].cls}>{VIDEO_STATUS_LABEL[status]}</Tag>}
              <span>{(filtering || !trashView) && status !== "archived" ? `${list.length} video${list.length === 1 ? "" : "'s"} · ` : ""}{trashView ? "nieuwst weggegooid bovenaan" : status === "scheduled" ? "nieuwst ingepland bovenaan" : status === "archived" ? "nieuwst gearchiveerd bovenaan" : "nieuwste bovenaan"}</span>
            </li>
            {list.map((i) => {
              const a = status && !trashView ? STEP_ACTION[status] : undefined;
              return (
                <li key={i.id} onClick={() => nav(`/hibe/videos/${i.id}`)} className="flex cursor-pointer flex-wrap items-center gap-3 px-4 py-2.5 hover:bg-muted/50">
                  <span onClick={(e) => e.stopPropagation()}><Checkbox checked={sel.has(i.id)} disabled={zipProgress !== null || approvingBatch} onCheckedChange={(v) => setSel((s) => { const n = new Set(s); v ? n.add(i.id) : n.delete(i.id); return n; })} aria-label={`Selecteer ${i.title}`} /></span>
                  {m.mark(i.client_id, 24)}
                  <VideoThumb versionId={i.versionId} className="h-12 w-[27px]" />
                  <div className="min-w-0 flex-1">
                    <p className="flex min-w-0 items-center gap-2 text-sm font-medium"><span className="truncate">{i.title} <span className="text-muted-foreground">V{i.current_version}</span></span>{status === "internal_review" && !trashView && <Tag className={cn("shrink-0", videoKind(i) === "capcut" ? "ui-tag-info" : "ui-tag-neutral")}>{VIDEO_KIND_LABEL[videoKind(i)]}</Tag>}</p>
                    <p className="truncate text-xs text-muted-foreground">{m.clientName(i.client_id)}{i.file_name ? ` · ${typeOf(i.mime_type, i.file_name)}` : ""}{i.size_bytes ? ` · ${fmtSize(i.size_bytes)}` : ""}{(status === "client_review" || kind === "capcut") && capcutBy(i) ? ` · CapCut door ${m.names[capcutBy(i)!] ?? "collega"}` : ""}{status === "approved_internal" && (i.uploader ?? i.editor_id) ? ` · Edit door ${m.names[(i.uploader ?? i.editor_id)!] ?? "collega"}` : ""}</p>
                  </div>
                  {status !== "approved_internal" && <span className={cn("hidden w-12 items-center gap-1 text-sm sm:flex", i.openComments ? "" : "text-muted-foreground/50")} title="Open opmerkingen"><MessageSquare className="h-4 w-4" />{i.openComments || ""}</span>}
                  {trashView ? <Tag variant="neutral">nog {trashDaysLeft(i.trashed_at)} dagen</Tag> : status === "client_review" ? <Tag className={WAIT_CLS[waitTone(waitDays(i.status_changed_at))]}>wacht {waitDays(i.status_changed_at)} dagen</Tag> : <span className={cn("hidden w-28 text-sm tabular sm:block", toneCls[ageTone(i.status_changed_at)])} title={status === "archived" ? "Gearchiveerd op" : "In deze stap sinds"}>{fmtStamp(status === "archived" ? archivedAt(i) : i.status_changed_at)}</span>}
                  <div className={cn("flex flex-wrap items-center gap-2", !trashView && "w-full lg:w-auto")} onClick={(e) => e.stopPropagation()}>
                    {!trashView && (status === "approved_internal" || kind === "capcut") && <CapcutEditor itemId={i.id} title={i.title} userId={kind === "capcut" ? feedbackEditorFor(i) : capcutBy(i)} onSavingChange={(saving) => editorSaving(i.id, saving)} />}
                    {!trashView && status !== "approved_internal" && kind !== "capcut" && <FeedbackEditor itemId={i.id} title={i.title} editorId={i.editor_id} onSavingChange={(saving) => editorSaving(i.id, saving)} />}
                    {trashView && <><Button size="sm" variant="outline" disabled={clearing} onClick={() => trash(i, false)}><RotateCcw />Terugzetten</Button><Button size="sm" variant="outline" className="text-destructive" disabled={clearing} onClick={() => destroy(i)}><Trash2 />Definitief verwijderen</Button></>}
                    {!trashView && status === "approved_internal" && <Button size="sm" variant="outline" onClick={() => setStyleFor(i)}>CapCut-stijl</Button>}
                    <Button size="sm" variant="outline" onClick={() => downloadVideo(i.versionId, i.file_name ?? i.title)}><Download />Download</Button>
                    {!trashView && a && <Button size="sm" variant={a.kind === "review" ? "default" : "outline"} onClick={() => act(i)}>{a.label}</Button>}
                    {!trashView && i.status === "client_review" && <Button size="sm" disabled={savingEditors.has(i.id)} onClick={() => approveForClient(i)}><Check />Goedkeuren namens klant</Button>}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><button aria-label="Meer acties" className="round-btn h-8 w-8"><MoreHorizontal className="h-4 w-4" /></button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {!trashView && <DropdownMenuSub><DropdownMenuSubTrigger>Verplaats naar</DropdownMenuSubTrigger>
                          <DropdownMenuSubContent>{ALL.filter((s) => s !== i.status).map((s) => <DropdownMenuItem key={s} disabled={savingEditors.has(i.id)} onClick={() => move([i.id], s)}>{s === "feedback" && i.status !== "client_review" ? feedbackEditorFor(i) ? `Terug naar ${m.names[feedbackEditorFor(i)!] ?? (videoKind(i) === "capcut" ? "CapCut-medewerker" : "editor")}` : videoKind(i) === "capcut" ? "CapCut-medewerker kiezen voor feedback…" : "Editor kiezen voor feedback…" : s === "archived" ? "Archief" : VIDEO_STATUS_LABEL[s]}</DropdownMenuItem>)}</DropdownMenuSubContent></DropdownMenuSub>}
                        <DropdownMenuItem onClick={() => rename(i)}>Hernoem</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {trashView ? <DropdownMenuItem className="text-destructive" onClick={() => destroy(i)}><Trash2 />Definitief verwijderen</DropdownMenuItem>
                          : <DropdownMenuItem onClick={() => trash(i, true)}><Trash2 />Naar prullenbak</DropdownMenuItem>}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {status === "approved_internal" && !trashView && (() => {
        const upcoming = upcomingForCapcut(edits, m.live).filter((u) => (f.client === "all" || u.edit.client_id === f.client) && (!f.q || u.edit.title.toLowerCase().includes(f.q.toLowerCase())));
        if (!upcoming.length) return null;
        return (
          <section aria-label="Komt eraan voor CapCut" className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="px-4 py-3"><h2 className="text-sm font-semibold">Komt eraan · {upcoming.length}</h2><p className="text-xs text-muted-foreground">Edits die nog niet klaar zijn voor CapCut. Zodra een edit intern is goedgekeurd, staat hij hierboven.</p></div>
            <ul className="divide-y divide-border border-t border-border">
              {upcoming.map((u) => (
                <li key={u.edit.id}>
                  <Link to={u.videoId ? `/hibe/videos/${u.videoId}` : `/hibe/edits?edit=${u.edit.id}`} className="flex items-center gap-3 px-4 py-2.5 !no-underline hover:bg-muted/50">
                    {m.mark(u.edit.client_id, 24)}
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{u.edit.title}</span><span className="block truncate text-xs text-muted-foreground">{m.clientName(u.edit.client_id)}{u.edit.editor_id ? ` · Edit door ${m.names[u.edit.editor_id] ?? "collega"}` : " · nog geen editor"}</span></span>
                    <Tag variant="neutral" className="shrink-0">{u.stage}</Tag>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })()}
      <input ref={verInput} type="file" accept="video/*" className="hidden" onChange={(e) => {
        const file = e.target.files?.[0]; e.target.value = "";
        if (file && verFor) startUpload({ file, itemId: verFor.id, onDone: () => { refresh(); toast.success(`V${verFor.current_version + 1} van ${verFor.title} staat ${verFor.status === "feedback" && videoKind(verFor) === "edit" ? "bij CapCut" : "in Interne controle"}`); } });
      }} />
      {up.ui}{sender.dialog}
      <Dialog open={!!styleFor} onOpenChange={(o) => { if (!o) setStyleFor(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>CapCut-stijl van {styleFor ? m.clientName(styleFor.client_id) : ""}</DialogTitle></DialogHeader>
          {styleFor && <CapcutStylePanel key={styleFor.client_id} clientId={styleFor.client_id} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
