import { router } from "expo-router";
import { Linking } from "react-native";

import { getAppLinks } from "@/lib/api.gen";

/** Whether a notification leads somewhere in the app; "none" is something only the website shows. */
export const teamTargetOpens = (to: string) => ["video", "klantchat", "room", "today", "agenda", "requests"].includes(to);

/** Opens what a HIBE notification is about: the video, the conversation, the day or the agenda. */
export function openTeamTarget(to: string, id: string | null) {
  if (to === "video" && id) router.push({ pathname: "/review/[id]", params: { id } });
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
