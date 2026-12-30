import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { LoadState, ScreenList, useLoad } from "@/components/ClientScreen";
import { Segmented } from "@/components/Segmented";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { UserPhoto } from "@/components/UserPhoto";
import { VideoStill } from "@/components/VideoStill";
import type { ListClientNotificationsOutput } from "@/lib/api.gen";
import { ago, boldParts, groupNotes, QUICK, TEAM_FILTERS, type TeamFilter } from "@/lib/notifications";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Data = ListClientNotificationsOutput;
export type AppNote = Data["items"][number];

function Row({ note, team, onOpen, onQuick }: { note: AppNote; team: boolean; onOpen: (() => void) | undefined; onQuick: (() => void) | undefined }) {
  const parts = boldParts(note.text, note.bold);
  const quick = note.action ? QUICK[note.action] : undefined;
  const body = (
    <View className="flex-row items-start gap-item px-margin py-item">
      <UserPhoto uri={note.avatar ?? note.logo} name={note.bold ?? note.text} size={40} />
      <View className="flex-1 gap-[2px]">
        <Text className="text-[15px] leading-[21px]">
          {parts.before}
          {parts.bold ? <Text className="font-strong text-[15px] leading-[21px]">{parts.bold}</Text> : null}
          {parts.after}
          <Text className="text-[15px] leading-[21px] text-muted-foreground">{`  ${ago(note.at)}`}</Text>
        </Text>
        {note.detail ? (
          <Text variant="caption" numberOfLines={2}>
            {note.detail}
          </Text>
        ) : null}
      </View>
      {note.videoId ? <VideoStill videoId={note.videoId} team={team} width={34} /> : null}
    </View>
  );
  return (
    <View className={cn(!note.read && "bg-card")}>
      {onOpen ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${note.read ? "" : "Ongelezen. "}${note.text}${note.detail ? `. ${note.detail}` : ""}, ${ago(note.at)}`}
          onPress={onOpen}
          className="active:bg-secondary"
        >
          {body}
        </Pressable>
      ) : (
        body
      )}
      {quick && onQuick ? (
        <View className="-mt-[6px] flex-row pb-[4px] pl-[72px] pr-margin">
          <Pressable accessibilityRole="button" accessibilityLabel={`${quick}: ${note.text}`} onPress={onQuick} className="min-h-[44px] justify-center active:opacity-70">
            <View className="min-h-[32px] justify-center rounded-control border-hairline border-border bg-secondary px-item">
              <Text className="font-strong text-[14px]">{quick}</Text>
            </View>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Meldingen, for HIBE and for clients: grouped by Nieuw, Vandaag, Deze week and Eerder, read on a tap.
 * `open` leads to what a notification is about; `quick` is its small button and may lead somewhere more exact.
 */
export function Notifications({
  team = false,
  list,
  mark,
  opens,
  open,
}: {
  team?: boolean;
  list: () => Promise<Data>;
  mark: (ids: string[] | null) => Promise<unknown>;
  opens: (note: AppNote) => boolean;
  open: (note: AppNote, quick: boolean) => void;
}) {
  const toast = useToast();
  const colors = useThemeColors();
  const [filter, setFilter] = useState<TeamFilter>("all");
  const { load, data, setData, retry, refresh, refreshing } = useLoad(list, "De meldingen konden niet worden opgehaald.");
  const shown = useMemo(() => (data?.items ?? []).filter((n) => filter === "all" || n.scope === filter), [data, filter]);
  const sections = useMemo(() => groupNotes(shown), [shown]);
  const unread = shown.filter((n) => !n.read);

  // Shown as read at once; the server is told afterwards and a failure puts it back.
  const read = async (notes: AppNote[], all: boolean) => {
    if (!data || notes.length === 0) return;
    const before = data;
    const ids = new Set(notes.map((n) => n.id));
    const next = data.items.map((n) => (ids.has(n.id) ? { ...n, read: true } : n));
    setData({ unread: next.filter((n) => !n.read).length, items: next });
    try {
      await mark(all ? null : notes.flatMap((n) => n.ids));
    } catch {
      setData(before);
      toast.show({ message: "Als gelezen markeren is niet gelukt. Probeer het opnieuw.", symbol: "exclamationmark.triangle" });
    }
  };
  const go = (n: AppNote, quick: boolean) => {
    if (!n.read) void read([n], false);
    if (opens(n)) open(n, quick);
  };

  return (
    <ScreenList<AppNote>
      title="Meldingen"
      titleAction={
        unread.length > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => void read(unread, filter === "all")} className="min-h-[44px] justify-center active:opacity-70">
            <Text className="font-strong text-[15px]">Alles gelezen</Text>
          </Pressable>
        ) : undefined
      }
      separator={false}
      refresh={refresh}
      refreshing={refreshing}
      keyExtractor={(n) => n.id}
      sections={data ? sections : []}
      header={
        <View className="gap-item pt-item">
          {team ? (
            <View className="px-margin">
              <Segmented label="Filter" value={filter} options={TEAM_FILTERS} onChange={setFilter} />
            </View>
          ) : null}
          <LoadState load={load} retry={retry} label="Meldingen laden" rows={5} />
          {data && shown.length === 0 ? (
            <View className="items-center gap-item px-margin pt-[64px]">
              <View className="h-[56px] w-[56px] items-center justify-center rounded-full bg-card">
                <SymbolView {...symbolProps("checkmark")} size={24} tintColor={colors.mutedForeground} />
              </View>
              <Text className="font-strong text-[17px]">Je bent helemaal bij.</Text>
              <Text className="text-center text-muted-foreground">{filter === "all" ? "Nieuwe meldingen verschijnen hier." : "In dit filter staat niets."}</Text>
            </View>
          ) : null}
        </View>
      }
      renderItem={(n) => <Row note={n} team={team} onOpen={!n.read || opens(n) ? () => go(n, false) : undefined} onQuick={opens(n) ? () => go(n, true) : undefined} />}
    />
  );
}
