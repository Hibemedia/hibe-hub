import { useState } from "react";
import { Pressable, View } from "react-native";
import { SymbolView } from "expo-symbols";

import { Text } from "@/components/ui/Text";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export type ChoiceOption = { value: string; label: string };

/** One choice out of a short list: a row that names the current value and opens its options as chips underneath. */
export function ChoiceField({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  options: ChoiceOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? "Kies";
  return (
    <View className="gap-stack">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current}`}
        accessibilityState={{ expanded: open, disabled: !!disabled }}
        aria-expanded={open}
        disabled={disabled}
        onPress={() => setOpen((o) => !o)}
        className={cn("min-h-[48px] flex-row items-center gap-item rounded-control bg-card px-inset py-stack active:bg-secondary", disabled && "opacity-50")}
      >
        <Text className="text-muted-foreground">{label}</Text>
        <Text className="flex-1 text-right font-strong" numberOfLines={1}>
          {current}
        </Text>
        <SymbolView {...symbolProps(open ? "chevron.up" : "chevron.down")} size={14} tintColor={colors.mutedForeground} />
      </Pressable>
      {open ? (
        <View className="flex-row flex-wrap gap-stack">
          {options.map((o) => {
            const on = o.value === value;
            return (
              <Pressable
                key={o.value}
                accessibilityRole="button"
                accessibilityLabel={`${label}: ${o.label}`}
                accessibilityState={{ selected: on }}
                aria-selected={on}
                onPress={() => {
                  setOpen(false);
                  if (!on) onChange(o.value);
                }}
                className={cn("min-h-[44px] justify-center rounded-control px-inset active:opacity-70", on ? "bg-primary" : "bg-muted")}
              >
                <Text className={cn("font-strong", on && "text-primary-foreground")}>{o.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
