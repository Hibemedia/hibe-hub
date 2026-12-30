import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import * as Notifications from "expo-notifications";
import { useCallback, useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  RefreshControl,
  SectionList,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { PrivacyLink } from "@/components/PrivacyLink";
import { PushPrompt } from "@/components/PushPrompt";
import { StillBadge, VideoStill } from "@/components/VideoStill";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import {
  approveClientVideos,
  listClientVideos,
  type ListClientVideosOutput,
} from "@/lib/api.gen";
import { fmtDay } from "@/lib/format";
import { success, tick } from "@/lib/haptics";
import { ApprovedMark, APPROVED_MS } from "@/components/ApprovedMark";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { pushSupported, signOutThisPhone } from "@/lib/push";
import { symbolProps } from "@/lib/symbols";
import { useTabInsets } from "@/lib/tab-insets";
import { useThemeColors } from "@/lib/theme";

type Video = ListClientVideosOutput["videos"][number];
type Load =
  | { state: "loading" }
  | { state: "ready"; videos: Video[] }
  | { state: "failed"; message: string };

const SECTIONS = [
  { state: "review", title: "Te beoordelen" },
  { state: "waiting", title: "Feedback wordt verwerkt" },
  { state: "approved", title: "Goedgekeurd" },
] as const;

const countOf = (n: number) => (n === 1 ? "1 video" : `${n} video's`);

/** `picked` is set while the person is choosing videos to approve together: a tap then ticks the row instead of opening it. */
function Row({
  video,
  picked,
  onToggle,
}: {
  video: Video;
  picked?: boolean | undefined;
  onToggle?: (() => void) | undefined;
}) {
  const router = useRouter();
  const colors = useThemeColors();
  const review = video.state === "review";
  const choosing = picked !== undefined;
  return (
    <Pressable
      accessibilityRole={choosing ? "checkbox" : "button"}
      accessibilityLabel={video.title}
      accessibilityState={choosing ? { checked: picked } : {}}
      aria-checked={choosing ? picked : undefined}
      onPress={() =>
        choosing
          ? onToggle?.()
          : router.push({ pathname: "/video/[id]", params: { id: video.id } })
      }
      className="min-h-[96px] flex-row items-center gap-item px-margin py-stack active:bg-secondary"
    >
      <VideoStill
        videoId={video.id}
        version={video.changedAt}
        badge={
          <StillBadge
            symbol={
              review
                ? "play.fill"
                : video.state === "waiting"
                  ? "clock"
                  : "checkmark"
            }
            strong={review}
          />
        }
      />
      <View className="flex-1">
        <Text className="font-strong" numberOfLines={2}>
          {video.title}
        </Text>
        <Text variant="caption">{fmtDay(video.changedAt)}</Text>
      </View>
      {choosing ? (
        <SymbolView
          {...symbolProps(picked ? "checkmark.circle.fill" : "circle")}
          size={26}
          tintColor={picked ? colors.foreground : colors.mutedForeground}
        />
      ) : (
        <SymbolView
          {...symbolProps("chevron.right")}
          size={16}
          tintColor={colors.mutedForeground}
        />
      )}
    </Pressable>
  );
}

export function ClientVideos({
  clientName,
  email,
}: {
  clientName: string | null;
  email: string;
}) {
  const insets = useTabInsets();
  const colors = useThemeColors();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const toast = useToast();
  const clearance = useTabBarClearance();
  // Choosing several videos to approve together: null while the list behaves normally.
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [approving, setApproving] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const fetchVideos = useCallback(async () => {
    try {
      setLoad({ state: "ready", videos: (await listClientVideos()).videos });
    } catch (error) {
      // Keep what is on screen when a refresh fails; only an empty screen shows the problem.
      setLoad((current) =>
        current.state === "ready"
          ? current
          : {
              state: "failed",
              message:
                error instanceof BackendUnavailableError
                  ? "In deze weergave is er geen verbinding met de gegevens."
                  : "Je video's konden niet worden opgehaald.",
            },
      );
    }
  }, []);

  // Runs on first view and each time the person comes back from a video.
  useFocusEffect(
    useCallback(() => {
      void fetchVideos();
    }, [fetchVideos]),
  );

  // A push that arrives while the list is open brings the new video in at once.
  useEffect(() => {
    if (!pushSupported) return;
    const sub = Notifications.addNotificationReceivedListener(
      () => void fetchVideos(),
    );
    return () => sub.remove();
  }, [fetchVideos]);

  const videos = load.state === "ready" ? load.videos : [];
  const waitingCount = videos.filter((v) => v.state === "review").length;
  const selecting = picked !== null;
  // Only videos still waiting count, also when the list changed while the person was choosing.
  const reviewable = videos.filter((v) => v.state === "review");
  const chosen = reviewable.filter((v) => picked?.has(v.id));
  const stopSelecting = () => {
    setPicked(null);
    setConfirming(false);
    setNote(null);
  };
  const toggle = (id: string) => {
    if (approving) return;
    tick();
    setConfirming(false);
    setPicked((current) => {
      const next = new Set(current ?? []);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };
  const [done, setDone] = useState<string | null>(null);
  const approve = async () => {
    if (approving || chosen.length === 0) return;
    setApproving(true);
    setNote(null);
    try {
      const { approved, failed } = await approveClientVideos({
        ids: chosen.map((v) => v.id),
      });
      await fetchVideos();
      if (approved.length > 0) {
        success();
        setDone(`${countOf(approved.length)} goedgekeurd`);
        setTimeout(() => setDone(null), APPROVED_MS);
      }
      if (failed.length === 0) stopSelecting();
      else {
        // What did not go through stays ticked, so one more tap tries again.
        setPicked(new Set(failed));
        setConfirming(false);
        setNote(
          `${countOf(failed.length)} ${failed.length === 1 ? "is" : "zijn"} niet goedgekeurd. Probeer het opnieuw.`,
        );
      }
    } catch {
      setConfirming(false);
      setNote(
        "Goedkeuren is niet gelukt. Er is niets gewijzigd; probeer het opnieuw.",
      );
    } finally {
      setApproving(false);
    }
  };

  // Nothing left to choose (approved elsewhere, or the list changed): leave selecting, so the screen never ends up empty.
  const nothingLeft =
    selecting &&
    !approving &&
    load.state === "ready" &&
    reviewable.length === 0;
  useEffect(() => {
    if (!nothingLeft) return;
    if (note)
      toast.show({
        message:
          "Niet goedgekeurd: deze video's wachten niet meer op beoordeling.",
        symbol: "exclamationmark.triangle",
      });
    setPicked(null);
    setConfirming(false);
    setNote(null);
  }, [nothingLeft, note, toast]);

  const known: string[] = SECTIONS.map((s) => s.state);
  // A state this version of the app does not know yet still gets a row, under its own heading.
  const sections = [
    ...SECTIONS.map((s) => ({
      key: s.state as string,
      title: s.title as string,
      data: videos.filter((v) => v.state === s.state),
    })),
    {
      key: "other",
      title: "Overig",
      data: videos.filter((v) => !known.includes(v.state)),
    },
  ].filter((s) => s.data.length > 0 && (!selecting || s.key === "review"));

  const bar = selecting ? (
    <View className="gap-item border-t border-border bg-background px-margin pt-item">
      {note ? <Text className="text-destructive">{note}</Text> : null}
      {confirming ? (
        <>
          <View className="gap-inline">
            <Text className="font-strong">
              {countOf(chosen.length)} goedkeuren?
            </Text>
            <Text variant="caption">
              Je keurt ze goed zonder ze nog te bekijken. HIBE krijgt hiervan
              bericht.
            </Text>
          </View>
          <View className="flex-row gap-stack pb-item">
            <Button
              variant="tinted"
              className="min-h-[52px] flex-1"
              disabled={approving}
              onPress={() => setConfirming(false)}
            >
              Annuleer
            </Button>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: approving, disabled: approving }}
              disabled={approving}
              onPress={() => void approve()}
              className="min-h-[52px] flex-1 items-center justify-center rounded-control bg-accent px-inset active:opacity-80"
            >
              <Text className="font-strong text-accent-foreground">
                {approving ? "Bezig…" : "Ja, goedkeuren"}
              </Text>
            </Pressable>
          </View>
        </>
      ) : (
        <View className="flex-row items-center gap-stack pb-item">
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setNote(null);
              setPicked(
                new Set(
                  chosen.length === reviewable.length
                    ? []
                    : reviewable.map((v) => v.id),
                ),
              );
            }}
            className="min-h-[52px] justify-center pr-stack active:opacity-70"
          >
            <Text className="font-strong">
              {chosen.length === reviewable.length && reviewable.length > 0
                ? "Niets selecteren"
                : "Alles selecteren"}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: chosen.length === 0 }}
            disabled={chosen.length === 0}
            onPress={() => {
              setNote(null);
              setConfirming(true);
            }}
            className={`min-h-[52px] flex-1 items-center justify-center rounded-control px-inset active:opacity-80 ${chosen.length === 0 ? "bg-muted" : "bg-accent"}`}
          >
            <Text
              className={
                chosen.length === 0
                  ? "font-strong text-muted-foreground"
                  : "font-strong text-accent-foreground"
              }
            >
              {chosen.length === 0
                ? "Tik video's aan"
                : `Keur ${countOf(chosen.length)} goed`}
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  ) : null;

  const header = (
    <View className="gap-group px-margin pb-item">
      <Image
        source={require("../assets/wordmark.png")}
        tintColor={colors.foreground}
        contentFit="contain"
        accessibilityLabel="HIBE"
        style={{ width: 84, aspectRatio: 900 / 505 }}
      />
      <View className="gap-stack">
        {load.state === "loading" ? (
          <View
            className="h-[40px] w-3/4 rounded-control bg-muted"
            accessibilityLabel="Video's laden"
          />
        ) : (
          <Text className="font-display text-[34px] leading-[40px]">
            {waitingCount === 0
              ? "Niets te beoordelen"
              : waitingCount === 1
                ? "1 video wacht op je"
                : `${waitingCount} video's wachten op je`}
          </Text>
        )}
        <Text className="text-muted-foreground">
          {load.state === "ready" && waitingCount === 0
            ? "Zodra HIBE nieuwe video's klaarzet, verschijnen ze hier."
            : (clientName ?? "")}
        </Text>
      </View>
      {load.state === "ready" ? <PushPrompt place="top" /> : null}
      {load.state === "failed" ? (
        <View className="gap-item">
          <Text>{load.message}</Text>
          <Button
            variant="tinted"
            onPress={() => {
              setLoad({ state: "loading" });
              void fetchVideos();
            }}
          >
            Opnieuw proberen
          </Button>
        </View>
      ) : null}
      {load.state === "loading" ? (
        <View className="gap-item">
          {[0, 1, 2].map((i) => (
            <View key={i} className="h-[80px] rounded-control bg-muted" />
          ))}
        </View>
      ) : null}
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <SectionList
        className="flex-1 bg-background"
        sections={sections}
        keyExtractor={(v) => v.id}
        extraData={picked}
        renderItem={({ item }) => (
          <Row
            video={item}
            picked={selecting ? chosen.includes(item) : undefined}
            onToggle={() => toggle(item.id)}
          />
        )}
        renderSectionHeader={({ section }) => (
          <View className="min-h-[44px] flex-row items-center justify-between bg-background px-margin pt-stack">
            <Text variant="caption" className="font-strong">
              {selecting
                ? `${chosen.length} van ${section.data.length} geselecteerd`
                : `${section.title} · ${section.data.length}`}
            </Text>
            {section.key === "review" ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  selecting
                    ? "Selecteren stoppen"
                    : "Video's selecteren om goed te keuren"
                }
                disabled={approving}
                onPress={() =>
                  selecting ? stopSelecting() : setPicked(new Set())
                }
                className="min-h-[44px] min-w-[44px] items-end justify-center active:opacity-70"
              >
                <Text className="font-strong">
                  {selecting ? "Annuleer" : "Selecteer"}
                </Text>
              </Pressable>
            ) : null}
          </View>
        )}
        ItemSeparatorComponent={() => (
          <View className="ml-[77px] mr-margin h-hairline bg-border" />
        )}
        ListHeaderComponent={header}
        ListFooterComponent={
          selecting ? undefined : (
            <View className="mt-pause gap-item px-margin">
              <Text variant="caption">Ingelogd als {email}</Text>
              <PushPrompt place="bottom" />
              <Button variant="tinted" onPress={() => void signOutThisPhone()}>
                Uitloggen
              </Button>
              <PrivacyLink />
            </View>
          )
        }
        stickySectionHeadersEnabled={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.mutedForeground}
            onRefresh={async () => {
              setRefreshing(true);
              await fetchVideos();
              setRefreshing(false);
            }}
          />
        }
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 32,
        }}
        contentInsetAdjustmentBehavior="automatic"
      />
      {/* The iPhone tab bar floats over the screen: the bar rests on the screen's own safe area above it. */}
      {bar ? (
        Platform.OS === "ios" ? (
          <SafeAreaView edges={["bottom"]}>{bar}</SafeAreaView>
        ) : (
          <View style={{ paddingBottom: clearance }}>{bar}</View>
        )
      ) : null}
      {done ? <ApprovedMark label={done} /> : null}
    </View>
  );
}
