import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { notifyOwner } from 'npm:@lovable.dev/email-js@0.12.0';
import { parseWebsiteRequest, validApiKey, readSmallJson } from './input.ts';

Deno.serve(async (req: Request) => {
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Gebruik POST.' }, 405);
  if (!(await validApiKey(req.headers.get('x-hibe-api-key'), Deno.env.get('HIBE_REQUESTS_API_KEY')))) return json({ error: 'Geen geldige toegang.' }, 401);
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return json({ error: 'Gebruik application/json.' }, 415);
  let input;
  try { input = parseWebsiteRequest(await readSmallJson(req)); } catch (error) { return json({ error: error instanceof Error ? error.message : 'Ongeldige aanvraag.' }, 400); }
  const { trap, ...row } = input;
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  try {
    const { data, error } = await db.from('website_requests').insert(row).select('id').single();
    if (error?.code === '23505') return json({ ok: true, duplicate: true });
    if (error || !data) return json({ error: 'Opslaan niet gelukt. Probeer opnieuw met hetzelfde external_id.' }, 500);
    // A saved request remains successful even when email delivery is unavailable.
    if (!trap) {
      try { await notifyOwner({ subject: 'Nieuwe aanvraag op de HIBE-site', text: `Soort: ${row.kind === 'quote' ? 'Offerte' : 'Contact'}\nNaam: ${row.name}\nE-mail: ${row.email}\nTelefoon: ${row.phone}\nBedrijf: ${row.company}\nBron: ${row.source}\n\n${row.message}\n\nBekijk de aanvraag: https://hibespace.com/hibe/aanvragen`, replyTo: row.email }, { apiKey: Deno.env.get('LOVABLE_API_KEY'), idempotencyKey: `website-request-${data.id}` }); } catch { console.error("Owner notification unavailable; request saved."); }
    }
    return json({ ok: true }, 201);
  } catch {
    return json({ error: 'Aanvraag kon niet worden verwerkt. Probeer opnieuw met hetzelfde external_id.' }, 500);
  }
});
