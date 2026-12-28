export type ContactRequest = {
  id: string; name: string; email: string; phone: string | null; company: string | null;
  message: string; ai_summary: string | null; ai_summary_at: string | null; created_at: string;
};
export type ContactRequestsPage = { requests: ContactRequest[]; next_before: string | null };
/** Overlapping source pages must never render a request twice. */
export function uniqueRequests(pages: ContactRequestsPage[]): ContactRequest[] {
  const rows = new Map<string, ContactRequest>();
  for (const page of pages) for (const row of page.requests) rows.set(row.id, row);
  return [...rows.values()];
}
/** Stop repeated cursors, while keeping the source's opaque cursor unchanged. */
export function nextRequestsCursor(page: ContactRequestsPage, used: (string | null)[]) {
  return page.next_before && !used.includes(page.next_before) ? page.next_before : undefined;
}

export type RequestKind = 'aanvraag' | 'aanbod' | 'spam' | 'test';
export type RequestVerdict = { kind: RequestKind; reasons: string[] };
export const KIND_LABEL: Record<RequestKind, string> = { aanvraag: 'Klantaanvraag', aanbod: 'Aanbod of sollicitatie', spam: 'Spam', test: 'Test' };

/** Mass sales outreach: each hit is strong evidence on its own. */
const PITCH: [RegExp, string][] = [
  [/\b(reply stop|unsubscribe|opt[- ]?out|uitschrijven)\b/i, 'afmeldtekst van een mailing'],
  [/\b(we|i) help (businesses|companies|agencies|brands)\b/i, 'verkooppraatje'],
  [/\b(booked meetings|book meetings|lead generation|cold e-?mail|targeted outreach|refund (you|your money))\b/i, 'verkooppraatje'],
  [/\b(seo (plan|services?|package|audit)|backlinks?|rankings?|guest post|link building)\b/i, 'SEO-aanbieding'],
  [/\b(i e-?mailed you earlier|didn.?t hear back|following up on my)\b/i, 'herhaalde acquisitie'],
  [/\b(sign up for free|free trial|contact form submissions|invite you to try|\$\s?\d)/i, 'productreclame'],
  [/\b(pass (them|the client|it) (on )?to you|fully booked)\b/i, 'doorverwijzing van onbekende'],
  [/\b(casino|crypto|bitcoin|forex|viagra|loan offer|betting|escort)\b/i, 'verdachte woorden'],
];
/** People offering themselves or a partnership: not spam, not a customer either. */
const OFFER = /\b(freelance(r|rs)?|stage ?(lopen|plek|plaats)?|stagiaire?|sollicit\w+|vacature|internship|years of experience|jaar ervaring|ik monteer|extra paar handen|new opportunities|expanding into|build together|aan jullie voorstellen|mijn cv|my (cv|resume|portfolio))\b/i;
const EN = new Set(['the', 'and', 'you', 'your', 'our', 'with', 'for', 'are', 'that', 'would', 'have', 'this', 'from', 'can']);
const NL = new Set(['de', 'het', 'een', 'en', 'ik', 'wij', 'jullie', 'voor', 'met', 'zijn', 'niet', 'ons', 'graag', 'van', 'dat', 'op', 'bij']);
const OWN_DOMAINS = ['hibemedia.com', 'hibemedia.nl', 'hibespace.com'];

function isEnglish(text: string) {
  let en = 0; let nl = 0;
  for (const w of text.toLowerCase().split(/[^a-zà-ÿ']+/)) { if (EN.has(w)) en++; else if (NL.has(w)) nl++; }
  return en >= 4 && en > nl * 2;
}
function foreignPhone(phone: string | null) {
  const p = (phone ?? '').replace(/[^\d+]/g, '');
  if (p.length < 6) return false;
  return !/^(\+3[12]|003[12]|0)/.test(p);
}
const messageKey = (r: ContactRequest) => `${r.email.trim().toLowerCase()}|${r.message.toLowerCase().replace(/\s+/g, ' ').trim()}`;

/**
 * Sorts one request. Spam needs 4 points; a strong pitch phrase gives 4 at once,
 * weak signals (links, booking link, English, foreign number) only count together.
 */
export function classifyRequest(r: ContactRequest, isDuplicate = false): RequestVerdict {
  const msg = r.message.trim();
  const domain = r.email.split('@').pop()?.toLowerCase() ?? '';
  if (OWN_DOMAINS.includes(domain) || /^hibe\b/i.test((r.company ?? '').trim()) || /^(test(ing|je)?|asdf+|f+|x+)$/i.test(msg)) return { kind: 'test', reasons: ['eigen test'] };
  if (isDuplicate) return { kind: 'spam', reasons: ['dubbele inzending'] };
  const reasons: string[] = []; let score = 0;
  const add = (points: number, reason: string) => { score += points; if (!reasons.includes(reason)) reasons.push(reason); };
  if (msg.length < 12) add(4, 'bericht te kort');
  for (const [re, reason] of PITCH) if (re.test(msg)) add(4, reason);
  const letters = msg.replace(/[^\p{L}]/gu, '');
  if (letters.length > 10 && letters.replace(/\p{Script=Latin}/gu, '').length > letters.length / 2) add(4, 'vreemd schrift');
  const links = msg.match(/\b(https?:\/\/|www\.)\S+/gi) ?? [];
  if (links.length >= 3) add(3, 'veel links'); else if (links.length) add(1, 'link in bericht');
  if (/calendly\.com|cal\.com\/|book a (time|call)|schedule a (time|call)/i.test(msg)) add(2, 'afspraaklink');
  if (isEnglish(msg)) add(1, 'Engelstalig');
  if (foreignPhone(r.phone)) add(1, 'buitenlands nummer');
  if (score >= 4) return { kind: 'spam', reasons };
  if (OFFER.test(msg)) return { kind: 'aanbod', reasons: ['biedt zichzelf of een samenwerking aan'] };
  return { kind: 'aanvraag', reasons: [] };
}

/** Verdict per request id; of identical submissions only the newest keeps its own verdict. */
export function classifyRequests(rows: ContactRequest[]): Map<string, RequestVerdict> {
  const newest = new Map<string, ContactRequest>();
  for (const r of rows) { const k = messageKey(r); const cur = newest.get(k); if (!cur || Date.parse(r.created_at) > Date.parse(cur.created_at)) newest.set(k, r); }
  return new Map(rows.map((r) => [r.id, classifyRequest(r, newest.get(messageKey(r))!.id !== r.id)]));
}

export type RequestView = 'aanvraag' | 'aanbod' | 'spam' | 'alles';
export type RequestPeriod = 'alles' | '7' | '30' | '365';
export type RequestFilters = { view: RequestView; q: string; period: RequestPeriod; phone: boolean; oldestFirst: boolean };
export const parseView = (v: string | null): RequestView => (v === 'aanbod' || v === 'spam' || v === 'alles' ? v : 'aanvraag');
export const parsePeriod = (v: string | null): RequestPeriod => (v === '7' || v === '30' || v === '365' ? v : 'alles');
/** Tests live in the Spam view; search matches every word in name, company, e-mail, phone or message. */
export const inView = (kind: RequestKind, view: RequestView) => view === 'alles' || (view === 'spam' ? kind === 'spam' || kind === 'test' : kind === view);
export function filterRequests(rows: ContactRequest[], verdicts: Map<string, RequestVerdict>, f: RequestFilters, now = Date.now()): ContactRequest[] {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  const since = f.period === 'alles' ? -Infinity : now - Number(f.period) * 86400000;
  const out = rows.filter((r) => {
    if (!inView(verdicts.get(r.id)?.kind ?? 'aanvraag', f.view)) return false;
    if (Date.parse(r.created_at) < since) return false;
    if (f.phone && !(r.phone ?? '').trim()) return false;
    if (!words.length) return true;
    const hay = [r.name, r.company, r.email, r.phone, r.message, r.ai_summary].join(' ').toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  return out.sort((a, b) => (Date.parse(b.created_at) - Date.parse(a.created_at)) * (f.oldestFirst ? -1 : 1));
}
