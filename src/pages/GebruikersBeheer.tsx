import { PageHeader, PrimaryAction } from "@/components/PageHeader";
import { UserAvatar } from "@/components/UserAvatar";
import { useEffect, useState } from "react";
import { Plus, Trash2, KeyRound, Link2 } from "lucide-react";
import { InviteLinkDialog } from "@/components/InviteLinkDialog";
import { supabase } from "@/integrations/supabase/client";
import { useClient } from "@/context/ClientContext";
import { UserAuth } from "@/context/AuthContext.jsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useTeamRoles, useMyTeamRole } from "@/hooks/useTeamRole";

interface Row { id: string; email: string; full_name: string | null; client_id: string | null; created_at: string; last_active_at: string | null; role: string }

export default function GebruikersBeheer() {
  const { clients } = useClient();
  const { user } = UserAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ email: "", full_name: "", role: "client", client_id: "" });
  const [busy, setBusy] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Row | null>(null);
  const [filter, setFilter] = useState("all");
  const { data: teamRoles = {} } = useTeamRoles();
  const { role: myRole } = useMyTeamRole();
  const qc = useQueryClient();
  const setTeamRole = async (id: string, role: string) => {
    const { error } = await (supabase as any).from("team_roles").upsert({ user_id: id, role });
    if (error) return toast.error("Alleen een Beheerder kan rollen aanpassen");
    toast.success("Rol aangepast"); qc.invalidateQueries({ queryKey: ["team-roles"] });
  };

  const load = async () => {
    const [{ data: users }, { data: roles }] = await Promise.all([
      supabase.from("users").select("id,email,full_name,client_id,created_at,last_active_at").order("created_at"),
      supabase.from("user_roles").select("user_id,role"),
    ]);
    const roleOf = (id: string) => (roles ?? []).some((r) => r.user_id === id && r.role === "admin") ? "admin" : "client";
    setRows((users ?? []).map((u) => ({ ...u, role: roleOf(u.id) })));
  };
  useEffect(() => { load(); }, []);

  const invite = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("inviteUser", {
      body: { ...form, client_id: form.role === "client" ? form.client_id : null, redirect_to: `${window.location.origin}/reset-password` },
    });
    setBusy(false);
    if (error) {
      let msg = error.message;
      try { msg = (await (error as any).context?.json())?.error ?? msg; } catch { /* ignore */ }
      return toast.error(msg);
    }
    if (data?.error) return toast.error(data.error);
    toast.success(`Uitnodiging verstuurd naar ${form.email}`);
    setOpen(false); setForm({ email: "", full_name: "", role: "client", client_id: "" });
    load();
  };

  const sendReset = async (r: Row) => {
    const { error } = await supabase.auth.resetPasswordForEmail(r.email, { redirectTo: `${window.location.origin}/reset-password` });
    if (error) toast.error(error.message); else toast.success(`Resetmail verstuurd naar ${r.email}`);
  };

  const remove = async () => {
    if (!toDelete) return;
    const { data, error } = await supabase.functions.invoke("deleteUser", { body: { user_id: toDelete.id } });
    if (error || data?.error) toast.error(data?.error ?? "Verwijderen mislukt");
    else { toast.success("Toegang ingetrokken"); load(); }
    setToDelete(null);
  };

  const clientName = (id: string | null) => clients.find((c) => c.id === id)?.name ?? "–";

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 md:p-8">
      <PageHeader title="Team" action={<PrimaryAction icon={Plus} onClick={() => { setForm({ ...form, client_id: filter !== "all" && filter !== "admin" ? filter : "" }); setOpen(true); }}>Gebruiker uitnodigen</PrimaryAction>} />
      <div className="flex flex-wrap items-center gap-2">
      <Select value={filter} onValueChange={setFilter}>
        <SelectTrigger aria-label="Filter op klant" className="h-9 w-auto min-w-48"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Alle gebruikers</SelectItem>
          <SelectItem value="admin">HIBE-medewerkers</SelectItem>
          {clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name} ({rows.filter((r) => r.role === "client" && r.client_id === c.id).length})</SelectItem>)}
        </SelectContent>
      </Select>
        {myRole === "beheerder" && <Button variant="outline" className="h-9" onClick={() => setLinkOpen(true)}><Link2 className="h-4 w-4" />Uitnodigingslink voor klant</Button>}
      </div>
      <Card><CardContent className="p-0">
        <Table>
          <TableHeader><TableRow><TableHead>Gebruiker</TableHead><TableHead>Rol</TableHead><TableHead>Klant</TableHead><TableHead>Laatst actief</TableHead><TableHead className="w-28" /></TableRow></TableHeader>
          <TableBody>
            {rows.filter((r) => filter === "all" || (filter === "admin" ? r.role === "admin" : r.role === "client" && r.client_id === filter))
              .sort((a, b) => (a.role + clientName(a.client_id)).localeCompare(b.role + clientName(b.client_id))).map((r) => (
              <TableRow key={r.id}>
                <TableCell><div className="flex items-center gap-3"><UserAvatar userId={r.id} size={32} /><div><div className="font-medium">{r.full_name || r.email}</div>{r.full_name && <div className="text-xs text-muted-foreground">{r.email}</div>}</div></div></TableCell>
                <TableCell>{r.role !== "admin" ? <Badge variant="secondary">Klant</Badge> : myRole === "beheerder" && r.id !== user?.id ? (
                  <Select value={teamRoles[r.id] ?? "editor"} onValueChange={(v) => setTeamRole(r.id, v)}>
                    <SelectTrigger aria-label="Teamrol" className="h-8 w-32"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="beheerder">Beheerder</SelectItem><SelectItem value="editor">Editor</SelectItem><SelectItem value="accountmanager">Accountmanager</SelectItem></SelectContent>
                  </Select>
                ) : <Badge>{(teamRoles[r.id] ?? "editor") === "beheerder" ? "Beheerder" : teamRoles[r.id] === "accountmanager" ? "Accountmanager" : "Editor"}</Badge>}</TableCell>
                <TableCell>{r.role === "admin" ? "Alle klanten" : clientName(r.client_id)}</TableCell>
                <TableCell>{r.last_active_at ? new Date(r.last_active_at).toLocaleString("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Nog niet geregistreerd"}</TableCell>
                <TableCell className="flex gap-1">
                  <Button variant="ghost" size="icon" aria-label="Resetmail sturen" title="Resetmail sturen" onClick={() => sendReset(r)}><KeyRound className="h-4 w-4" /></Button>
                  {r.id !== user?.id && <Button variant="ghost" size="icon" aria-label="Toegang intrekken" title="Toegang intrekken" onClick={() => setToDelete(r)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent></Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Gebruiker uitnodigen</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label htmlFor="em">E-mailadres</Label><Input id="em" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="fn">Naam</Label><Input id="fn" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} maxLength={200} /></div>
            <div className="space-y-2"><Label>Rol</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="client">Klantgebruiker</SelectItem><SelectItem value="admin">HIBE-medewerker (admin)</SelectItem></SelectContent>
              </Select>
            </div>
            {form.role === "client" && (
              <div className="space-y-2"><Label>Klant</Label>
                <Select value={form.client_id} onValueChange={(v) => setForm({ ...form, client_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Kies een klant" /></SelectTrigger>
                  <SelectContent>{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter><Button onClick={invite} disabled={busy || !form.email || (form.role === "client" && !form.client_id)}>Uitnodiging versturen</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <InviteLinkDialog open={linkOpen} onOpenChange={setLinkOpen} defaultClient={filter !== "all" && filter !== "admin" ? filter : undefined} />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Toegang intrekken?</AlertDialogTitle>
            <AlertDialogDescription>{toDelete?.email} verliest direct toegang tot het portaal.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Annuleren</AlertDialogCancel><AlertDialogAction onClick={remove}>Toegang intrekken</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
