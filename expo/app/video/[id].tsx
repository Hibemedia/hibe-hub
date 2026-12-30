import { useLocalSearchParams, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  type TextInputInstance,
  useWindowDimensions,
  View,
} from "react-native";
import { ApprovedMark, APPROVED_MS } from "@/components/ApprovedMark";
import { success } from "@/lib/haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import {
  ReviewPlayer,
  type ReviewPlayerHandle,
} from "@/components/ReviewPlayer";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import {
  addClientVideoComment,
  ApiError,
  decideClientVideo,
  getClientVideo,
  getClientVideoDownload,
  type GetClientVideoOutput,
} from "@/lib/api.gen";
import { onWifi, restoreDeviceSettings } from "@/lib/device-settings";
import { fmtDay, fmtTime } from "@/lib/format";
import { saveMessage, saveVideo } from "@/lib/save-video";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Comment = GetClientVideoOutput["comments"][number];
type Kind = "edit" | "subtitle";
type Load =
  | { state: "loading" }
  | { state: "ready"; video: GetClientVideoOutput }
  | { state: "failed"; message: string };

const KIND_LABEL: Record<Kind, string> = {
  edit: "Edit",
  subtitle: "Ondertiteling",
};

function CommentRow({
  comment,
  muted,
  onPress,
}: {
  comment: Comment;
  muted?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Opmerking op ${fmtTime(comment.timeSeconds)}: ${comment.text}`}
      onPress={onPress}
      className="min-h-[44px] gap-inline py-stack active:opacity-70"
    >
      <View className="flex-row items-center gap-stack">
        <View className="rounded-control bg-muted px-stack py-inline">
          <Text
            className="font-strong text-[13px]"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {fmtTime(comment.timeSeconds)}
          </Text>
        </View>
        {comment.kind ? (
          <Text variant="caption">
            {comment.kind === "edit" || comment.kind === "subtitle"
              ? KIND_LABEL[comment.kind]
              : "Overig"}
          </Text>
        ) : null}
        <Text variant="caption">{fmtDay(comment.createdAt)}</Text>
        {comment.resolved ? <Text variant="caption">Verwerkt</Text> : null}
      </View>
      <Text className={muted ? "text-muted-foreground" : undefined}>
        {comment.text}
      </Text>
    </Pressable>
  );
}

export default function VideoScreen() {
  const { id, t } = useLocalSearchParams<{ id: string; t?: string }>();
  const startAt = t !== undefined && Number.isFinite(Number(t)) ? Number(t) : undefined;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const window = useWindowDimensions();
  const toast = useToast();
  const player = useRef<ReviewPlayerHandle>(null);
  const box = useRef<TextInputInstance>(null);

  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [asking, setAsking] = useState(false);
  const [stamp, setStamp] = useState(0);
  const [kind, setKind] = useState<Kind | "">("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // null: not downloading; a number: how far the download is, 0 to 1.
  const [saving, setSaving] = useState<number | null>(null);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);

  const download = async () => {
    if (!video || saving !== null) return;
    if ((await restoreDeviceSettings()).wifiOnly && !(await onWifi())) {
      toast.show({
        message:
          "Je hebt geen wifi. Verbind met wifi of zet 'Alleen via wifi downloaden' uit bij Instellingen.",
        symbol: "exclamationmark.triangle",
      });
      return;
    }
    const abort = new AbortController();
    stop.current = abort;
    setSaving(0);
    try {
      const { url, fileName } = await getClientVideoDownload({ id: video.id });
      const result = await saveVideo(url, fileName, {
        signal: abort.signal,
        onProgress: setSaving,
      });
      toast.show({
        message: saveMessage(result),
        symbol: result === "denied" ? "exclamationmark.triangle" : "checkmark",
      });
    } catch {
      // Leaving the screen stops the download; nobody is there to read a message then.
      if (!abort.signal.aborted)
        toast.show({
          message: "Downloaden is niet gelukt. Probeer het opnieuw.",
          symbol: "exclamationmark.triangle",
        });
    } finally {
      if (!abort.signal.aborted) setSaving(null);
    }
  };

  const fetchVideo = useCallback(async () => {
    setLoad({ state: "loading" });
    try {
      setLoad({ state: "ready", video: await getClientVideo({ id }) });
    } catch (error) {
      setLoad({
        state: "failed",
        message:
          error instanceof ApiError && error.status === 404
            ? "Deze video hoort niet bij jouw account of is niet meer beschikbaar."
            : "De video kon niet worden opgehaald.",
      });
    }
  }, [id]);

  useEffect(() => {
    void fetchVideo();
  }, [fetchVideo]);

  const video = load.state === "ready" ? load.video : null;
  const playerHeight = Math.round(
    Math.min(window.height * 0.5, ((window.width - 40) * 16) / 9),
  );

  const ask = () => {
    player.current?.pause();
    setStamp(player.current?.time() ?? 0);
    setAsking(true);
    setTimeout(() => box.current?.focus(), 0);
  };

  const post = async () => {
    if (!video || busy) return;
    if (!kind) {
      setProblem("Kies eerst of het over de edit of de ondertiteling gaat.");
      return;
    }
    if (!text.trim()) {
      setProblem("Schrijf eerst wat er anders moet.");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const comment = await addClientVideoComment({
        id: video.id,
        timeSeconds: stamp,
        text: text.trim(),
        kind,
      });
      setLoad({
        state: "ready",
        video: {
          ...video,
          comments: [...video.comments, comment].sort(
            (a, b) => a.timeSeconds - b.timeSeconds,
          ),
        },
      });
      setText("");
    } catch {
      setProblem("Je opmerking is niet geplaatst. Probeer het opnieuw.");
    } finally {
      setBusy(false);
    }
  };

  const [approved, setApproved] = useState(false);
  const decide = async (action: "approve" | "feedback") => {
    if (!video || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await decideClientVideo({ id: video.id, action });
      if (action === "approve") {
        // A firm tap and a short check, then back to the list.
        success();
        setApproved(true);
        setTimeout(() => router.back(), APPROVED_MS);
        return;
      }
      toast.show({ message: "Wijzigingen verstuurd naar HIBE" });
      router.back();
    } catch {
      setProblem(
        action === "approve"
          ? "Goedkeuren is niet gelukt. Probeer het opnieuw."
          : "Versturen is niet gelukt. Probeer het opnieuw.",
      );
      setBusy(false);
    }
  };

  const canAct = video?.state === "review" && !approved;
  const composing = canAct && (asking || (video?.comments.length ?? 0) > 0);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 8,
          paddingBottom: insets.bottom + 32,
          gap: 16,
        }}
      >
        <View
          className="overflow-hidden rounded-card"
          style={{ height: playerHeight, backgroundColor: "#000000" }}
        >
          {video?.playUrl ? (
            <ReviewPlayer
              ref={player}
              url={video.playUrl}
              startAt={startAt}
              height={playerHeight}
            />
          ) : video ? (
            <View className="flex-1 items-center justify-center px-margin">
              <Text className="text-center text-white">
                Deze video kan nu niet worden afgespeeld.
              </Text>
            </View>
          ) : null}
        </View>

        {load.state === "loading" ? (
          <View className="gap-item" accessibilityLabel="Video laden">
            <View className="h-[28px] w-2/3 rounded-control bg-muted" />
            <View className="h-[52px] rounded-control bg-muted" />
          </View>
        ) : null}

        {load.state === "failed" ? (
          <View className="gap-item">
            <Text>{load.message}</Text>
            <Button variant="tinted" onPress={fetchVideo}>
              Opnieuw proberen
            </Button>
          </View>
        ) : null}

        {video ? (
          <>
            <Text className="font-display text-[22px] leading-[28px]">
              {video.title}
            </Text>

            {video.state === "waiting" ? (
              <Text className="text-muted-foreground">
                Feedback wordt verwerkt. Zodra HIBE de video heeft aangepast,
                staat de nieuwe versie hier weer voor je klaar.
              </Text>
            ) : null}
            {video.state === "approved" ? (
              <Text className="text-muted-foreground">
                Deze video is goedgekeurd.
              </Text>
            ) : null}

            {canAct ? (
              <View className="flex-row gap-stack">
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => void decide("approve")}
                  className="min-h-[52px] flex-1 items-center justify-center rounded-control bg-accent px-inset active:opacity-80"
                >
                  <Text className="font-strong text-accent-foreground">
                    Goedkeuren
                  </Text>
                </Pressable>
                <Button
                  className="min-h-[52px] flex-1"
                  disabled={busy}
                  onPress={ask}
                >
                  Wijziging vragen
                </Button>
              </View>
            ) : null}

            {problem ? (
              <Text className="text-destructive">{problem}</Text>
            ) : null}

            {video.playUrl ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  saving === null
                    ? "Video downloaden"
                    : "Video wordt gedownload"
                }
                accessibilityState={{
                  busy: saving !== null,
                  disabled: saving !== null,
                }}
                disabled={saving !== null}
                onPress={() => void download()}
                className="min-h-[44px] flex-row items-center justify-center gap-stack rounded-control bg-primary/15 px-inset active:bg-primary/20"
              >
                <SymbolView
                  {...symbolProps("square.and.arrow.down")}
                  size={18}
                  tintColor={colors.primary}
                />
                <Text className="font-strong text-primary">
                  {saving === null
                    ? "Downloaden"
                    : saving > 0
                      ? `Downloaden… ${Math.round(saving * 100)}%`
                      : "Downloaden…"}
                </Text>
              </Pressable>
            ) : null}

            {composing ? (
              <View className="gap-item rounded-card bg-card p-inset">
                <Text className="font-strong">
                  Waar gaat je opmerking over?
                </Text>
                <SegmentedControl<Kind | "">
                  options={[
                    { value: "edit", label: "De edit" },
                    { value: "subtitle", label: "De ondertiteling" },
                  ]}
                  value={kind}
                  onChange={setKind}
                />
                <View className="flex-row items-center gap-stack">
                  <View className="rounded-control bg-muted px-stack py-inline">
                    <Text
                      className="font-strong text-[13px]"
                      style={{ fontVariant: ["tabular-nums"] }}
                    >
                      {fmtTime(stamp)}
                    </Text>
                  </View>
                  <Text variant="caption">Moment in de video</Text>
                </View>
                <Input
                  ref={box}
                  accessibilityLabel="Opmerking"
                  placeholder="Wat moet er anders?"
                  placeholderTextColor={colors.mutedForeground}
                  value={text}
                  onChangeText={setText}
                  onFocus={() => {
                    if (!text) {
                      player.current?.pause();
                      setStamp(player.current?.time() ?? 0);
                    }
                  }}
                  multiline
                  maxLength={4000}
                  textAlignVertical="top"
                  className="min-h-[88px] font-body"
                />
                <Button
                  variant="tinted"
                  disabled={busy}
                  onPress={() => void post()}
                >
                  Opmerking plaatsen
                </Button>
              </View>
            ) : null}

            {video.comments.length > 0 ? (
              <View>
                <Text className="font-strong">
                  Jouw opmerkingen · {video.comments.length}
                </Text>
                {video.comments.map((c) => (
                  <CommentRow
                    key={c.id}
                    comment={c}
                    onPress={() => player.current?.seek(c.timeSeconds)}
                  />
                ))}
              </View>
            ) : null}

            {canAct && video.comments.length > 0 ? (
              <Button
                className="min-h-[52px]"
                disabled={busy}
                onPress={() => void decide("feedback")}
              >
                {`Verstuur wijzigingen (${video.comments.length})`}
              </Button>
            ) : null}

            {video.earlierComments.length > 0 ? (
              <View>
                <Text className="font-strong">
                  Eerdere feedback · {video.earlierComments.length}
                </Text>
                <Text variant="caption">
                  Deze opmerkingen plaatste je eerder. HIBE heeft ze verwerkt in
                  de video die je nu ziet.
                </Text>
                {video.earlierComments.map((c) => (
                  <CommentRow
                    key={c.id}
                    comment={c}
                    muted
                    onPress={() => player.current?.seek(c.timeSeconds)}
                  />
                ))}
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
      {approved ? <ApprovedMark label="Goedgekeurd" /> : null}
    </KeyboardAvoidingView>
  );
}
