import { useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useCallback, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useCover } from "@/components/VideoStill";
import { getClientChat, sendClientChatMessage, type GetClientChatOutput } from "@/lib/api.gen";
import { CHAT_FILE_MAX, fileSize, openChatFile, type Picked, type PickedFile, pickDocument, pickPhoto, takePhoto, uploadChatFile } from "@/lib/chat-files";
import { setChatUnread } from "@/lib/chat-unread";
import { fmtDay } from "@/lib/format";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Message = GetClientChatOutput["messages"][number];
// A message on its way: shown at once, and kept with a retry when sending fails.
type Draft = { key: string; text: string; failed: boolean; file?: PickedFile; uploaded?: { path: string; name: string } };
type Member = NonNullable<GetClientChatOutput["team"]>[number];
type Row = { kind: "sent"; message: Message } | { kind: "draft"; draft: Draft };
/** Where a conversation comes from: the client's own, or one client's as HIBE sees it. */
export type ChatSource = {
  /** Whose phone this is: their own messages sit on the right. */
  side: "client" | "hibe";
  load: () => Promise<{ messages: Message[]; team?: Member[] }>;
  send: (message: { text?: string; attachment?: { path: string; name: string } }) => Promise<Message>;
  /** Photos and files can be added. */
  files: boolean;
  /** HIBE answering: the client whose chat folder a file goes to. */
  clientId?: string;
  /** Where a file goes when it is not a client conversation. */
  upload?: (file: PickedFile) => Promise<{ path: string; name: string }>;
  /** A pushed screen has the system header above it; a tab draws its own title. */
  tab: boolean;
  placeholder: string;
  empty: { title: string; text: string };
};

const clientSource: ChatSource = {
  side: "client",
  load: () => getClientChat(),
  send: (message) => sendClientChatMessage(message),
  files: true,
  tab: true,
  placeholder: "Bericht aan HIBE",
  empty: { title: "Stel je vraag aan HIBE", text: "Je bericht komt bij het hele team terecht. Het antwoord lees je hier." },
};

// What the plus button offers, in the order people reach for them.
const ADD_OPTIONS = [
  { label: "Camera", hint: "Maak nu een foto", symbol: "camera", pick: takePhoto },
  { label: "Foto", hint: "Kies een foto van je telefoon", symbol: "photo", pick: pickPhoto },
  { label: "Bestand", hint: "Pdf, document of ander bestand", symbol: "doc", pick: pickDocument },
] as const;

type Load = { state: "loading" } | { state: "ready" } | { state: "failed"; message: string };

function stamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return d.toDateString() === new Date().toDateString() ? time : `${fmtDay(iso)} ${time}`;
}

/** A photo in the conversation, or a row for any other file. A sent one opens on tap; one on its way shows from this phone. */
function Attachment({
  name,
  size,
  image,
  remote,
  local,
  light,
}: {
  name: string;
  size: number | null;
  image: boolean;
  remote?: string;
  local?: string;
  light: boolean;
}) {
  const colors = useThemeColors();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const fetched = useCover(image ? remote : null);
  const source = local ? { uri: local } : fetched;
  const open = async () => {
    if (!remote || busy) return;
    setBusy(true);
    try {
      if ((await openChatFile(remote, name)) === "unavailable") toast.show({ message: "Openen werkt pas na een update van de app." });
    } catch {
      toast.show({ message: "Het bestand kon niet worden geopend. Probeer het opnieuw.", symbol: "exclamationmark.triangle" });
    } finally {
      setBusy(false);
    }
  };
  const tint = light ? colors.primaryForeground : colors.foreground;
  const body = image ? (
    <Image
      source={source}
      contentFit="cover"
      transition={150}
      accessibilityIgnoresInvertColors
      style={{ width: 240, height: 180, borderRadius: 10, backgroundColor: colors.muted }}
    />
  ) : (
    <View className="min-h-[44px] flex-row items-center gap-stack">
      <SymbolView {...symbolProps("doc")} size={22} tintColor={tint} />
      <View className="flex-1">
        <Text className={cn("font-strong", light && "text-primary-foreground")} numberOfLines={1}>
          {name}
        </Text>
        {size != null ? (
          <Text variant="caption" className={light ? "text-primary-foreground opacity-70" : ""}>
            {fileSize(size)}
          </Text>
        ) : null}
      </View>
    </View>
  );
  if (!remote) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${image ? "Foto" : "Bestand"} ${name} openen`}
      accessibilityState={{ busy }}
      onPress={() => void open()}
      className={cn("active:opacity-70", busy && "opacity-60")}
    >
      {body}
    </Pressable>
  );
}

/** Who at HIBE wrote this reply: photo or initial, and the first name. */
function Sender({ name, avatar, hibe }: { name: string; avatar: string | null; hibe: boolean }) {
  const colors = useThemeColors();
  const photo = useCover(avatar);
  return (
    <View accessible accessibilityLabel={hibe ? (name ? `${name} van HIBE` : "HIBE") : name || "Klant"} className="flex-row items-center gap-stack">
      {photo ? (
        <Image source={photo} contentFit="cover" style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.muted }} />
      ) : (
        <View className="h-[24px] w-[24px] items-center justify-center rounded-full bg-muted">
          <Text className="font-strong text-[12px] leading-[16px]">{(name || "H").charAt(0).toLocaleUpperCase("nl-NL")}</Text>
        </View>
      )}
      <Text className="font-strong text-[14px]">{name || (hibe ? "HIBE" : "Klant")}</Text>
      {name && hibe ? <Text variant="caption">HIBE</Text> : null}
    </View>
  );
}

function Bubble({ row, onRetry, side }: { row: Row; onRetry: (draft: Draft) => void; side: ChatSource["side"] }) {
  // `fromHibe` here means "from the other side": on the left, on a card.
  const fromHibe = row.kind === "sent" && (side === "client" ? row.message.fromHibe : !row.message.fromHibe);
  const text = row.kind === "sent" ? row.message.text : row.draft.text;
  const sentFile = row.kind === "sent" ? row.message.attachment : null;
  const draftFile = row.kind === "draft" ? row.draft.file : undefined;
  const note =
    row.kind === "draft"
      ? row.draft.failed
        ? "Niet verstuurd. Tik om opnieuw te proberen."
        : "Versturen…"
      : [fromHibe || row.message.mine ? "" : row.message.senderName, stamp(row.message.createdAt)]
          .filter(Boolean)
          .join(" ");
  const failed = row.kind === "draft" && row.draft.failed;
  // A photo fills its bubble, with a thin edge around it.
  const picture = !!(sentFile ?? draftFile)?.image;
  const bubble = (
    <View className={cn("max-w-[82%] gap-inline", fromHibe ? "self-start" : "self-end")}>
      {row.kind === "sent" && fromHibe ? <Sender name={row.message.senderName} avatar={row.message.senderAvatar ?? null} hibe={side === "client"} /> : null}
      <View className={cn("rounded-card", picture ? "gap-[4px] p-[4px]" : "gap-stack px-inset py-item", fromHibe ? "bg-card" : "bg-primary")}>
        {sentFile ? (
          <Attachment name={sentFile.name} size={sentFile.size} image={sentFile.image} remote={sentFile.url} light={!fromHibe} />
        ) : draftFile ? (
          <Attachment name={draftFile.name} size={draftFile.size} image={draftFile.image} local={draftFile.uri} light />
        ) : null}
        {text ? <Text className={cn(picture && "px-stack pb-stack pt-inline", !fromHibe && "text-primary-foreground")}>{text}</Text> : null}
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
      accessibilityLabel={`Niet verstuurd: ${draft.text || draft.file?.name || "bericht"}. Opnieuw proberen`}
      onPress={() => onRetry(draft)}
      className="min-h-[44px] px-margin py-inline active:opacity-60"
    >
      {bubble}
    </Pressable>
  );
}

/** "Bram, Jeroen en Lisa" — at most three names, then how many more. */
export function teamNames(names: string[]): string {
  const shown = names.slice(0, 3);
  const rest = names.length - shown.length;
  if (rest > 0) return `${shown.join(", ")} en ${rest} ${rest === 1 ? "ander" : "anderen"}`;
  if (shown.length <= 1) return shown[0] ?? "";
  return `${shown.slice(0, -1).join(", ")} en ${shown[shown.length - 1]}`;
}

function Face({ member }: { member: Member }) {
  const colors = useThemeColors();
  const photo = useCover(member.avatar);
  return photo ? (
    <Image source={photo} contentFit="cover" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.muted }} />
  ) : (
    <View className="h-[36px] w-[36px] items-center justify-center rounded-full bg-muted">
      <Text className="font-strong text-[15px]">{member.name.charAt(0).toLocaleUpperCase("nl-NL")}</Text>
    </View>
  );
}

export function ClientChat({ source = clientSource }: { source?: ChatSource }) {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const colors = useThemeColors();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [messages, setMessages] = useState<Message[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [text, setText] = useState("");
  const [team, setTeam] = useState<Member[]>([]);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [choosing, setChoosing] = useState(false);
  const toast = useToast();
  const counter = useRef(0);

  const fetchChat = useCallback(async () => {
    try {
      const chat = await source.load();
      setMessages(chat.messages);
      if (chat.team) setTeam(chat.team);
      if (source.side === "client") setChatUnread(0);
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
  }, [source]);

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
      // A file that already went up is not sent again on a retry.
      const uploaded = draft.uploaded ?? (draft.file ? await (source.upload ? source.upload(draft.file) : uploadChatFile(draft.file, source.clientId)) : undefined);
      if (uploaded && !draft.uploaded) setDrafts((list) => list.map((d) => (d.key === draft.key ? { ...d, uploaded } : d)));
      const sent = await source.send({ ...(draft.text ? { text: draft.text } : {}), ...(uploaded ? { attachment: uploaded } : {}) });
      setMessages((list) => (list.some((m) => m.id === sent.id) ? list : [...list, { ...sent, mine: true }]));
      setDrafts((list) => list.filter((d) => d.key !== draft.key));
    } catch {
      setDrafts((list) => list.map((d) => (d.key === draft.key ? { ...d, failed: true } : d)));
    }
  };

  const send = () => {
    const body = text.trim();
    if (!body && !file) return;
    const draft: Draft = { key: `draft-${++counter.current}`, text: body, failed: false, ...(file ? { file } : {}) };
    setDrafts((list) => [...list, draft]);
    setText("");
    setFile(null);
    void deliver(draft);
  };

  const choose = async (pick: () => Promise<Picked>) => {
    setChoosing(false);
    try {
      const picked = await pick();
      if (picked === "unavailable") toast.show({ message: "Bijlagen werken pas na een update van de app." });
      else if (picked === "denied") toast.show({ message: "Geef HIBE toegang tot de camera in de instellingen van je telefoon.", symbol: "exclamationmark.triangle" });
      else if (picked && picked.size != null && picked.size > CHAT_FILE_MAX) toast.show({ message: "Dit bestand is groter dan 25 MB.", symbol: "exclamationmark.triangle" });
      else if (picked) setFile(picked);
    } catch {
      toast.show({ message: "Het bestand kon niet worden gekozen.", symbol: "exclamationmark.triangle" });
    }
  };
  const canSend = !!text.trim() || !!file;

  // Newest first: the list is drawn from the bottom up, so the latest message sits above the field.
  const rows: Row[] = [
    ...drafts.map((draft): Row => ({ kind: "draft", draft })).reverse(),
    ...messages.map((message): Row => ({ kind: "sent", message })).reverse(),
  ];

  const composer = (
    <View className="gap-stack px-margin pb-stack pt-stack">
      {choosing ? (
        <View accessibilityRole="menu" className="overflow-hidden rounded-card border-hairline border-border bg-card">
          {ADD_OPTIONS.map((option, i) => (
            <Pressable
              key={option.label}
              accessibilityRole="menuitem"
              accessibilityLabel={`${option.label}. ${option.hint}`}
              onPress={() => void choose(option.pick)}
              className={cn("min-h-[56px] flex-row items-center gap-item px-inset py-stack active:bg-muted", i > 0 && "border-t-hairline border-border")}
            >
              <View className="h-[36px] w-[36px] items-center justify-center rounded-control bg-muted">
                <SymbolView {...symbolProps(option.symbol)} size={18} tintColor={colors.foreground} />
              </View>
              <View className="flex-1">
                <Text className="font-strong">{option.label}</Text>
                <Text variant="caption">{option.hint}</Text>
              </View>
              <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={colors.mutedForeground} />
            </Pressable>
          ))}
        </View>
      ) : null}
      {file ? (
        <View className="min-h-[52px] flex-row items-center gap-item rounded-card border-hairline border-border bg-card pl-stack">
          {file.image ? (
            <Image source={{ uri: file.uri }} contentFit="cover" style={{ width: 36, height: 36, borderRadius: 8 }} />
          ) : (
            <SymbolView {...symbolProps("doc")} size={20} tintColor={colors.foreground} />
          )}
          <Text className="flex-1 font-strong" numberOfLines={1}>
            {file.name}
          </Text>
          {file.size != null ? <Text variant="caption">{fileSize(file.size)}</Text> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bijlage weghalen"
            onPress={() => setFile(null)}
            className="h-[44px] w-[44px] items-center justify-center active:opacity-60"
          >
            <SymbolView {...symbolProps("xmark")} size={16} tintColor={colors.mutedForeground} />
          </Pressable>
        </View>
      ) : null}
      <View className="flex-row items-end gap-stack">
        {source.files ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Foto of bestand toevoegen"
          accessibilityState={{ expanded: choosing }}
          onPress={() => setChoosing((open) => !open)}
          className="h-[44px] w-[44px] items-center justify-center rounded-control bg-muted active:opacity-70"
        >
          <SymbolView {...symbolProps(choosing ? "xmark" : "plus")} size={20} tintColor={colors.foreground} />
        </Pressable>
        ) : null}
        <Input
          accessibilityLabel="Bericht"
          placeholder={source.placeholder}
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
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          onPress={send}
          className={cn("h-[44px] w-[44px] items-center justify-center rounded-control bg-primary active:opacity-70", !canSend && "opacity-40")}
        >
          <SymbolView {...symbolProps("arrow.up")} size={20} tintColor={colors.primaryForeground} />
        </Pressable>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View className="flex-1 bg-background">
        {source.tab ? (
        <View className="px-margin pb-item" style={{ paddingTop: insets.top + 16 }}>
          <Text className="font-display text-[34px] leading-[40px]">Chat</Text>
          {team.length > 0 ? (
            <View
              className="mt-stack flex-row items-center gap-item"
              accessible
              accessibilityLabel={`Je praat met ${teamNames(team.map((m) => m.name))} van HIBE`}
            >
              <View className="flex-row">
                {team.slice(0, 3).map((m, i) => (
                  <View key={`${m.name}-${i}`} style={{ marginLeft: i === 0 ? 0 : -10 }} className="rounded-full border-2 border-background">
                    <Face member={m} />
                  </View>
                ))}
              </View>
              <View className="flex-1">
                <Text className="font-strong" numberOfLines={2}>
                  {teamNames(team.map((m) => m.name))}
                </Text>
                <Text variant="caption">Het team van HIBE</Text>
              </View>
            </View>
          ) : (
            <Text className="text-muted-foreground">Met het team van HIBE</Text>
          )}
        </View>
        ) : null}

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
            <Text className="font-display text-[22px] leading-[28px]">{source.empty.title}</Text>
            <Text className="mt-stack text-muted-foreground">{source.empty.text}</Text>
          </View>
        ) : (
          <FlatList
            className="flex-1"
            inverted
            data={rows}
            keyExtractor={(row) => (row.kind === "sent" ? row.message.id : row.draft.key)}
            renderItem={({ item }) => <Bubble row={item} side={source.side} onRetry={(draft) => void deliver(draft)} />}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingVertical: 8 }}
          />
        )}

        {load.state === "failed" ? null : !source.tab ? (
          <View style={{ paddingBottom: insets.bottom }}>{composer}</View>
        ) : Platform.OS === "ios" ? (
          // The iPhone tab bar floats over the screen: the field rests on the screen's own safe area above it.
          <SafeAreaView edges={["bottom"]}>{composer}</SafeAreaView>
        ) : (
          <View style={{ paddingBottom: clearance }}>{composer}</View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
