import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { ListRow, LoadState, ScreenList, useLoad } from "@/components/ClientScreen";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Text } from "@/components/ui/Text";
import { useCover } from "@/components/VideoStill";
import { listTeamChats, listTeamRooms, type ListTeamChatsOutput, type ListTeamRoomsOutput } from "@/lib/api.gen";
import { fmtDay } from "@/lib/format";
import { setTeamUnread } from "@/lib/team-unread";
import { useThemeColors } from "@/lib/theme";

type Thread = ListTeamChatsOutput["threads"][number];
type Room = ListTeamRoomsOutput["rooms"][number];
type Row = { kind: "client"; thread: Thread } | { kind: "room"; room: Room };
type Which = "clients" | "team";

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

function Face({ room }: { room: Room }) {
  const colors = useThemeColors();
  const photo = useCover(room.avatar);
  return photo ? (
    <Image source={photo} contentFit="cover" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.muted }} />
  ) : (
    <View className="h-[44px] w-[44px] items-center justify-center rounded-full bg-muted">
      <Text className="font-strong">{room.direct ? room.name.charAt(0).toLocaleUpperCase("nl-NL") : "#"}</Text>
    </View>
  );
}

function Count({ n }: { n: number }) {
  return n > 0 ? (
    <View className="min-w-[22px] items-center rounded-full bg-accent px-stack py-[2px]">
      <Text className="font-strong text-[12px] leading-[16px] text-accent-foreground">{n}</Text>
    </View>
  ) : null;
}

export default function TeamChatsScreen() {
  const router = useRouter();
  const [which, setWhich] = useState<Which>("clients");
  const { load, data, retry, refresh, refreshing } = useLoad(async () => {
    const [chats, rooms] = await Promise.all([listTeamChats(), listTeamRooms()]);
    setTeamUnread("clients", chats.unread);
    setTeamUnread("team", rooms.unread);
    return { chats, rooms };
  }, "De gesprekken konden niet worden opgehaald.");
  const rows: Row[] = !data
    ? []
    : which === "clients"
      ? data.chats.threads.map((thread): Row => ({ kind: "client", thread }))
      : data.rooms.rooms.map((room): Row => ({ kind: "room", room }));
  const label = (name: string, n: number) => (n > 0 ? `${name} (${n})` : name);

  return (
    <ScreenList<Row>
      tab
      title="Chat"
      refresh={refresh}
      refreshing={refreshing}
      sections={[{ key: which, data: rows }]}
      keyExtractor={(r) => (r.kind === "client" ? r.thread.clientId : r.room.id)}
      header={
        <View className="gap-item pt-item">
          <View className="px-margin">
            <SegmentedControl<Which>
              options={[
                { value: "clients", label: label("Klanten", data?.chats.unread ?? 0) },
                { value: "team", label: label("Team", data?.rooms.unread ?? 0) },
              ]}
              value={which}
              onChange={setWhich}
            />
          </View>
          <LoadState load={load} retry={retry} label="Gesprekken laden" rows={4} />
          {data && rows.length === 0 ? (
            <View className="px-margin">
              <Text className="text-muted-foreground">
                {which === "clients"
                  ? "Zodra een klant in de app een bericht stuurt, staat het gesprek hier."
                  : "Je zit nog in geen enkel teamgesprek. Een nieuw gesprek begin je op hibespace.com."}
              </Text>
            </View>
          ) : null}
        </View>
      }
      renderItem={(r) =>
        r.kind === "room" ? (
          <ListRow
            title={r.room.name}
            caption={r.room.direct ? "Direct bericht" : "Groep"}
            lines={1}
            label={`${r.room.name}${r.room.unread > 0 ? `, ${r.room.unread} ongelezen` : ""}`}
            onPress={() => router.push({ pathname: "/teamchat/[id]", params: { id: r.room.id, name: r.room.name } })}
            leading={<Face room={r.room} />}
            trailing={<Count n={r.room.unread} />}
          />
        ) : (
          <ListRow
            title={r.thread.clientName}
            caption={`${r.thread.fromHibe ? "HIBE: " : ""}${r.thread.preview}`}
            lines={1}
            label={`${r.thread.clientName}${r.thread.unread > 0 ? `, ${r.thread.unread} ongelezen` : ""}. ${r.thread.preview}`}
            onPress={() => router.push({ pathname: "/klantchat/[id]", params: { id: r.thread.clientId, name: r.thread.clientName } })}
            leading={<Logo thread={r.thread} />}
            trailing={
              <View className="items-end gap-inline">
                <Text variant="caption">{when(r.thread.at)}</Text>
                <Count n={r.thread.unread} />
              </View>
            }
          />
        )
      }
    />
  );
}
