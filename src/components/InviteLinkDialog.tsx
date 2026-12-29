import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useClient } from "@/context/ClientContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InviteLink, accountMessage, inviteLinkActive, inviteUrl, PORTAL_URL } from "@/lib/inviteLink";

const fnError = async (error: any, data: any) => {
  if (data?.error) return data.error as string;
  if (!error) return null;
  try { return (await error.context?.json())?.error ?? error.message; } catch { return error.message as string; }
};

export function InviteLinkDialog({ open, onOpenChange, defaultClient }: { open: boolean; onOpenChange: (o: boolean) => void; defaultClient?: string | undefined }) {
  const { clients } = useClient();
  const qc = useQueryClient();
  const [clientId, setClientId] = useState(defaultClient ?? "");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  // The temporary password comes back once and is never stored, so it lives only while the window is open.
  const [made, setMade] = useState<{ name: string; email: string; password: string } | null>(null);
  useEffect(() => { if (open) { setClientId(defaultClient ?? ""); setName(""); setEmail(""); setMade(null); } }, [open, defaultClient]);

  const key = ["invite-links", clientId];
  const { data: link, isLoading } = useQuery({
    queryKey: key,
    enabled: open && !!clientId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("client_invite_links")
        .select("id,client_id,token,expires_at,revoked_at,max_uses,used_count")
        .eq("client_id", clientId).is("revoked_at", null).order("created_at", { ascending: false }).limit(1);
      if (error) throw error;
      const l = (data?.[0] ?? null) as InviteLink | null;
      return l && inviteLinkActive(l) ? l : null;
    },
  });

  const call = async (body: Record<string, unknown>, ok: string) => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("invite-link", { body });
    setBusy(false);
    const msg = await fnError(error, data);
    if (msg) { toast.error(msg); return; }
    toast.success(ok);
    qc.invalidateQueries({ queryKey: key });
  };
  const copy = async () => {
    if (!link) return;
    try { await navigator.clipboard.writeText(inviteUrl(link.token)); toast.success("Link gekopieerd"); }
    catch { toast.error("Kopiëren lukte niet, selecteer de link en kopieer hem handmatig"); }
  };
  const createAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!clientId) { toast.error("Kies eerst een klant"); return; }
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("invite-link", { body: { action: "create_account", client_id: clientId, email, full_name: name } });
    setBusy(false);
    const msg = await fnError(error, data);
    if (msg) { toast.error(msg); return; }
    setMade({ name: name.trim(), email: data.email, password: data.password });
    qc.invalidateQueries({ queryKey: ["users"] });
  };
  const copyText = async (text: string, ok: string) => {
    try { await navigator.clipboard.writeText(text); toast.success(ok); }
    catch { toast.error("Kopiëren lukte niet, selecteer de tekst en kopieer hem handmatig"); }
  };
  const clientName = clients.find((c) => c.id === clientId)?.name;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Klant uitnodigen</DialogTitle>
          <DialogDescription>Stuur een link waarmee de klant zelf een account maakt, of maak het account hier aan en stuur de inloggegevens door.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2"><Label>Klant</Label>
            <Select value={clientId} onValueChange={setClientId}>
              <SelectTrigger aria-label="Klant voor uitnodigingslink"><SelectValue placeholder="Kies een klant" /></SelectTrigger>
              <SelectContent className="max-h-72">{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Tabs defaultValue="link">
            <TabsList>
              <TabsTrigger value="link">Uitnodigingslink</TabsTrigger>
              <TabsTrigger value="account">Account aanmaken</TabsTrigger>
            </TabsList>
            <TabsContent value="link" className="space-y-3 pt-2">
          <p className="text-sm text-muted-foreground">Stuur deze link zelf door, bijvoorbeeld via WhatsApp. De klant vult naam en e-mailadres in, kiest een wachtwoord en is meteen ingelogd.</p>
          {!clientId ? null : isLoading ? <p className="text-sm text-muted-foreground">Laden…</p> : link ? (
            <div className="space-y-3">
              <div className="space-y-2"><Label htmlFor="invite-url">Link</Label>
                <div className="flex gap-2">
                  <Input id="invite-url" readOnly value={inviteUrl(link.token)} onFocus={(e) => e.currentTarget.select()} />
                  <Button onClick={copy}><Copy className="h-4 w-4" />Kopieer</Button>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                Geldig tot {new Date(link.expires_at).toLocaleDateString("nl-NL", { day: "numeric", month: "long" })}. {link.used_count} van {link.max_uses} keer gebruikt. Iedereen met deze link krijgt toegang tot de omgeving van {clientName}.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={busy} onClick={() => call({ action: "create", client_id: clientId }, "Nieuwe link gemaakt, de oude werkt niet meer")}>Nieuwe link maken</Button>
                <Button variant="outline" disabled={busy} onClick={() => call({ action: "revoke", id: link.id }, "Link ingetrokken")}>Link intrekken</Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Er is nog geen geldige link voor {clientName}. Een link is 14 dagen geldig en werkt voor maximaal 10 personen.</p>
              <Button disabled={busy} onClick={() => call({ action: "create", client_id: clientId }, "Link gemaakt")}>Link maken</Button>
            </div>
          )}
            </TabsContent>
            <TabsContent value="account" className="space-y-3 pt-2">
              {made ? (
                <div className="space-y-3">
                  <p className="text-sm">Het account voor {made.name} is aangemaakt. Stuur deze gegevens door; bij de eerste keer inloggen kiest de klant zelf een nieuw wachtwoord.</p>
                  <dl className="space-y-2 rounded-lg bg-muted p-3 text-sm">
                    <div><dt className="text-muted-foreground">Inloggen</dt><dd>{PORTAL_URL}/login</dd></div>
                    <div><dt className="text-muted-foreground">E-mailadres</dt><dd className="break-all">{made.email}</dd></div>
                    <div><dt className="text-muted-foreground">Tijdelijk wachtwoord</dt><dd className="font-mono text-base" data-testid="temp-password">{made.password}</dd></div>
                  </dl>
                  <p className="text-sm text-muted-foreground">Het tijdelijke wachtwoord is alleen nu te zien. Kopieer het voordat je dit venster sluit.</p>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => copyText(accountMessage(made.name, made.email, made.password), "Bericht gekopieerd")}><Copy className="h-4 w-4" />Kopieer bericht</Button>
                    <Button variant="outline" onClick={() => copyText(made.password, "Wachtwoord gekopieerd")}>Kopieer alleen wachtwoord</Button>
                    <Button variant="outline" onClick={() => { setMade(null); setName(""); setEmail(""); }}>Nog een account</Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={createAccount} className="space-y-3">
                  <p className="text-sm text-muted-foreground">Wij maken het account{clientName ? ` voor ${clientName}` : ""} aan met een tijdelijk wachtwoord. Er gaat geen mail uit: je stuurt de gegevens zelf door.</p>
                  <div className="space-y-2"><Label htmlFor="account-name">Naam</Label>
                    <Input id="account-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required />
                  </div>
                  <div className="space-y-2"><Label htmlFor="account-email">E-mailadres</Label>
                    <Input id="account-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} required />
                  </div>
                  <Button type="submit" disabled={busy || !clientId}>{busy ? "Aanmaken…" : "Account aanmaken"}</Button>
                </form>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
