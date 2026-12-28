// @ts-ignore -- Project helper tests use Bun.
import { test, expect } from 'bun:test';
import { nextRequestsCursor, uniqueRequests, type ContactRequest } from './contactRequests';
const row: ContactRequest = { id: 'one', name: 'Voorbeeld', email: 'test@example.com', phone: null, company: null, message: 'Vraag', ai_summary: null, ai_summary_at: null, created_at: '2026-12-28T12:00:00Z' };
test('Meer laden uses the exact next_before from the source', () => {
  expect(nextRequestsCursor({ requests: [row], next_before: '2026-12-27T12:00:00+01:00' }, [null])).toBe('2026-12-27T12:00:00+01:00');
});
test('No next cursor means no more pages, repeated cursors stop', () => {
  expect(nextRequestsCursor({ requests: [], next_before: null }, [null])).toBeUndefined();
  expect(nextRequestsCursor({ requests: [], next_before: 'same' }, [null, 'same'])).toBeUndefined();
});
test('overlapping pages show each request once with latest content', () => {
  const output = uniqueRequests([{ requests: [row], next_before: 'next' }, { requests: [{ ...row, ai_summary: 'Bijgewerkt' }, { ...row, id: 'two' }], next_before: null }]);
  expect(output.map((r) => r.id)).toEqual(['one', 'two']);
  expect(output[0].ai_summary).toBe('Bijgewerkt');
});

import { classifyRequest, classifyRequests, filterRequests, type RequestFilters } from './contactRequests';
const req = (over: Partial<ContactRequest>): ContactRequest => ({ ...row, phone: '+31612345678', email: 'iemand@bedrijf.nl', ...over });
const all: RequestFilters = { view: 'alles', q: '', period: 'alles', phone: false, oldestFirst: false };
test('a customer asking for social media help stays a customer request', () => {
  expect(classifyRequest(req({ message: 'Hi hi! Wij zoeken een social media agency die ons kan helpen met de Instagram van a-z. Hierover sparren?' })).kind).toBe('aanvraag');
  expect(classifyRequest(req({ message: 'We zoeken een partner die strategisch meedenkt. Hebben jullie interesse om deel te nemen aan een pitch?' })).kind).toBe('aanvraag');
});
test('mass sales outreach is spam, with the reason', () => {
  const pitch = classifyRequest(req({ phone: '2155550000', message: 'Hi, I help businesses book meetings through targeted outreach. Schedule a time here: https://calendly.com/x/30min' }));
  expect(pitch.kind).toBe('spam');
  expect(pitch.reasons).toContain('verkooppraatje');
  expect(classifyRequest(req({ message: 'I emailed you earlier about our AI-driven SEO plan. Reply stop to unsubscribe' })).kind).toBe('spam');
  expect(classifyRequest(req({ message: "Hi! We're a web agency. A client came to us but we're fully booked - can we pass them to you?" })).kind).toBe('spam');
  expect(classifyRequest(req({ message: 'hoi' })).kind).toBe('spam');
});
test('one link or English alone never makes a request spam', () => {
  expect(classifyRequest(req({ message: 'Hello, we are a Dutch brand and would like a quote for your video package. See https://voorbeeld.nl for our shop.' })).kind).toBe('aanvraag');
});
test('freelancers and interns are offers, not spam and not customers', () => {
  expect(classifyRequest(req({ message: 'Ik ben Zico, freelance short-form editor. Mijn werk kun je bekijken op www.voorbeeld.nl.' })).kind).toBe('aanbod');
  expect(classifyRequest(req({ message: 'Ik ben student en zou graag stage willen lopen bij jullie.' })).kind).toBe('aanbod');
});
test('own team submissions are tests', () => {
  expect(classifyRequest(req({ email: 'jeroen@hibemedia.com', message: 'ik wil sociale media' })).kind).toBe('test');
  expect(classifyRequest(req({ company: 'hibe media', email: 'j@gmail.com', message: 'hallo dit is een test komt de mail binnen' })).kind).toBe('test');
});
test('of identical submissions only the newest is kept', () => {
  const message = 'Wij zoeken een bureau voor onze Instagram en TikTok, kunnen jullie bellen?';
  const verdicts = classifyRequests([req({ id: 'new', message, created_at: '2026-12-02T10:00:00Z' }), req({ id: 'old', message: `${message}  `, created_at: '2026-12-01T10:00:00Z' })]);
  expect(verdicts.get('new')!.kind).toBe('aanvraag');
  expect(verdicts.get('old')).toEqual({ kind: 'spam', reasons: ['dubbele inzending'] });
});
test('filters: view, search words, period, phone and order', () => {
  const now = Date.parse('2026-12-28T12:00:00Z');
  const rows = [
    req({ id: 'a', name: 'Tessa Voorn', company: 'The Body Company', message: 'Wij zoeken hulp met onze Instagram.', created_at: '2026-12-27T10:00:00Z' }),
    req({ id: 'b', name: 'Oud', phone: null, message: 'Graag een offerte voor video.', created_at: '2026-10-01T10:00:00Z' }),
    req({ id: 's', message: 'We help businesses get booked meetings.', created_at: '2026-12-26T10:00:00Z' }),
    req({ id: 't', email: 'x@hibemedia.com', message: 'test', created_at: '2026-12-25T10:00:00Z' }),
  ];
  const v = classifyRequests(rows);
  const ids = (f: Partial<RequestFilters>) => filterRequests(rows, v, { ...all, ...f }, now).map((r) => r.id);
  expect(ids({ view: 'aanvraag' })).toEqual(['a', 'b']);
  expect(ids({ view: 'spam' })).toEqual(['s', 't']);
  expect(ids({})).toEqual(['a', 's', 't', 'b']);
  expect(ids({ q: 'body TESSA' })).toEqual(['a']);
  expect(ids({ view: 'aanvraag', period: '7' })).toEqual(['a']);
  expect(ids({ view: 'aanvraag', phone: true })).toEqual(['a']);
  expect(ids({ view: 'aanvraag', oldestFirst: true })).toEqual(['b', 'a']);
});
