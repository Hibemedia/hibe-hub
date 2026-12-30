import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Tag } from "@/components/ClientScreen";
import { ReviewPlayer, type ReviewPlayerHandle } from "@/components/ReviewPlayer";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { addTeamVideoComment, ApiError, approveTeamVideo, getTeamVideo, type GetTeamVideoOutput } from "@/lib/api.gen";
import { fmtTime } from "@/lib/format";
import { success } from "@/lib/haptics";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { useThemeColors } from "@/lib/theme";

type Video = GetTeamVideoOutput;
type Load = { state: "loading" } | { state: "ready"; video: Video } | { state: "failed"; message: string };

/** HIBE's own check of one video: watch, note what must change, or approve it to the next step. */
export default function ReviewScreen() {
  const { id, t } = useLocalSearchParams<{ id: string; t?: string }>();
  const startAt = t !== undefined && Number.isFinite(Number(t)) ? Number(t) : undefined;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const window = useWindowDimensions();
  const toast = useToast();
  const player = useRef<ReviewPlayerHandle>(null);
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [text, setText] = useState("");
  const [stamp, setStamp] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const fetchVideo = useCallback(async () => {
    setLoad({ state: "loading" });
    try {
      setLoad({ state: "ready", video: await getTeamVideo({ id }) });
    } catch (error) {
      setLoad({
        state: "failed",
        message:
          error instanceof BackendUnavailableError
            ? "In deze weergave is er geen verbinding met de gegevens."
            : error instanceof ApiError && error.status === 404
              ? "Deze video is niet meer beschikbaar."
              : "De video kon niet worden opgehaald.",
      });
    }
  }, [id]);
  useEffect(() => {
    void fetchVideo();
  }, [fetchVideo]);

  const video = load.state === "ready" ? load.video : null;
  const playerHeight = Math.min(Math.round(window.height * 0.5), 460);

  // The moment in the video is taken when typing starts, as on the website.
  const typing = (value: string) => {
    if (stamp === null && value.trim()) {
      player.current?.pause();
      setStamp(player.current?.time() ?? 0);
    }
    if (!value.trim()) setStamp(null);
    setText(value);
  };

  const send = async () => {
    if (!video || busy || !text.trim()) return;
    setBusy(true);
    try {
      const { comment, moved } = await addTeamVideoComment({ id: video.id, text: text.trim(), timeSeconds: stamp ?? 0 });
      setText("");
      setStamp(null);
      if (moved) {
        toast.show({ message: "Opmerking geplaatst. De video staat nu bij Feedback verwerken.", symbol: "checkmark" });
        await fetchVideo();
      } else {
        setLoad({ state: "ready", video: { ...video, comments: [...video.comments, comment].sort((a, b) => a.timeSeconds - b.timeSeconds) } });
      }
    } catch {
      toast.show({ message: "De opmerking kon niet worden geplaatst. Probeer het opnieuw.", symbol: "exclamationmark.triangle" });
    } finally {
      setBusy(false);
    }
  };

  const approve = async () => {
    if (!video?.approve || busy) return;
    if (video.approve.confirm && !confirming) {
      setConfirming(true);
      return;
    }
    setBusy(true);
    try {
      const result = await approveTeamVideo({ id: video.id, from: video.step });
      success();
      toast.show({ message: `Goedgekeurd. Staat nu bij ${result.stepLabel}.`, symbol: "checkmark" });
      router.back();
    } catch (error) {
      toast.show({
        message:
          error instanceof ApiError && error.status === 409
            ? "Deze video staat inmiddels in een andere stap."
            : "Goedkeuren is niet gelukt. Probeer het opnieuw.",
        symbol: "exclamationmark.triangle",
      });
      setConfirming(false);
      if (error instanceof ApiError && error.status === 409) await fetchVideo();
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 32, gap: 16 }}
      >
        <View className="overflow-hidden rounded-card" style={{ height: playerHeight, backgroundColor: colors.foreground }}>
          {video?.playUrl ? (
            <ReviewPlayer ref={player} url={video.playUrl} height={playerHeight} startAt={startAt} />
          ) : video ? (
            <View className="flex-1 items-center justify-center px-margin">
              <Text className="text-center text-background">Deze video kan nu niet worden afgespeeld.</Text>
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
            <Button variant="tinted" onPress={() => void fetchVideo()}>
              Opnieuw proberen
            </Button>
          </View>
        ) : null}

        {video ? (
          <>
            <View className="gap-stack">
              <Text className="font-display text-[22px] leading-[28px]">{video.title}</Text>
              <Text className="text-muted-foreground">
                {video.client} · {video.round} · versie {video.version}
              </Text>
              <Tag>{video.stepLabel}</Tag>
            </View>

            {video.approve ? (
              confirming && video.approve.confirm ? (
                <View className="gap-item rounded-card bg-card p-inset">
                  <Text>{video.approve.confirm}</Text>
                  <View className="flex-row gap-stack">
                    <Button className="min-h-[52px] flex-1" disabled={busy} onPress={() => void approve()}>
                      Ja, goedkeuren
                    </Button>
                    <Button variant="tinted" className="min-h-[52px] flex-1" disabled={busy} onPress={() => setConfirming(false)}>
                      Annuleren
                    </Button>
                  </View>
                </View>
              ) : (
                <Button className="min-h-[52px]" disabled={busy} onPress={() => void approve()}>
                  {video.approve.label}
                </Button>
              )
            ) : video.step === "feedback" ? (
              <Text className="text-muted-foreground">Deze video wacht op een nieuwe versie van de editor. Uploaden gaat op hibespace.com.</Text>
            ) : video.step === "approved_client" ? (
              <Text className="text-muted-foreground">De klant heeft goedgekeurd. Inplannen gaat op hibespace.com.</Text>
            ) : null}

            <View className="gap-stack">
              <Text variant="caption" className="font-strong">
                Interne opmerking
              </Text>
              <Input
                accessibilityLabel="Interne opmerking"
                placeholder="Wat moet er anders?"
                placeholderTextColor={colors.mutedForeground}
                value={text}
                onChangeText={typing}
                multiline
                maxLength={2000}
                className="min-h-[88px] bg-card font-body"
              />
              <View className="flex-row items-center gap-item">
                <Text variant="caption" className="flex-1">
                  {stamp !== null ? `Op ${fmtTime(stamp)}. ` : ""}
                  {video.commentMoves ? "Na plaatsen gaat de video naar Feedback verwerken." : "De klant ziet deze opmerking niet."}
                </Text>
                <Button variant="tinted" disabled={busy || !text.trim()} onPress={() => void send()}>
                  Plaatsen
                </Button>
              </View>
            </View>

            <View>
              <Text variant="caption" className="font-strong">
                Opmerkingen ({video.comments.length})
              </Text>
              {video.comments.length === 0 ? <Text className="pt-stack text-muted-foreground">Nog geen opmerkingen bij deze versie.</Text> : null}
              {video.comments.map((c) => (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Opmerking op ${fmtTime(c.timeSeconds)}: ${c.text}`}
                  onPress={() => player.current?.seek(c.timeSeconds)}
                  className="min-h-[44px] gap-inline border-b-hairline border-border py-item active:opacity-70"
                >
                  <View className="flex-row flex-wrap items-center gap-stack">
                    <View className="rounded-control bg-muted px-stack py-inline">
                      <Text className="font-strong text-[13px]" style={{ fontVariant: ["tabular-nums"] }}>
                        {fmtTime(c.timeSeconds)}
                      </Text>
                    </View>
                    <Text variant="caption" className="font-strong">
                      {c.internal ? "Intern" : "Klant"}
                    </Text>
                    {c.author ? <Text variant="caption">{c.author}</Text> : null}
                    {c.earlier ? <Text variant="caption">Vorige versie</Text> : null}
                    {c.resolved ? <Text variant="caption">Verwerkt</Text> : null}
                  </View>
                  <Text className={c.resolved ? "text-muted-foreground" : undefined}>{c.text}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
