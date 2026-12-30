import AsyncStorage from "@react-native-async-storage/async-storage";

import { apiFetch } from "@/lib/lovable-api";
import { OVERVIEW_PERIODS, type OverviewPeriod } from "@/lib/team-results";

const KEY = "hibe.team-results.period";

/** The period chosen last time on this phone. */
export async function restoreOverviewPeriod(): Promise<OverviewPeriod> {
  try {
    const saved = await AsyncStorage.getItem(KEY);
    return OVERVIEW_PERIODS.find((p) => p.value === saved)?.value ?? "30d";
  } catch {
    return "30d";
  }
}
export function rememberOverviewPeriod(period: OverviewPeriod): void {
  void AsyncStorage.setItem(KEY, period).catch(() => undefined);
}

/** Puts a results card in the client's chat folder, as the signed-in colleague; the answer goes along with the message. */
export async function uploadCard(png: Uint8Array, clientId: string): Promise<{ path: string; name: string }> {
  const res = await apiFetch(`/api/public/client-chat-file?name=${encodeURIComponent("resultaten.png")}&client=${encodeURIComponent(clientId)}`, {
    method: "POST",
    headers: { "Content-Type": "image/png" },
    body: png as unknown as NonNullable<RequestInit["body"]>,
  });
  if (!res.ok) throw new Error(`upload ${res.status}`);
  return (await res.json()) as { path: string; name: string };
}
