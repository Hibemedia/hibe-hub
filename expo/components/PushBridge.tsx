import * as Notifications from "expo-notifications";
import { router, useRootNavigationState } from "expo-router";
import { useEffect, useRef } from "react";

import { pushSupported, reviewTarget } from "@/lib/push";

/** Mounted once in the root layout: a tap on a "video ready" push opens that video, or the list when several wait. */
export function PushBridge() {
  const ready = useRootNavigationState()?.key != null;
  const waiting = useRef<{ id: string | null; chat?: boolean; to?: "/moments" | "/results"; milestone?: string } | null>(null);
  const handled = useRef(new Set<string>());
  const readyRef = useRef(ready);
  readyRef.current = ready;

  const open = (target: { id: string | null; chat?: boolean; to?: "/moments" | "/results"; milestone?: string }) => {
    if (target.chat) router.navigate("/chat");
    else if (target.milestone) router.push({ pathname: "/milestone/[id]", params: { id: target.milestone } });
    else if (target.to) router.navigate(target.to);
    else if (target.id) router.push({ pathname: "/video/[id]", params: { id: target.id } });
    else router.navigate("/");
  };

  useEffect(() => {
    if (!pushSupported) return;
    const onResponse = (response: Notifications.NotificationResponse) => {
      if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      const key = `${response.notification.request.identifier}|${response.notification.date}`;
      if (handled.current.has(key)) return;
      handled.current.add(key);
      const target = reviewTarget(response.notification);
      if (!target) return;
      if (readyRef.current) open(target);
      else waiting.current = target;
    };
    const sub = Notifications.addNotificationResponseReceivedListener(onResponse);
    // A tap that started the app arrived before this listener existed.
    const last = Notifications.getLastNotificationResponse();
    if (last) onResponse(last);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!ready || !waiting.current) return;
    open(waiting.current);
    waiting.current = null;
  }, [ready]);

  return null;
}
