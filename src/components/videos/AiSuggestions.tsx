import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Sparkles, Plus, ThumbsDown, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { errorMessage } from "@/lib/functions";
import { fmtStamp, fmtTime } from "@/lib/videos";
import { toast } from "sonner";
import { prepareAiVideo } from "@/lib/aiCopy";
import { cn } from "@/lib/utils";

/** severity/evidence/verified are missing on checks made before the two-pass check; those show as one plain list. */
export type AiSuggestion = { time_seconds: number; category: string; text: string; severity?: "fout" | "tip"; evidence?: string; verified?: boolean };
type Review = { id: string; status: string; summary: string | null; suggestions: AiSuggestion[]; error: string | null; created_at: string };
type Verdict = "used" | "useless";
const STALE_MS = 6 * 60_000;
/** A run that never reported back counts as ended, so the button comes back. */
const isRunning = (r: Review | null | undefined) => !!r && r.status === "running" && Date.now() - new Date(r.created_at).getTime() < STALE_MS;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

/** AI suggestions for one version. Kept apart from team and client comments; HIBE only. */
export function AiSuggestions({ versionId, versionNo, itemId, clientId, onSeek, onAdopt }: { versionId: string; versionNo: number; itemId: string; clientId: string; onSeek: (t: number) => void; onAdopt: (s: AiSuggestion) => Promise<boolean> }) {
  const qc = useQueryClient();
  const [starting, setStarting] = useState(false);
  const [shrink, setShrink] = useState<number | null>(null);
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
  // What the team did with each suggestion; the next checks learn from it.
  const verdictKey = ["video-ai-verdicts", review?.id];
  const { data: verdicts = {} } = useQuery({
    queryKey: verdictKey, enabled: !!review?.id,
    queryFn: async () => {
      const { data, error } = await db.from("video_ai_suggestion_feedback").select("idx,verdict").eq("review_id", review!.id);
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((r: { idx: number; verdict: Verdict }) => [r.idx, r.verdict])) as Record<number, Verdict>;
    },
  });
  const running = starting || isRunning(review);
  const start = async () => {
    setStarting(true);
    try {
      // Large videos: make a lighter copy in the browser first, so the AI can still watch the whole video.
      const light = await prepareAiVideo(versionId, setShrink);
      const { data, error } = await supabase.functions.invoke("video-ai-check", { body: { version_id: versionId, light } });
      if (error) throw new Error(await errorMessage(error));
      if (data?.error) throw new Error(data.error);
      await qc.invalidateQueries({ queryKey: key });
    } catch (e: any) { toast.error(e?.message ?? "AI-check starten lukt niet"); }
    setShrink(null); setStarting(false);
  };
  const judge = async (s: AiSuggestion, idx: number, verdict: Verdict | null) => {
    const q = verdict
      ? db.from("video_ai_suggestion_feedback").upsert({ review_id: review!.id, item_id: itemId, client_id: clientId, idx, category: s.category, text: s.text, verdict }, { onConflict: "review_id,idx" })
      : db.from("video_ai_suggestion_feedback").delete().eq("review_id", review!.id).eq("idx", idx);
    const { error } = await q;
    if (error) toast.error(error.message);
    await qc.invalidateQueries({ queryKey: verdictKey });
  };
  const adopt = async (s: AiSuggestion, idx: number) => { if (await onAdopt(s)) await judge(s, idx, "used"); };
  // The first look was saved but the re-check never reported back: show those points, marked as not re-checked.
  const partial = !!review && !running && review.status === "running" && review.suggestions.length > 0;
  const done = !!review && !running && (review.status === "done" || partial);
  const failed = review && !running && !done;
  const all = (review?.suggestions ?? []).map((s, idx) => ({ s, idx }));
  const mistakes = all.filter((x) => x.s.severity !== "tip");
  const tips = all.filter((x) => x.s.severity === "tip");
  const unchecked = partial || all.some((x) => x.s.verified === false);
  const row = ({ s, idx }: { s: AiSuggestion; idx: number }) => {
    const v = verdicts[idx];
    return (
      <li key={idx} className={cn("rounded-md border border-border bg-background p-2.5", v === "useless" && "opacity-60")}>
        <button onClick={() => onSeek(s.time_seconds)} className="block w-full text-left">
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"><Tag className="tabular">{fmtTime(s.time_seconds)}</Tag><Tag variant="neutral">{s.category}</Tag></span>
          <span className="mt-1 block whitespace-pre-wrap break-words text-sm">{s.text}</span>
          {s.evidence && <span className="mt-1 block whitespace-pre-wrap break-words text-xs text-muted-foreground">{s.evidence}</span>}
        </button>
        <div className="mt-1 flex flex-wrap gap-1">
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" disabled={v === "used"} onClick={() => adopt(s, idx)}>{v === "used" ? <Check /> : <Plus />}{v === "used" ? "Overgenomen" : "Overnemen"}</Button>
          {v !== "used" && <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" aria-pressed={v === "useless"} onClick={() => judge(s, idx, v === "useless" ? null : "useless")}><ThumbsDown />{v === "useless" ? "Niet nuttig (ongedaan maken)" : "Niet nuttig"}</Button>}
        </div>
      </li>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 border-b border-border p-3">
        <p className="text-xs text-muted-foreground">De AI bekijkt V{versionNo} twee keer en zet hier alleen punten neer die hij bij de tweede keer terugziet. De klant ziet ze niet.</p>
        <Button className="w-full" variant={review ? "outline" : "default"} disabled={running} onClick={start}>
          {running ? <Loader2 className="animate-spin" /> : <Sparkles />}{shrink !== null ? `Video verkleinen… ${Math.round(shrink * 100)}%` : running ? "AI bekijkt de video…" : review ? "Opnieuw checken" : "AI-check starten"}
        </Button>
        {shrink !== null && <p className="text-xs text-muted-foreground">Deze video is groot. Er wordt eerst een lichtere kopie gemaakt voor de AI; het origineel blijft onveranderd. Houd dit tabblad open.</p>}
        {running && shrink === null && <p className="text-xs text-muted-foreground">Dit duurt meestal een tot drie minuten. Je kunt gewoon doorwerken.</p>}
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3" aria-live="polite">
        {isLoading ? <p className="text-sm text-muted-foreground">Laden…</p>
          : !review ? <p className="text-sm text-muted-foreground">Nog geen AI-check voor deze versie.</p>
          : failed ? <p className="text-sm text-destructive">{review.error ?? "De AI-check is niet afgerond. Probeer het opnieuw."}</p>
          : done && (
            <>
              <p className="text-xs text-muted-foreground">Gecheckt {fmtStamp(review.created_at)}</p>
              {review.summary && <p className="rounded-md border border-border bg-background p-2.5 text-sm">{review.summary}</p>}
              {unchecked && <p className="text-xs text-muted-foreground">De tweede controle is niet afgerond; deze punten zijn niet nagekeken.</p>}
              {mistakes.length === 0 && <p className="text-sm text-muted-foreground">De AI heeft geen fouten gevonden.</p>}
              <ol className="space-y-2">{mistakes.map(row)}</ol>
              {tips.length > 0 && (
                <details className="rounded-md border border-border">
                  <summary className="cursor-pointer px-2.5 py-2 text-sm font-medium">Tips ({tips.length})</summary>
                  <p className="px-2.5 pb-1 text-xs text-muted-foreground">Smaak, geen fouten. Neem over wat je bruikbaar vindt.</p>
                  <ol className="space-y-2 p-2.5 pt-1">{tips.map(row)}</ol>
                </details>
              )}
              {all.length > 0 && <p className="text-xs text-muted-foreground">Met Overnemen en Niet nuttig leert de AI wat jullie wel en niet willen zien.</p>}
            </>
          )}
      </div>
    </div>
  );
}
