import { Image } from "expo-image";
import { View } from "react-native";

import { ListRow, LoadState, ScreenList, useLoad } from "@/components/ClientScreen";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useCover } from "@/components/VideoStill";
import { listTeamNotifications, markTeamNotificationsRead, type ListTeamNotificationsOutput } from "@/lib/api.gen";
import { fmtDay } from "@/lib/format";
import { openTeamTarget, teamTargetOpens } from "@/lib/team-target";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Note = ListTeamNotificationsOutput["items"][number];

function when(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return d.toDateString() === new Date().toDateString() ? time : `${fmtDay(iso)}, ${time}`;
}

function Lead({ note }: { note: Note }) {
  const colors = useThemeColors();
  const photo = useCover(note.avatar);
  return (
    <View className="flex-row items-center gap-stack">
      <View className={cn("h-[8px] w-[8px] rounded-full", note.read ? "bg-transparent" : "bg-accent")} />
      {photo ? (
        <Image source={photo} contentFit="cover" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.muted }} />
      ) : (
        <View className="h-[36px] w-[36px] items-center justify-center rounded-full bg-muted">
          <Text className="font-strong">{note.text.charAt(0).toLocaleUpperCase("nl-NL")}</Text>
        </View>
      )}
    </View>
  );
}

export default function TeamNotificationsScreen() {
  const toast = useToast();
  const { load, data, setData, retry, refresh, refreshing } = useLoad(() => listTeamNotifications(), "De meldingen konden niet worden opgehaald.");
  const items = data?.items ?? [];

  // Shown as read at once; the server is told afterwards and a failure puts the dot back.
  const read = async (ids: string[] | null) => {
    if (!data) return;
    const before = data;
    const next = data.items.map((n) => (ids === null || ids.includes(n.id) ? { ...n, read: true } : n));
    setData({ unread: next.filter((n) => !n.read).length, items: next });
    try {
      await markTeamNotificationsRead(ids === null ? {} : { ids });
    } catch {
      setData(before);
      toast.show({ message: "Als gelezen markeren is niet gelukt. Probeer het opnieuw.", symbol: "exclamationmark.triangle" });
    }
  };

  const open = (n: Note) => {
    if (!n.read) void read([n.id]);
    if (teamTargetOpens(n.to)) openTeamTarget(n.to, n.targetId);
  };

  return (
    <ScreenList<Note>
      title="Meldingen"
      refresh={refresh}
      refreshing={refreshing}
      keyExtractor={(n) => n.id}
      sections={data ? [{ key: "all", data: items }] : []}
      header={
        <View className="gap-item pt-item">
          <LoadState load={load} retry={retry} label="Meldingen laden" rows={5} />
          {data && items.length === 0 ? (
            <View className="px-margin">
              <Text className="text-muted-foreground">Hier zie je feedback van klanten, nieuwe edits en chatberichten voor jou.</Text>
            </View>
          ) : null}
          {data && data.unread > 0 ? (
            <View className="px-margin">
              <Button variant="tinted" onPress={() => void read(null)}>
                Alles gelezen
              </Button>
            </View>
          ) : null}
        </View>
      }
      renderItem={(n) => (
        <ListRow
          title={n.text}
          caption={[n.detail, when(n.at)].filter(Boolean).join(" · ")}
          lines={3}
          label={`${n.read ? "" : "Nieuw. "}${n.text}${n.detail ? `. ${n.detail}` : ""}`}
          leading={<Lead note={n} />}
          onPress={!n.read || teamTargetOpens(n.to) ? () => open(n) : undefined}
        />
      )}
    />
  );
}
