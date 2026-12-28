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
