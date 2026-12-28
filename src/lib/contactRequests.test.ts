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
