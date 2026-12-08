// Caption suggestion for an approved video. The model that watches the video writes the captions itself, in the client's
// own style (their best viewed earlier captions) and picks from the hashtags the client already uses; a web-search model
// then adds branch and trend hashtags and must say whether a trend is really confirmed. HIBE only; stored in video_captions.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { streamChatCompletion, streamResponse, GatewayError } from 'npm:@lovable.dev/ai-gateway@0.1.19'
import type {} from '../_shared/ai-gateway/models.d.ts'
import { toDataUrl, TooLarge, MAX_VIDEO_BYTES } from '../_shared/videoDataUrl.ts'
import { ownHashtags, styleExamples, ownWhy } from '../_shared/captionData.ts'

const URL_ = Deno.env.get('SUPABASE_URL')!
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
// light: the browser uploaded a smaller copy of a large video; watch that one instead of the original.
const Body = z.object({ version_id: z.string().uuid(), light: z.boolean().optional(), wish: z.string().trim().max(500).optional() })
const SEARCH_KINDS = ['trend', 'niche', 'merk'] as const

const WRITE_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['language', 'topic', 'summary', 'captions', 'own_tags', 'note'],
  properties: {
    language: { type: 'string' }, topic: { type: 'string' }, summary: { type: 'string' },
    captions: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['label', 'text'], properties: { label: { type: 'string' }, text: { type: 'string' } } } },
    own_tags: { type: 'array', items: { type: 'string' } },
    note: { type: 'string' },
  },
}
const Written = z.object({
  language: z.string().catch('Nederlands'), topic: z.string().catch(''), summary: z.string().catch(''),
  captions: z.array(z.object({ label: z.string().max(60).catch('Caption'), text: z.string().min(1).max(2200) })).min(1).max(4),
  own_tags: z.array(z.string()).max(12).catch([]),
  note: z.string().max(600).catch(''),
})
const TAG_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['hashtags'],
  properties: { hashtags: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['tag', 'kind', 'confirmed', 'why'], properties: { tag: { type: 'string' }, kind: { type: 'string', enum: [...SEARCH_KINDS] }, confirmed: { type: 'boolean' }, why: { type: 'string' } } } } },
}
const Tags = z.object({ hashtags: z.array(z.object({ tag: z.string().min(1).max(80), kind: z.enum(SEARCH_KINDS).catch('niche'), confirmed: z.boolean().catch(false), why: z.string().max(300).catch('') })).max(20).catch([]) })

/** The search model appends its sources as markdown links; the team reads plain text. */
const plain = (t: string) => t.replace(/\s*\(?\[[^\]]*\]\(https?:[^)]*\)\)?/g, '').replace(/\s+([.,;:])/g, '$1').trim()
/** "#Interieur tips" -> "#interieurtips". */
const norm = (tag: string) => '#' + tag.replace(/[#\s]/g, '').toLowerCase()

const WRITE_SYSTEM = `Je bent social-media specialist bij HIBE, een Nederlands social-media bureau. Je bekijkt een korte verticale video met beeld en geluid en schrijft de caption waarmee hij op Instagram Reels en TikTok wordt geplaatst.

Schrijf 3 captions in de taal van de video, elk met een eigen insteek: label "Kort" (een of twee zinnen), label "Verhalend" (drie tot vijf zinnen die de video aanvullen, niet navertellen) en label "Met oproep" (kort, eindigt met een duidelijke vraag of actie).

Stijl: de voorbeelden in de context zijn eerdere captions van deze klant die goed bekeken zijn. Neem daarvan over: de aanspreekvorm (je/u/jullie), zinslengte, hoeveel en welke emoji's, humor, hoe ze afsluiten. Kopieer geen zinnen. Zijn er geen voorbeelden, schrijf dan nuchter en zonder emoji's.

Feiten: gebruik alleen wat je in de video ziet en hoort en wat in de context over de klant staat. Verzin geen prijzen, acties, data, adressen, productnamen of claims. Weet je iets niet, laat het weg. Noem de klant zoals hij in de context heet.

Niet doen: hashtags in de captiontekst, "in deze video", "check", "ontdek", "duik in", "next level", uitroeptekens achter elke zin, en clichés die bij elk bedrijf passen.

own_tags: kies uit de lijst "Hashtags die de klant zelf gebruikt" de hashtags die bij deze video passen (hooguit 6, letterlijk overnemen). Geen lijst: lege lijst.
language: de taal van de video. topic: het onderwerp in hooguit zes woorden. summary: twee zinnen over wat er te zien en te horen is, voor een collega die hashtags zoekt.
note: alleen invullen als het team vóór plaatsen iets moet weten (bijvoorbeeld: de video noemt een datum of actie die verlopen kan zijn). Anders leeg laten.`

const TAG_SYSTEM = `Je zoekt hashtags voor een video die HIBE, een Nederlands social-media bureau, voor een klant plaatst op Instagram Reels en TikTok.
Zoek op het web naar hashtags die bij het onderwerp, de branche en de regio van de klant passen. Geef 6 tot 9 hashtags:
- kind "niche": specifiek voor de branche of het onderwerp, met een gericht publiek;
- kind "merk": de plaats, regio of het merk;
- kind "trend": een hashtag rond een actueel moment (seizoen, feestdag, evenement, lopende trend).
confirmed: alleen true als je bij het zoeken een bron vond waaruit blijkt dat de hashtag deze weken echt gebruikt wordt. Vond je dat niet, dan false. Gok niet.
why: korte reden in het Nederlands, zonder links of bronvermelding.
Geen algemene tags als #fyp, #viral, #foryou, #reels of #tiktok. Herhaal geen hashtags die al in de lijst "Al gekozen" staan. Verzin geen hashtags die niet bestaan.`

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
  // The client's own earlier posts (synced statistics): their hashtags and their way of writing.
  const { data: posts } = await db.from('videos').select('title,views,published_at,hashtags').eq('client_id', item.client_id).not('title', 'is', null).order('views', { ascending: false, nullsFirst: false }).limit(1000)
  const own = ownHashtags(posts ?? [])
  const examples = styleExamples(posts ?? [])
  // Nothing to go on: say so instead of guessing what the company does.
  if (!client?.brief?.trim() && examples.length === 0) return json({ needs_info: true, client: client?.name ?? null })

  // Short-lived signed link from the existing video function, with the caller's own session.
  const play = await fetch(`${URL_}/functions/v1/r2-video`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: auth }, body: JSON.stringify({ action: light ? 'ai_copy_url' : 'play_url', version_id: ver.id }) })
  const { url } = await play.json().catch(() => ({ url: null }))
  if (!play.ok || !url) return json({ error: 'Video kon niet worden geopend' }, 502)

  const { data: row, error } = await db.from('video_captions').insert({ item_id: ver.item_id, version_id: ver.id, created_by: u.user.id }).select('id').single()
  if (error || !row) return json({ error: 'Captionsuggestie kon niet starten' }, 500)

  const run = async () => {
    try {
      const data = await toDataUrl(url, light ? 'video/mp4' : ver.mime_type || 'video/mp4')
      const today = new Date().toLocaleDateString('nl-NL', { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'long', year: 'numeric' })
      const about = client?.brief?.trim() || 'niet vastgelegd; leid het alleen af uit de video en de voorbeelden, verzin niets'
      const writing = await streamChatCompletion({
        model: 'google/gemini-3.8-flash',
        messages: [
          { role: 'system', content: WRITE_SYSTEM },
          { role: 'user', content: [{ type: 'text', text: `Vandaag is het ${today}.
Klant: ${client?.name ?? 'onbekend'}
Over de klant: ${about}
Titel van de video: ${item.title}${p.data.wish ? `\nWens van het team voor deze caption: ${p.data.wish}` : ''}
${examples.length ? `\nEerdere captions van deze klant die goed bekeken zijn (alleen voor de stijl):\n${examples.map((e, i) => `${i + 1}. ${e}`).join('\n\n')}\n` : '\nEr zijn geen eerdere captions van deze klant.\n'}${own.length ? `\nHashtags die de klant zelf gebruikt: ${own.map((t) => t.tag).join(' ')}` : ''}` }, { type: 'video_url', video_url: { url: data } }] },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'caption', strict: true, schema: WRITE_SCHEMA } },
      }, { runId: row.id })
      let seen = ''
      for await (const ev of writing) if ('choices' in ev) seen += ev.choices[0]?.delta?.content ?? ''
      const w = Written.parse(JSON.parse(seen))
      // Own hashtags come from the client's statistics, never from the model: it may only pick from the list.
      const byTag = new Map(own.map((t) => [t.tag, t]))
      const picked = [...new Set(w.own_tags.map(norm))].filter((t) => byTag.has(t)).slice(0, 6)
      const hashtags: { tag: string; kind: string; why: string }[] = picked.map((t) => ({ tag: t, kind: 'eigen', why: ownWhy(byTag.get(t)!) }))
      let note = plain(w.note)
      // Captions are saved before the search: if that step fails or is cut off, the team still has them.
      const save = (status?: string) => db.from('video_captions').update({ ...(status ? { status, finished_at: new Date().toISOString() } : {}), captions: w.captions.map((c) => ({ ...c, text: plain(c.text) })), hashtags, note }).eq('id', row.id)
      await save()
      try {
        const searching = await streamResponse({
          model: 'openai/gpt-6-astra', store: false, reasoning: { effort: 'low' },
          tools: [{ type: 'web_search' }],
          instructions: TAG_SYSTEM,
          input: `Vandaag is het ${today}.
Klant: ${client?.name ?? 'onbekend'}${client?.tiktok_handle ? ` (TikTok: ${client.tiktok_handle})` : ''}
Over de klant: ${client?.brief?.trim() || 'niet vastgelegd'}
Taal van de video: ${w.language}
Onderwerp: ${w.topic}
Wat er te zien is: ${w.summary}
Al gekozen: ${picked.join(' ') || '(geen)'}`,
          text: { format: { type: 'json_schema', name: 'hashtags', strict: true, schema: TAG_SCHEMA } },
        }, { runId: row.id })
        let text = ''
        for await (const ev of searching) if (ev.type === 'response.output_text.delta') text += ev.delta
        const have = new Set(picked)
        for (const h of Tags.parse(JSON.parse(text)).hashtags) {
          const tag = norm(h.tag)
          if (tag.length < 2 || have.has(tag)) continue
          have.add(tag)
          // A hashtag the client already uses belongs with their own numbers; an unconfirmed trend is just a topic tag.
          const mine = byTag.get(tag)
          hashtags.push(mine ? { tag, kind: 'eigen', why: ownWhy(mine) } : { tag, kind: h.kind === 'trend' && !h.confirmed ? 'onderwerp' : h.kind, why: plain(h.why) })
        }
      } catch (e) {
        console.error('video-caption search', row.id, e instanceof GatewayError ? { code: e.code, status: e.httpStatus, ids: e.ids, message: e.message } : e)
        note = [note, 'Online hashtags zoeken lukte nu niet; hieronder staan alleen de hashtags van de klant zelf.'].filter(Boolean).join(' ')
      }
      await save('done')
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
