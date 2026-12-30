import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import { useSyncExternalStore } from "react";

// Choices that belong to this phone, not to the account: downloading over wifi only.
type DeviceSettings = { wifiOnly: boolean };

const KEY = "hibe.device-settings";
const listeners = new Set<() => void>();
let current: DeviceSettings = { wifiOnly: false };
let loaded = false;

// Native code: an installed app from before it was added does not have it.
const network = requireOptionalNativeModule("ExpoNetwork")
  ? (require("expo-network") as typeof import("expo-network"))
  : null;

const emit = () => listeners.forEach((l) => l());

export async function restoreDeviceSettings(): Promise<DeviceSettings> {
  if (!loaded) {
    try {
      const saved = JSON.parse(
        (await AsyncStorage.getItem(KEY)) ?? "{}",
      ) as Partial<DeviceSettings>;
      current = { wifiOnly: saved.wifiOnly === true };
    } catch {
      // Unreadable storage: keep it off.
    }
    loaded = true;
    emit();
  }
  return current;
}

export function setDeviceSetting(
  key: keyof DeviceSettings,
  value: boolean,
): void {
  current = { ...current, [key]: value };
  emit();
  void AsyncStorage.setItem(KEY, JSON.stringify(current)).catch(
    () => undefined,
  );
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
