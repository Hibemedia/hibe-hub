// Shared by the AI functions that let a model watch a video: the model takes the file inline, not by link.
import { encodeBase64 } from 'jsr:@std/encoding@1/base64'

/** The largest file an edge function can hold in memory and send. */
export const MAX_VIDEO_BYTES = 36 * 1024 * 1024
export class TooLarge extends Error {}

/** Download and base64-encode piece by piece, so the whole file is never held in memory twice. */
export async function toDataUrl(url: string, mime: string) {
  const file = await fetch(url)
  if (!file.ok || !file.body) throw new Error(`download ${file.status}`)
  const parts: string[] = [`data:${mime};base64,`]
  let rest = new Uint8Array(0), total = 0
  for await (const chunk of file.body) {
    total += chunk.length
    if (total > MAX_VIDEO_BYTES) throw new TooLarge()
    const buf = new Uint8Array(rest.length + chunk.length)
    buf.set(rest); buf.set(chunk, rest.length)
    const whole = buf.length - (buf.length % 3) // base64 works in groups of 3 bytes
    parts.push(encodeBase64(buf.subarray(0, whole)))
    rest = buf.slice(whole)
  }
  if (rest.length) parts.push(encodeBase64(rest))
  return parts.join('')
}
