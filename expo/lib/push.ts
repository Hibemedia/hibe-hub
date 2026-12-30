import { router } from "expo-router";
/**
 * Push for clients: the phone hands its Apple token to the backend, which sends a push when HIBE puts a video ready.
 * iPhone only for now; Android follows once the app has its Google Play setup.
 */
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { registerPushDevice, unregisterPushDevice } from "@/lib/api.gen";
import { forgetStills } from "@/lib/stills";
import { signOut } from "@/lib/supabase-auth";

export const pushSupported = Platform.OS === "ios";

let registered: string | null = null;

if (pushSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

/** Call once notifications are allowed; safe to repeat, since Apple can hand out a new token at any start. */
export async function registerThisPhone(): Promise<boolean> {
  const bundleId = Constants.expoConfig?.ios?.bundleIdentifier;
  if (!pushSupported || !bundleId) return false;
  const { data } = await Notifications.getDevicePushTokenAsync();
  if (typeof data !== "string" || !data) return false;
  await registerPushDevice({ platform: "ios", token: data, bundleId });
  registered = data;
  return true;
}

/** Signs out, and first stops pushes for this account on this phone so the next person does not get them. */
export async function signOutThisPhone(): Promise<void> {
  const token = registered;
  registered = null;
  if (token) {
    // Best effort and never longer than a few seconds: signing out must always work.
    await Promise.race([unregisterPushDevice({ token }).catch(() => undefined), new Promise<void>((done) => setTimeout(() => done(), 4000))]);
  }
  forgetStills();
  await signOut();
  // A screen opened on top of the tabs (such as Account en instellingen) does not leave by itself: go to the start, which shows the sign-in.
  if (router.canDismiss()) router.dismissAll();
  router.replace("/");
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === "string") {
    try {
      return asRecord(JSON.parse(value));
    } catch {
      return null;
    }
  }
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

/** What a tapped push points at: one video, or the list (id null). Null for anything that is not ours. */
export type PushTarget = { id: string | null; chat?: boolean; to?: "/agenda" | "/results"; milestone?: string; team?: string };

export function reviewTarget(notification: Notifications.Notification): PushTarget | null {
  const data = asRecord(notification.request.content.data);
  const payload = asRecord((notification.request.trigger as { payload?: unknown } | null)?.payload);
  for (const candidate of [data, asRecord(data?.["body"]), payload, asRecord(payload?.["body"])]) {
    // A push for the HIBE team names its own destination; lib/team-target.ts opens it.
    if (candidate?.["kind"] === "team" && typeof candidate["to"] === "string") return { id: typeof candidate["id"] === "string" ? candidate["id"] : null, team: candidate["to"] };
    if (candidate?.["kind"] === "chat") return { id: null, chat: true };
    if (candidate?.["kind"] === "moment") return { id: null, to: "/agenda" };
    if (candidate?.["kind"] === "post" || candidate?.["kind"] === "results") return { id: null, to: "/results" };
    if (candidate?.["kind"] === "milestone") return typeof candidate["id"] === "string" ? { id: null, milestone: candidate["id"] } : { id: null, to: "/results" };
    if (candidate?.["kind"] === "review") return { id: typeof candidate["id"] === "string" ? candidate["id"] : null };
  }
  return null;
}
