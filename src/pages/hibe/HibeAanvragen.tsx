import { Navigate } from 'react-router-dom';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Inbox, FileText } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClient } from '@/context/ClientContext';
import { UserAuth } from '@/context/AuthContext.jsx';
import { PageHeader, PrimaryAction } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { uniqueRequests, nextRequestsCursor, type ContactRequestsPage } from '@/lib/contactRequests';

const fmt = (date: string) => new Date(date).toLocaleString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export default function HibeAanvragen() {
  const { isAdmin, ready } = useClient();
  const { user } = UserAuth();
  const qc = useQueryClient();
  const key = ['contact-requests', user?.id];
  const query = useInfiniteQuery({
    queryKey: key,
    enabled: ready && isAdmin && !!user?.id,
    initialPageParam: null as string | null,
    gcTime: 0,
    staleTime: 30000,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.functions.invoke('contact-requests-proxy', { body: { before: pageParam } });
      if (error) throw new Error('Aanvragen konden niet worden opgehaald.');
      if (data?.error || !Array.isArray(data?.requests)) throw new Error('Aanvragen konden niet worden opgehaald.');
      return data as ContactRequestsPage;
    },
    getNextPageParam: (last, _pages, _lastParam, allParams) => nextRequestsCursor(last, allParams),
  });
  const requests = uniqueRequests(query.data?.pages ?? []);
  if (!ready) return <p role="status" className="text-sm text-muted-foreground">Laden…</p>;
  if (!isAdmin) return <Navigate to="/" replace />;
  return <div className="space-y-4">
    <PageHeader title="Aanvragen" action={<PrimaryAction icon={RefreshCw} disabled={query.isFetching} onClick={() => qc.resetQueries({ queryKey: key, exact: true })}>Verversen</PrimaryAction>} />
    <p className="text-sm text-muted-foreground">Aanvragen van de HIBE-site, rechtstreeks uit het andere project.</p>
    {query.isPending ? <p role="status" className="text-sm text-muted-foreground">Aanvragen laden…</p> : query.isError && !query.data ? <div role="alert" className="space-y-3 rounded-lg border bg-card p-5"><p>De aanvragen konden niet worden geladen. Controleer de koppeling of probeer het opnieuw.</p><Button variant="outline" onClick={() => query.refetch()}>Opnieuw proberen</Button></div> : <>
      {!requests.length && <div className="rounded-lg border bg-card p-8 text-center"><Inbox className="mx-auto mb-3 h-7 w-7 text-muted-foreground" /><p className="font-medium">Nog geen aanvragen</p><p className="mt-1 text-sm text-muted-foreground">Nieuwe aanvragen van de HIBE-site verschijnen hier.</p></div>}
      <div className="space-y-4">{requests.map((r) => <article key={r.id} aria-label={`Aanvraag van ${r.name}`} className="min-w-0 overflow-hidden rounded-lg border bg-card">
        <div className="space-y-2 border-b bg-muted/40 p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-sm font-semibold"><FileText className="h-4 w-4 text-muted-foreground" />AI-samenvatting</h2>{r.ai_summary_at && <time dateTime={r.ai_summary_at} className="text-xs text-muted-foreground">{fmt(r.ai_summary_at)}</time>}</div>
          <p className="whitespace-pre-wrap break-words text-sm text-foreground">{r.ai_summary?.trim() || 'Nog geen AI-samenvatting beschikbaar.'}</p>
        </div>
        <div className="space-y-4 p-4 md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-words text-base font-semibold">{r.name}</h3><p className="break-words text-sm text-muted-foreground">{r.company || 'Geen bedrijf opgegeven'}</p></div><time dateTime={r.created_at} className="shrink-0 text-xs text-muted-foreground">{fmt(r.created_at)}</time></div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-xs text-muted-foreground">E-mail</dt><dd className="break-all">{r.email || 'Niet opgegeven'}</dd></div><div><dt className="text-xs text-muted-foreground">Telefoon</dt><dd className="break-words">{r.phone || 'Niet opgegeven'}</dd></div></dl>
          <div className="space-y-1"><h4 className="text-xs font-medium text-muted-foreground">Bericht</h4><p className="whitespace-pre-wrap break-words text-sm">{r.message}</p></div>
        </div>
      </article>)}</div>
      {query.isError && query.data && <p role="alert" className="text-sm text-destructive">Meer aanvragen ophalen is niet gelukt. De eerder geladen aanvragen blijven zichtbaar.</p>}
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{requests.length} aanvragen geladen</p>{query.hasNextPage && <Button variant="outline" disabled={query.isFetching} onClick={() => query.fetchNextPage()}>{query.isFetchingNextPage ? 'Meer aanvragen laden…' : 'Meer laden'}</Button>}</div>
    </>}
  </div>;
}
