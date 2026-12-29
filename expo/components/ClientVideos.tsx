import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import * as Notifications from "expo-notifications";
import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, SectionList, View } from "react-native";

import { PrivacyLink } from "@/components/PrivacyLink";
import { PushPrompt } from "@/components/PushPrompt";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { listClientVideos, type ListClientVideosOutput } from "@/lib/api.gen";
import { fmtDay } from "@/lib/format";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { pushSupported, signOutThisPhone } from "@/lib/push";
import { symbolProps } from "@/lib/symbols";
import { useTabInsets } from "@/lib/tab-insets";
import { useThemeColors } from "@/lib/theme";

type Video = ListClientVideosOutput["videos"][number];
type Load = { state: "loading" } | { state: "ready"; videos: Video[] } | { state: "failed"; message: string };

const SECTIONS = [
  { state: "review", title: "Te beoordelen" },
  { state: "waiting", title: "Feedback wordt verwerkt" },
  { state: "approved", title: "Goedgekeurd" },
] as const;

function Row({ video }: { video: Video }) {
  const router = useRouter();
  const colors = useThemeColors();
  const review = video.state === "review";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={video.title}
      onPress={() => router.push({ pathname: "/video/[id]", params: { id: video.id } })}
      className="min-h-[64px] flex-row items-center gap-item px-margin py-stack active:bg-secondary"
    >
      <View className={`h-[40px] w-[40px] items-center justify-center rounded-control ${review ? "bg-accent" : "bg-muted"}`}>
        <SymbolView
          {...symbolProps(review ? "play.fill" : video.state === "waiting" ? "clock" : "checkmark")}
          size={20}
          tintColor={review ? colors.accentForeground : colors.mutedForeground}
        />
      </View>
      <View className="flex-1">
        <Text className="font-strong" numberOfLines={2}>
          {video.title}
        </Text>
        <Text variant="caption">{fmtDay(video.changedAt)}</Text>
      </View>
      <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} />
    </Pressable>
  );
}

export function ClientVideos({ clientName, email }: { clientName: string | null; email: string }) {
  const insets = useTabInsets();
  const colors = useThemeColors();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [refreshing, setRefreshing] = useState(false);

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
    const sub = Notifications.addNotificationReceivedListener(() => void fetchVideos());
    return () => sub.remove();
  }, [fetchVideos]);

  const videos = load.state === "ready" ? load.videos : [];
  const waitingCount = videos.filter((v) => v.state === "review").length;
  const known: string[] = SECTIONS.map((s) => s.state);
  // A state this version of the app does not know yet still gets a row, under its own heading.
  const sections = [
    ...SECTIONS.map((s) => ({ title: s.title as string, data: videos.filter((v) => v.state === s.state) })),
    { title: "Overig", data: videos.filter((v) => !known.includes(v.state)) },
  ].filter((s) => s.data.length > 0);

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
          <View className="h-[40px] w-3/4 rounded-control bg-muted" accessibilityLabel="Video's laden" />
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
          <Button variant="tinted" onPress={() => { setLoad({ state: "loading" }); void fetchVideos(); }}>
            Opnieuw proberen
          </Button>
        </View>
      ) : null}
      {load.state === "loading" ? (
        <View className="gap-item">
          {[0, 1, 2].map((i) => (
            <View key={i} className="h-[56px] rounded-control bg-muted" />
          ))}
        </View>
      ) : null}
    </View>
  );

  return (
    <SectionList
      className="flex-1 bg-background"
      sections={sections}
      keyExtractor={(v) => v.id}
      renderItem={({ item }) => <Row video={item} />}
      renderSectionHeader={({ section }) => (
        <View className="bg-background px-margin pb-stack pt-group">
          <Text variant="caption" className="font-strong">
            {section.title} · {section.data.length}
          </Text>
        </View>
      )}
      ItemSeparatorComponent={() => <View className="ml-[72px] mr-margin h-hairline bg-border" />}
      ListHeaderComponent={header}
      ListFooterComponent={
        <View className="mt-pause gap-item px-margin">
          <Text variant="caption">Ingelogd als {email}</Text>
          <PushPrompt place="bottom" />
          <Button variant="tinted" onPress={() => void signOutThisPhone()}>
            Uitloggen
          </Button>
          <PrivacyLink />
        </View>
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
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32 }}
      contentInsetAdjustmentBehavior="automatic"
    />
  );
}
