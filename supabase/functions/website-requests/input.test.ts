// @ts-ignore -- These tests run with Bun; no browser/runtime dependency.
import { test, expect } from 'bun:test';
import { parseWebsiteRequest, validApiKey, readSmallJson } from './input';
const entry = { external_id: 'test-contact-1', name: 'Testpersoon', email: 'test@example.com', kind: 'contact', message: 'Een contactaanvraag.' };
test('contact and quote are accepted without optional fields', () => {
  expect(parseWebsiteRequest(entry).phone).toBe('');
  expect(parseWebsiteRequest({ ...entry, kind: 'quote' }).kind).toBe('quote');
});
test('invalid types and missing contact details are refused', () => {
  for (const patch of [{ email: 'invalid' }, { name: '' }, { message: '' }, { kind: 'admin' }, { external_id: '' }, { phone: 123 }, { email: 'x@example.com\r\nBCC: y@example.com' }]) expect(() => parseWebsiteRequest({ ...entry, ...patch })).toThrow();
});
test('oversized messages are refused', () => { expect(() => parseWebsiteRequest({ ...entry, message: 'x'.repeat(10001) })).toThrow(); });
test('caller cannot choose status or id', () => {
  expect(parseWebsiteRequest({ ...entry, status: 'done', id: 'other' })).not.toHaveProperty('status');
  expect(parseWebsiteRequest({ ...entry, status: 'done', id: 'other' })).not.toHaveProperty('id');
});
test('only the configured strong API key is accepted', async () => {
  const key = 'a'.repeat(64);
  expect(await validApiKey(key, key)).toBe(true);
  expect(await validApiKey('b'.repeat(64), key)).toBe(false);
  expect(await validApiKey(null, key)).toBe(false);
  expect(await validApiKey('short', 'short')).toBe(false);
  expect(await validApiKey(key, undefined)).toBe(false);
});
test('body size is enforced even without content-length', async () => {
  await expect(readSmallJson(new Request('https://example.com', { method: 'POST', body: 'x'.repeat(24001) }))).rejects.toThrow('te groot');
});
