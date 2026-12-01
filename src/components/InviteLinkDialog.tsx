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
import { InviteLink, inviteLinkActive, inviteUrl } from "@/lib/inviteLink";

const fnError = async (error: any, data: any) => {
  if (data?.error) return data.error as string;
  if (!error) return null;
  try { return (await error.context?.json())?.error ?? error.message; } catch { return error.message as string; }
};

export function InviteLinkDialog({ open, onOpenChange, defaultClient }: { open: boolean; onOpenChange: (o: boolean) => void; defaultClient?: string }) {
  const { clients } = useClient();
  const qc = useQueryClient();
  const [clientId, setClientId] = useState(defaultClient ?? "");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setClientId(defaultClient ?? ""); }, [open, defaultClient]);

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
    if (msg) return toast.error(msg);
    toast.success(ok);
    qc.invalidateQueries({ queryKey: key });
  };
  const copy = async () => {
    if (!link) return;
    try { await navigator.clipboard.writeText(inviteUrl(link.token)); toast.success("Link gekopieerd"); }
    catch { toast.error("Kopiëren lukte niet, selecteer de link en kopieer hem handmatig"); }
  };
  const clientName = clients.find((c) => c.id === clientId)?.name;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Uitnodigingslink voor klant</DialogTitle>
          <DialogDescription>Stuur deze link zelf door, bijvoorbeeld via WhatsApp. De klant vult naam en e-mailadres in, kiest een wachtwoord en is meteen ingelogd.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2"><Label>Klant</Label>
            <Select value={clientId} onValueChange={setClientId}>
              <SelectTrigger aria-label="Klant voor uitnodigingslink"><SelectValue placeholder="Kies een klant" /></SelectTrigger>
              <SelectContent className="max-h-72">{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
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
        </div>
      </DialogContent>
    </Dialog>
  );
}
