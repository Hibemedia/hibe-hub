// AI-check: a video-capable model watches one uploaded version and writes suggestions to video_ai_reviews.
// HIBE only. Suggestions live apart from video_comments, so they never mix with team or client feedback.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { streamChatCompletion, GatewayError } from 'npm:@lovable.dev/ai-gateway@0.1.19'
import type {} from '../_shared/ai-gateway/models.d.ts'
import { encodeBase64 } from 'jsr:@std/encoding@1/base64'

const URL_ = Deno.env.get('SUPABASE_URL')!
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
// light: the browser uploaded a smaller copy of a large video; watch that one instead of the original.
const Body = z.object({ version_id: z.string().uuid(), light: z.boolean().optional() })
// The model takes the video inline, not by link; this is the largest file the function can hold in memory and send.
const MAX_BYTES = 52 * 1024 * 1024
const CATEGORIES = ['ondertiteling', 'tekst', 'montage', 'geluid', 'beeld', 'stijl', 'overig'] as const

const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['summary', 'suggestions'],
  properties: {
    summary: { type: 'string' },
    suggestions: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['time_seconds', 'category', 'text'],
      properties: { time_seconds: { type: 'number' }, category: { type: 'string', enum: [...CATEGORIES] }, text: { type: 'string' } } } },
  },
}
const Out = z.object({
  summary: z.string().max(2000).catch(''),
  suggestions: z.array(z.object({ time_seconds: z.number().min(0).catch(0), category: z.enum(CATEGORIES).catch('overig'), text: z.string().min(1).max(1000) })).max(30).catch([]),
})

const SYSTEM = `Je bent de kritische eindcontroleur van HIBE, een Nederlands social-media bureau dat korte verticale video's maakt.
Bekijk de hele video met beeld en geluid en geef concrete, controleerbare verbeterpunten voor de editor.
Let op: spel- en typfouten in ondertiteling en titels (Nederlands en Engels), ondertiteling die niet gelijk loopt met wat er gezegd wordt of buiten beeld valt, haperende of te late cuts, zwarte of bevroren beelden, lange stiltes, geluid dat te hard, te zacht of ongelijk is, muziek die de stem overstemt, een zwakke eerste drie seconden, en afwijkingen van de CapCut-stijl van de klant.
Regels: noem alleen wat je echt ziet of hoort, met het tijdstip in seconden. Verzin niets. Geen algemene tips, geen complimenten in de lijst. Maximaal 12 punten, de belangrijkste eerst op tijdstip. Is er niets aan te merken, geef dan een lege lijst.
Schrijf kort en in het Nederlands. De samenvatting is één of twee zinnen met je totaalindruk.`

/** Download and base64-encode piece by piece, so the whole file is never held in memory twice. */
async function toDataUrl(url: string, mime: string) {
  const file = await fetch(url)
  if (!file.ok || !file.body) throw new Error(`download ${file.status}`)
  const parts: string[] = [`data:${mime};base64,`]
  let rest = new Uint8Array(0), total = 0
  for await (const chunk of file.body) {
    total += chunk.length
    if (total > MAX_BYTES) throw new TooLarge()
    const buf = new Uint8Array(rest.length + chunk.length)
    buf.set(rest); buf.set(chunk, rest.length)
    const whole = buf.length - (buf.length % 3) // base64 works in groups of 3 bytes
    parts.push(encodeBase64(buf.subarray(0, whole)))
    rest = buf.slice(whole)
  }
  if (rest.length) parts.push(encodeBase64(rest))
  return parts.join('')
}

class TooLarge extends Error {}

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
  // One check at a time per version: a second click must not start (and bill) a second run.
  const { data: busy } = await db.from('video_ai_reviews').select('id').eq('version_id', ver.id).eq('status', 'running').gt('created_at', new Date(Date.now() - 4 * 60_000).toISOString()).limit(1)
  if (busy?.length) return json({ id: busy[0].id, running: true })
  const { data: client } = await db.from('clients').select('name,capcut_style').eq('id', item.client_id).maybeSingle()

  // Short-lived signed link from the existing video function, with the caller's own session.
  const play = await fetch(`${URL_}/functions/v1/r2-video`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: auth }, body: JSON.stringify({ action: light ? 'ai_copy_url' : 'play_url', version_id: ver.id }) })
  const { url } = await play.json().catch(() => ({ url: null }))
  if (!play.ok || !url) return json({ error: 'Video kon niet worden geopend' }, 502)

  const { data: row, error } = await db.from('video_ai_reviews').insert({ item_id: ver.item_id, version_id: ver.id, created_by: u.user.id }).select('id').single()
  if (error || !row) return json({ error: 'AI-check kon niet starten' }, 500)

  const isCapcut = ver.source === 'capcut'
  const context = `Video: "${item.title}" (versie ${ver.version}) voor klant ${client?.name ?? 'onbekend'}.
Soort: ${isCapcut ? 'CapCut-versie met ondertiteling en titels. Controleer die extra goed.' : 'Montage zonder definitieve ondertiteling. Ontbrekende ondertiteling is hier geen fout; die komt later in CapCut.'}
CapCut-stijl van de klant: ${client?.capcut_style || 'niet vastgelegd'}`

  const run = async () => {
    try {
      const data = await toDataUrl(url, light ? 'video/mp4' : ver.mime_type || 'video/mp4')
      const stream = await streamChatCompletion({
        model: 'google/gemini-3.8-flash',
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: [{ type: 'text', text: context }, { type: 'video_url', video_url: { url: data } }] },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'video_check', strict: true, schema: SCHEMA } },
      }, { runId: row.id })
      let text = ''
      for await (const ev of stream) {
        if ('choices' in ev) text += ev.choices[0]?.delta?.content ?? ''
      }
      const out = Out.parse(JSON.parse(text))
      const suggestions = [...out.suggestions].sort((a, b) => a.time_seconds - b.time_seconds)
      await db.from('video_ai_reviews').update({ status: 'done', summary: out.summary, suggestions, finished_at: new Date().toISOString() }).eq('id', row.id)
    } catch (e) {
      console.error('video-ai-check', row.id, e instanceof GatewayError ? { code: e.code, status: e.httpStatus, ids: e.ids, message: e.message } : e)
      await db.from('video_ai_reviews').update({ status: 'failed', error: errorText(e), finished_at: new Date().toISOString() }).eq('id', row.id)
    }
  }
  // Watching a video takes a while: answer right away and finish in the background; the page reads the row.
  // deno-lint-ignore no-explicit-any
  ;(globalThis as any).EdgeRuntime?.waitUntil ? (globalThis as any).EdgeRuntime.waitUntil(run()) : await run()
  return json({ id: row.id, running: true })
})
