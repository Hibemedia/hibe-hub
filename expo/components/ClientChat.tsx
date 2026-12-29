import { useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { getClientChat, sendClientChatMessage, type GetClientChatOutput } from "@/lib/api.gen";
import { setChatUnread } from "@/lib/chat-unread";
import { fmtDay } from "@/lib/format";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Message = GetClientChatOutput["messages"][number];
// A message on its way: shown at once, and kept with a retry when sending fails.
type Draft = { key: string; text: string; failed: boolean };
type Row = { kind: "sent"; message: Message } | { kind: "draft"; draft: Draft };
type Load = { state: "loading" } | { state: "ready" } | { state: "failed"; message: string };

function stamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return d.toDateString() === new Date().toDateString() ? time : `${fmtDay(iso)} ${time}`;
}

function Bubble({ row, onRetry }: { row: Row; onRetry: (draft: Draft) => void }) {
  const fromHibe = row.kind === "sent" && row.message.fromHibe;
  const text = row.kind === "sent" ? row.message.text : row.draft.text;
  const note =
    row.kind === "draft"
      ? row.draft.failed
        ? "Niet verstuurd. Tik om opnieuw te proberen."
        : "Versturen…"
      : [fromHibe ? row.message.senderName || "HIBE" : row.message.mine ? "" : row.message.senderName, stamp(row.message.createdAt)]
          .filter(Boolean)
          .join(" ");
  const failed = row.kind === "draft" && row.draft.failed;
  const bubble = (
    <View className={cn("max-w-[82%] gap-inline", fromHibe ? "self-start" : "self-end")}>
      <View className={cn("rounded-card px-inset py-item", fromHibe ? "bg-card" : "bg-primary")}>
        <Text className={fromHibe ? "" : "text-primary-foreground"}>{text}</Text>
      </View>
      <Text variant="caption" className={cn(fromHibe ? "" : "text-right", failed && "text-destructive")}>
        {note}
      </Text>
    </View>
  );
  if (!failed || row.kind !== "draft") return <View className="px-margin py-inline">{bubble}</View>;
  const draft = row.draft;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Niet verstuurd: ${draft.text}. Opnieuw proberen`}
      onPress={() => onRetry(draft)}
      className="min-h-[44px] px-margin py-inline active:opacity-60"
    >
      {bubble}
    </Pressable>
  );
}

export function ClientChat() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const colors = useThemeColors();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [messages, setMessages] = useState<Message[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [text, setText] = useState("");
  const counter = useRef(0);

  const fetchChat = useCallback(async () => {
    try {
      const chat = await getClientChat();
      setMessages(chat.messages);
      setChatUnread(0);
      setLoad({ state: "ready" });
    } catch (error) {
      // A failed refresh keeps the conversation on screen; only an empty screen shows the problem.
      setLoad((current) =>
        current.state === "ready"
          ? current
          : {
              state: "failed",
              message:
                error instanceof BackendUnavailableError
                  ? "In deze weergave is er geen verbinding met de gegevens."
                  : "Het gesprek kon niet worden opgehaald.",
            },
      );
    }
  }, []);

  // While the chat is open, new answers from HIBE come in by themselves.
  useFocusEffect(
    useCallback(() => {
      void fetchChat();
      const timer = setInterval(() => void fetchChat(), 8000);
      return () => clearInterval(timer);
    }, [fetchChat]),
  );

  const deliver = async (draft: Draft) => {
    setDrafts((list) => list.map((d) => (d.key === draft.key ? { ...d, failed: false } : d)));
    try {
      const sent = await sendClientChatMessage({ text: draft.text });
      setMessages((list) => (list.some((m) => m.id === sent.id) ? list : [...list, { ...sent, mine: true }]));
      setDrafts((list) => list.filter((d) => d.key !== draft.key));
    } catch {
      setDrafts((list) => list.map((d) => (d.key === draft.key ? { ...d, failed: true } : d)));
    }
  };

  const send = () => {
    const body = text.trim();
    if (!body) return;
    const draft: Draft = { key: `draft-${++counter.current}`, text: body, failed: false };
    setDrafts((list) => [...list, draft]);
    setText("");
    void deliver(draft);
  };

  // Newest first: the list is drawn from the bottom up, so the latest message sits above the field.
  const rows: Row[] = [
    ...drafts.map((draft): Row => ({ kind: "draft", draft })).reverse(),
    ...messages.map((message): Row => ({ kind: "sent", message })).reverse(),
  ];

  const composer = (
    <View className="flex-row items-end gap-stack px-margin pb-stack pt-stack">
      <Input
        accessibilityLabel="Bericht"
        placeholder="Bericht aan HIBE"
        placeholderTextColor={colors.mutedForeground}
        value={text}
        onChangeText={setText}
        multiline
        maxLength={4000}
        className="max-h-[120px] flex-1 bg-card font-body"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Versturen"
        accessibilityState={{ disabled: !text.trim() }}
        disabled={!text.trim()}
        onPress={send}
        className={cn("h-[44px] w-[44px] items-center justify-center rounded-control bg-primary active:opacity-70", !text.trim() && "opacity-40")}
      >
        <SymbolView {...symbolProps("arrow.up")} size={20} tintColor={colors.primaryForeground} />
      </Pressable>
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View className="flex-1 bg-background">
        <View className="px-margin pb-item" style={{ paddingTop: insets.top + 16 }}>
          <Text className="font-display text-[34px] leading-[40px]">Chat</Text>
          <Text className="text-muted-foreground">Met het team van HIBE</Text>
        </View>

        {load.state === "loading" ? (
          <View className="flex-1 gap-item px-margin pt-item" accessibilityLabel="Gesprek laden">
            <View className="h-[48px] w-2/3 rounded-card bg-muted" />
            <View className="h-[48px] w-1/2 self-end rounded-card bg-muted" />
            <View className="h-[64px] w-3/4 rounded-card bg-muted" />
          </View>
        ) : load.state === "failed" ? (
          <View className="flex-1 gap-item px-margin pt-item">
            <Text>{load.message}</Text>
            <Button
              variant="tinted"
              onPress={() => {
                setLoad({ state: "loading" });
                void fetchChat();
              }}
            >
              Opnieuw proberen
            </Button>
          </View>
        ) : rows.length === 0 ? (
          <View className="flex-1 justify-end px-margin pb-group">
            <Text className="font-display text-[22px] leading-[28px]">Stel je vraag aan HIBE</Text>
            <Text className="mt-stack text-muted-foreground">
              Je bericht komt bij het hele team terecht. Het antwoord lees je hier.
            </Text>
          </View>
        ) : (
          <FlatList
            className="flex-1"
            inverted
            data={rows}
            keyExtractor={(row) => (row.kind === "sent" ? row.message.id : row.draft.key)}
            renderItem={({ item }) => <Bubble row={item} onRetry={(draft) => void deliver(draft)} />}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingVertical: 8 }}
          />
        )}

        {load.state === "failed" ? null : Platform.OS === "ios" ? (
          // The iPhone tab bar floats over the screen: the field rests on the screen's own safe area above it.
          <SafeAreaView edges={["bottom"]}>{composer}</SafeAreaView>
        ) : (
          <View style={{ paddingBottom: clearance }}>{composer}</View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
