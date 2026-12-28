import { useState } from 'react';
import { useSearchParams, Navigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Plug, Inbox } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useMyTeamRole } from '@/hooks/useTeamRole';
import { PageHeader, PrimaryAction } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Tag } from '@/components/ui/tag';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { toast } from 'sonner';

const statuses = { new: 'Nieuw', in_progress: 'In behandeling', done: 'Afgerond' } as const;
type Status = keyof typeof statuses;
type Entry = { id: string; created_at: string; name: string; email: string; phone: string; company: string; kind: 'contact' | 'quote'; message: string; source: string; status: Status };
const PAGE_SIZE = 25;
const db = supabase as any;
export default function HibeAanvragen() {
  const { role, isLoading } = useMyTeamRole();
  const [params, setParams] = useSearchParams();
  const filter = Object.prototype.hasOwnProperty.call(statuses, params.get('status') ?? '') ? params.get('status')! : 'all';
  const rawPage = Number(params.get('page') ?? 0);
  const page = Number.isSafeInteger(rawPage) && rawPage >= 0 && rawPage < 100000 ? rawPage : 0;
  const [integration, setIntegration] = useState(false);
  const [selected, setSelected] = useState<Entry | null>(null);
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['website-requests', filter, page], enabled: role === 'beheerder', refetchOnWindowFocus: true, queryFn: async () => {
    let q = db.from('website_requests').select('id,created_at,name,email,phone,company,kind,message,source,status', { count: 'exact' }).order('created_at', { ascending: false }).order('id', { ascending: false });
    if (filter !== 'all') q = q.eq('status', filter);
    const { data, error, count } = await q.range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
    if (error) throw error;
    return { rows: (data ?? []) as Entry[], count: count ?? 0 };
  }});
  const update = useMutation({ mutationFn: async ({ id, status }: { id: string; status: Status }) => {
    const { data, error } = await db.from('website_requests').update({ status }).eq('id', id).select('id').single();
    if (error || !data) throw error ?? new Error('Niet opgeslagen');
    return { id, status };
  }, onSuccess: ({ id, status }) => { qc.invalidateQueries({ queryKey: ['website-requests'] }); setSelected((s) => s?.id === id ? { ...s, status } : s); toast.success('Status opgeslagen'); }, onError: () => toast.error('De status kon niet worden opgeslagen. Probeer opnieuw.') });
  const setPage = (n: number) => setParams((p) => { p.set('page', String(n)); return p; });
  if (isLoading) return <p className="text-sm text-muted-foreground">Laden…</p>;
  if (role !== 'beheerder') return <Navigate to="/hibe" replace />;
  return <div className="space-y-4">
    <PageHeader title="Aanvragen" action={<PrimaryAction icon={Plug} onClick={() => setIntegration(true)}>Website koppelen</PrimaryAction>} />
    <div className="flex flex-wrap items-center gap-3">
      <Select value={filter} onValueChange={(v) => setParams((p) => { if (v === 'all') p.delete('status'); else p.set('status', v); p.delete('page'); return p; })}>
        <SelectTrigger aria-label="Aanvragen filteren" className="w-48"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="all">Alle aanvragen</SelectItem>{Object.entries(statuses).map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}</SelectContent>
      </Select>
      <span className="text-sm text-muted-foreground">Contact- en offerteaanvragen van jullie website</span>
      <Button variant="outline" className="ml-auto" disabled={query.isFetching} onClick={() => query.refetch()}><RefreshCw className="h-4 w-4" />Verversen</Button>
    </div>
    {query.isPending ? <p role="status" className="text-sm text-muted-foreground">Aanvragen laden…</p> : query.isError ? <div role="alert" className="rounded-lg border bg-card p-5"><p>De aanvragen konden niet worden geladen.</p><Button variant="outline" className="mt-3" onClick={() => query.refetch()}>Opnieuw proberen</Button></div> : <>
      {!query.data?.rows.length ? <div className="rounded-lg border bg-card p-8 text-center"><Inbox className="mx-auto mb-3 h-7 w-7 text-muted-foreground" /><p className="font-medium">Geen aanvragen voor deze selectie</p><p className="mt-1 text-sm text-muted-foreground">Na het koppelen van jullie website verschijnen nieuwe aanvragen hier.</p></div> : <div className="divide-y rounded-lg border bg-card">{query.data.rows.map((r) => <button key={r.id} onClick={() => setSelected(r)} className="flex w-full flex-wrap items-center gap-3 p-4 text-left transition-colors hover:bg-muted/50">
        <div className="min-w-0 flex-1 basis-48"><p className="truncate font-semibold">{r.name}{r.company ? <span className="ml-2 text-sm font-normal text-muted-foreground">{r.company}</span> : null}</p><p className="truncate text-sm text-muted-foreground">{r.message}</p></div>
        <Tag>{r.kind === 'quote' ? 'Offerte' : 'Contact'}</Tag><Tag variant={r.status === 'new' ? 'warning' : r.status === 'done' ? 'success' : 'info'}>{statuses[r.status]}</Tag><time className="text-xs text-muted-foreground" dateTime={r.created_at}>{new Date(r.created_at).toLocaleString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>
      </button>)}</div>}
      <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground"><span>{query.data?.count ?? 0} aanvragen · pagina {page + 1}</span><div className="flex gap-2"><Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Vorige</Button><Button variant="outline" disabled={(page + 1) * PAGE_SIZE >= (query.data?.count ?? 0)} onClick={() => setPage(page + 1)}>Volgende</Button></div></div>
    </>}
    <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null); }}><DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>{selected?.name}</DialogTitle><DialogDescription>{selected?.kind === 'quote' ? 'Offerteaanvraag' : 'Contactaanvraag'}{selected?.company ? ` · ${selected.company}` : ''}</DialogDescription></DialogHeader>{selected && <div className="space-y-4"><dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm"><dt className="text-muted-foreground">E-mail</dt><dd className="break-all">{selected.email}</dd>{selected.phone && <><dt className="text-muted-foreground">Telefoon</dt><dd>{selected.phone}</dd></>}{selected.source && <><dt className="text-muted-foreground">Bron</dt><dd className="break-all">{selected.source}</dd></>}</dl><p className="whitespace-pre-wrap break-words rounded-lg bg-muted p-4 text-sm">{selected.message}</p><Select value={selected.status} disabled={update.isPending} onValueChange={(v) => update.mutate({ id: selected.id, status: v as Status })}><SelectTrigger aria-label="Opvolgstatus"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(statuses).map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}</SelectContent></Select></div>}</DialogContent></Dialog>
    <Dialog open={integration} onOpenChange={setIntegration}><DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>Website koppelen</DialogTitle><DialogDescription>Laat het bestaande formulier aanvragen veilig doorsturen naar HIBE.</DialogDescription></DialogHeader><div className="space-y-4 text-sm"><p>De server achter jullie website verstuurt een POST-aanvraag naar de Lovable Cloud-functie <code>website-requests</code>. De beveiligde sleutel staat in <code>HIBE_REQUESTS_API_KEY</code> en hoort uitsluitend op die server, nooit in de zichtbare websitecode.</p><p>Gebruik <code>Content-Type: application/json</code> en de header <code>x-hibe-api-key</code>. Verstuur deze velden:</p><div className="overflow-x-auto rounded-lg bg-muted p-4"><pre className="text-xs">{JSON.stringify({ external_id: 'unieke-inzending-id', kind: 'contact', name: 'Naam bezoeker', email: 'bezoeker@example.com', phone: '', company: '', message: 'Bericht van de bezoeker', source: 'contactformulier' }, null, 2)}</pre></div><p><code>kind</code> is <code>contact</code> of <code>quote</code>. Gebruik bij een herhaalde poging hetzelfde <code>external_id</code>, zodat de aanvraag niet dubbel binnenkomt. Optioneel: <code>trap</code> als onzichtbaar antispamveld; ingevulde inzendingen worden opgeslagen maar niet gemaild.</p><p>Nieuwe aanvragen komen in dit overzicht. E-mailmeldingen gaan naar de projecteigenaar op diens Lovable-inlogadres. De websitekoppeling is pas actief zodra het formulier is aangesloten.</p></div></DialogContent></Dialog>
  </div>;
}
