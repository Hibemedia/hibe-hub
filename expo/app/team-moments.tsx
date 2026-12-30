import { useRouter } from "expo-router";
import { View } from "react-native";

import { ListRow, LoadState, ScreenList, Tag, useLoad } from "@/components/ClientScreen";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { listTeamMoments, type ListTeamMomentsOutput } from "@/lib/api.gen";

type Moment = ListTeamMomentsOutput["moments"][number];

export default function TeamMomentsScreen() {
  const router = useRouter();
  const { load, data, retry, refresh, refreshing } = useLoad(() => listTeamMoments(), "De contentmomenten konden niet worden opgehaald.");
  const rows = data?.moments ?? [];
  return (
    <ScreenList<Moment>
      title="Contentmomenten"
      refresh={refresh}
      refreshing={refreshing}
      sections={data ? [{ key: "moments", title: "Komend", data: rows }] : []}
      keyExtractor={(m) => m.id}
      header={
        <View className="gap-item pt-item">
          <View className="px-margin">
            <Button variant="tinted" onPress={() => router.push({ pathname: "/team-new", params: { kind: "moment" } })}>
              Contentmoment toevoegen
            </Button>
          </View>
          <LoadState load={load} retry={retry} label="Contentmomenten laden" rows={5} />
          {data && rows.length === 0 ? (
            <View className="px-margin">
              <Text className="text-muted-foreground">Er staan geen contentmomenten gepland.</Text>
            </View>
          ) : null}
        </View>
      }
      renderItem={(m) => (
        <ListRow
          title={`${m.client}: ${m.title}`}
          caption={[`${m.day}${m.time ? ` om ${m.time}` : ""}`, m.location].filter(Boolean).join(" · ")}
          lines={2}
          trailing={<Tag tone={m.status === "Bevestigd" ? "accent" : "muted"}>{m.status}</Tag>}
        />
      )}
    />
  );
}
