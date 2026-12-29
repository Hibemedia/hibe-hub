import * as WebBrowser from "expo-web-browser";
import { View } from "react-native";

import { VideoStill } from "@/components/VideoStill";
import { ListRow, LoadState, LockedNotice, Notice, ScreenList, useLoad } from "@/components/ClientScreen";
import { Text } from "@/components/ui/Text";
import { getClientPlanning, type GetClientPlanningOutput } from "@/lib/api.gen";

type Post = GetClientPlanningOutput["days"][number]["posts"][number];

export default function PlanningScreen() {
  const { load, data, retry, refresh, refreshing } = useLoad(getClientPlanning, "De planning kon niet worden geladen. Probeer het later opnieuw.");
  return (
    <ScreenList<Post>
      sections={data?.state === "ready" ? data.days.map((d) => ({ key: d.label, title: d.label, data: d.posts })) : []}
      keyExtractor={(p) => p.id}
      refresh={refresh}
      refreshing={refreshing}
      renderItem={(p) => {
        const video = p.video;
        return (
          <ListRow
            title={p.text}
            caption={`${p.time} · ${p.networks.join(", ")}`}
            lines={3}
            label={video ? `Video afspelen: ${p.text}` : p.text}
            onPress={video ? () => void WebBrowser.openBrowserAsync(video) : undefined}
            leading={<VideoStill uri={p.image} videoUrl={video} />}
          />
        );
      }}
      header={
        <View>
          <View className="px-margin">
            <Text className="text-muted-foreground">Ingeplande posts voor de komende 60 dagen.</Text>
          </View>
          <LoadState load={load} retry={retry} label="Planning laden" />
          {data?.state === "locked" ? <LockedNotice what="Met het volledige pakket zie je hier precies wat er wanneer online komt." /> : null}
          {data?.state === "empty" ? (
            <Notice symbol="calendar" title="Nog niets ingepland" text="Er staan nog geen posts ingepland. Zodra HIBE iets inplant, zie je het hier." />
          ) : null}
        </View>
      }
    />
  );
}
