import { useMemo } from 'react';
import { Navigate, useSearchParams } from '@/lib/router-compat';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Inbox, FileText, Search, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClient } from '@/context/ClientContext';
import { UserAuth } from '@/context/AuthContext.jsx';
import { PageHeader, PrimaryAction } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { uniqueRequests, nextRequestsCursor, classifyRequests, filterRequests, inView, parseView, parsePeriod, KIND_LABEL, type ContactRequestsPage, type RequestKind, type RequestView, type RequestPeriod } from '@/lib/contactRequests';

const VIEWS: [RequestView, string][] = [['aanvraag', 'Klantaanvragen'], ['aanbod', 'Aanbod en sollicitaties'], ['spam', 'Spam en tests'], ['alles', 'Alles']];
const PERIODS: [RequestPeriod, string][] = [['alles', 'Alle data'], ['7', 'Laatste 7 dagen'], ['30', 'Laatste 30 dagen'], ['365', 'Laatste jaar']];
const KIND_TAG: Record<RequestKind, string> = { aanvraag: 'ui-tag ui-tag-success', aanbod: 'ui-tag ui-tag-info', spam: 'ui-tag ui-tag-danger', test: 'ui-tag' };
const selectClass = 'ui-control h-10 rounded-[12px] border border-border bg-card px-3 text-sm font-medium';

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
  const [params, setParams] = useSearchParams();
  const view = parseView(params.get('soort'));
  const period = parsePeriod(params.get('periode'));
  const q = params.get('q') ?? '';
  const phone = params.get('telefoon') === '1';
  const oldestFirst = params.get('volgorde') === 'oudste';
  const setParam = (name: string, value: string | null) => setParams((prev) => { const next = new URLSearchParams(prev); if (value) next.set(name, value); else next.delete(name); return next; }, { replace: true });
  const filtered = q || period !== 'alles' || phone;
  const loaded = useMemo(() => uniqueRequests(query.data?.pages ?? []), [query.data]);
  const verdicts = useMemo(() => classifyRequests(loaded), [loaded]);
  const requests = filterRequests(loaded, verdicts, { view, q, period, phone, oldestFirst });
  const count = (v: RequestView) => loaded.filter((r) => inView(verdicts.get(r.id)!.kind, v)).length;
  if (!ready) return <p role="status" className="text-sm text-muted-foreground">Laden…</p>;
  if (!isAdmin) return <Navigate to="/" replace />;
  return <div className="space-y-4">
    <PageHeader title="Aanvragen" action={<PrimaryAction icon={RefreshCw} disabled={query.isFetching} onClick={() => qc.resetQueries({ queryKey: key, exact: true })}>Verversen</PrimaryAction>} />
    <p className="text-sm text-muted-foreground">Aanvragen van de HIBE-site, rechtstreeks uit het andere project. Spam, tests en dubbele inzendingen worden automatisch apart gezet.</p>
    <div className="space-y-3">
      <div role="group" aria-label="Soort aanvraag" className="flex flex-wrap gap-2">{VIEWS.map(([v, label]) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setParam('soort', v === 'aanvraag' ? null : v)} className="ui-filter inline-flex items-center gap-1.5 px-3 text-sm">{label}<span className="text-xs text-muted-foreground">{count(v)}</span></button>)}</div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-56"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input type="search" aria-label="Zoeken in aanvragen" placeholder="Zoek op naam, bedrijf, e-mail of bericht" value={q} onChange={(e) => setParam('q', e.target.value || null)} className="pl-9" /></div>
        <select aria-label="Periode" value={period} onChange={(e) => setParam('periode', e.target.value === 'alles' ? null : e.target.value)} className={selectClass}>{PERIODS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
        <select aria-label="Volgorde" value={oldestFirst ? 'oudste' : 'nieuwste'} onChange={(e) => setParam('volgorde', e.target.value === 'oudste' ? 'oudste' : null)} className={selectClass}><option value="nieuwste">Nieuwste eerst</option><option value="oudste">Oudste eerst</option></select>
        <button type="button" aria-pressed={phone} onClick={() => setParam('telefoon', phone ? null : '1')} className="ui-filter h-10 px-3 text-sm">Met telefoonnummer</button>
        {filtered && <Button variant="ghost" size="sm" onClick={() => setParams((prev) => { const next = new URLSearchParams(); if (prev.get('soort')) next.set('soort', prev.get('soort')!); return next; }, { replace: true })}><X className="mr-1 h-4 w-4" />Filters wissen</Button>}
      </div>
    </div>
    {query.isPending ? <p role="status" className="text-sm text-muted-foreground">Aanvragen laden…</p> : query.isError && !query.data ? <div role="alert" className="space-y-3 rounded-lg border bg-card p-5"><p>De aanvragen konden niet worden geladen. Controleer de koppeling of probeer het opnieuw.</p><Button variant="outline" onClick={() => query.refetch()}>Opnieuw proberen</Button></div> : <>
      {!requests.length && <div className="rounded-lg border bg-card p-8 text-center"><Inbox className="mx-auto mb-3 h-7 w-7 text-muted-foreground" /><p className="font-medium">{loaded.length ? 'Geen aanvragen bij deze filters' : 'Nog geen aanvragen'}</p><p className="mt-1 text-sm text-muted-foreground">{loaded.length ? (query.hasNextPage ? 'Pas de filters aan of laad oudere aanvragen.' : 'Pas de filters aan of kies een andere soort.') : 'Nieuwe aanvragen van de HIBE-site verschijnen hier.'}</p></div>}
      <div className="space-y-4">{requests.map((r) => { const verdict = verdicts.get(r.id)!; return <article key={r.id} aria-label={`Aanvraag van ${r.name}`} className="min-w-0 overflow-hidden rounded-lg border bg-card">
        <div className="space-y-2 border-b bg-muted/40 p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-sm font-semibold"><FileText className="h-4 w-4 text-muted-foreground" />AI-samenvatting</h2>{r.ai_summary_at && <time dateTime={r.ai_summary_at} className="text-xs text-muted-foreground">{fmt(r.ai_summary_at)}</time>}</div>
          <p className="whitespace-pre-wrap break-words text-sm text-foreground">{r.ai_summary?.trim() || 'Nog geen AI-samenvatting beschikbaar.'}</p>
        </div>
        <div className="space-y-4 p-4 md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="break-words text-base font-semibold">{r.name}</h3><span className={KIND_TAG[verdict.kind]}>{KIND_LABEL[verdict.kind]}</span></div><p className="break-words text-sm text-muted-foreground">{r.company || 'Geen bedrijf opgegeven'}</p></div><time dateTime={r.created_at} className="shrink-0 text-xs text-muted-foreground">{fmt(r.created_at)}</time></div>
          {verdict.reasons.length > 0 && verdict.kind !== 'aanbod' && <p className="text-xs text-muted-foreground">Apart gezet omdat: {verdict.reasons.join(', ')}.</p>}
          <dl className="grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-xs text-muted-foreground">E-mail</dt><dd className="break-all">{r.email || 'Niet opgegeven'}</dd></div><div><dt className="text-xs text-muted-foreground">Telefoon</dt><dd className="break-words">{r.phone || 'Niet opgegeven'}</dd></div></dl>
          <div className="space-y-1"><h4 className="text-xs font-medium text-muted-foreground">Bericht</h4><p className="whitespace-pre-wrap break-words text-sm">{r.message}</p></div>
        </div>
      </article>; })}</div>
      {query.isError && query.data && <p role="alert" className="text-sm text-destructive">Meer aanvragen ophalen is niet gelukt. De eerder geladen aanvragen blijven zichtbaar.</p>}
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{requests.length} van {loaded.length} geladen aanvragen{query.hasNextPage ? '; filters zoeken alleen in wat geladen is' : ''}</p>{query.hasNextPage && <Button variant="outline" disabled={query.isFetching} onClick={() => query.fetchNextPage()}>{query.isFetchingNextPage ? 'Meer aanvragen laden…' : 'Meer laden'}</Button>}</div>
    </>}
  </div>;
}
