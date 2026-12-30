import { router } from "expo-router";
import { Linking } from "react-native";

import { getAppLinks } from "@/lib/api.gen";

/** Whether a notification leads somewhere in the app; "none" is something only the website shows. */
export const teamTargetOpens = (to: string) => ["video", "klantchat", "room", "today", "agenda", "requests"].includes(to);

/** Opens what a HIBE notification is about: the video, the conversation, the day or the agenda. */
export function openTeamTarget(to: string, id: string | null, more?: { seconds?: number | null; editId?: string | null }) {
  // An edit opens in the Edits list with its editor and status choices unfolded.
  if (more?.editId) router.push({ pathname: "/team-edits", params: { edit: more.editId } });
  // A comment opens the video at its moment.
  else if (to === "video" && id) router.push({ pathname: "/review/[id]", params: { id, ...(more?.seconds != null ? { t: String(more.seconds) } : {}) } });
  else if (to === "klantchat" && id) router.push({ pathname: "/klantchat/[id]", params: { id } });
  else if (to === "room" && id) router.push({ pathname: "/teamchat/[id]", params: { id } });
  else if (to === "agenda") router.navigate("/team-agenda");
  else if (to === "requests") {
    // Aanvragen live on the website: the link comes from the backend, never from a fixed address in the app.
    void getAppLinks()
      .then((links) => (links.requestsUrl ? Linking.openURL(links.requestsUrl) : undefined))
      .catch(() => undefined);
  } else router.navigate("/today");
}
