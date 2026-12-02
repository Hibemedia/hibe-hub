import { supabase } from "@/integrations/supabase/client";
import { invokeVideo } from "@/lib/r2Upload";
import { makeLightCopy, needsLightCopy } from "@/lib/lightVideo";

/**
 * Makes sure the AI can watch this version: a large video first gets a lighter copy, made in the browser.
 * Returns whether the AI function should read that copy instead of the original.
 */
export async function prepareAiVideo(versionId: string, onProgress: (p: number | null) => void) {
  const { data: ver, error } = await supabase.from("video_versions").select("size_bytes").eq("id", versionId).maybeSingle();
  if (error) throw error;
  if (!needsLightCopy(ver?.size_bytes)) return false;
  onProgress(0);
  try {
    const { url } = await invokeVideo<{ url: string }>({ action: "play_url", version_id: versionId });
    const copy = await makeLightCopy(url, onProgress);
    const put = await invokeVideo<{ url: string; content_type: string }>({ action: "ai_copy_put", version_id: versionId, size: copy.size });
    const up = await fetch(put.url, { method: "PUT", body: copy, headers: { "Content-Type": put.content_type } });
    if (!up.ok) throw new Error("De verkleinde video kon niet worden klaargezet.");
  } finally { onProgress(null); }
  return true;
}
