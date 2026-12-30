import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { LoadState, ScreenList, Tag, useLoad } from "@/components/ClientScreen";
import { Text } from "@/components/ui/Text";
import { getTeamAgenda, type GetTeamAgendaOutput } from "@/lib/api.gen";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Item = GetTeamAgendaOutput["days"][number]["items"][number];

export default function TeamAgendaScreen() {
  const colors = useThemeColors();
  const [week, setWeek] = useState(0);
  const { load, data, retry, refresh, refreshing } = useLoad(() => getTeamAgenda({ week }), "De agenda kon niet worden opgehaald.");
  // Another week: the one on screen stays readable until the new one arrives.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week]);
  const go = setWeek;
  const current = data;

  const step = (label: string, symbol: "chevron.left" | "chevron.right", to: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => go(to)}
      className="h-[44px] w-[44px] items-center justify-center rounded-control bg-muted active:opacity-70"
    >
      <SymbolView {...symbolProps(symbol)} size={18} tintColor={colors.foreground} />
    </Pressable>
  );

  return (
    <ScreenList<Item>
      tab
      title="Agenda"
      refresh={refresh}
      refreshing={refreshing}
      keyExtractor={(i) => i.id}
      header={
        <View className="gap-item pt-item">
          <View className="flex-row items-center gap-stack px-margin">
            {step("Vorige week", "chevron.left", week - 1)}
            <View className="flex-1 items-center">
              <Text className="font-strong">{current?.label ?? ""}</Text>
              {week !== 0 ? (
                <Pressable accessibilityRole="button" onPress={() => go(0)} className="min-h-[44px] justify-center active:opacity-60">
                  <Text variant="caption" className="font-strong underline">
                    Naar deze week
                  </Text>
                </Pressable>
              ) : (
                <Text variant="caption">Deze week</Text>
              )}
            </View>
            {step("Volgende week", "chevron.right", week + 1)}
          </View>
          {current ? null : <LoadState load={load} retry={retry} label="Agenda laden" rows={5} />}
        </View>
      }
      sections={(current?.days ?? []).map((d) => ({
        key: d.date,
        title: d.today ? `${d.label} · vandaag` : d.label,
        data: d.items,
        empty: "Niets gepland.",
      }))}
      renderItem={(a) => (
        <View className="min-h-[56px] flex-row items-center gap-item px-margin py-stack">
          <Text className="w-[52px] font-strong" style={{ fontVariant: ["tabular-nums"] }}>
            {a.time ?? "Dag"}
          </Text>
          <View className="flex-1">
            <Text className="font-strong" numberOfLines={2}>
              {a.title}
            </Text>
            {a.detail ? <Text variant="caption">{a.detail}</Text> : null}
          </View>
          <Tag tone={a.kind === "Draaidag" ? "accent" : "muted"}>{a.kind}</Tag>
        </View>
      )}
    />
  );
}
