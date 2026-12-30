import { useRouter } from "expo-router";
import { View } from "react-native";

import { ListRow, LoadState, ScreenList, useLoad } from "@/components/ClientScreen";
import { Text } from "@/components/ui/Text";
import { listTeamScripts, type ListTeamScriptsOutput } from "@/lib/api.gen";

type Script = ListTeamScriptsOutput["scripts"][number];

export default function TeamScriptsScreen() {
  const router = useRouter();
  const { load, data, retry, refresh, refreshing } = useLoad(() => listTeamScripts(), "De scripts konden niet worden opgehaald.");
  const rows = data?.scripts ?? [];
  return (
    <ScreenList<Script>
      title="Scripts"
      refresh={refresh}
      refreshing={refreshing}
      sections={data ? [{ key: "scripts", data: rows }] : []}
      keyExtractor={(s) => s.id}
      header={
        <View className="gap-item pt-item">
          <LoadState load={load} retry={retry} label="Scripts laden" rows={5} />
          {data && rows.length === 0 ? (
            <View className="px-margin">
              <Text className="text-muted-foreground">Er zijn nog geen scripts. Een script schrijf je op hibespace.com.</Text>
            </View>
          ) : null}
        </View>
      }
      renderItem={(s) => (
        <ListRow
          title={s.title}
          caption={[s.client, s.updated, s.shared ? "Gedeeld met klant" : null].filter(Boolean).join(" · ")}
          lines={2}
          onPress={() => router.push({ pathname: "/team-script/[id]", params: { id: s.id } })}
        />
      )}
    />
  );
}
