import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, View } from "react-native";

import { LoadState, ScreenList, Tag, useLoad } from "@/components/ClientScreen";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { createTeamTask, getTeamDay, listTeamNotifications, setTeamTaskDone, type GetTeamDayOutput } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { useMe } from "@/lib/me";
import { useNotificationPermission } from "@/lib/os/notifications";
import { pushSupported, registerThisPhone } from "@/lib/push";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Day = GetTeamDayOutput;
type Row =
  | { kind: "agenda"; item: Day["agenda"][number] }
  | { kind: "task"; item: Day["tasks"][number] }
  | { kind: "edit"; item: Day["edits"][number] };

const cap = (s: string) => s.charAt(0).toLocaleUpperCase("nl-NL") + s.slice(1);

export default function TodayScreen() {
  const colors = useThemeColors();
  const toast = useToast();
  const { load: who } = useMe();
  const { load, data, setData, retry, refresh, refreshing } = useLoad(() => getTeamDay(), "Je dag kon niet worden opgehaald.");
  const [title, setTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const router = useRouter();
  // The bell: read again each time this screen comes forward, so it matches the website.
  const bell = useLoad(() => listTeamNotifications(), "");
  const unread = bell.data?.unread ?? 0;
  const { allowed } = useNotificationPermission();
  // Notifications already allowed: keep this phone on the list without asking anything.
  useEffect(() => {
    if (pushSupported && allowed) registerThisPhone().catch((error) => console.warn("push:", error));
  }, [allowed]);

  // The tick shows at once; the server is told afterwards and a failure puts it back.
  const toggle = async (id: string, done: boolean) => {
    if (!data) return;
    const before = data;
    setData({ ...data, tasks: data.tasks.map((t) => (t.id === id ? { ...t, done } : t)) });
    if (done) success();
    try {
      await setTeamTaskDone({ id, done });
    } catch {
      setData(before);
      toast.show({ message: "De taak kon niet worden bijgewerkt. Probeer het opnieuw.", symbol: "exclamationmark.triangle" });
    }
  };

  const add = async () => {
    const text = title.trim();
    if (!text || adding || !data) return;
    setAdding(true);
    try {
      const task = await createTeamTask({ title: text, today: true });
      setData({ ...data, tasks: [task, ...data.tasks] });
      setTitle("");
    } catch {
      toast.show({ message: "De taak kon niet worden toegevoegd. Probeer het opnieuw.", symbol: "exclamationmark.triangle" });
    } finally {
      setAdding(false);
    }
  };

  const open = data?.tasks.filter((t) => !t.done) ?? [];
  const done = data?.tasks.filter((t) => t.done) ?? [];
  const name = who.state === "ready" ? cap(who.me.firstName) : "";

  const render = (row: Row) => {
    if (row.kind === "agenda") {
      const a = row.item;
      return (
        <View className="min-h-[56px] flex-row items-center gap-item px-margin py-stack">
          <Text className="w-[52px] font-strong" style={{ fontVariant: ["tabular-nums"] }}>
            {a.time ?? "Dag"}
          </Text>
          <View className="flex-1">
            <Text className="font-strong" numberOfLines={2}>
              {a.title}
            </Text>
            {a.detail ? <Text variant="caption">{a.detail}</Text> : null}
          </View>
          <Tag tone={a.kind === "Draaidag" ? "accent" : "muted"}>{a.kind}</Tag>
        </View>
      );
    }
    if (row.kind === "edit") {
      const e = row.item;
      return (
        <View className="min-h-[56px] flex-row items-center gap-item px-margin py-stack">
          <View className="flex-1">
            <Text className="font-strong" numberOfLines={2}>
              {e.title}
            </Text>
            {e.client ? <Text variant="caption">{e.client}</Text> : null}
          </View>
          {e.deadline ? (
            <Text variant="caption" className={cn("font-strong", e.late && "text-destructive")}>
              {e.deadline}
            </Text>
          ) : null}
        </View>
      );
    }
    const t = row.item;
    const caption = [t.client, t.due].filter(Boolean).join(" · ");
    return (
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: t.done }}
        aria-checked={t.done}
        accessibilityLabel={`${t.title}${caption ? `, ${caption}` : ""}`}
        onPress={() => void toggle(t.id, !t.done)}
        className="min-h-[56px] flex-row items-center gap-item px-margin py-stack active:bg-secondary"
      >
        <View className={cn("h-[26px] w-[26px] items-center justify-center rounded-full border-2", t.done ? "border-primary bg-primary" : "border-border")}>
          {t.done ? <SymbolView {...symbolProps("checkmark")} size={16} tintColor={colors.primaryForeground} /> : null}
        </View>
        <View className="flex-1">
          <Text className={cn("font-strong", t.done && "text-muted-foreground line-through")} numberOfLines={3}>
            {t.title}
          </Text>
          {caption ? (
            <Text variant="caption" className={t.overdue ? "text-destructive" : ""}>
              {caption}
            </Text>
          ) : null}
        </View>
      </Pressable>
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScreenList<Row>
        tab
        keyboard
        title={name ? `Hoi ${name}` : "Mijn dag"}
        titleAction={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={unread > 0 ? `Meldingen, ${unread} nieuw` : "Meldingen"}
            onPress={() => router.push("/team-notifications")}
            className="h-[44px] w-[44px] items-center justify-center rounded-control border-hairline border-border bg-card active:bg-secondary"
          >
            <SymbolView {...symbolProps("bell")} size={20} tintColor={colors.foreground} />
            {unread > 0 ? (
              <View className="absolute -right-[6px] -top-[6px] min-w-[20px] items-center rounded-full bg-accent px-[5px] py-[1px]">
                <Text className="font-strong text-[12px] leading-[16px] text-accent-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {unread > 99 ? "99+" : unread}
                </Text>
              </View>
            ) : null}
          </Pressable>
        }
        refresh={refresh}
        refreshing={refreshing}
        keyExtractor={(r) => `${r.kind}:${r.item.id}`}
        renderItem={render}
        header={
          <View>
            {data ? (
              <View className="gap-inline px-margin">
                <Text className="text-muted-foreground">{data.dayLabel}</Text>
                {data.toReview > 0 ? (
                  <Text className="text-muted-foreground">
                    {data.toReview} video{data.toReview === 1 ? "" : "'s"} {data.toReview === 1 ? "wacht" : "wachten"} op interne controle.
                  </Text>
                ) : null}
              </View>
            ) : null}
            <View className="pt-item">
              <LoadState load={load} retry={retry} label="Je dag laden" rows={5} />
            </View>
            {data ? (
              <View className="flex-row items-center gap-stack px-margin pt-group">
                <Input
                  accessibilityLabel="Nieuwe taak voor vandaag"
                  placeholder="Nieuwe taak voor vandaag"
                  placeholderTextColor={colors.mutedForeground}
                  value={title}
                  onChangeText={setTitle}
                  onSubmitEditing={() => void add()}
                  returnKeyType="done"
                  maxLength={200}
                  className="flex-1 bg-card font-body"
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Taak toevoegen"
                  accessibilityState={{ disabled: !title.trim() || adding }}
                  disabled={!title.trim() || adding}
                  onPress={() => void add()}
                  className={cn("h-[44px] w-[44px] items-center justify-center rounded-control bg-primary active:opacity-70", (!title.trim() || adding) && "opacity-40")}
                >
                  <SymbolView {...symbolProps("plus")} size={20} tintColor={colors.primaryForeground} />
                </Pressable>
              </View>
            ) : null}
          </View>
        }
        sections={
          data
            ? [
                { key: "tasks", title: "Taken", data: open.map((item): Row => ({ kind: "task", item })), empty: "Geen open taken." },
                { key: "agenda", title: "Vandaag in de agenda", data: data.agenda.map((item): Row => ({ kind: "agenda", item })), empty: "Niets gepland vandaag." },
                { key: "edits", title: "Mijn edits", data: data.edits.map((item): Row => ({ kind: "edit", item })), empty: "Geen open edits." },
                ...(done.length > 0 ? [{ key: "done", title: "Vandaag afgerond", data: done.map((item): Row => ({ kind: "task", item })) }] : []),
              ]
            : []
        }
      />
    </KeyboardAvoidingView>
  );
}
