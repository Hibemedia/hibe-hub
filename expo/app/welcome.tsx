import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import type { SFSymbol } from "expo-symbols";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { useMe } from "@/lib/me";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { markWelcomeSeen } from "@/lib/welcome";

type Step = { symbol: SFSymbol; title: string; text: string; rows: { symbol: SFSymbol; label: string }[] };

/** Three steps at most: what the app is for, in the order a client uses it. */
function steps(videoOnly: boolean): Step[] {
  return [
    {
      symbol: "play.circle",
      title: "Bekijk en keur goed",
      text: "Staat er een video voor je klaar, dan krijg je een melding. Je bekijkt hem hier en keurt hem goed, of je zet er een opmerking bij.",
      rows: [
        { symbol: "checkmark.circle", label: "Goedkeuren met één tik" },
        { symbol: "square.and.pencil", label: "Opmerking op de seconde nauwkeurig" },
      ],
    },
    videoOnly
      ? {
          symbol: "calendar",
          title: "Weet wat eraan komt",
          text: "In de Agenda zie je je contentmomenten en vraag je een nieuw moment aan. Onderdelen met een slotje horen bij het volledige pakket.",
          rows: [
            { symbol: "calendar", label: "Draaidagen en andere momenten" },
            { symbol: "lock", label: "Planning en resultaten: volledig pakket" },
          ],
        }
      : {
          symbol: "chart.bar",
          title: "Volg wat het oplevert",
          text: "Bij Resultaten zie je je weergaven, volgers en best bekeken video's. In de Agenda staat wat er wanneer online komt.",
          rows: [
            { symbol: "chart.bar", label: "Cijfers met uitleg van HIBE" },
            { symbol: "calendar", label: "Draaidagen en ingeplande posts" },
          ],
        },
    {
      symbol: "bubble",
      title: "Praat met het team",
      text: "In de chat bereik je het hele HIBE-team. Heb je een idee voor een video? Stuur het in met een foto, link of spraakbericht.",
      rows: [
        { symbol: "bubble", label: "Eén gesprek met heel HIBE" },
        { symbol: "lightbulb", label: "Idee insturen via Meer" },
      ],
    },
  ];
}

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { load } = useMe();
  const me = load.state === "ready" ? load.me : null;
  const [index, setIndex] = useState(0);
  const all = steps(me?.videoOnly ?? false);
  const step = all[index] ?? all[0]!;
  const last = index === all.length - 1;

  const finish = () => {
    if (me) void markWelcomeSeen(me.id);
    router.replace("/home");
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ ...readable, flexGrow: 1, paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }}
    >
      <View className="min-h-[44px] flex-row items-center justify-between">
        <Text variant="caption" accessibilityLabel={`Stap ${index + 1} van ${all.length}`}>
          {index + 1} van {all.length}
        </Text>
        {last ? null : (
          <Pressable accessibilityRole="button" accessibilityLabel="Uitleg overslaan" onPress={finish} className="min-h-[44px] min-w-[44px] items-end justify-center active:opacity-60">
            <Text className="font-strong text-muted-foreground">Overslaan</Text>
          </Pressable>
        )}
      </View>

      <View className="flex-1 justify-center gap-group py-group">
        <View className="h-[96px] w-[96px] items-center justify-center rounded-hero bg-accent">
          <SymbolView {...symbolProps(step.symbol)} size={48} tintColor={colors.accentForeground} />
        </View>
        <View className="gap-item">
          <Text accessibilityRole="header" className="font-display text-[34px] leading-[40px]">
            {step.title}
          </Text>
          <Text className="text-[17px] leading-[25px] text-muted-foreground">{step.text}</Text>
        </View>
        <View>
          {step.rows.map((row, i) => (
            <View key={row.label} className={cn("min-h-[56px] flex-row items-center gap-item border-border", i > 0 && "border-t-hairline")}>
              <View className="h-[40px] w-[40px] items-center justify-center rounded-control bg-muted">
                <SymbolView {...symbolProps(row.symbol)} size={20} tintColor={colors.foreground} />
              </View>
              <Text className="flex-1 font-strong">{row.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View className="gap-item">
        <View className="flex-row justify-center gap-stack" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {all.map((s, i) => (
            <View key={s.title} className={cn("h-[6px] rounded-control", i === index ? "w-[24px] bg-foreground" : "w-[6px] bg-border")} />
          ))}
        </View>
        <Button onPress={last ? finish : () => setIndex(index + 1)} className="min-h-[52px]">
          {last ? "Aan de slag" : "Volgende"}
        </Button>
        {index > 0 ? (
          <Button variant="ghost" onPress={() => setIndex(index - 1)}>
            Terug
          </Button>
        ) : null}
      </View>
    </ScrollView>
  );
}
