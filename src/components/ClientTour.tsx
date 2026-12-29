import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Lock, MessageSquare, Play, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { UserAuth } from "@/context/AuthContext.jsx";
import { useClient } from "@/context/ClientContext";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { shouldShowTour, tourSteps, TOUR_LOCKED_NOTE, type TourArt } from "@/lib/clientTour";

const db = supabase as any;
type Box = { top: number; left: number; width: number; height: number; right: number; bottom: number };

/** The menu item a step points at: the visible one (side menu or bottom bar), else the "Meer" button on a phone. */
function findTarget(target?: string): { el: HTMLElement; viaMore: boolean } | null {
  if (!target) return null;
  const visible = (sel: string) => Array.from(document.querySelectorAll<HTMLElement>(sel)).find((e) => e.getClientRects().length > 0);
  const el = visible(`[data-tour="${target}"]`);
  if (el) return { el, viaMore: false };
  const more = visible('[data-tour="more"]');
  return more ? { el: more, viaMore: true } : null;
}

/** Small picture of the review screen, with the control the step is about lit up. */
function Art({ kind }: { kind: TourArt }) {
  const lit = "ring-2 ring-lime ring-offset-2 ring-offset-card";
  return (
    <div aria-hidden className="space-y-2 rounded-lg border border-border bg-background p-3 text-xs">
      {kind !== "send" && <div className="flex h-16 items-center justify-center rounded-md bg-foreground/90"><Play className="h-5 w-5 text-background" /></div>}
      {kind !== "send" && (
        <div className="grid grid-cols-2 gap-2">
          <span className={cn("flex h-8 items-center justify-center gap-1 rounded-control bg-lime font-medium text-lime-foreground", kind === "approve" ? lit : "opacity-40")}><Check className="h-3.5 w-3.5" />Goedkeuren</span>
          <span className={cn("flex h-8 items-center justify-center gap-1 rounded-control bg-foreground font-medium text-background", kind === "ask" ? lit : "opacity-40")}><MessageSquare className="h-3.5 w-3.5" />Wijziging vragen</span>
        </div>
      )}
      {kind === "ask" && <>
        <div className="rounded-md border border-border bg-card p-2 text-muted-foreground">Wat moet er anders?</div>
        <span className="flex h-8 items-center justify-center rounded-control border border-border bg-card font-medium">Opmerking plaatsen</span>
      </>}
      {kind === "send" && <>
        {[["0:05", "Logo iets groter"], ["0:20", "Andere muziek"]].map(([t, c]) => (
          <div key={t} className="flex items-center gap-2 rounded-md border border-border bg-card p-2"><span className="rounded bg-muted px-1.5 py-0.5 tabular">{t}</span>{c}</div>
        ))}
        <span className={cn("flex h-8 items-center justify-center rounded-control bg-foreground font-medium text-background", lit)}>Verstuur wijzigingen (2)</span>
      </>}
    </div>
  );
}

/** One-time tour for client users at their first sign-in; profiles_settings.tour_seen_at remembers it across devices. */
export function ClientTour() {
  const { user } = UserAuth();
  const { isAdmin, client } = useClient();
  const qc = useQueryClient();
  const key = ["client-tour", user?.id];
  const { data, isSuccess } = useQuery({
    queryKey: key,
    enabled: !!user?.id && !isAdmin,
    queryFn: async () => {
      const { data, error } = await db.from("profiles_settings").select("tour_seen_at").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      return { seenAt: (data?.tour_seen_at ?? null) as string | null };
    },
  });
  const [i, setI] = useState(0);
  const [closed, setClosed] = useState(false);
  const open = !closed && shouldShowTour({ loaded: isSuccess, isAdmin, seenAt: data?.seenAt });
  const steps = tourSteps(!!client?.video_only);
  const step = steps[Math.min(i, steps.length - 1)]!; // the tour always has steps
  const last = i >= steps.length - 1;

  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [viaMore, setViaMore] = useState(false);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const place = useCallback(() => {
    const t = findTarget(step.target);
    const r = t?.el.getBoundingClientRect();
    setViaMore(!!t?.viaMore);
    setBox(r ? { top: r.top, left: r.left, width: r.width, height: r.height, right: r.right, bottom: r.bottom } : null);
    const h = card.current?.offsetHeight ?? 0, vw = window.innerWidth, vh = window.innerHeight;
    if (!r) return setPos({ left: "50%", top: "50%", transform: "translate(-50%, -50%)" });
    // Side menu: card to the right of the item. Bottom bar on a phone: card above it.
    if (r.bottom > vh - 90 && r.top > vh / 2 && vw < 768) return setPos({ left: 16, right: 16, bottom: vh - r.top + 14 });
    setPos({ left: r.right + 18, top: Math.max(16, Math.min(r.top - 12, vh - h - 16)) });
  }, [step.target]);
  useLayoutEffect(() => {
    if (!open) return;
    findTarget(step.target)?.el.scrollIntoView({ block: "nearest" });
    place();
    next.current?.focus();
  }, [open, i, place, step.target, step.locked, step.art]);
  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, place]);

  if (!open) return null;
  const finish = async () => {
    setClosed(true);
    const seenAt = new Date().toISOString();
    qc.setQueryData(key, { seenAt });
    await db.from("profiles_settings").upsert({ user_id: user.id, tour_seen_at: seenAt }, { onConflict: "user_id" });
  };

  return createPortal(
    <div className="fixed inset-0 z-[100]" onKeyDown={(e) => { if (e.key === "Escape") finish(); }}>
      {box
        ? <div aria-hidden className="pointer-events-none fixed rounded-lg transition-all duration-300 ease-out motion-reduce:transition-none"
            style={{ top: box.top - 4, left: box.left - 4, width: box.width + 8, height: box.height + 8, boxShadow: "0 0 0 2px hsl(var(--lime)), 0 0 0 9999px rgba(0,0,0,0.62)" }} />
        : <div aria-hidden className="fixed inset-0 bg-black/60" />}
      <div ref={card} role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text" style={pos}
        className="fixed w-[min(22rem,calc(100vw-2rem))] space-y-3 rounded-lg border border-border bg-card p-5 transition-[top,left,bottom] duration-300 ease-out motion-reduce:transition-none">
        <div className="flex items-center gap-3">
          <p className="text-xs font-medium tabular text-muted-foreground">Stap {i + 1} van {steps.length}</p>
          <div className="h-1.5 flex-1 overflow-hidden rounded-control bg-muted"><div className="h-full rounded-control bg-lime transition-[width] duration-300" style={{ width: `${((i + 1) / steps.length) * 100}%` }} /></div>
          <button aria-label="Rondleiding sluiten" onClick={finish} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><X className="h-4 w-4" /></button>
        </div>
        <div key={step.key} className="space-y-3 animate-in fade-in-0 duration-200">
          <h2 id="tour-title" className="text-lg font-semibold">{step.title}</h2>
          <p id="tour-text" className="text-sm">{step.text}{viaMore && " Op je telefoon vind je dit onder Meer."}</p>
          {step.art && <Art kind={step.art} />}
          {step.locked && <p className="flex items-start gap-2 rounded-md bg-muted p-2.5 text-sm text-muted-foreground"><Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{TOUR_LOCKED_NOTE}</p>}
        </div>
        <div className="flex items-center gap-2 pt-1">
          {!last && <Button variant="ghost" size="sm" className="mr-auto text-muted-foreground" onClick={finish}>Overslaan</Button>}
          {i > 0 && <Button variant="outline" size="sm" className={last ? "mr-auto" : ""} onClick={() => setI(i - 1)}>Vorige</Button>}
          <Button ref={next} size="sm" onClick={last ? finish : () => setI(i + 1)}>{last ? "Aan de slag" : "Volgende"}</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
