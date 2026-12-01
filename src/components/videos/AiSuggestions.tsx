import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Sparkles, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { errorMessage } from "@/lib/functions";
import { fmtStamp, fmtTime } from "@/lib/videos";
import { toast } from "sonner";
import { invokeVideo } from "@/lib/r2Upload";
import { makeLightCopy, needsLightCopy } from "@/lib/lightVideo";

export type AiSuggestion = { time_seconds: number; category: string; text: string };
type Review = { id: string; status: string; summary: string | null; suggestions: AiSuggestion[]; error: string | null; created_at: string };
const STALE_MS = 4 * 60_000;
/** A run that never reported back counts as failed, so the button comes back. */
const isRunning = (r: Review | null | undefined) => !!r && r.status === "running" && Date.now() - new Date(r.created_at).getTime() < STALE_MS;

/** AI suggestions for one version. Kept apart from team and client comments; HIBE only. */
export function AiSuggestions({ versionId, versionNo, onSeek, onAdopt }: { versionId: string; versionNo: number; onSeek: (t: number) => void; onAdopt: (s: AiSuggestion) => Promise<boolean> }) {
  const qc = useQueryClient();
  const [starting, setStarting] = useState(false);
  const [shrink, setShrink] = useState<number | null>(null);
  const [adopted, setAdopted] = useState<Set<string>>(new Set());
  const key = ["video-ai-reviews", versionId];
  const { data: review, isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("video_ai_reviews").select("id,status,summary,suggestions,error,created_at").eq("version_id", versionId).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data as unknown as Review | null;
    },
    refetchInterval: (q) => (isRunning(q.state.data as Review | null) ? 4000 : false),
  });
  const running = starting || isRunning(review);
  const start = async () => {
    setStarting(true);
    try {
      // Large videos: make a lighter copy in the browser first, so the AI can still watch the whole video.
      const { data: ver, error: verError } = await supabase.from("video_versions").select("size_bytes").eq("id", versionId).maybeSingle();
      if (verError) throw verError;
      const light = needsLightCopy(ver?.size_bytes);
      if (light) {
        setShrink(0);
        const { url } = await invokeVideo<{ url: string }>({ action: "play_url", version_id: versionId });
        const copy = await makeLightCopy(url, setShrink);
        const put = await invokeVideo<{ url: string }>({ action: "ai_copy_put", version_id: versionId });
        const up = await fetch(put.url, { method: "PUT", body: copy });
        if (!up.ok) throw new Error("De verkleinde video kon niet worden klaargezet.");
        setShrink(null);
      }
      const { data, error } = await supabase.functions.invoke("video-ai-check", { body: { version_id: versionId, light } });
      if (error) throw new Error(await errorMessage(error));
      if (data?.error) throw new Error(data.error);
      await qc.invalidateQueries({ queryKey: key });
    } catch (e: any) { toast.error(e?.message ?? "AI-check starten lukt niet"); }
    setShrink(null); setStarting(false);
  };
  const adopt = async (s: AiSuggestion, k: string) => { if (await onAdopt(s)) setAdopted((a) => new Set(a).add(k)); };
  const failed = review && !running && review.status !== "done";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 border-b border-border p-3">
        <p className="text-xs text-muted-foreground">De AI bekijkt V{versionNo} en zet hier suggesties neer. Ze staan los van jullie opmerkingen en de klant ziet ze niet.</p>
        <Button className="w-full" variant={review ? "outline" : "default"} disabled={running} onClick={start}>
          {running ? <Loader2 className="animate-spin" /> : <Sparkles />}{shrink !== null ? `Video verkleinen… ${Math.round(shrink * 100)}%` : running ? "AI bekijkt de video…" : review ? "Opnieuw checken" : "AI-check starten"}
        </Button>
        {shrink !== null && <p className="text-xs text-muted-foreground">Deze video is groot. Er wordt eerst een lichtere kopie gemaakt voor de AI; het origineel blijft onveranderd. Houd dit tabblad open.</p>}
        {running && shrink === null && <p className="text-xs text-muted-foreground">Dit duurt meestal een halve tot twee minuten. Je kunt gewoon doorwerken.</p>}
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3" aria-live="polite">
        {isLoading ? <p className="text-sm text-muted-foreground">Laden…</p>
          : !review ? <p className="text-sm text-muted-foreground">Nog geen AI-check voor deze versie.</p>
          : failed ? <p className="text-sm text-destructive">{review.error ?? "De AI-check is niet afgerond. Probeer het opnieuw."}</p>
          : review.status === "done" && (
            <>
              <p className="text-xs text-muted-foreground">Gecheckt {fmtStamp(review.created_at)}</p>
              {review.summary && <p className="rounded-md border border-border bg-background p-2.5 text-sm">{review.summary}</p>}
              {review.suggestions.length === 0 && <p className="text-sm text-muted-foreground">De AI heeft geen verbeterpunten gevonden.</p>}
              <ol className="space-y-2">
                {review.suggestions.map((s, i) => { const k = `${review.id}:${i}`; return (
                  <li key={k} className="rounded-md border border-border bg-background p-2.5">
                    <button onClick={() => onSeek(s.time_seconds)} className="block w-full text-left">
                      <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"><Tag className="tabular">{fmtTime(s.time_seconds)}</Tag><Tag variant="neutral">{s.category}</Tag></span>
                      <span className="mt-1 block whitespace-pre-wrap break-words text-sm">{s.text}</span>
                    </button>
                    <Button size="sm" variant="ghost" className="mt-1 h-7 px-2 text-xs" disabled={adopted.has(k)} onClick={() => adopt(s, k)}><Plus />{adopted.has(k) ? "Overgenomen" : "Overnemen als interne opmerking"}</Button>
                  </li>
                ); })}
              </ol>
            </>
          )}
      </div>
    </div>
  );
}
