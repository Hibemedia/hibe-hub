import AsyncStorage from "@react-native-async-storage/async-storage";
import { colorScheme } from "nativewind";
import { useSyncExternalStore } from "react";

// The look the person chose on this phone: follow the phone, or always light or dark. Kept on the device only.
export type Appearance = "system" | "light" | "dark";

const KEY = "hibe.appearance";
const listeners = new Set<() => void>();
let current: Appearance = "system";

const valid = (v: unknown): v is Appearance => v === "system" || v === "light" || v === "dark";

function apply(mode: Appearance) {
  current = mode;
  colorScheme.set(mode);
  listeners.forEach((l) => l());
}

/** Applies the saved choice at launch; `fallback` is what the app uses when nothing was chosen. */
export async function restoreAppearance(fallback: Appearance): Promise<void> {
  let saved: string | null = null;
  try {
    saved = await AsyncStorage.getItem(KEY);
  } catch {
    // Unreadable storage: keep the fallback.
  }
  if (valid(saved)) apply(saved);
  else current = fallback;
  listeners.forEach((l) => l());
}

export function setAppearance(mode: Appearance): void {
  apply(mode);
  void AsyncStorage.setItem(KEY, mode).catch(() => undefined);
}

export function useAppearance(): Appearance {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => current,
  );
}
