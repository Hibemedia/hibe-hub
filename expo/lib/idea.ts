/** A typed link as it is sent: "hibemedia.com" becomes https://hibemedia.com. Null when it is no web address. */
export function ideaLink(raw: string): string | null {
  const typed = raw.trim();
  if (!typed) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(typed) ? typed : `https://${typed}`;
  if (/\s/.test(withScheme)) return null;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

/** The chat message an idea becomes: HIBE sees at a glance that it is an idea. */
export function ideaText(idea: string, link: string | null): string {
  const lines = [idea.trim() ? `Idee: ${idea.trim()}` : "Idee", link].filter(Boolean);
  return lines.join("\n");
}
