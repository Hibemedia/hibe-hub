import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { ListRow, LoadState, Notice, ScreenList, Tag, useLoad } from "@/components/ClientScreen";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { listClientMoments } from "@/lib/api.gen";
import { type Moment, rememberMoments } from "@/lib/moments-store";

type Filter = "actief" | "alles";

export default function MomentsScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("actief");
  const { load, data, retry, refresh, refreshing } = useLoad(async () => {
    const answer = await listClientMoments();
    rememberMoments(answer.moments);
    return answer;
  }, "Je contentmomenten konden niet worden opgehaald.");
  const shown = (data?.moments ?? []).filter((m) => filter === "alles" || m.active);
  const request = () => router.push("/moment-request");

  return (
    <ScreenList<Moment>
      sections={data ? [{ key: "moments", data: shown }] : []}
      keyExtractor={(m) => m.id}
      refresh={refresh}
      refreshing={refreshing}
      renderItem={(m) => (
        <ListRow
          title={m.title}
          caption={[`${m.dateLabel}${m.time ? `, ${m.time}` : ""}`, m.location].filter(Boolean).join("\n")}
          label={`${m.title}, ${m.statusLabel}, ${m.dateLabel}`}
          onPress={() => router.push({ pathname: "/moment/[id]", params: { id: m.id } })}
          trailing={<Tag tone={m.status === "bevestigd" ? "accent" : "muted"}>{m.statusLabel}</Tag>}
        />
      )}
      header={
        <View>
          <LoadState load={load} retry={retry} label="Contentmomenten laden" />
          {data ? (
            <View className="gap-item px-margin pb-item">
              <Text className="text-muted-foreground">
                {data.confirmed} bevestigd, {data.optional} in optie
              </Text>
              <SegmentedControl<Filter>
                options={[
                  { label: "Komend", value: "actief" },
                  { label: "Alles", value: "alles" },
                ]}
                value={filter}
                onChange={setFilter}
              />
            </View>
          ) : null}
          {data && shown.length === 0 ? (
            <Notice symbol="video" title="Nog geen contentmomenten" text="Wil je iets laten vastleggen? Vraag hier je eerste contentmoment aan." />
          ) : null}
        </View>
      }
      footer={data ? <Button onPress={request}>Moment aanvragen</Button> : undefined}
    />
  );
}
