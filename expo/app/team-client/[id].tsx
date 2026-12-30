import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, View } from "react-native";

import { ListRow, LoadState, ScreenList, Tag, useLoad } from "@/components/ClientScreen";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { getTeamClient, type GetTeamClientOutput } from "@/lib/api.gen";

import { ClientLogo } from "../team-clients";

type Video = GetTeamClientOutput["videos"][number];

export default function TeamClientScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { load, data, retry, refresh, refreshing } = useLoad(() => getTeamClient({ id }), "Deze klant kon niet worden opgehaald.");
  return (
    <ScreenList<Video>
      refresh={refresh}
      refreshing={refreshing}
      sections={data ? [{ key: "videos", title: "Video's in bewerking", data: data.videos, empty: "Geen video's in bewerking." }] : []}
      keyExtractor={(v) => v.id}
      header={
        <View className="gap-item">
          <LoadState load={load} retry={retry} label="Klant laden" rows={4} />
          {data ? (
            <View className="gap-item px-margin">
              <View className="flex-row items-center gap-item">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Resultaten van ${data.name}`}
                  onPress={() => router.push({ pathname: "/team-results/[id]", params: { id: data.id } })}
                  className="active:opacity-70"
                >
                  <ClientLogo logo={data.logo} name={data.name} size={56} />
                </Pressable>
                <View className="flex-1 gap-inline">
                  <Text className="font-display text-[28px] leading-[34px]">{data.name}</Text>
                  <Tag>{data.videoOnly ? "Alleen video's" : "Volledig pakket"}</Tag>
                </View>
              </View>
              <Text className="text-muted-foreground">
                {data.toReview} te beoordelen · {data.atClient} bij de klant
              </Text>
              {data.nextMoment ? (
                <View className="gap-inline">
                  <Text variant="caption" className="font-strong">
                    Volgende contentmoment
                  </Text>
                  <Text>{data.nextMoment}</Text>
                </View>
              ) : null}
              {data.brief ? (
                <View className="gap-inline">
                  <Text variant="caption" className="font-strong">
                    Briefing
                  </Text>
                  <Text>{data.brief}</Text>
                </View>
              ) : null}
              <Button variant="tinted" onPress={() => router.push({ pathname: "/team-results/[id]", params: { id: data.id } })}>
                Bekijk resultaten
              </Button>
              <Button variant="tinted" onPress={() => router.push({ pathname: "/klantchat/[id]", params: { id: data.id, name: data.name } })}>
                Open klantchat
              </Button>
            </View>
          ) : null}
        </View>
      }
      renderItem={(v) => (
        <ListRow title={v.title} caption={`${v.step} · ${v.waiting}`} lines={2} onPress={() => router.push({ pathname: "/review/[id]", params: { id: v.id } })} />
      )}
    />
  );
}
