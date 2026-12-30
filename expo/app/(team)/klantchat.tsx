import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { View } from "react-native";

import { ListRow, LoadState, ScreenList, useLoad } from "@/components/ClientScreen";
import { Text } from "@/components/ui/Text";
import { useCover } from "@/components/VideoStill";
import { listTeamChats, type ListTeamChatsOutput } from "@/lib/api.gen";
import { fmtDay } from "@/lib/format";
import { setTeamUnread } from "@/lib/team-unread";
import { useThemeColors } from "@/lib/theme";

type Thread = ListTeamChatsOutput["threads"][number];

function when(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toDateString() === new Date().toDateString()
    ? `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
    : fmtDay(iso);
}

function Logo({ thread }: { thread: Thread }) {
  const colors = useThemeColors();
  const logo = useCover(thread.logo);
  return logo ? (
    <Image source={logo} contentFit="cover" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.muted }} />
  ) : (
    <View className="h-[44px] w-[44px] items-center justify-center rounded-full bg-muted">
      <Text className="font-strong">{thread.clientName.charAt(0).toLocaleUpperCase("nl-NL")}</Text>
    </View>
  );
}

export default function TeamChatsScreen() {
  const router = useRouter();
  const { load, data, retry, refresh, refreshing } = useLoad(async () => {
    const chats = await listTeamChats();
    setTeamUnread(chats.unread);
    return chats;
  }, "De gesprekken konden niet worden opgehaald.");

  return (
    <ScreenList
      tab
      title="Klantchat"
      refresh={refresh}
      refreshing={refreshing}
      sections={[{ key: "threads", data: data?.threads ?? [] }]}
      keyExtractor={(t) => t.clientId}
      header={
        <View className="pt-item">
          <LoadState load={load} retry={retry} label="Gesprekken laden" rows={4} />
          {data && data.threads.length === 0 ? (
            <View className="px-margin">
              <Text className="text-muted-foreground">Zodra een klant in de app een bericht stuurt, staat het gesprek hier.</Text>
            </View>
          ) : null}
        </View>
      }
      renderItem={(t) => (
        <ListRow
          title={t.clientName}
          caption={`${t.fromHibe ? "HIBE: " : ""}${t.preview}`}
          lines={1}
          label={`${t.clientName}${t.unread > 0 ? `, ${t.unread} ongelezen` : ""}. ${t.preview}`}
          onPress={() => router.push({ pathname: "/klantchat/[id]", params: { id: t.clientId, name: t.clientName } })}
          leading={<Logo thread={t} />}
          trailing={
            <View className="items-end gap-inline">
              <Text variant="caption">{when(t.at)}</Text>
              {t.unread > 0 ? (
                <View className="min-w-[22px] items-center rounded-full bg-accent px-stack py-[2px]">
                  <Text className="font-strong text-[12px] leading-[16px] text-accent-foreground">{t.unread}</Text>
                </View>
              ) : null}
            </View>
          }
        />
      )}
    />
  );
}
