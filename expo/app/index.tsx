import { Image } from "expo-image";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/lib/theme";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();

  return (
    <View
      className="flex-1 justify-between bg-background px-margin"
      style={{ paddingTop: insets.top + 48, paddingBottom: insets.bottom + 32 }}
    >
      <View>
        <Image
          source={require("../assets/wordmark.png")}
          tintColor={colors.foreground}
          contentFit="contain"
          accessibilityLabel="HIBE"
          style={{ width: "72%", aspectRatio: 900 / 505 }}
        />
        <View className="mt-item self-start rounded-control bg-accent px-inset py-stack">
          <Text className="font-display text-xl text-accent-foreground">Hub</Text>
        </View>
      </View>

      <View className="gap-stack">
        <Text className="font-display text-[28px] leading-[34px]">Je video&apos;s, planning en team in je broekzak.</Text>
        <Text className="text-muted-foreground">
          Inloggen met je account van hibespace.com komt in de volgende stap.
        </Text>
      </View>
    </View>
  );
}
