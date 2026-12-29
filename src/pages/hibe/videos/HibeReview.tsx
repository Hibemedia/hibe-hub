import { FilterChip } from "@/components/ui/filter-chip";
import { Tag } from "@/components/ui/tag";
import { useEffect, useMemo, useRef, useState } from "react";
import { UserAvatar } from "@/components/UserAvatar";
import { Link, useNavigate, useParams } from "@/lib/router-compat";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Lock, PanelLeftClose, PanelLeftOpen, Download, Upload, Undo2, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { useMedia } from "@/components/videos/useMedia";
import { VideoThumb, StatusLabel } from "@/components/videos/parts";
import { CapcutEditor } from "@/components/videos/CapcutEditor";
import { FeedbackEditor } from "@/components/videos/FeedbackEditor";
import { CapcutStylePanel } from "@/components/videos/CapcutStylePanel";
import { Player, PlayerHandle } from "@/components/videos/Player";
import { UploadProgress } from "@/components/UploadProgress";
import { EmptyState } from "@/components/StatsOverview";
import { useVideoItem, useItemComments, usePlayUrl, setVideoStatus, VideoComment } from "@/hooks/useVideos";
import { downloadVideo } from "./MediaStep";
import { startUpload } from "@/lib/uploadStore";
import { STEP_SLUG, VIDEO_STATUS_LABEL, VideoStatus, fmtStamp, fmtTime, feedbackEditorFor, videoKind, versionSource, hibeNext, VIDEO_KIND_LABEL, FEEDBACK_KIND_LABEL, feedbackKindOf, type FeedbackKind } from "@/lib/videos";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { feedbackUrl, internalUrl } from "@/lib/mediaNav";
import { AiSuggestions, AiSuggestion } from "@/components/videos/AiSuggestions";
import { Sparkles, Hash } from "lucide-react";
import { CaptionSuggestions } from "@/components/videos/CaptionSuggestions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const db = supabase as any;
const CAPTION_STATUSES: VideoStatus[] = ["approved_client", "scheduled", "archived"];

export default function HibeReview() {
  const { id } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const m = useMedia(true);
  const { data, isLoading } = useVideoItem(id);
  const item = data?.item; const versions = data?.versions ?? [];
  const [verNo, setVerNo] = useState<number | null>(null);
  useEffect(() => setVerNo(null), [id, item?.current_version]);
  const version = versions.find((v) => v.version === (verNo ?? item?.current_version)) ?? versions[versions.length - 1];
  const { data: url } = usePlayUrl(version?.id);
  const { data: all = [] } = useItemComments(id);
  const player = useRef<PlayerHandle>(null);
  const file = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<"internal" | "client" | "ai" | "caption">("internal");
  const [about, setAbout] = useState<FeedbackKind | null>(null);
  const [text, setText] = useState(""); const [stamp, setStamp] = useState<number | null>(null);
  const [side, setSide] = useState(() => localStorage.getItem("hibe.review.side") !== "0");
  const [busy, setBusy] = useState(false);
  const [editorSaving, setEditorSaving] = useState(false);
  // Remember the step we came from so "back" and the left list stay put after a status change.
  const stepRef = useRef<{ id?: string; status?: VideoStatus }>({});
  if (item && stepRef.current.id !== item.id) stepRef.current = { id: item.id, status: item.status };
  const step = stepRef.current.status ?? item?.status;
  const kind = videoKind({ capcut: versions.some((v) => versionSource(v.source) === "capcut") });
  const feedbackEditorId = item ? feedbackEditorFor(item, versions) : null;
  const editorName = feedbackEditorId ? m.names[feedbackEditorId] ?? (kind === "capcut" ? "CapCut-medewerker" : "editor") : null;
  const back = step ? (step === "feedback" ? feedbackUrl(kind) : step === "internal_review" ? internalUrl(kind) : `/hibe/videos/stap/${STEP_SLUG[step]}`) : "/hibe/videos";

  const siblings = useMemo(() => m.live.filter((i) => i.status === step && i.id !== id && ((step !== "feedback" && step !== "internal_review") || videoKind(i) === kind)), [m.live, step, id, kind]);
  const verOf = (c: VideoComment) => versions.find((v) => v.id === c.version_id)?.version ?? 0;
  const shown = all.filter((c) => c.version_id === version?.id || (!c.resolved && verOf(c) < (version?.version ?? 0)));
  const prev = all.filter((c) => verOf(c) < (version?.version ?? 0) && verOf(c) === (version?.version ?? 0) - 1);
  const list = shown.filter((c) => (tab === "internal" ? c.internal : !c.internal)).sort((a, b) => Number(a.resolved) - Number(b.resolved) || verOf(a) - verOf(b) || a.time_seconds - b.time_seconds);
  const openCount = all.filter((c) => !c.resolved).length;
  // CapCut-final: intern al goedgekeurd, dus hier alleen kijken — geen beoordelingsknoppen en geen opmerkingenpaneel.
  const quiet = item?.status === "approved_internal" && kind === "edit";
  const approveTarget = item ? hibeNext(item.status, "approve", kind) : null;
  // Approved videos are about to be posted: that is where the caption suggestion lives, and it opens first.
  const captionReady = !!item && CAPTION_STATUSES.includes(item.status);
  useEffect(() => setTab(captionReady ? "caption" : "internal"), [id, captionReady]);

  const reload = () => { qc.invalidateQueries({ queryKey: ["video-item", id] }); qc.invalidateQueries({ queryKey: ["video-items"] }); qc.invalidateQueries({ queryKey: ["video-comments"] }); };
  const typing = (v: string) => {
    if (stamp === null && v.trim()) { player.current?.pause(); setStamp(player.current?.time() ?? 0); }
    if (!v.trim()) setStamp(null);
    setText(v);
  };
  // What the comment is about decides who gets the task: the editor or the CapCut person.
  const defaultAbout: FeedbackKind = kind === "capcut" ? "subtitle" : "edit";
  const send = async () => {
    if (!text.trim() || !version || !item) return;
    const { error } = await db.from("video_comments").insert({ kind: about ?? defaultAbout, item_id: item.id, version_id: version.id, time_seconds: Math.round((stamp ?? 0) * 100) / 100, text: text.trim(), internal: tab === "internal" });
    if (error) { toast.error(error.message); return; }
    setText(""); setStamp(null); await autoFeedback(); reload();
  };
  /** Feedback written during the internal check puts the video in Feedback verwerken right away; the reviewer stays here to add more. */
  const autoFeedback = async () => {
    if (!item || item.status !== "internal_review") return;
    // No editor picked yet: the video still moves, so the feedback is never left behind in the internal check; only the mail waits for an editor.
    try { await setVideoStatus(item.id, "feedback"); toast.success(editorName ? `Staat nu bij Feedback verwerken voor ${editorName}` : `Staat nu bij ${kind === "capcut" ? "Feedback: CapCut" : "Feedback: Edits"}. Kies nog een editor, dan krijgt die een mail.`); }
    catch (e: any) { toast.error(e.message); }
  };
  const adoptAi = async (s: AiSuggestion) => {
    if (!version || !item) return false;
    const { error } = await db.from("video_comments").insert({ item_id: item.id, version_id: version.id, time_seconds: Math.round(s.time_seconds * 100) / 100, text: s.text, internal: true, kind: defaultAbout });
    if (error) { toast.error(error.message); return false; }
    toast.success("Toegevoegd aan interne opmerkingen"); await autoFeedback(); reload(); return true;
  };
  const resolve = async (c: VideoComment, v: boolean) => { const { error } = await db.from("video_comments").update({ resolved: v }).eq("id", c.id); if (error) toast.error(error.message); else reload(); };
  const remove = async (c: VideoComment) => { const { error } = await db.from("video_comments").delete().eq("id", c.id); if (error) toast.error(error.message); else { toast.success("Opmerking verwijderd"); reload(); } };
  const decide = async (to: VideoStatus) => {
    if (!item || editorSaving) return;
    if (item.status === "feedback" && to !== "feedback") return;
    if (to === "approved_client" && !window.confirm(`Heeft de klant akkoord gegeven op “${item.title}”? Je keurt deze video namens de klant goed.`)) return;
    if (to === "feedback" && !feedbackEditorId && item.status !== "client_review") { toast.error(kind === "capcut" ? "Kies eerst wie de CapCut-feedback verwerkt" : "Kies eerst een editor bij deze video"); return; }
    setBusy(true);
    try {
      await setVideoStatus(item.id, to);
      toast.success(to === "feedback" ? `Teruggestuurd naar ${editorName}` : to === "approved_client" ? "Namens klant goedgekeurd, staat nu bij Goedgekeurd" : to === "client_review" ? "Goedgekeurd, naar Ter controle bij klant" : "Goedgekeurd, naar CapCut");
      reload();
      const next = siblings[0];
      nav(next ? `/hibe/videos/${next.id}` : back);
    } catch (e: any) { toast.error(e.message); }
    setBusy(false);
  };

  if (isLoading) return <div className="p-8 text-sm text-muted-foreground">Laden…</div>;
  if (!item) return <div className="mx-auto max-w-3xl p-8"><section className="rounded-lg border border-border bg-card"><EmptyState text="Deze video is niet (meer) beschikbaar." /></section></div>;

  return (
    <div className="flex min-h-[calc(100vh-56px)] flex-col md:h-[calc(100vh-104px)] md:min-h-0">
      <PageHeader title={quiet ? "Video" : "Beoordelen"} />
      <header className="sticky top-14 z-20 flex flex-wrap items-center gap-3 border-b border-border bg-background px-4 py-3">
        <Link to={back} aria-label="Terug naar de stap" className="round-btn h-9 w-9"><ArrowLeft className="h-4 w-4" /></Link>
        {m.mark(item.client_id, 28)}
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-muted-foreground">{m.clientName(item.client_id)}</p>
          <p className="flex min-w-0 items-center gap-2"><span className="truncate font-semibold">{item.title}</span><span className="text-sm text-muted-foreground">V{version?.version ?? item.current_version}</span>
            <StatusLabel status={item.status} label={VIDEO_STATUS_LABEL[item.status]} />{!quiet && <Tag className={cn("shrink-0", kind === "capcut" ? "ui-tag-info" : "ui-tag-neutral")}>{VIDEO_KIND_LABEL[kind]}</Tag>}</p>
        </div>
        {!quiet && (
        <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
          {kind === "capcut" ? <CapcutEditor key={item.id} itemId={item.id} title={item.title} userId={feedbackEditorId} disabled={busy} onSavingChange={setEditorSaving} /> : <FeedbackEditor key={item.id} itemId={item.id} title={item.title} editorId={item.editor_id} disabled={busy} onSavingChange={setEditorSaving} />}
          <Button variant="outline" className="max-w-full border-destructive/40 bg-destructive/10 font-semibold text-destructive hover:bg-destructive/15 hover:text-destructive" disabled={busy || editorSaving || (!feedbackEditorId && item.status !== "client_review") || openCount === 0} title={!feedbackEditorId && item.status !== "client_review" ? (kind === "capcut" ? "Kies eerst een CapCut-medewerker" : "Kies eerst een editor") : openCount === 0 ? "Plaats eerst minstens één opmerking" : undefined} onClick={() => decide("feedback")}><Undo2 /><span className="truncate">{editorName ? `Afkeuren naar ${editorName}` : kind === "capcut" ? "Afkeuren naar CapCut-medewerker" : "Afkeuren naar editor"}</span></Button>
          {approveTarget && <Button disabled={busy || editorSaving} onClick={() => decide(approveTarget)}>{item.status === "client_review" ? "Goedkeuren namens klant" : approveTarget === "scheduled" ? "Markeer als ingepland" : approveTarget === "client_review" ? "Goedkeuren, naar klant" : "Goedkeuren"}</Button>}
          {item.status === "feedback" && <span className="max-w-64 text-xs text-muted-foreground">Upload de aangepaste versie om de feedback te verwerken.</span>}
        </div>
        )}
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className={cn("hidden shrink-0 overflow-hidden border-r border-border bg-card lg:flex lg:flex-col", side ? "w-60" : "w-12")}>
          <div className="flex items-center justify-between p-2">
            {side && <span className="px-1 text-xs font-medium text-muted-foreground">Ook in deze stap ({siblings.length})</span>}
            <button aria-label={side ? "Lijst inklappen" : "Lijst uitklappen"} onClick={() => setSide((s) => { localStorage.setItem("hibe.review.side", s ? "0" : "1"); return !s; })} className="round-btn h-8 w-8">{side ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}</button>
          </div>
          {side && (siblings.length === 0 ? <p className="px-3 text-xs text-muted-foreground">Geen andere video's in deze stap.</p> : (
            <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-4">
              {siblings.map((s) => (
                <li key={s.id}><Link to={`/hibe/videos/${s.id}`} className="flex items-center gap-2 rounded-md p-1.5 hover:bg-muted">
                  <VideoThumb versionId={s.versionId} className="h-12 w-[27px]" logo={m.mark(s.client_id, 16)} />
                  <span className="min-w-0"><span className="line-clamp-2 text-xs font-medium">{s.title}</span><span className="text-[11px] text-muted-foreground">{m.clientName(s.client_id)}</span></span>
                </Link></li>
              ))}
            </ul>
          ))}
        </aside>

        <main className="min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto p-4">
          <Player ref={player} url={url} maxH="calc(100vh - 300px)" markers={shown.map((c) => ({ id: c.id, t: c.time_seconds, label: String(c.number), muted: c.resolved }))} />
          <div className="flex flex-wrap items-center justify-center gap-2">
            {versions.map((v) => <FilterChip key={v.id} aria-pressed={v.id === version?.id} onClick={() => setVerNo(v.version)} className=" h-8">V{v.version}</FilterChip>)}
            <Button variant="outline" size="sm" onClick={() => downloadVideo(version?.id ?? null, version?.file_name ?? item.title)}><Download />Download</Button>
            <Button variant="outline" size="sm" onClick={() => file.current?.click()}><Upload />Nieuwe versie</Button>
            <input ref={file} type="file" accept="video/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) startUpload({ file: f, itemId: item.id, onDone: () => { reload(); toast.success(`V${item.current_version + 1} staat klaar`); } }); }} />
          </div>
          <UploadProgress />
          {!quiet && <CapcutStyle clientId={item.client_id} />}
          {quiet && <div className="md:hidden"><CapcutStylePanel key={item.client_id} clientId={item.client_id} /></div>}
        </main>

        {quiet && <CapcutStyleAside clientId={item.client_id} />}

        {!quiet && (
        <aside className="hidden min-h-0 w-[360px] shrink-0 flex-col border-l border-border bg-card md:flex">
          <div className={cn("grid border-b border-border", captionReady ? "grid-cols-4" : "grid-cols-3")} role="tablist">
            {(["internal", "client"] as const).map((t) => {
              const n = shown.filter((c) => (t === "internal" ? c.internal : !c.internal) && !c.resolved).length;
              return <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("flex h-11 items-center justify-center gap-1.5 text-sm font-medium", tab === t ? "border-b-2 border-foreground" : "text-muted-foreground")}>
                {t === "internal" && <Lock className="h-3.5 w-3.5" aria-label="Niet zichtbaar voor klant" />}{t === "internal" ? "Intern" : "Klant"}<Tag className=" tabular">{n}</Tag></button>;
            })}
            <button role="tab" aria-selected={tab === "ai"} onClick={() => setTab("ai")} className={cn("flex h-11 items-center justify-center gap-1.5 text-sm font-medium", tab === "ai" ? "border-b-2 border-foreground" : "text-muted-foreground")}><Sparkles className="h-3.5 w-3.5" />AI</button>
            {captionReady && <button role="tab" aria-selected={tab === "caption"} onClick={() => setTab("caption")} className={cn("flex h-11 items-center justify-center gap-1.5 text-sm font-medium", tab === "caption" ? "border-b-2 border-foreground" : "text-muted-foreground")}><Hash className="h-3.5 w-3.5" />Caption</button>}
          </div>
          {tab === "caption" ? (version ? <CaptionSuggestions key={item.id} itemId={item.id} versionId={version.id} /> : <p className="p-3 text-sm text-muted-foreground">Nog geen versie om te bekijken.</p>) : tab === "ai" ? (version ? <AiSuggestions key={version.id} versionId={version.id} versionNo={version.version} itemId={item.id} clientId={item.client_id} onSeek={(t) => player.current?.seek(t)} onAdopt={adoptAi} /> : <p className="p-3 text-sm text-muted-foreground">Nog geen versie om te bekijken.</p>) : <>
          {prev.length > 0 && <p className="border-b border-border px-4 py-2 text-xs"><b>{prev.filter((c) => c.resolved).length} van {prev.length}</b> opmerkingen uit de vorige versie verwerkt</p>}
          <ol className="min-h-0 space-y-2 overflow-y-auto p-3">
            {list.length === 0 && <li className="text-sm text-muted-foreground">{tab === "internal" ? "Nog geen interne opmerkingen. Begin te typen; de video pauzeert." : "Nog geen opmerkingen van de klant."}</li>}
            {list.map((c) => (
              <li key={c.id} className={cn("rounded-md border border-border bg-background p-2.5", c.resolved && "opacity-60")}>
                <div className="flex items-start gap-2">
                  <UserAvatar userId={c.user_id} name={m.names[c.user_id]} size={24} className="mt-0.5" />
                  <button onClick={() => player.current?.seek(c.time_seconds)} className="min-w-0 flex-1 text-left">
                    <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"><b className="text-foreground">{m.names[c.user_id] ?? (c.internal ? "HIBE" : m.clientName(item.client_id))}</b><Tag className=" tabular">{fmtTime(c.time_seconds)}</Tag><Tag className="">{FEEDBACK_KIND_LABEL[feedbackKindOf(c, kind)]}</Tag>{verOf(c) !== version?.version && <Tag className="">V{verOf(c)}</Tag>}<span className="tabular">{fmtStamp(c.created_at)}</span></span>
                    <p className={cn("mt-1 whitespace-pre-wrap break-words text-sm", c.resolved && "line-through")}>{c.text}</p>
                  </button>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <label className="flex items-center gap-1 text-xs text-muted-foreground"><Checkbox checked={c.resolved} onCheckedChange={(v) => resolve(c, !!v)} aria-label={`Opmerking ${c.number} verwerkt`} />verwerkt</label>
                    <button onClick={() => remove(c)} aria-label={`Opmerking ${c.number} verwijderen`} title="Verwijderen" className="round-btn h-7 w-7 text-muted-foreground hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                  </span>
                </div>
              </li>
            ))}
          </ol>
          {version && (
            <form className="shrink-0 space-y-2 border-t border-border bg-card p-3 md:pb-20" onSubmit={(e) => { e.preventDefault(); send(); }}>
              <SegmentedControl label="Opmerking gaat over" className="flex w-full [&>*]:flex-1" value={about ?? defaultAbout} onChange={(v) => setAbout(v as FeedbackKind)} options={[{ value: "edit", label: "Edit" }, { value: "subtitle", label: "Ondertiteling" }]} />
              <Tag className=" tabular">{stamp === null ? "Tijdcode bij typen" : fmtTime(stamp)}</Tag>
              <Textarea value={text} onChange={(e) => typing(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send(); }} maxLength={4000} placeholder={tab === "internal" ? "Interne opmerking…" : "Opmerking voor de klant…"} aria-label="Opmerking" className="min-h-20" />
              <Button type="submit" className="w-full" disabled={!text.trim()}>Plaatsen{tab === "internal" ? " (intern)" : ""}</Button>
            </form>
          )}
          </>}
        </aside>
        )}
      </div>
    </div>
  );
}

function CapcutStyle({ clientId }: { clientId: string }) {
  return (
    <section className="mx-auto max-w-xl rounded-xl border border-border bg-card p-4">
      <CapcutStylePanel key={clientId} clientId={clientId} />
    </section>
  );
}

/** CapCut-final: de stijl staat naast de video, zodat je haar tijdens het kijken erbij hebt. */
function CapcutStyleAside({ clientId }: { clientId: string }) {
  return (
    <aside className="hidden min-h-0 w-[380px] shrink-0 overflow-y-auto border-l border-border bg-card p-4 md:flex md:flex-col">
      <section className="rounded-xl border border-border bg-background p-4">
        <CapcutStylePanel key={clientId} clientId={clientId} />
      </section>
    </aside>
  );
}
