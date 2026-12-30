import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Text } from "@/components/ui/Text";
import { type Appearance, setAppearance, useAppearance } from "@/lib/appearance";
import { readable } from "@/lib/layout";

const OPTIONS: { value: Appearance; label: string }[] = [
  { value: "system", label: "Automatisch" },
  { value: "light", label: "Licht" },
  { value: "dark", label: "Donker" },
];

const DETAIL: Record<Appearance, string> = {
  system: "De app volgt de instelling van je telefoon.",
  light: "De app is altijd licht.",
  dark: "De app is altijd donker.",
};

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const appearance = useAppearance();
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 16, paddingBottom: insets.bottom + 32 }}
    >
      <View className="gap-item">
        <Text variant="caption" className="font-strong">
          Weergave
        </Text>
        <SegmentedControl options={OPTIONS} value={appearance} onChange={setAppearance} />
        <Text className="text-muted-foreground">{DETAIL[appearance]}</Text>
      </View>
    </ScrollView>
  );
}
