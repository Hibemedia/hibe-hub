import { useEffect, useRef, useState } from "react";
import { useLocation } from "@/lib/router-compat";
import { useQueryClient } from "@tanstack/react-query";
import { Send, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { UserAuth } from "@/context/AuthContext.jsx";
import { HibbyAvatar } from "@/components/HibbyAvatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useMessages, useRooms, useUnread, markRoomRead } from "@/hooks/useChat";
import { isSendKey } from "@/lib/chat";
import { toast } from "sonner";
import { clampFab, defaultFab, panelPlacement, loadFab, saveFab, HOLD_MS, type Point, type Bounds } from "@/lib/hibbyPosition";

const db = supabase as any;

/** Screen size and where the phone's bottom menu starts (the button must stay above it). */
function readBounds(): Bounds {
  const nav = document.querySelector('nav[data-bottom-nav]');
  const r = nav?.getBoundingClientRect();
  // Until the bottom menu is on screen, assume its usual height on phone widths.
  const fallback = window.innerWidth < 768 ? window.innerHeight - 64 : window.innerHeight;
  return { width: window.innerWidth, height: window.innerHeight, floor: r && r.height > 0 ? r.top : fallback };
}

/** Button position: default bottom right above the bottom menu; hold and drag to move, remembered per device. */
function useFabPosition() {
  const [saved, setSaved] = useState<Point | null>(loadFab);
  const [bounds, setBounds] = useState<Bounds>(readBounds);
  const [dragging, setDragging] = useState(false);
  const hold = useRef<{ timer: number; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  useEffect(() => {
    const update = () => setBounds(readBounds());
    update();
    const timers = [100, 600, 2000].map((ms) => window.setTimeout(update, ms)); // the bottom menu can mount after Hibby
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => { timers.forEach((t) => window.clearTimeout(t)); window.removeEventListener("resize", update); window.removeEventListener("orientationchange", update); };
  }, []);
  const pos = saved ? clampFab(saved, bounds) : defaultFab(bounds);
  const posRef = useRef(pos); posRef.current = pos;

  const end = (e: React.PointerEvent) => {
    const h = hold.current; if (!h) return;
    window.clearTimeout(h.timer); hold.current = null;
    if (dragging) {
      setDragging(false);
      suppressClick.current = true;
      saveFab(posRef.current);
      try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    }
  };
  const handlers = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      suppressClick.current = false;
      const el = e.currentTarget, id = e.pointerId;
      const timer = window.setTimeout(() => {
        if (!hold.current) return;
        try { el.setPointerCapture(id); } catch { /* pointer already gone */ }
        setBounds(readBounds());
        setDragging(true);
        navigator.vibrate?.(15);
      }, HOLD_MS);
      hold.current = { timer, sx: e.clientX, sy: e.clientY, ox: posRef.current.x, oy: posRef.current.y, moved: false };
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      const h = hold.current; if (!h) return;
      const dx = e.clientX - h.sx, dy = e.clientY - h.sy;
      if (!dragging) { if (Math.hypot(dx, dy) > 10) { window.clearTimeout(h.timer); hold.current = null; } return; }
      setSaved(clampFab({ x: h.ox + dx, y: h.oy + dy }, bounds));
    },
    onPointerUp: end,
    onPointerCancel: end,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
  return { pos, bounds, dragging, handlers, suppressClick };
}

/** Floating personal-assistant button: opens the private Hibby conversation in a small panel, on every HIBE page. */
export function HibbyFloat() {
  const me = ((UserAuth() as any)?.user?.id as string) ?? null;
  const { pathname } = useLocation();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const { data: rooms = [] } = useRooms(!!me);
  const { data: unread = {} } = useUnread(!!me);
  const room = rooms.find((r) => r.kind === "hibby") ?? null;
  const { data: msgs = [] } = useMessages(room?.id ?? null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const { pos, bounds, dragging, handlers, suppressClick } = useFabPosition();

  useEffect(() => { if (open) endRef.current?.scrollIntoView({ block: "end", behavior: "instant" as ScrollBehavior }); }, [open, msgs.length]);

  // The chat page already shows the conversation full-screen; don't double it.
  if (pathname.startsWith("/hibe/chat") || pathname.startsWith("/hibe/klantchat")) return null;

  const ensureRoom = async (): Promise<string | null> => {
    if (room) return room.id;
    const id = crypto.randomUUID();
    const { error } = await db.from("chat_rooms").insert({ id, kind: "hibby", name: "Hibby", created_by: me });
    if (!error) {
      const { error: e2 } = await db.from("chat_members").insert({ room_id: id, user_id: me });
      if (e2) { toast.error(e2.message); return null; }
    } else { toast.error(error.message); return null; }
    await qc.invalidateQueries({ queryKey: ["chat-rooms"] });
    return id;
  };

  const toggle = async () => {
    if (suppressClick.current) { suppressClick.current = false; return; }
    if (open) return setOpen(false);
    if (room) setOpen(true); // open immediately: no network wait before the animation
    const id = room?.id ?? await ensureRoom();
    if (!id) return;
    setOpen(true);
    markRoomRead(id, me!).then(() => qc.invalidateQueries({ queryKey: ["chat-unread"] }));
    setTimeout(() => taRef.current?.focus({ preventScroll: true }), 520);
  };

  const send = async () => {
    const body = text.trim();
    if (!body || busy || !room) return;
    setBusy(true);
    try {
      const { error } = await db.from("chat_messages").insert({ room_id: room.id, user_id: me, body, image_path: null, mentions: [] });
      if (error) throw error;
      setText("");
      qc.invalidateQueries({ queryKey: ["chat-messages", room.id] });
      await supabase.functions.invoke("hibby", { body: { room_id: room.id } });
      qc.invalidateQueries({ queryKey: ["chat-messages", room.id] });
    } catch (e: any) { toast.error(e.message ?? "Versturen lukte niet"); }
    setBusy(false);
  };

  const count = room ? unread[room.id] ?? 0 : 0;
  const panelSize = { width: Math.min(352, bounds.width - 32), height: Math.min(480, bounds.height * 0.7) };
  const panel = panelPlacement(pos, panelSize, bounds);

  return (
    <>
      {open && room && (
        <section aria-label="Gesprek met Hibby" style={{ left: panel.x, top: panel.y, width: panelSize.width, height: panelSize.height, transformOrigin: `${pos.x + 28 - panel.x}px ${pos.y + 28 - panel.y}px` }} className="hibby-genie fixed z-[70] flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-lg">
          <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-border px-3">
            <HibbyAvatar size={26} thinking={busy} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-tight">Hibby</p>
              <p className="text-xs text-muted-foreground leading-tight">Je persoonlijke assistent</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Sluiten" className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-muted"><X className="h-4 w-4" /></button>
          </header>
          <div className="flex-1 overflow-y-auto px-3 py-3">
            {msgs.length === 0 && <p className="px-2 py-6 text-center text-sm text-muted-foreground">Vraag Hibby iets of laat hem iets regelen. Bijvoorbeeld: "Wanneer kan ik met Jeroen overleggen?" of "Maak een taak: offerte sturen, morgen".</p>}
            {msgs.map((m) => {
              const mine = m.user_id === me;
              return (
                <div key={m.id} className={`mb-2 flex gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                  {!mine && <HibbyAvatar size={24} />}
                  <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${mine ? "bg-foreground text-background" : "bg-muted"}`}>
                    <p className="whitespace-pre-wrap break-words">{m.body}</p>
                    <p className={`mt-0.5 text-[10px] ${mine ? "opacity-60" : "text-muted-foreground"}`}>{new Date(m.created_at).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}</p>
                  </div>
                </div>
              );
            })}
            {busy && <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground"><HibbyAvatar size={24} thinking /><span className="animate-pulse">Hibby denkt na…</span></div>}
            <div ref={endRef} />
          </div>
          <div className="shrink-0 border-t border-border p-2.5">
            <div className="flex items-end gap-2">
              <Textarea ref={taRef} rows={1} value={text} onChange={(e) => setText(e.target.value)} aria-label="Bericht aan Hibby"
                onKeyDown={(e) => { if (isSendKey(e.nativeEvent as any)) { e.preventDefault(); send(); } }}
                placeholder="Vraag het aan Hibby…" className="max-h-28 min-h-9 resize-none" />
              <Button size="icon" aria-label="Versturen" disabled={!text.trim() || busy} onClick={send}><Send className="h-4 w-4" /></Button>
            </div>
          </div>
        </section>
      )}
      <button onClick={toggle} {...handlers} aria-label="Hibby, je persoonlijke assistent" title="Houd ingedrukt om te verplaatsen" data-open={open || undefined} data-dragging={dragging || undefined} style={{ left: pos.x, top: pos.y, touchAction: "none", WebkitTouchCallout: "none" } as React.CSSProperties} className="hibby-fab fixed z-[70] flex h-14 w-14 select-none items-center justify-center rounded-full [&_img]:pointer-events-none">
        <HibbyAvatar size={56} className="hibby-bob ring-2 ring-lime" thinking={busy} />
        {!open && count > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-foreground px-1 text-center text-[11px] font-bold leading-5 text-background tabular" aria-label={`${count} ongelezen`}>{count}</span>}
      </button>
    </>
  );
}
