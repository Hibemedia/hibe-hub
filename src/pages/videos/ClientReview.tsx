import { Tag } from "@/components/ui/tag";
import { useEffect, useRef, useState } from "react";
import { UserAvatar } from "@/components/UserAvatar";
import { Link, useNavigate, useParams } from "@/lib/router-compat";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Check, MessageSquare, Lock, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { useClient } from "@/context/ClientContext";
import { useBase } from "@/lib/paths";
import { useVideoBoard, useVideoItem, usePlayUrl, useItemComments, getDownloadUrl } from "@/hooks/useVideos";
import { Player, PlayerHandle } from "@/components/videos/Player";
import { fmtStamp, fmtTime, clientSees, clientWaiting, clientVersion, CLIENT_WAITING_LABEL, FEEDBACK_KIND_LABEL, type FeedbackKind } from "@/lib/videos";
import { useViewAs, ReadOnlyTip } from "@/context/ViewAs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const db = supabase as any;

/** Client review: /videos/beoordelen walks the queue one by one; /videos/:id opens a single video. */
export default function ClientReview() {
  const { videoId: id } = useParams();
  const flow = id === "beoordelen";
  const { clientId, isAdmin } = useClient();
  const base = useBase();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data: board = [], isLoading: boardLoading } = useVideoBoard({ includeDone: true });
  const [queue, setQueue] = useState<string[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<Record<string, "approved" | "changes">>({});
  useEffect(() => {
    if (queue || boardLoading) return;
    setQueue(flow ? board.filter((i) => i.client_id === clientId && i.status === "client_review" && !i.archived_at && !i.trashed_at).map((i) => i.id) : id ? [id] : []);
  }, [boardLoading, board, flow, id, clientId, queue]);
  // Reset only when the id actually changes; resetting on mount wiped the queue when the board was cached (stuck on "Laden…").
  const lastId = useRef(id);
  useEffect(() => { if (lastId.current === id) return; lastId.current = id; setQueue(null); setIdx(0); setResults({}); }, [id]);

  const current = queue?.[idx];
  const done = queue !== null && (queue.length === 0 ? flow : idx >= queue.length);
  if (queue === null) return <div className="p-8 text-sm text-muted-foreground">Laden…</div>;
  if (done) {
    const a = Object.values(results).filter((r) => r === "approved").length, c = Object.values(results).filter((r) => r === "changes").length;
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 p-6 pt-16 text-center">
        <PageHeader title="Video's" />
        <span className="flex h-14 w-14 items-center justify-center rounded-control bg-lime text-lime-foreground"><Check className="h-7 w-7" /></span>
        <h1 className="text-2xl font-semibold">{queue.length ? "Klaar met beoordelen" : "Niets te beoordelen"}</h1>
        {queue.length > 0 && <div className="grid w-full grid-cols-2 gap-3">
          <div className="rounded-lg border border-border bg-card p-4"><p className="text-3xl font-light tabular">{a}</p><p className="text-sm text-muted-foreground">goedgekeurd</p></div>
          <div className="rounded-lg border border-border bg-card p-4"><p className="text-3xl font-light tabular">{c}</p><p className="text-sm text-muted-foreground">met wijzigingen</p></div>
        </div>}
        <p className="text-sm text-muted-foreground">{queue.length ? "Bedankt voor je beoordeling! HIBE gaat er direct mee aan de slag." : "Zodra HIBE nieuwe video's klaarzet, verschijnen ze hier."}</p>
        <Button asChild className="w-full"><Link to={`${base}/videos`}>Terug naar het overzicht</Link></Button>
      </div>
    );
  }
  if (!current) return null;
  return <ReviewOne key={current} itemId={current} pos={flow ? { i: idx, n: queue.length } : null} readOnly={isAdmin}
    onPrev={() => setIdx((i) => Math.max(0, i - 1))} onNext={() => setIdx((i) => i + 1)}
    onDone={(r) => { setResults((s) => ({ ...s, [current]: r })); qc.invalidateQueries({ queryKey: ["video-items"] }); flow ? setIdx((i) => i + 1) : nav(`${base}/videos`); }} />;
}

function ReviewOne({ itemId, pos, readOnly, onPrev, onNext, onDone }: { itemId: string; pos: { i: number; n: number } | null; readOnly: boolean; onPrev: () => void; onNext: () => void; onDone: (r: "approved" | "changes") => void }) {
  const base = useBase();
  const qc = useQueryClient();
  const { data, isLoading } = useVideoItem(itemId);
  const item = data?.item; const versions = data?.versions ?? [];
  const version = (item ? versions.find((v) => v.version === clientVersion(item)) : undefined) ?? versions[versions.length - 1];
  const { data: url } = usePlayUrl(version?.id);
  const { data: all = [] } = useItemComments(itemId);
  const mine = all.filter((c) => !c.internal && c.version_id === version?.id);
  // Feedback given on earlier versions stays visible as history, so the client can see what was processed.
  const vNo = (vid: string) => versions.find((v) => v.id === vid)?.version ?? 0;
  const earlier = version ? all.filter((c) => !c.internal && c.version_id !== version.id && vNo(c.version_id) < version.version).sort((a, b) => vNo(b.version_id) - vNo(a.version_id) || a.time_seconds - b.time_seconds) : [];
  const player = useRef<PlayerHandle>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState(""); const [stamp, setStamp] = useState<number | null>(null);
  const [kind, setKind] = useState<FeedbackKind | null>(null);
  const [busy, setBusy] = useState(false);
  const canAct = !readOnly && item?.status === "client_review";
  const viewAs = useViewAs();
  const download = async () => {
    if (!version) return;
    try { window.location.href = await getDownloadUrl(version.id); } catch (e: any) { toast.error("Downloaden mislukt: " + (e?.message ?? e)); }
  };

  if (isLoading) return <div className="p-8 text-sm text-muted-foreground">Laden…</div>;
  // Meekijkmodus: HIBE may read every video, so apply the client's own visibility rules here.
  if (!item || (viewAs && (item.client_id !== viewAs.clientId || !clientSees(item)))) return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 p-6 pt-16 text-center">
      <PageHeader title="Video's" /><Lock className="h-8 w-8 text-muted-foreground" />
      <h1 className="text-xl font-semibold">Geen toegang</h1><p className="text-sm text-muted-foreground">Deze video hoort niet bij jouw account of is niet meer beschikbaar.</p>
      <Button asChild><Link to={`${base}/videos`}>Naar mijn video's</Link></Button>
    </div>
  );

  const ask = () => { player.current?.pause(); setAsking(true); setStamp(player.current?.time() ?? 0); setTimeout(() => box.current?.focus(), 0); };
  const post = async () => {
    if (!text.trim() || !version || !kind) return;
    const { error } = await db.from("video_comments").insert({ kind, item_id: item.id, version_id: version.id, time_seconds: Math.round((stamp ?? player.current?.time() ?? 0) * 100) / 100, text: text.trim(), internal: false });
    if (error) { toast.error(error.message); return; }
    setText(""); setStamp(null); qc.invalidateQueries({ queryKey: ["video-comments"] });
  };
  const action = async (a: "approve" | "feedback") => {
    setBusy(true);
    const { error } = await db.rpc("video_client_action", { _item_id: item.id, _action: a });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(a === "approve" ? "Goedgekeurd" : "Wijzigingen verstuurd");
    onDone(a === "approve" ? "approved" : "changes");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6">
      <PageHeader title="Beoordelen" />
      {pos && (
        <div className="flex items-center gap-3">
          <button aria-label="Vorige video" disabled={pos.i === 0} onClick={onPrev} className="round-btn h-9 w-9 disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
          <div className="flex-1 space-y-1"><p className="text-sm font-medium">Video {pos.i + 1} van {pos.n}</p>
            <div className="h-1.5 overflow-hidden rounded-control bg-muted"><div className="h-full rounded-control bg-lime transition-[width]" style={{ width: `${((pos.i + 1) / pos.n) * 100}%` }} /></div></div>
          <button aria-label="Volgende video" disabled={pos.i >= pos.n - 1} onClick={onNext} className="round-btn h-9 w-9 disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
        </div>
      )}
      <div className="flex items-center gap-3"><h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{item.title}</h1>
        {version && <Button variant="outline" size="sm" onClick={download}><Download className="h-4 w-4" />Download</Button>}</div>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-3">
          <Player ref={player} url={url} maxH="min(60vh, calc(100vh - 300px))" markers={mine.map((c) => ({ id: c.id, t: c.time_seconds, label: String(c.number) }))} />
          {canAct && (
            <div className="sticky bottom-20 z-10 grid grid-cols-2 gap-2 bg-background py-2 md:bottom-0">
              <Button size="lg" className="h-12 bg-lime text-base text-lime-foreground hover:bg-lime/90" disabled={busy} onClick={() => action("approve")}><Check />Goedkeuren</Button>
              <Button size="lg" variant={asking ? "outline" : "default"} className="h-12 text-base" disabled={busy} onClick={ask}><MessageSquare />Wijziging vragen</Button>
            </div>
          )}
          {viewAs && item.status === "client_review" && (
            <div className="grid grid-cols-2 gap-2 py-2">
              <ReadOnlyTip className="block"><Button size="lg" disabled className="h-12 w-full bg-lime text-base text-lime-foreground"><Check />Goedkeuren</Button></ReadOnlyTip>
              <ReadOnlyTip className="block"><Button size="lg" disabled className="h-12 w-full text-base"><MessageSquare />Wijziging vragen</Button></ReadOnlyTip>
            </div>
          )}
          {!canAct && item.status !== "client_review" && <p className="rounded-md bg-muted p-3 text-sm">{clientWaiting(item) ? `${CLIENT_WAITING_LABEL}. Je hebt wijzigingen gevraagd; zodra HIBE de video heeft aangepast, staat de nieuwe versie hier weer voor je klaar om te beoordelen.` : "Deze video is goedgekeurd."}</p>}
        </div>
        <aside className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
          <h2 className="text-base font-semibold">Jouw opmerkingen <span className="text-muted-foreground tabular">{mine.length}</span></h2>
          {mine.length === 0 ? <p className="text-sm text-muted-foreground">{canAct ? "Iets aanpassen? Klik op Wijziging vragen; de video pauzeert op dat moment." : "Geen opmerkingen bij deze video."}</p> : (
            <ol className="space-y-2">
              {mine.map((c) => (
                <li key={c.id}><button onClick={() => player.current?.seek(c.time_seconds)} className="w-full rounded-md border border-border bg-background p-2.5 text-left">
                  <UserAvatar userId={c.user_id} size={22} className="mr-2 inline-flex align-middle" /><Tag className=" tabular">{fmtTime(c.time_seconds)}</Tag>{c.kind && <Tag className="ml-1.5">{FEEDBACK_KIND_LABEL[c.kind]}</Tag>}<span className="ml-2 text-xs tabular text-muted-foreground">{fmtStamp(c.created_at)}</span>{c.resolved && <span className="ml-2 text-xs text-muted-foreground">Verwerkt</span>}
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm">{c.text}</p></button></li>
              ))}
            </ol>
          )}
          {earlier.length > 0 && (
            <section aria-label="Eerdere feedback" className="space-y-2 border-t border-border pt-3">
              <h2 className="text-base font-semibold">Eerdere feedback <span className="text-muted-foreground tabular">{earlier.length}</span></h2>
              <p className="text-xs text-muted-foreground">Deze opmerkingen plaatste je bij een vorige versie. HIBE heeft ze verwerkt in de versie die je nu ziet.</p>
              <ol className="space-y-2">
                {earlier.map((c) => (
                  <li key={c.id}><button onClick={() => player.current?.seek(c.time_seconds)} className="w-full rounded-md border border-border bg-muted/50 p-2.5 text-left">
                    <UserAvatar userId={c.user_id} size={22} className="mr-2 inline-flex align-middle" /><Tag className=" tabular">{fmtTime(c.time_seconds)}</Tag><span className="ml-2 text-xs tabular text-muted-foreground">{fmtStamp(c.created_at)}</span>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">{c.text}</p></button></li>
                ))}
              </ol>
            </section>
          )}
          {canAct && (asking || mine.length > 0) && (
            <form className="mt-auto space-y-2" onSubmit={(e) => { e.preventDefault(); post(); }}>
              <div className="space-y-1.5">
                <p className="text-sm font-medium">Waar gaat je opmerking over?</p>
                <SegmentedControl label="Waar gaat je opmerking over?" className="flex w-full [&>*]:flex-1" value={(kind ?? "") as FeedbackKind} onChange={(v) => setKind(v as FeedbackKind)} options={[{ value: "edit", label: "De edit" }, { value: "subtitle", label: "De ondertiteling" }]} />
              </div>
              <Tag className=" tabular">{fmtTime(stamp ?? 0)}</Tag>
              <Textarea ref={box} value={text} onFocus={() => { if (stamp === null) { player.current?.pause(); setStamp(player.current?.time() ?? 0); } }} onChange={(e) => setText(e.target.value)} placeholder="Wat moet er anders?" aria-label="Opmerking" maxLength={4000} className="min-h-20" />
              <Button type="submit" variant="outline" className="w-full" disabled={!text.trim() || !kind}>Opmerking plaatsen</Button>
              {text.trim() && !kind && <p className="text-xs text-muted-foreground">Kies eerst of het over de edit of de ondertiteling gaat.</p>}
              <Button type="button" className={cn("w-full")} disabled={busy || mine.length === 0} onClick={() => action("feedback")}>Verstuur wijzigingen{mine.length ? ` (${mine.length})` : ""}</Button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
