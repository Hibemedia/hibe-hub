import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useSocialTone } from "@/lib/social-status";

/** A checklist status as a soft tag in the status's own colour. */
export function SocialStatusTag({ status, label }: { status: string; label: string }) {
  const tone = useSocialTone()(status);
  return (
    <View className="min-h-[24px] justify-center self-start rounded-[8px] px-stack" style={{ backgroundColor: tone.background }}>
      <Text className="font-strong text-[12px] leading-[16px]" style={{ color: tone.text }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** "11 van 19 ingepland deze week" with a thin bar. */
export function WeekProgress({ done, planned }: { done: number; planned: number }) {
  const share = planned > 0 ? Math.min(1, done / planned) : 0;
  return (
    <View className="gap-stack" accessible accessibilityLabel={`${done} van ${planned} ingepland deze week`}>
      <Text className="font-strong" style={{ fontVariant: ["tabular-nums"] }}>
        {done} van {planned} ingepland deze week
      </Text>
      <View className="h-[6px] overflow-hidden rounded-full bg-muted">
        <View className="h-[6px] rounded-full bg-accent" style={{ width: `${share * 100}%` }} />
      </View>
    </View>
  );
}
