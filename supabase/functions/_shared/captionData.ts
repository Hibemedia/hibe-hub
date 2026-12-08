// What a client's own earlier posts tell the caption function: which hashtags they use and how they write.
// Pure helpers (tested in src/lib/captionData.test.ts); `title` of a synced post is the first line of its caption
// without hashtags, `hashtags` holds the ones the sync found in the full caption.
export type Post = { title: string | null; views: number | null; published_at?: string | null; hashtags?: string[] | null }
export type OwnTag = { tag: string; uses: number; avgViews: number }

const TAG = /#[\p{L}\p{N}_]+/gu

/** The same post synced from several networks counts once; its views are added up. */
export function mergePosts(posts: Post[]) {
  const byText = new Map<string, { text: string; views: number; at: string | null; tags: Set<string> }>()
  for (const p of posts) {
    const text = (p.title ?? '').trim()
    if (!text) continue
    const tags = (p.hashtags?.length ? p.hashtags : text.match(TAG) ?? []).map((t) => t.toLowerCase())
    const cur = byText.get(text)
    if (cur) { cur.views += p.views ?? 0; if ((p.published_at ?? '') > (cur.at ?? '')) cur.at = p.published_at ?? null; tags.forEach((t) => cur.tags.add(t)) }
    else byText.set(text, { text, views: p.views ?? 0, at: p.published_at ?? null, tags: new Set(tags) })
  }
  return [...byText.values()]
}

/** Hashtags the client used on at least two posts, most used first, with the average views of those posts. */
export function ownHashtags(posts: Post[], max = 25): OwnTag[] {
  const stats = new Map<string, { uses: number; views: number }>()
  for (const p of mergePosts(posts)) {
    for (const tag of p.tags) {
      const s = stats.get(tag) ?? { uses: 0, views: 0 }
      s.uses++; s.views += p.views
      stats.set(tag, s)
    }
  }
  return [...stats].filter(([, s]) => s.uses >= 2).map(([tag, s]) => ({ tag, uses: s.uses, avgViews: Math.round(s.views / s.uses) }))
    .sort((a, b) => b.uses - a.uses || b.avgViews - a.avgViews).slice(0, max)
}

/** The best viewed captions of the last year (older ones only when there are too few), without their hashtags. */
export function styleExamples(posts: Post[], max = 6, now = new Date()): string[] {
  const strip = (t: string) => t.replace(TAG, '').replace(/[ \t]+\n/g, '\n').replace(/\s+$/g, '').trim()
  const all = mergePosts(posts).map((p) => ({ ...p, text: strip(p.text) })).filter((p) => p.text.length >= 30)
  const yearAgo = new Date(now.getTime() - 365 * 86_400_000).toISOString()
  const recent = all.filter((p) => (p.at ?? '') >= yearAgo)
  const seen = new Set<string>()
  return (recent.length >= max ? recent : all).sort((a, b) => b.views - a.views)
    .filter((p) => !seen.has(p.text) && seen.add(p.text)).slice(0, max).map((p) => p.text.slice(0, 600))
}

export const ownWhy = (t: OwnTag) => `${t.uses}× gebruikt door de klant, gemiddeld ${t.avgViews.toLocaleString('nl-NL')} weergaven per post.`
