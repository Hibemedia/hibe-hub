// AI-check: a video-capable model watches one uploaded version and writes suggestions to video_ai_reviews.
// HIBE only. Suggestions live apart from video_comments, so they never mix with team or client feedback.
// Two passes: the first lists points with evidence, the second re-watches and drops what it cannot confirm.
// Each pass is its own invocation (the first calls this function again with `verify`): one invocation cannot hold
// the inline video for two model calls without running out of memory.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { streamChatCompletion, GatewayError } from 'npm:@lovable.dev/ai-gateway@0.1.19'
import type {} from '../_shared/ai-gateway/models.d.ts'
import { toDataUrl, TooLarge, MAX_VIDEO_BYTES as MAX_BYTES } from '../_shared/videoDataUrl.ts'

const URL_ = Deno.env.get('SUPABASE_URL')!
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
// Compared with a heavier model on real videos (Dec 2026): no fewer false points, a few times the cost.
const MODEL = 'google/gemini-3.8-flash'
// light: the browser uploaded a smaller copy of a large video; watch that one instead of the original.
const Body = z.object({ version_id: z.string().uuid(), light: z.boolean().optional(), verify: z.string().uuid().optional() })
const CATEGORIES = ['ondertiteling', 'tekst', 'montage', 'geluid', 'beeld', 'stijl', 'overig'] as const
const SEVERITIES = ['fout', 'tip'] as const

const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['summary', 'suggestions'],
  properties: {
    summary: { type: 'string' },
    suggestions: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['time_seconds', 'category', 'severity', 'text', 'evidence'],
      properties: { time_seconds: { type: 'number' }, category: { type: 'string', enum: [...CATEGORIES] }, severity: { type: 'string', enum: [...SEVERITIES] }, text: { type: 'string' }, evidence: { type: 'string' } } } },
  },
}
const Out = z.object({
  summary: z.string().max(2000).catch(''),
  suggestions: z.array(z.object({ time_seconds: z.number().min(0).catch(0), category: z.enum(CATEGORIES).catch('overig'), severity: z.enum(SEVERITIES).catch('tip'), text: z.string().min(1).max(1000), evidence: z.string().max(1000).catch('') })).max(30).catch([]),
})
const VERIFY_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['checks'],
  properties: { checks: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['index', 'confirmed', 'seen'], properties: { index: { type: 'integer' }, confirmed: { type: 'boolean' }, seen: { type: 'string' } } } } },
}
const Verify = z.object({ checks: z.array(z.object({ index: z.number().int(), confirmed: z.boolean(), seen: z.string().catch('') })).catch([]) })

const SYSTEM = `Je bent de eindcontroleur van HIBE, een Nederlands social-media bureau dat korte verticale video's maakt. Je kijkt de hele video met beeld en geluid en meldt alleen wat de editor echt moet aanpassen.

Elk punt is een "fout" of een "tip".
fout = aantoonbaar mis, iedereen die op dat tijdstip kijkt ziet of hoort het:
- spel- of typfout in ondertiteling of titel;
- ondertiteling wijkt af van wat er gezegd wordt (woord mist, verkeerd woord, stopwoord als "uh" staat er nog in);
- ondertiteling of titel valt buiten beeld, wordt afgesneden of is onleesbaar tegen de achtergrond;
- zwart of bevroren beeld, een los achtergebleven fragment, een flits van minder dan een halve seconde;
- geluid valt weg, kraakt of overstuurt, muziek overstemt de stem;
- de video of een zin wordt abrupt afgekapt;
- een naam of vakterm staat anders dan in het script;
- iets wijkt af van de vastgelegde CapCut-stijl van de klant.
tip = smaak of advies (hook, tempo, kleur, belichting, muziekkeuze). Hooguit 3 tips, alleen als je precies kunt zeggen wat er anders moet.

Bewijs is verplicht in "evidence":
- bij ondertiteling en tekst letterlijk: Op beeld: "…" | Gezegd: "…" (of bij een spelfout: Op beeld: "…" | Moet zijn: "…");
- bij de rest: wat je precies ziet of hoort en hoe lang het duurt.
Kun je het bewijs niet letterlijk geven, noem het punt dan niet.

Dit meld je NIET:
- datums, jaartallen, prijzen, feiten of actualiteit in de video. Je kent de werkelijkheid buiten de video niet; de datum van vandaag staat in de context en een datum in de toekomst of dit jaar is normaal.
- inhoudelijke of creatieve keuzes van de klant: wat er gezegd wordt, taalgebruik, grof taalgebruik, humor, Engels en Nederlands door elkaar, dialect.
- iets dat "ontbreekt" (naambalk, logo, call-to-action, intro, outro, muziek) tenzij de CapCut-stijl of het script het voorschrijft.
- bij een montage zonder definitieve ondertiteling: alles over ondertiteling. Die komt later in CapCut.
- ingebrande tekst in beeldmateriaal van derden, tenzij het de eigen ondertiteling onleesbaar maakt.
- complimenten, algemene tips, herhalingen van hetzelfde punt, en alles onder "Niet nuttig volgens het team".
- ondertiteling die spreektaal bewust netjes maakt ("hun" wordt "zij", "eigens" wordt "eigen"). Meld alleen een woord dat ontbreekt, verkeerd is of de betekenis verandert.
- lip-sync of nasynchronisatie, tenzij het geluid hoorbaar verschoven is.

Schrijf zoals het team zelf opmerkingen schrijft: kort, in het Nederlands, als opdracht aan de editor ("uh moet hier weg", "muziek mag wat zachter"). Eén punt per regel, met het tijdstip in seconden waarop het begint. Maximaal 10 fouten. Is er niets aan te merken, geef dan een lege lijst: dat is een goed antwoord.
summary: één of twee zinnen met je totaalindruk, zonder punten te herhalen.`

const VERIFY_SYSTEM = `Je controleert een lijst opmerkingen van een collega tegen de video. Bekijk voor elk punt de video rond het genoemde tijdstip (drie seconden ervoor en erna), met beeld en geluid.
confirmed is alleen true als je het zelf precies zo ziet of hoort. Bij ondertiteling en tekst: lees letter voor letter wat er op beeld staat en luister wat er gezegd wordt; klopt de bewering van je collega niet exact, dan is het false. Bij twijfel: false.
seen: wat jij op dat moment letterlijk ziet of hoort, in een paar woorden.
Geef voor elk punt precies één regel terug met hetzelfde index-nummer. Voeg geen nieuwe punten toe.`

function errorText(e: unknown) {
  if (e instanceof TooLarge) return 'Deze video is ook na verkleinen te groot voor de AI-check.'
  if (e instanceof GatewayError) {
    if (e.httpStatus === 402) return 'AI-tegoed is op.'
    if (e.httpStatus === 429) return 'De AI is even te druk. Probeer het zo opnieuw.'
    if (e.httpStatus === 413) return 'Deze video is te groot voor de AI-check.'
    return `De AI kon deze video niet bekijken (${e.code}).`
  }
  return 'De AI-check is mislukt.'
}
const short = (t: string, n: number) => t.replace(/\s+/g, ' ').trim().slice(0, n)
const lines = (items: string[]) => [...new Set(items.filter(Boolean))].map((t) => `- ${t}`).join('\n')

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const auth = req.headers.get('Authorization') ?? ''
  const user = createClient(URL_, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } })
  const { data: u } = await user.auth.getUser(auth.replace('Bearer ', ''))
  if (!u?.user) return json({ error: 'Niet ingelogd' }, 401)
  const db = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: isAdmin } = await db.rpc('has_role', { _user_id: u.user.id, _role: 'admin' })
  if (!isAdmin) return json({ error: 'Geen toegang' }, 403)
  const p = Body.safeParse(await req.json().catch(() => null))
  if (!p.success) return json({ error: p.error.flatten().fieldErrors }, 400)

  const { data: ver } = await db.from('video_versions').select('id,item_id,version,upload_status,source,size_bytes,mime_type').eq('id', p.data.version_id).maybeSingle()
  if (!ver || ver.upload_status !== 'ready') return json({ error: 'Versie niet gevonden' }, 404)
  const light = p.data.light === true
  if (!light && (ver.size_bytes ?? 0) > MAX_BYTES) return json({ error: `Deze video is ${Math.round((ver.size_bytes ?? 0) / 1048576)} MB. De AI-check kan nu video's tot ${Math.round(MAX_BYTES / 1048576)} MB bekijken.` }, 413)
  const { data: item } = await db.from('video_items').select('title,client_id').eq('id', ver.item_id).maybeSingle()
  if (!item) return json({ error: 'Video niet gevonden' }, 404)
  const verifyId = p.data.verify
  if (!verifyId) {
  // One check at a time per version: a second click must not start (and bill) a second run.
  const { data: busy } = await db.from('video_ai_reviews').select('id').eq('version_id', ver.id).eq('status', 'running').gt('created_at', new Date(Date.now() - 4 * 60_000).toISOString()).limit(1)
  if (busy?.length) return json({ id: busy[0].id, running: true })
  // One video at a time overall: two videos in memory at once exceed the function's memory and both checks die.
  const { data: other } = await db.from('video_ai_reviews').select('id').eq('status', 'running').gt('created_at', new Date(Date.now() - 3 * 60_000).toISOString()).limit(1)
  if (other?.length) return json({ error: 'Er loopt al een AI-check op een andere video. Probeer het over een paar minuten opnieuw.' }, 409)
  }

  // What the checker may know besides the video: the client, the script, and what the team itself finds worth mentioning.
  const [{ data: client }, { data: edit }, { data: teamNotes }, { data: verdicts }] = await Promise.all([
    db.from('clients').select('name,capcut_style,brief').eq('id', item.client_id).maybeSingle(),
    db.from('edits').select('scripts(title,body)').eq('video_item_id', ver.item_id).not('script_id', 'is', null).limit(1).maybeSingle(),
    db.from('video_comments').select('text,video_items!inner(client_id)').eq('internal', true).order('created_at', { ascending: false }).limit(60),
    db.from('video_ai_suggestion_feedback').select('text,verdict,client_id').order('created_at', { ascending: false }).limit(120),
  ])
  // deno-lint-ignore no-explicit-any
  const script = (edit as any)?.scripts as { title: string; body: string } | null | undefined
  // deno-lint-ignore no-explicit-any
  const ownFirst = <T,>(rows: T[] | null, clientOf: (r: T) => any) => [...(rows ?? [])].sort((a, b) => Number(clientOf(b) === item.client_id) - Number(clientOf(a) === item.client_id))
  // deno-lint-ignore no-explicit-any
  const examples = lines(ownFirst(teamNotes, (r: any) => r.video_items?.client_id).map((r) => short(r.text, 160)).slice(0, 15))
  const sorted = ownFirst(verdicts, (r) => r.client_id)
  const useless = lines(sorted.filter((r) => r.verdict === 'useless').map((r) => short(r.text, 200)).slice(0, 15))
  const used = lines(sorted.filter((r) => r.verdict === 'used').map((r) => short(r.text, 200)).slice(0, 10))

  // Short-lived signed link from the existing video function, with the caller's own session.
  const play = await fetch(`${URL_}/functions/v1/r2-video`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: auth }, body: JSON.stringify({ action: light ? 'ai_copy_url' : 'play_url', version_id: ver.id }) })
  const { url } = await play.json().catch(() => ({ url: null }))
  if (!play.ok || !url) return json({ error: 'Video kon niet worden geopend' }, 502)

  type S = z.infer<typeof Out>['suggestions'][number] & { verified?: boolean }
  let row: { id: string } | null = null, pending: S[] = []
  if (verifyId) {
    // Second look: re-check the points the first look saved on this review.
    const { data: r } = await db.from('video_ai_reviews').select('id,status,suggestions').eq('id', verifyId).eq('version_id', ver.id).maybeSingle()
    if (!r || r.status !== 'running') return json({ error: 'AI-check niet gevonden' }, 404)
    row = { id: r.id }; pending = (r.suggestions ?? []) as S[]
  } else {
    const { data: r, error } = await db.from('video_ai_reviews').insert({ item_id: ver.item_id, version_id: ver.id, created_by: u.user.id }).select('id').single()
    if (error || !r) return json({ error: 'AI-check kon niet starten' }, 500)
    row = r
  }
  const rowId = row.id

  const isCapcut = ver.source === 'capcut'
  const context = `Vandaag is het ${new Date().toLocaleDateString('nl-NL', { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'long', year: 'numeric' })}.
Video: "${item.title}" voor klant ${client?.name ?? 'onbekend'}.
Over de klant: ${client?.brief ? short(client.brief, 1500) : 'niet vastgelegd'}
Soort: ${isCapcut ? 'CapCut-versie met ondertiteling en titels. Controleer die woord voor woord tegen wat er gezegd wordt.' : 'Montage zonder definitieve ondertiteling. Meld niets over ondertiteling; die komt later in CapCut.'}
CapCut-stijl van de klant: ${client?.capcut_style ? short(client.capcut_style, 1500) : 'niet vastgelegd (meld dan geen stijlafwijkingen)'}
${script?.body ? `\nScript van deze video ("${script.title}"). Gebruik het voor de juiste schrijfwijze van namen en vaktermen; afwijken van de letterlijke tekst is geen fout:\n${script.body.slice(0, 6000)}\n` : ''}${examples ? `\nZo schrijft het team zelf opmerkingen (dit soort punten telt):\n${examples}\n` : ''}${used ? `\nEerdere AI-punten die het team nuttig vond:\n${used}\n` : ''}${useless ? `\nNiet nuttig volgens het team (dit soort punten niet meer noemen):\n${useless}\n` : ''}`

  const finish = (fields: Record<string, unknown>) => db.from('video_ai_reviews').update({ status: 'done', finished_at: new Date().toISOString(), ...fields }).eq('id', rowId)
  const ask = async (system: string, text: string, name: string, schema: Record<string, unknown>) => {
    const data = await toDataUrl(url, light ? 'video/mp4' : ver.mime_type || 'video/mp4')
    const stream = await streamChatCompletion({
      model: MODEL,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: [{ type: 'text', text }, { type: 'video_url', video_url: { url: data } }] },
      ],
      response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
    }, { runId: rowId })
    let out = ''
    for await (const ev of stream) if ('choices' in ev) out += ev.choices[0]?.delta?.content ?? ''
    return JSON.parse(out)
  }
  const logError = (e: unknown) => console.error('video-ai-check', rowId, e instanceof GatewayError ? { code: e.code, status: e.httpStatus, ids: e.ids, message: e.message } : e)
  const run = verifyId ? async () => {
    try {
      const list = pending.map((s, i) => `${i}. [${Math.round(s.time_seconds)} s] ${s.text} — bewijs volgens collega: ${s.evidence}`).join('\n')
      const v = Verify.parse(await ask(VERIFY_SYSTEM, `Te controleren punten:\n${list}`, 'video_verify', VERIFY_SCHEMA))
      const ok = new Set(v.checks.filter((c) => c.confirmed).map((c) => c.index))
      console.log('video-ai-check', rowId, { first: pending.length, confirmed: ok.size, dropped: pending.filter((_, i) => !ok.has(i)).map((s) => s.text) })
      await finish({ suggestions: pending.filter((_, i) => ok.has(i)).map((s) => ({ ...s, verified: true })) })
    } catch (e) {
      // The first look succeeded: keep its points (marked as not re-checked) rather than losing the whole check.
      logError(e); await finish({})
    }
  } : async () => {
    let kept: S[] = []
    try {
      const out = Out.parse(await ask(SYSTEM, context, 'video_check', SCHEMA))
      // No evidence, no point; tips are capped so they never bury the real mistakes.
      let tips = 0
      kept = [...out.suggestions].filter((s) => s.evidence.trim().length > 3 && (s.severity === 'fout' || ++tips <= 3)).sort((a, b) => a.time_seconds - b.time_seconds).map((s) => ({ ...s, verified: false }))
      if (!kept.length) { await finish({ summary: out.summary, suggestions: [] }); return }
      // Saved before the second look: if that one is cut off, the page still shows these (marked as not re-checked).
      await db.from('video_ai_reviews').update({ summary: out.summary, suggestions: kept }).eq('id', rowId)
    } catch (e) {
      logError(e)
      await db.from('video_ai_reviews').update({ status: 'failed', error: errorText(e), finished_at: new Date().toISOString() }).eq('id', rowId)
      return
    }
    // The second look runs as a fresh call of this function, with the caller's own session.
    const next = await fetch(`${URL_}/functions/v1/video-ai-check`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: auth }, body: JSON.stringify({ version_id: ver.id, light, verify: rowId }) }).catch(() => null)
    if (!next?.ok) { console.error('video-ai-check', rowId, 'second look did not start', next?.status); await finish({}) }
  }
  // Watching a video takes a while: answer right away and finish in the background; the page reads the row.
  // deno-lint-ignore no-explicit-any
  ;(globalThis as any).EdgeRuntime?.waitUntil ? (globalThis as any).EdgeRuntime.waitUntil(run()) : await run()
  return json({ id: rowId, running: true })
})
