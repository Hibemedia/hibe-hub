import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

// Choices that belong to this phone, not to the account: the app lock and downloading over wifi only.
type DeviceSettings = { lock: boolean; wifiOnly: boolean };

const KEY = "hibe.device-settings";
const listeners = new Set<() => void>();
let current: DeviceSettings = { lock: false, wifiOnly: false };
let loaded = false;

// Both are native code: an installed app from before they were added has neither.
const auth = requireOptionalNativeModule("ExpoLocalAuthentication")
  ? (require("expo-local-authentication") as typeof import("expo-local-authentication"))
  : null;
const network = requireOptionalNativeModule("ExpoNetwork") ? (require("expo-network") as typeof import("expo-network")) : null;

const emit = () => listeners.forEach((l) => l());

export async function restoreDeviceSettings(): Promise<DeviceSettings> {
  if (!loaded) {
    try {
      const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? "{}") as Partial<DeviceSettings>;
      current = { lock: saved.lock === true, wifiOnly: saved.wifiOnly === true };
    } catch {
      // Unreadable storage: keep both off.
    }
    loaded = true;
    emit();
  }
  return current;
}

export function setDeviceSetting(key: keyof DeviceSettings, value: boolean): void {
  current = { ...current, [key]: value };
  emit();
  void AsyncStorage.setItem(KEY, JSON.stringify(current)).catch(() => undefined);
}

export function useDeviceSettings(): DeviceSettings {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => current,
  );
}

/** What the phone calls its unlock, for labels. */
export const lockName = Platform.OS === "ios" ? "Face ID of toegangscode" : "vingerafdruk of schermvergrendeling";

/** `ok`: the lock can be used. Otherwise why not, in words for the person. */
export async function lockAvailability(): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (Platform.OS === "web") return { ok: false, reason: "Niet beschikbaar in deze voorvertoning." };
  if (!auth) return { ok: false, reason: "Werk de app bij om dit te gebruiken." };
  try {
    // Any enrolled lock counts: the phone falls back to its passcode when Face ID or a fingerprint fails.
    if ((await auth.getEnrolledLevelAsync()) === auth.SecurityLevel.NONE) {
      return { ok: false, reason: "Stel eerst een schermvergrendeling in op je telefoon." };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "Dit toestel ondersteunt geen vergrendeling." };
  }
}

/** Asks the phone to unlock; true when the person passed. */
export async function unlock(): Promise<boolean> {
  if (!auth) return true;
  try {
    const result = await auth.authenticateAsync({ promptMessage: "Ontgrendel HIBE Hub", cancelLabel: "Annuleer", disableDeviceFallback: false });
    return result.success;
  } catch {
    return false;
  }
}

/** False only when the phone says it is online without wifi; unknown counts as wifi so a download is never blocked by a guess. */
export async function onWifi(): Promise<boolean> {
  if (!network) return true;
  try {
    const state = await network.getNetworkStateAsync();
    return state.type !== network.NetworkStateType.CELLULAR;
  } catch {
    return true;
  }
}
