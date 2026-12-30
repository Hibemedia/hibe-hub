import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

/** The bell on Home: a lime dot with the number of unread notifications; a tap opens Meldingen. */
export function BellButton({ unread, to }: { unread: number; to: "/team-notifications" | "/notifications" }) {
  const router = useRouter();
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `Meldingen, ${unread} ongelezen` : "Meldingen"}
      onPress={() => router.push(to)}
      className="h-[44px] w-[44px] items-center justify-center rounded-control border-hairline border-border bg-card active:bg-secondary"
    >
      <SymbolView {...symbolProps("bell")} size={20} tintColor={colors.foreground} />
      {unread > 0 ? (
        <View className="absolute -right-[6px] -top-[6px] min-w-[20px] items-center rounded-full bg-accent px-[5px] py-[1px]">
          <Text className="font-strong text-[12px] leading-[16px] text-accent-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {unread > 99 ? "99+" : unread}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
