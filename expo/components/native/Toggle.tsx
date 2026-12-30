import { Switch, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/lib/theme";

import type { ToggleProps } from "./types";

export function Toggle({
  label,
  detail,
  value,
  onChange,
  disabled,
  tint,
}: ToggleProps) {
  const c = useThemeColors();
  // Quick view draws its own switch: the knob follows the theme instead of the browser's default colour.
  const web = {
    activeThumbColor: c.accentForeground,
    thumbColor: c.mutedForeground,
  } as object;
  return (
    <View className="min-h-[44px] flex-row items-center gap-item">
      <View className="flex-1">
        <Text className="font-strong">{label}</Text>
        {detail ? <Text variant="caption">{detail}</Text> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: tint ?? c.accent, false: c.border }}
        {...web}
      />
    </View>
  );
}
