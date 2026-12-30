import { SymbolView } from "expo-symbols";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";

import { Text } from "@/components/ui/Text";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

/** How long the mark stays before the screen moves on. */
export const APPROVED_MS = 900;

/** The short confirmation after approving: a check that springs in over the screen. Reduce Motion turns the spring into a plain appear. */
export function ApprovedMark({ label }: { label: string }) {
  const colors = useThemeColors();
  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[StyleSheet.absoluteFill, styles.center]}
    >
      <View className="absolute inset-0 bg-background opacity-80" />
      <Animated.View
        entering={ZoomIn.springify().damping(12).stiffness(180)}
        className="h-[96px] w-[96px] items-center justify-center rounded-full bg-accent"
      >
        <SymbolView
          {...symbolProps("checkmark")}
          size={44}
          tintColor={colors.accentForeground}
        />
      </Animated.View>
      <Animated.View entering={FadeIn.delay(150).duration(200)}>
        <Text className="pt-item font-display text-[22px] leading-[28px]">
          {label}
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center", zIndex: 10 },
});
