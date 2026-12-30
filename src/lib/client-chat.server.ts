import { pushToClient } from "@/lib/client-video-push.server";
import { chatPush } from "@/lib/reviewPush";

/** Best effort: a failed notification never undoes the message that was just saved. Returns how many phones got it. */
export async function notifyClientOfReply(clientId: string, text: string): Promise<number> {
  try {
    return (await pushToClient(clientId, chatPush({ clientId, text }), "chat")).sent;
  } catch (error) {
    console.error("Chat push failed", error);
    return 0;
  }
}
