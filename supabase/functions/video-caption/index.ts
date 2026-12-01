// Caption suggestion for an approved video: one model watches the video, a second one looks up
// hashtags that are popular right now and writes the captions. HIBE only; stored in video_captions.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { streamChatCompletion, streamResponse, GatewayError } from 'npm:@lovable.dev/ai-gateway@0.1.19'
import type {} from '../_shared/ai-gateway/models.d.ts'
import { toDataUrl, TooLarge, MAX_VIDEO_BYTES } from '../_shared/videoDataUrl.ts'

const URL_ = Deno.env.get('SUPABASE_URL')!
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
// light: the browser uploaded a smaller copy of a large video; watch that one instead of the original.
const Body = z.object({ version_id: z.string().uuid(), light: z.boolean().optional(), wish: z.string().trim().max(500).optional() })
const KINDS = ['trend', 'niche', 'merk'] as const

const WATCH_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['language', 'topic', 'description', 'spoken', 'mood'],
  properties: { language: { type: 'string' }, topic: { type: 'string' }, description: { type: 'string' }, spoken: { type: 'string' }, mood: { type: 'string' } },
}
const Watch = z.object({ language: z.string().catch('Nederlands'), topic: z.string().catch(''), description: z.string().catch(''), spoken: z.string().catch(''), mood: z.string().catch('') })

const CAPTION_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['captions', 'hashtags', 'note'],
  properties: {
    captions: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['label', 'text'], properties: { label: { type: 'string' }, text: { type: 'string' } } } },
    hashtags: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['tag', 'kind', 'why'], properties: { tag: { type: 'string' }, kind: { type: 'string', enum: [...KINDS] }, why: { type: 'string' } } } },
    note: { type: 'string' },
  },
}
const Out = z.object({
  captions: z.array(z.object({ label: z.string().max(60).catch('Caption'), text: z.string().min(1).max(2200) })).min(1).max(4),
  hashtags: z.array(z.object({ tag: z.string().min(1).max(80), kind: z.enum(KINDS).catch('niche'), why: z.string().max(300).catch('') })).max(20).catch([]),
  note: z.string().max(600).catch(''),
})
/** The search model appends its sources as markdown links; the team reads plain text. */
const plain = (t: string) => t.replace(/\s*\(?\[[^\]]*\]\(https?:[^)]*\)\)?/g, '').replace(/\s+([.,;:])/g, '$1').trim()
/** "#Interieur tips" -> "#interieurtips"; double tags are dropped. */
function cleanTags<T extends { tag: string }>(tags: T[]) {
  const seen = new Set<string>()
  return tags.map((t) => ({ ...t, tag: '#' + t.tag.replace(/[#\s]/g, '').toLowerCase() })).filter((t) => t.tag.length > 1 && !seen.has(t.tag) && seen.add(t.tag))
}

const WATCH_SYSTEM = `Je bekijkt een korte verticale social-video van HIBE, een Nederlands social-media bureau, met beeld en geluid.
Beschrijf feitelijk wat er te zien en te horen is, zodat een collega er een caption bij kan schrijven zonder de video te zien. Verzin niets.
language: de taal die in de video wordt gesproken of op beeld staat. topic: het onderwerp in een paar woorden. description: wat er gebeurt, in 3 tot 5 zinnen. spoken: de belangrijkste gesproken of geschreven zinnen, letterlijk. mood: de toon (bijvoorbeeld humor, informatief, luxe).`

const CAPTION_SYSTEM = `Je bent social-media specialist bij HIBE, een Nederlands social-media bureau. Je schrijft de caption bij een video die klaar is om te plaatsen op Instagram Reels en TikTok.
Zoek eerst op het web welke hashtags en onderwerpen op dit moment populair zijn op Instagram en TikTok in de branche en regio van de klant en rond het onderwerp van de video. Gebruik alleen hashtags die echt bestaan en nu gebruikt worden; verzin geen trends.
Geef 3 captions in de taal van de video, elk met een eigen insteek: label "Kort" (een of twee pakkende zinnen), label "Verhalend" (drie tot vijf zinnen die de video aanvullen, niet navertellen) en label "Met oproep" (kort, eindigt met een duidelijke vraag of actie). Begin elke caption met een sterke eerste zin, schrijf zoals de klant zelf zou praten, zonder hashtags in de tekst en zonder clichés als "in deze video". Gebruik hooguit een enkele emoji en alleen als die bij de toon van de klant past.
Geef daarna 8 tot 12 hashtags als mix: kind "trend" (nu populair en passend bij de video), kind "niche" (specifiek voor de branche of het onderwerp, met een kleiner maar gericht publiek) en kind "merk" (de klant zelf of de plaats). Bij elke hashtag in "why" een korte reden in het Nederlands. Geen algemene tags als #fyp, #viral of #foryou.
note: een of twee zinnen in het Nederlands over wat je online vond en waar het team op moet letten.
Zet nergens links of bronvermeldingen in de tekst.`

function errorText(e: unknown) {
  if (e instanceof TooLarge) return 'Deze video is ook na verkleinen te groot om te bekijken.'
  if (e instanceof GatewayError) {
    if (e.httpStatus === 402) return 'AI-tegoed is op.'
    if (e.httpStatus === 429) return 'De AI is even te druk. Probeer het zo opnieuw.'
    if (e.httpStatus === 413) return 'Deze video is te groot om te bekijken.'
    return `De captionsuggestie is mislukt (${e.code}).`
  }
  return 'De captionsuggestie is mislukt.'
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

  const { data: ver } = await db.from('video_versions').select('id,item_id,upload_status,size_bytes,mime_type').eq('id', p.data.version_id).maybeSingle()
  if (!ver || ver.upload_status !== 'ready') return json({ error: 'Versie niet gevonden' }, 404)
  const light = p.data.light === true
  if (!light && (ver.size_bytes ?? 0) > MAX_VIDEO_BYTES) return json({ error: 'Deze video is te groot om direct te bekijken.' }, 413)
  const { data: item } = await db.from('video_items').select('title,client_id').eq('id', ver.item_id).maybeSingle()
  if (!item) return json({ error: 'Video niet gevonden' }, 404)
  // One run at a time per video: a second click must not start (and bill) a second run.
  const { data: busy } = await db.from('video_captions').select('id').eq('item_id', ver.item_id).eq('status', 'running').gt('created_at', new Date(Date.now() - 4 * 60_000).toISOString()).limit(1)
  if (busy?.length) return json({ id: busy[0].id, running: true })
  const { data: client } = await db.from('clients').select('name,brief,tiktok_handle').eq('id', item.client_id).maybeSingle()

  // Short-lived signed link from the existing video function, with the caller's own session.
  const play = await fetch(`${URL_}/functions/v1/r2-video`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: auth }, body: JSON.stringify({ action: light ? 'ai_copy_url' : 'play_url', version_id: ver.id }) })
  const { url } = await play.json().catch(() => ({ url: null }))
  if (!play.ok || !url) return json({ error: 'Video kon niet worden geopend' }, 502)

  const { data: row, error } = await db.from('video_captions').insert({ item_id: ver.item_id, version_id: ver.id, created_by: u.user.id }).select('id').single()
  if (error || !row) return json({ error: 'Captionsuggestie kon niet starten' }, 500)

  const run = async () => {
    try {
      const data = await toDataUrl(url, light ? 'video/mp4' : ver.mime_type || 'video/mp4')
      const watching = await streamChatCompletion({
        model: 'google/gemini-3.8-flash',
        messages: [
          { role: 'system', content: WATCH_SYSTEM },
          { role: 'user', content: [{ type: 'text', text: `Video: "${item.title}" voor klant ${client?.name ?? 'onbekend'}.` }, { type: 'video_url', video_url: { url: data } }] },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'video_content', strict: true, schema: WATCH_SCHEMA } },
      }, { runId: row.id })
      let seen = ''
      for await (const ev of watching) if ('choices' in ev) seen += ev.choices[0]?.delta?.content ?? ''
      const w = Watch.parse(JSON.parse(seen))

      const writing = await streamResponse({
        model: 'openai/gpt-6-astra', store: false, reasoning: { effort: 'low' },
        tools: [{ type: 'web_search' }],
        instructions: CAPTION_SYSTEM,
        input: `Vandaag: ${new Date().toISOString().slice(0, 10)}
Klant: ${client?.name ?? 'onbekend'}${client?.tiktok_handle ? ` (TikTok: ${client.tiktok_handle})` : ''}
Over de klant: ${client?.brief || '(niet ingevuld; leid het af uit de naam en zoek online wat dit bedrijf doet)'}
Titel van de video: ${item.title}
Taal van de video: ${w.language}
Onderwerp: ${w.topic}
Wat er te zien is: ${w.description}
Wat er gezegd of getoond wordt: ${w.spoken || '(geen tekst)'}
Toon: ${w.mood}${p.data.wish ? `\nWens van het team voor deze caption: ${p.data.wish}` : ''}`,
        text: { format: { type: 'json_schema', name: 'caption', strict: true, schema: CAPTION_SCHEMA } },
      }, { runId: row.id })
      let text = ''
      for await (const ev of writing) if (ev.type === 'response.output_text.delta') text += ev.delta
      const out = Out.parse(JSON.parse(text))
      await db.from('video_captions').update({ status: 'done', captions: out.captions.map((c) => ({ ...c, text: plain(c.text) })), hashtags: cleanTags(out.hashtags).map((h) => ({ ...h, why: plain(h.why) })), note: plain(out.note), finished_at: new Date().toISOString() }).eq('id', row.id)
    } catch (e) {
      console.error('video-caption', row.id, e instanceof GatewayError ? { code: e.code, status: e.httpStatus, ids: e.ids, message: e.message } : e)
      await db.from('video_captions').update({ status: 'failed', error: errorText(e), finished_at: new Date().toISOString() }).eq('id', row.id)
    }
  }
  // Watching and searching takes a while: answer right away and finish in the background; the page reads the row.
  // deno-lint-ignore no-explicit-any
  ;(globalThis as any).EdgeRuntime?.waitUntil ? (globalThis as any).EdgeRuntime.waitUntil(run()) : await run()
  return json({ id: row.id, running: true })
})
