import { router } from "expo-router";

import { type AppNote, Notifications } from "@/components/Notifications";
import { listClientNotifications, markClientNotificationsRead } from "@/lib/api.gen";

const OPENS = ["video", "chat", "agenda", "results", "milestone"];

function open(n: AppNote) {
  if (n.to === "video" && n.targetId) router.push({ pathname: "/video/[id]", params: { id: n.targetId, ...(n.seconds !== null ? { t: String(n.seconds) } : {}) } });
  else if (n.to === "milestone" && n.targetId) router.push({ pathname: "/milestone/[id]", params: { id: n.targetId } });
  else if (n.to === "chat") router.navigate("/chat");
  else if (n.to === "agenda") router.push("/agenda");
  else router.navigate("/results");
}

/** Meldingen for a client: only about the own account, and only what the client may see. */
export default function ClientNotificationsScreen() {
  return (
    <Notifications
      list={listClientNotifications}
      mark={(ids) => markClientNotificationsRead(ids === null ? {} : { ids })}
      opens={(n) => OPENS.includes(n.to) && (n.to !== "video" || !!n.targetId) && (n.to !== "milestone" || !!n.targetId)}
      open={open}
    />
  );
}
