// @ts-ignore -- Project server tests use Bun.
import { test, expect } from 'bun:test';
import { createHandler, parsePage } from './handler';
const entry = { id: 'one', name: 'Voorbeeld', email: 'test@example.com', phone: null, company: 'Testbedrijf', message: 'Vraag', ai_summary: 'Samenvatting', ai_summary_at: null, created_at: '2026-12-28T12:00:00Z' };
function setup(userId: string | null = 'admin-id', isAdmin = true, key: string | undefined = 'test-only-shared-key') {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  let response = new Response(JSON.stringify({ requests: [entry], next_before: 'cursor-next' }));
  const handler = createHandler({ authenticate: async () => ({ userId, isAdmin }), getKey: () => key, corsHeaders: { 'Access-Control-Allow-Origin': '*' }, fetch: (async (url, init) => { calls.push({ url: String(url), init }); return response; }) as typeof fetch });
  const run = (body: unknown = {}, auth: string | null = 'Bearer test-session') => handler(new Request('https://example.com', { method: 'POST', headers: auth ? { Authorization: auth } : {}, body: JSON.stringify(body) }));
  return { calls, run, setResponse: (r: Response) => { response = r; } };
}
test('unsigned and non-admin callers never reach the source', async () => {
  const unsigned = setup(); expect((await unsigned.run({}, null)).status).toBe(401); expect(unsigned.calls).toHaveLength(0);
  const badSession = setup(null); expect((await badSession.run()).status).toBe(401); expect(badSession.calls).toHaveLength(0);
  const client = setup('client-id', false); expect((await client.run()).status).toBe(403); expect(client.calls).toHaveLength(0);
});
test('all has_role admins reach the source via server GET and private header', async () => {
  const s = setup(); const response = await s.run();
  expect(response.status).toBe(200);
  expect(s.calls[0].url).toBe('https://jtmevhiconjytjbqpvye.supabase.co/functions/v1/list-contact-requests?limit=50');
  expect(s.calls[0].init?.method).toBe('GET');
  expect(s.calls[0].init?.headers).toEqual({ 'x-hibe-space-key': 'test-only-shared-key' });
  expect(s.calls[0].init?.redirect).toBe('error');
  expect(await response.json()).toEqual({ requests: [entry], next_before: 'cursor-next' });
});
test('opaque before cursor is forwarded without changing it', async () => {
  const s = setup(); await s.run({ before: '2026-12-27T12:00:00+01:00' });
  expect(new URL(s.calls[0].url).searchParams.get('before')).toBe('2026-12-27T12:00:00+01:00');
});
test('invalid cursors never call the source', async () => {
  for (const before of [123, '', 'x'.repeat(1001), 'abc\n']) { const s = setup(); expect((await s.run({ before })).status).toBe(400); expect(s.calls).toHaveLength(0); }
});
test('missing key fails closed', async () => {
  const s = setup('admin-id', true, ''); expect((await s.run()).status).toBe(503); expect(s.calls).toHaveLength(0);
});
test('source errors return safe errors, never raw source data', async () => {
  const s = setup(); s.setResponse(new Response('private source error', { status: 401 }));
  const response = await s.run(); expect(response.status).toBe(502); expect(await response.text()).not.toContain('private source error');
});
test('source may return empty page and null optional fields', () => {
  expect(parsePage({ requests: [], next_before: null }, null)).toEqual({ requests: [], next_before: null });
  expect(parsePage({ requests: [{ ...entry, ai_summary: null }], next_before: null }, null).requests[0].ai_summary).toBeNull();
});
test('source responses expose only requested fields and reject invalid or repeated cursors', () => {
  expect(parsePage({ requests: [{ ...entry, private_metadata: 'hidden' }], next_before: null }, null).requests[0]).not.toHaveProperty('private_metadata');
  expect(() => parsePage({ requests: [entry], next_before: 'same' }, 'same')).toThrow();
  expect(() => parsePage({ requests: [{ ...entry, created_at: 'invalid' }], next_before: null }, null)).toThrow();
});
