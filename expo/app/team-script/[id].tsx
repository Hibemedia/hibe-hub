import { useLocalSearchParams } from "expo-router";
import { Linking, View } from "react-native";

import { LoadState, ScreenList, Tag, useLoad } from "@/components/ClientScreen";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { getTeamScript } from "@/lib/api.gen";

export default function TeamScriptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { load, data, retry, refresh, refreshing } = useLoad(() => getTeamScript({ id }), "Dit script kon niet worden opgehaald.");
  return (
    <ScreenList
      refresh={refresh}
      refreshing={refreshing}
      sections={[]}
      keyExtractor={() => ""}
      renderItem={() => <View />}
      header={
        <View className="gap-item">
          <LoadState load={load} retry={retry} label="Script laden" rows={6} />
          {data ? (
            <View className="gap-item px-margin">
              <Text className="font-display text-[28px] leading-[34px]">{data.title}</Text>
              <Text className="text-muted-foreground">{[data.client, data.updated].filter(Boolean).join(" · ")}</Text>
              {data.shared ? <Tag tone="accent">Gedeeld met klant</Tag> : null}
              {data.link ? (
                <Button variant="tinted" onPress={() => void Linking.openURL(data.link!)}>
                  Link openen
                </Button>
              ) : null}
              <Text selectable>{data.body.trim() || "Dit script heeft nog geen tekst."}</Text>
            </View>
          ) : null}
        </View>
      }
    />
  );
}
