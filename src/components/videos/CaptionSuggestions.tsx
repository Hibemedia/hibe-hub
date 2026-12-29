import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Hash, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tag } from "@/components/ui/tag";
import { errorMessage } from "@/lib/functions";
import { prepareAiVideo } from "@/lib/aiCopy";
import { fmtStamp } from "@/lib/videos";
import { cn } from "@/lib/utils";
import { Link } from "@/lib/router-compat";
import { toast } from "sonner";

type Caption = { label: string; text: string };
type Hashtag = { tag: string; kind: "eigen" | "trend" | "onderwerp" | "niche" | "merk"; why: string };
type Row = { id: string; status: string; captions: Caption[]; hashtags: Hashtag[]; note: string | null; error: string | null; created_at: string };
// "Nu populair" only for a trend the search confirmed; "Werkt bij deze klant" comes from the client's own statistics.
const KINDS = ["eigen", "trend", "onderwerp", "niche", "merk"] as const;
const KIND_LABEL: Record<Hashtag["kind"], string> = { eigen: "Werkt bij deze klant", trend: "Nu populair", onderwerp: "Onderwerp", niche: "Branche", merk: "Merk en plaats" };
const STALE_MS = 6 * 60_000;
/** A run that never reported back counts as failed, so the button comes back. */
const isRunning = (r: Row | null | undefined) => !!r && r.status === "running" && Date.now() - new Date(r.created_at).getTime() < STALE_MS;

/** Caption and hashtag suggestion for an approved video. HIBE only; the client never sees it. */
export function CaptionSuggestions({ itemId, versionId }: { itemId: string; versionId: string }) {
  const qc = useQueryClient();
  const [starting, setStarting] = useState(false);
  const [shrink, setShrink] = useState<number | null>(null);
  const [wish, setWish] = useState("");
  const [off, setOff] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState<string | null>(null);
  const [needsInfo, setNeedsInfo] = useState<string | null>(null);
  const key = ["video-captions", itemId];
  const { data: row, isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("video_captions").select("id,status,captions,hashtags,note,error,created_at").eq("item_id", itemId).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data as unknown as Row | null;
    },
    refetchInterval: (q) => (isRunning(q.state.data as Row | null) ? 4000 : false),
  });
  const running = starting || isRunning(row);
  // Captions were saved but the hashtag search never reported back: show what is there.
  const partial = !!row && !running && row.status === "running" && row.captions.length > 0;
  const done = !!row && !running && (row.status === "done" || partial);
  const failed = row && !running && !done;
  const start = async () => {
    setStarting(true);
    try {
      const light = await prepareAiVideo(versionId, setShrink);
      const { data, error } = await supabase.functions.invoke("video-caption", { body: { version_id: versionId, light, wish: wish.trim() || undefined } });
      if (error) throw new Error(await errorMessage(error));
      if (data?.error) throw new Error(typeof data.error === "string" ? data.error : "Captionsuggestie starten lukt niet");
      // No client information and no earlier posts: nothing to write from.
      if (data?.needs_info) { setNeedsInfo(data.client ?? "deze klant"); return; }
      setNeedsInfo(null); setOff(new Set());
      await qc.invalidateQueries({ queryKey: key });
    } catch (e: any) { toast.error(e?.message ?? "Captionsuggestie starten lukt niet"); }
    finally { setShrink(null); setStarting(false); }
  };
  const tags = (row?.hashtags ?? []).filter((h) => !off.has(h.tag)).map((h) => h.tag).join(" ");
  const copy = async (id: string, text: string, what: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(id); toast.success(`${what} gekopieerd`); setTimeout(() => setCopied((c) => (c === id ? null : c)), 2000); }
    catch { toast.error("Kopiëren lukt niet in deze browser"); }
  };
  const toggle = (tag: string) => setOff((s) => { const n = new Set(s); if (n.has(tag)) n.delete(tag); else n.add(tag); return n; });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 border-b border-border p-3">
        <p className="text-xs text-muted-foreground">De AI bekijkt de video en schrijft drie captions in de stijl van eerdere posts van de klant, met hashtags die de klant al gebruikt. Alleen HIBE ziet dit.</p>
        <Input value={wish} onChange={(e) => setWish(e.target.value)} maxLength={500} disabled={running} placeholder="Extra wens (optioneel), bijv. noem de actie" aria-label="Extra wens voor de caption" />
        <Button className="w-full" variant={row ? "outline" : "default"} disabled={running} onClick={start}>
          {running ? <Loader2 className="animate-spin" /> : <Hash />}{shrink !== null ? `Video verkleinen… ${Math.round(shrink * 100)}%` : running ? "Caption wordt geschreven…" : row ? "Nieuwe suggestie" : "Caption voorstellen"}
        </Button>
        {shrink !== null && <p className="text-xs text-muted-foreground">Deze video is groot. Er wordt eerst een lichtere kopie gemaakt voor de AI; het origineel blijft onveranderd. Houd dit tabblad open.</p>}
        {running && shrink === null && <p className="text-xs text-muted-foreground">Dit duurt meestal een tot twee minuten. Je kunt gewoon doorwerken.</p>}
        {needsInfo && <p role="alert" className="rounded-md border border-border bg-muted p-2.5 text-sm">Vul eerst de klantinformatie in voor {needsInfo}. Er zijn nog geen eerdere posts om de stijl van over te nemen, en zonder die informatie zou de AI moeten raden wat het bedrijf doet. <Link to="/hibe/scripts" className="font-medium underline">Naar Scripts, knop Ideeën genereren</Link></p>}
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 md:pb-20" aria-live="polite">
        {isLoading ? <p className="text-sm text-muted-foreground">Laden…</p>
          : !row ? <p className="text-sm text-muted-foreground">Nog geen captionsuggestie voor deze video.</p>
          : failed ? <p className="text-sm text-destructive">{row.error ?? "De captionsuggestie is niet afgerond. Probeer het opnieuw."}</p>
          : done && (
            <>
              <p className="text-xs text-muted-foreground">Voorgesteld {fmtStamp(row.created_at)}</p>
              <ol className="space-y-2">
                {row.captions.map((c, i) => (
                  <li key={i} className="rounded-md border border-border bg-background p-2.5">
                    <Tag variant="neutral">{c.label}</Tag>
                    <p className="mt-1.5 whitespace-pre-wrap break-words text-sm">{c.text}</p>
                    <Button size="sm" variant="ghost" className="mt-1 h-7 px-2 text-xs" onClick={() => copy(`c${i}`, tags ? `${c.text}\n\n${tags}` : c.text, "Caption met hashtags")}>{copied === `c${i}` ? <Check /> : <Copy />}Kopieer met hashtags</Button>
                  </li>
                ))}
              </ol>
              {row.hashtags.length > 0 && (
                <section className="rounded-md border border-border bg-background p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">Hashtags</h3>
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" disabled={!tags} onClick={() => copy("tags", tags, "Hashtags")}>{copied === "tags" ? <Check /> : <Copy />}Kopieer</Button>
                  </div>
                  <p className="text-xs text-muted-foreground">Klik een hashtag weg als je hem niet wilt meekopiëren.</p>
                  {KINDS.map((k) => { const list = row.hashtags.filter((h) => h.kind === k); return list.length > 0 && (
                    <div key={k} className="mt-2">
                      <p className="text-xs font-medium text-muted-foreground">{KIND_LABEL[k]}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {list.map((h) => <button key={h.tag} type="button" title={h.why} aria-pressed={!off.has(h.tag)} onClick={() => toggle(h.tag)} className={cn("rounded-md border border-border px-2 py-1 text-xs font-medium", off.has(h.tag) ? "text-muted-foreground line-through opacity-60" : "bg-muted")}>{h.tag}</button>)}
                      </div>
                    </div>
                  ); })}
                </section>
              )}
              {row.note && <p className="break-words text-xs text-muted-foreground">{row.note}</p>}
              <p className="text-xs text-muted-foreground">Werkt bij deze klant komt uit de eigen cijfers van de klant. De andere hashtags zijn online opgezocht; kijk die even na voor je plaatst.</p>
            </>
          )}
      </div>
    </div>
  );
}
