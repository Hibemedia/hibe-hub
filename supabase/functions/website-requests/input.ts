export type WebsiteRequestInput = { external_id: string; name: string; email: string; phone: string; company: string; kind: 'contact' | 'quote'; message: string; source: string; trap: string };
export function parseWebsiteRequest(value: unknown): WebsiteRequestInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Gebruik een JSON-object.');
  const v = value as Record<string, unknown>;
  const text = (key: string, max: number, required = false) => {
    const x = v[key] ?? '';
    if (typeof x !== 'string') throw new Error(`${key} moet tekst zijn.`);
    const s = x.trim();
    if ((required && !s) || s.length > max || s.includes('\0')) throw new Error(`Ongeldig veld: ${key}.`);
    return s;
  };
  const email = text('email', 254, true);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /[\r\n]/.test(email)) throw new Error('Ongeldig e-mailadres.');
  if (v.kind !== 'contact' && v.kind !== 'quote') throw new Error('kind moet contact of quote zijn.');
  return { external_id: text('external_id', 200, true), name: text('name', 200, true), email, phone: text('phone', 60), company: text('company', 200), kind: v.kind, message: text('message', 10000, true), source: text('source', 500), trap: text('trap', 200) };
}
export async function validApiKey(provided: string | null, expected: string | undefined) {
  if (!provided || !expected || expected.length < 32) return false;
  const hash = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([hash(provided), hash(expected)]);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}
export async function readSmallJson(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) throw new Error('Geen aanvraag ontvangen.');
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 24000) { await reader.cancel(); throw new Error('Aanvraag is te groot.'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  try { return JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error('Ongeldige JSON.'); }
}
