import { Image } from "expo-image";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { lockName, restoreDeviceSettings, unlock, useDeviceSettings } from "@/lib/device-settings";
import { signOutThisPhone } from "@/lib/push";
import { useSession } from "@/lib/supabase-auth";
import { useThemeColors } from "@/lib/theme";

// Back within a minute (a call, a glance at another app) does not ask again.
const GRACE_MS = 60_000;

/** Covers the app until the phone's owner unlocks it, when they turned that on under Instellingen. */
export function AppLock({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { lock } = useDeviceSettings();
  const { session } = useSession();
  // Locked from the first frame until storage answers, so nothing shows before the choice is known.
  const [locked, setLocked] = useState(Platform.OS !== "web");
  const [asking, setAsking] = useState(false);
  const left = useRef<number | null>(null);
  const lockRef = useRef(lock);
  lockRef.current = lock;

  const ask = useCallback(async () => {
    setAsking(true);
    const passed = await unlock();
    setAsking(false);
    if (passed) setLocked(false);
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return;
    void restoreDeviceSettings().then((s) => {
      if (s.lock) void ask();
      else setLocked(false);
    });
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") left.current = Date.now();
      if (state === "active" && left.current !== null) {
        const away = Date.now() - left.current;
        left.current = null;
        if (lockRef.current && away > GRACE_MS) {
          setLocked(true);
          void ask();
        }
      }
    });
    return () => sub.remove();
  }, [ask]);

  const covered = locked && (lock || Platform.OS !== "web") && !!session;
  return (
    <View style={{ flex: 1 }}>
      {children}
      {covered ? (
        <View
          accessibilityViewIsModal
          style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }]}
          className="items-center justify-between bg-background px-margin"
        >
          <View />
          <View className="items-center gap-item">
            <Image
              source={require("../assets/wordmark.png")}
              tintColor={colors.foreground}
              contentFit="contain"
              accessibilityLabel="HIBE"
              style={{ width: 120, aspectRatio: 900 / 505 }}
            />
            {lock ? <Text className="text-center text-muted-foreground">De app is vergrendeld.</Text> : null}
          </View>
          {lock ? (
            <View className="w-full gap-item" style={{ maxWidth: 420 }}>
              <Button disabled={asking} onPress={() => void ask()}>
                {`Ontgrendel met ${lockName}`}
              </Button>
              <Button variant="ghost" className="min-h-[44px]" onPress={() => void signOutThisPhone().then(() => setLocked(false))}>
                Uitloggen
              </Button>
            </View>
          ) : (
            <View />
          )}
        </View>
      ) : null}
    </View>
  );
}
