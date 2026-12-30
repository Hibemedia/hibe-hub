import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { ListRow, LoadState, ScreenList, useLoad } from "@/components/ClientScreen";
import { Text } from "@/components/ui/Text";
import { listTeamVideos, type ListTeamVideosOutput } from "@/lib/api.gen";
import { cn } from "@/lib/utils";

type Video = ListTeamVideosOutput["videos"][number];

export default function TeamVideosScreen() {
  const router = useRouter();
  const { load, data, retry, refresh, refreshing } = useLoad(() => listTeamVideos(), "De video's konden niet worden opgehaald.");
  const params = useLocalSearchParams<{ step?: string }>();
  // No choice made yet: the first step that holds something. A counter on Mijn dag names its own step.
  const [chosen, setChosen] = useState<string | null>(params.step ?? null);
  useEffect(() => {
    if (params.step) setChosen(params.step);
  }, [params.step]);
  const step = chosen ?? data?.steps.find((s) => s.count > 0)?.key ?? "internal_review";
  const setStep = setChosen;
  const rows = data?.videos.filter((v) => v.step === step) ?? [];

  return (
    <ScreenList<Video>
      tab
      title="Video's"
      refresh={refresh}
      refreshing={refreshing}
      sections={[{ key: step, data: rows }]}
      keyExtractor={(v) => v.id}
      header={
        <View className="gap-item pt-item">
          {data ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
              {data.steps.map((s) => {
                const on = s.key === step;
                return (
                  <Pressable
                    key={s.key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    aria-selected={on}
                    accessibilityLabel={`${s.label}, ${s.count}`}
                    onPress={() => setStep(s.key)}
                    className={cn("min-h-[44px] flex-row items-center gap-stack rounded-control px-inset active:opacity-70", on ? "bg-primary" : "bg-muted")}
                  >
                    <Text className={cn("font-strong", on && "text-primary-foreground")}>{s.label}</Text>
                    <Text className={cn("font-strong", on ? "text-primary-foreground opacity-70" : "text-muted-foreground")} style={{ fontVariant: ["tabular-nums"] }}>
                      {s.count}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
          <LoadState load={load} retry={retry} label="Video's laden" rows={5} />
          {data && rows.length === 0 ? (
            <View className="px-margin">
              <Text className="text-muted-foreground">Geen video's in deze stap.</Text>
            </View>
          ) : null}
        </View>
      }
      renderItem={(v) => (
        <ListRow
          title={v.title}
          caption={[v.client, v.round, v.openComments > 0 ? `${v.openComments} open` : null].filter(Boolean).join(" · ")}
          label={`${v.title}, ${v.client}, ${v.waiting} in deze stap`}
          onPress={() => router.push({ pathname: "/review/[id]", params: { id: v.id } })}
          trailing={
            <Text variant="caption" className={cn("font-strong", v.late && "text-destructive")}>
              {v.waiting}
            </Text>
          }
        />
      )}
    />
  );
}
