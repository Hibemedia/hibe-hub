import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, FileText, Loader2, Paperclip, Send, X } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { UserAvatar } from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useClient } from "@/context/ClientContext";
import { markClientChatRead, useClientChatMessages, useClientChatThreads } from "@/hooks/useClientChat";
import { savePrivateFile, useStorageBlobUrl } from "@/hooks/useStorageBlobUrl";
import { supabase } from "@/integrations/supabase/client";
import { CHAT_BUCKET, CHAT_FILE_MAX, isInlineImage, safeFileName } from "@/lib/api-schemas/client-chat";
import { chatPreview, type ChatLine } from "@/lib/clientChat";
import { replyToClientChat } from "@/lib/client-chat.functions";
import { useSearchParams } from "@/lib/router-compat";
import { cn } from "@/lib/utils";

const time = (iso: string) => new Date(iso).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
const day = (iso: string) => new Date(iso).toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" });

const fileSize = (n: number | null | undefined) => (n == null ? "" : n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1024))} kB`);

/** A photo is shown in the conversation; any other file is a row that saves it. Both are fetched with the signed-in session. */
function Attachment({ line }: { line: ChatLine }) {
  const path = line.attachment_path ?? null;
  const name = line.attachment_name || "bestand";
  const image = isInlineImage(line.attachment_type);
  // A voice message from the phone plays here; fetched with the signed-in session like a photo.
  const audio = !image && (/^audio\//i.test(line.attachment_type ?? "") || /\.(m4a|webm|mp3|wav|ogg)$/i.test(name));
  const src = useStorageBlobUrl(CHAT_BUCKET, path, image || audio);
  if (!path) return null;
  const save = async () => {
    if (!(await savePrivateFile(CHAT_BUCKET, path, name))) toast.error("Het bestand kon niet worden opgehaald.");
  };
  if (image) {
    return (
      <button type="button" onClick={() => void save()} aria-label={`Foto ${name} downloaden`} className="mb-1 block overflow-hidden rounded-md">
        {src ? <img src={src} alt={name} className="max-h-64 max-w-full object-contain" /> : <span className="block h-32 w-48 animate-pulse bg-background/20" />}
      </button>
    );
  }
  if (audio) {
    return (
      <div className="mb-1 space-y-1">
        {src ? <audio controls preload="metadata" src={src} aria-label={`Spraakbericht ${name}`} className="h-10 w-64 max-w-full" /> : <span className="block h-10 w-64 max-w-full animate-pulse rounded-md bg-background/20" />}
        <button type="button" onClick={() => void save()} className="text-[11px] underline opacity-70">Spraakbericht downloaden</button>
      </div>
    );
  }
  return (
    <button type="button" onClick={() => void save()} aria-label={`Bestand ${name} downloaden`} className="mb-1 flex min-h-10 w-full items-center gap-2 rounded-md border border-current/20 px-2.5 py-1.5 text-left">
      <FileText className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{name}</span>
        <span className="block text-[11px] opacity-60">{fileSize(line.attachment_size)}</span>
      </span>
    </button>
  );
}

/** HIBE answers clients here; clients write from the phone app. One conversation per client, shared by the team. */
export default function HibeKlantchat() {
  const { clients } = useClient();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const clientId = params.get("klant");
  const { data: threads = [], isLoading } = useClientChatThreads();
  const { data: messages = [] } = useClientChatMessages(clientId);
  const reply = useServerFn(replyToClientChat);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const name = (id: string) => clients.find((c) => c.id === id)?.name ?? "Klant";
  const withThread = new Set(threads.map((t) => t.clientId));
  const others = clients.filter((c) => !withThread.has(c.id));
  const lastId = messages[messages.length - 1]?.id;

  // Opening a conversation, or a new message arriving while it is open, counts as read for the whole team.
  useEffect(() => {
    if (!clientId) return;
    void markClientChatRead(clientId).then(() => qc.invalidateQueries({ queryKey: ["client-chat-threads"] }));
    endRef.current?.scrollIntoView({ block: "end" });
  }, [clientId, lastId, qc]);

  const open = (id: string | null) => {
    setText("");
    setFile(null);
    setParams(id ? { klant: id } : {});
  };

  const send = async () => {
    const body = text.trim();
    if ((!body && !file) || !clientId || sending) return;
    if (file && file.size > CHAT_FILE_MAX) {
      toast.error("Het bestand is groter dan 25 MB.");
      return;
    }
    setSending(true);
    try {
      let attachment: { path: string; name: string } | undefined;
      if (file) {
        const path = `${clientId}/${crypto.randomUUID()}/${safeFileName(file.name)}`;
        const up = await supabase.storage.from(CHAT_BUCKET).upload(path, file, { contentType: file.type || "application/octet-stream" });
        if (up.error) throw up.error;
        attachment = { path, name: file.name.slice(0, 200) || "bestand" };
      }
      const res = await reply({ data: { clientId, text: body, ...(attachment ? { attachment } : {}) } });
      if (!res.ok) throw new Error("not saved");
      setText("");
      setFile(null);
      await Promise.all([qc.invalidateQueries({ queryKey: ["client-chat", clientId] }), qc.invalidateQueries({ queryKey: ["client-chat-threads"] })]);
    } catch {
      toast.error("Je bericht is niet verstuurd. Probeer het opnieuw.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-8">
      <PageHeader title="Klantchat" />
      <div className="flex h-[calc(100dvh-11rem)] overflow-hidden rounded-lg border border-border bg-card md:h-[calc(100dvh-6.5rem)]">
        <aside className={cn("w-full shrink-0 flex-col overflow-y-auto border-border p-2 md:flex md:w-72 md:border-r", clientId ? "hidden" : "flex")}>
          {isLoading && <div className="space-y-2 p-2">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-md bg-muted" />)}</div>}
          {!isLoading && threads.length === 0 && (
            <p className="px-2.5 py-3 text-sm text-muted-foreground">Nog geen berichten van klanten. Kies hieronder een klant om zelf een gesprek te beginnen.</p>
          )}
          {threads.map((t) => (
            <button key={t.clientId} onClick={() => open(t.clientId)} className={cn("flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left", t.clientId === clientId ? "bg-foreground text-background" : "hover:bg-muted")}>
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-sm", t.unread > 0 ? "font-bold" : "font-semibold")}>{name(t.clientId)}</span>
                <span className="block truncate text-xs opacity-70">{t.last.from_hibe ? "HIBE: " : ""}{chatPreview(t.last)}</span>
              </span>
              {t.unread > 0 && t.clientId !== clientId && <span className="min-w-5 rounded-full bg-lime px-1.5 text-center text-[11px] font-bold leading-5 text-lime-foreground tabular" aria-label={`${t.unread} ongelezen`}>{t.unread}</span>}
            </button>
          ))}
          {others.length > 0 && <p className="px-2.5 pb-1.5 pt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Nog geen gesprek</p>}
          {others.map((c) => (
            <button key={c.id} onClick={() => open(c.id)} className={cn("flex h-10 w-full items-center rounded-md px-2.5 text-left text-sm", c.id === clientId ? "bg-foreground text-background" : "hover:bg-muted")}>
              <span className="truncate">{c.name}</span>
            </button>
          ))}
        </aside>

        {clientId ? (
          <section className="fixed inset-0 z-50 flex min-w-0 flex-1 flex-col bg-card md:static md:z-auto" aria-label={`Gesprek met ${name(clientId)}`}>
            <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3">
              <button onClick={() => open(null)} aria-label="Terug naar lijst" className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-muted md:hidden"><ArrowLeft className="h-5 w-5" /></button>
              <h2 className="min-w-0 flex-1 truncate font-semibold">{name(clientId)}</h2>
            </header>
            <div className="flex-1 overflow-y-auto px-3 py-3 md:px-5">
              {messages.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Nog geen berichten. De klant ziet je bericht in de app onder Chat.</p>}
              {messages.map((m, i) => {
                const prev = messages[i - 1];
                const showDay = !prev || day(prev.created_at) !== day(m.created_at);
                return (
                  <div key={m.id}>
                    {showDay && <p className="my-3 text-center text-xs font-medium text-muted-foreground">{day(m.created_at)}</p>}
                    <div className={cn("flex gap-2 py-1", m.from_hibe ? "justify-end" : "justify-start")}>
                      {!m.from_hibe && <UserAvatar userId={m.sender_id} size={28} />}
                      <div className={cn("max-w-[75%] rounded-lg px-3 py-2", m.from_hibe ? "bg-foreground text-background" : "bg-muted")}>
                        <Attachment line={m} />
                        {m.body.trim() && <p className="whitespace-pre-wrap break-words text-sm">{m.body}</p>}
                        <p className="mt-1 text-right text-[11px] opacity-60">{time(m.created_at)}</p>
                      </div>
                      {m.from_hibe && <UserAvatar userId={m.sender_id} size={28} />}
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>
            <div className="shrink-0 border-t border-border p-3">
              {file && (
                <div className="mb-2 flex items-center gap-2 rounded-md bg-muted px-2.5 py-1.5 text-sm">
                  <FileText className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{file.name}</span>
                  <span className="text-xs text-muted-foreground">{fileSize(file.size)}</span>
                  <button type="button" onClick={() => setFile(null)} aria-label="Bijlage weghalen" className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-background"><X className="h-4 w-4" /></button>
                </div>
              )}
              <div className="flex items-end gap-2">
                <input ref={fileRef} type="file" className="hidden" onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
                <Button type="button" size="icon" variant="outline" aria-label="Foto of bestand toevoegen" disabled={sending} onClick={() => fileRef.current?.click()}><Paperclip className="h-4 w-4" /></Button>
                <Textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }}
                  rows={1}
                  maxLength={4000}
                  aria-label={`Bericht aan ${name(clientId)}`}
                  placeholder={`Bericht aan ${name(clientId)}`}
                  className="max-h-40 min-h-10 resize-none"
                />
                <Button size="icon" aria-label="Versturen" disabled={(!text.trim() && !file) || sending} onClick={() => void send()}>{sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}</Button>
              </div>
            </div>
          </section>
        ) : (
          <div className="hidden flex-1 items-center justify-center text-sm text-muted-foreground md:flex">Kies een klant om het gesprek te openen.</div>
        )}
      </div>
    </div>
  );
}
