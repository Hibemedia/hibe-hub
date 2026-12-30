import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { tick } from "@/lib/haptics";
import { cn } from "@/lib/utils";

/** A switch between a few views of one screen: a light container with the chosen option in lime. */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} className="flex-row rounded-[12px] border-hairline border-border bg-card p-[4px]">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            aria-selected={on}
            onPress={() => {
              if (on) return;
              tick();
              onChange(o.value);
            }}
            className={cn("min-h-[44px] flex-1 items-center justify-center rounded-[8px] px-stack active:opacity-70", on && "bg-accent")}
          >
            <Text className={cn("font-strong text-[15px]", on ? "text-accent-foreground" : "text-muted-foreground")}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
