export type ContactRequest = {
  id: string; name: string; email: string; phone: string | null; company: string | null;
  message: string; ai_summary: string | null; ai_summary_at: string | null; created_at: string;
};
export type RequestsPage = { requests: ContactRequest[]; next_before: string | null };
export type AuthResult = { userId: string | null; isAdmin: boolean };
type Dependencies = {
  authenticate: (authorization: string) => Promise<AuthResult>;
  getKey: () => string | undefined;
  fetch: typeof fetch;
  corsHeaders: Record<string, string>;
};
const UPSTREAM = 'https://jtmevhiconjytjbqpvye.supabase.co/functions/v1/list-contact-requests';
const cursor = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 1000 && !/[\x00-\x1f\x7f]/.test(v);
export function parseBefore(value: unknown): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Gebruik een JSON-object.');
  const v = (value as Record<string, unknown>).before;
  if (v === null || v === undefined) return null;
  if (!cursor(v)) throw new Error('Ongeldige before-cursor.');
  return v as string;
}
export function parsePage(value: unknown, before: string | null): RequestsPage {
  if (!value || typeof value !== 'object') throw new Error('Invalid source response');
  const v = value as Record<string, unknown>;
  if (!Array.isArray(v.requests) || v.requests.length > 50) throw new Error('Invalid requests');
  const requests = v.requests.map((raw): ContactRequest => {
    if (!raw || typeof raw !== 'object') throw new Error('Invalid request');
    const r = raw as Record<string, unknown>;
    const text = (key: string, nullable = false): string | null => {
      const x = r[key];
      if (nullable && (x === null || x === undefined)) return null;
      if (typeof x !== 'string' || x.length > 20000) throw new Error('Invalid field');
      return x;
    };
    const id = text('id')!;
    const created_at = text('created_at')!;
    const ai_summary_at = text('ai_summary_at', true);
    if (!id || !Number.isFinite(Date.parse(created_at)) || (ai_summary_at && !Number.isFinite(Date.parse(ai_summary_at)))) throw new Error('Invalid identity/date');
    return { id, name: text('name')!, email: text('email')!, phone: text('phone', true), company: text('company', true), message: text('message')!, ai_summary: text('ai_summary', true), ai_summary_at, created_at };
  });
  const next = v.next_before;
  if (next !== null && next !== undefined && (!cursor(next) || next === before)) throw new Error('Invalid next cursor');
  return { requests, next_before: next == null ? null : next as string };
}
export function createHandler(deps: Dependencies) {
  return async (req: Request): Promise<Response> => {
    const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...deps.corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    if (req.method === 'OPTIONS') return new Response('ok', { headers: deps.corsHeaders });
    if (req.method !== 'POST') return json({ error: 'Gebruik POST.' }, 405);
    const authorization = req.headers.get('Authorization') ?? '';
    if (!/^Bearer \S+$/i.test(authorization)) return json({ error: 'Niet ingelogd.' }, 401);
    let user: AuthResult;
    try { user = await deps.authenticate(authorization); } catch { return json({ error: 'Inlogcontrole mislukt.' }, 401); }
    if (!user.userId) return json({ error: 'Niet ingelogd.' }, 401);
    if (!user.isAdmin) return json({ error: 'Alleen HIBE-admins hebben toegang.' }, 403);
    let before: string | null;
    try {
      const text = await req.text();
      if (text.length > 2000) return json({ error: 'Aanvraag te groot.' }, 400);
      before = parseBefore(JSON.parse(text));
    } catch { return json({ error: 'Ongeldige aanvraag of before-cursor.' }, 400); }
    const key = deps.getKey();
    if (!key) return json({ error: 'De aanvragenkoppeling is nog niet ingesteld.' }, 503);
    const url = new URL(UPSTREAM);
    url.searchParams.set('limit', '50');
    if (before) url.searchParams.set('before', before);
    try {
      const response = await deps.fetch(url.toString(), { method: 'GET', headers: { 'x-hibe-space-key': key }, redirect: 'error', signal: AbortSignal.timeout(15000) });
      if (!response.ok) return json({ error: 'Aanvragen konden niet worden opgehaald uit de bron.' }, 502);
      return json(parsePage(await response.json(), before));
    } catch { return json({ error: 'Aanvragen ophalen is niet gelukt. Probeer opnieuw.' }, 502); }
  };
}
