import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, BarChart3, Check, Clapperboard, FileText, Film, Home, Lock, MessageSquare, PlayCircle, User, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { UserAuth } from "@/context/AuthContext.jsx";
import { useClient } from "@/context/ClientContext";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { shouldShowTour, tourSteps } from "@/lib/clientTour";

const db = supabase as any;
const ICONS: Record<string, LucideIcon> = { welcome: PlayCircle, home: Home, videos: Film, review: Check, feedback: MessageSquare, moments: Clapperboard, scripts: FileText, branding: Archive, socials: BarChart3, more: Lock, done: User };

/** One-time tour for client users at their first sign-in; profiles_settings.tour_seen_at remembers it across devices. */
export function ClientTour() {
  const { user } = UserAuth();
  const { isAdmin, clients, clientId } = useClient();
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
  if (!open) return null;

  const steps = tourSteps(!!clients.find((c) => c.id === clientId)?.video_only);
  const step = steps[Math.min(i, steps.length - 1)];
  const Icon = ICONS[step.key] ?? PlayCircle;
  const last = i >= steps.length - 1;
  const finish = async () => {
    setClosed(true);
    const seenAt = new Date().toISOString();
    qc.setQueryData(key, { seenAt });
    await db.from("profiles_settings").upsert({ user_id: user.id, tour_seen_at: seenAt }, { onConflict: "user_id" });
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) finish(); }}>
      <DialogContent className="max-w-md gap-5" aria-describedby="tour-text">
        <div className="space-y-2 pr-6">
          <p className="text-xs font-medium tabular text-muted-foreground">Stap {i + 1} van {steps.length}</p>
          <div className="h-1.5 overflow-hidden rounded-control bg-muted"><div className="h-full rounded-control bg-lime transition-[width] duration-300" style={{ width: `${((i + 1) / steps.length) * 100}%` }} /></div>
        </div>
        <div key={step.key} className="space-y-3 animate-in fade-in-0 duration-200">
          <span className="flex h-12 w-12 items-center justify-center rounded-control bg-lime text-lime-foreground"><Icon className="h-6 w-6" aria-hidden /></span>
          <DialogTitle className="text-xl font-semibold">{step.title}</DialogTitle>
          <DialogDescription id="tour-text" className="text-sm text-foreground">{step.text}</DialogDescription>
          {step.points && (
            <ul className="space-y-2 text-sm">
              {step.points.map((p) => <li key={p} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-lime-strong" aria-hidden />{p}</li>)}
            </ul>
          )}
        </div>
        <div className="flex items-center gap-2">
          {!last && <Button variant="ghost" className="mr-auto text-muted-foreground" onClick={finish}>Overslaan</Button>}
          {i > 0 && <Button variant="outline" className={last ? "mr-auto" : ""} onClick={() => setI(i - 1)}>Vorige</Button>}
          {last ? <Button onClick={finish}>Aan de slag</Button> : <Button onClick={() => setI(i + 1)}>Volgende</Button>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
