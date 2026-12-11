/** Only http(s) links may be opened from stored text: a saved "javascript:" link would otherwise run in the viewer's session. */
export function safeUrl(value: string | null | undefined): string | null {
  const text = value?.trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}
