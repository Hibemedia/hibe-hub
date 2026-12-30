import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { changeText, fmtCount, HibeNote, TopVideos } from "@/components/ClientResults";
import {
  ListRow,
  LoadState,
  Notice,
  ScreenList,
  Tag,
  useLoad,
} from "@/components/ClientScreen";
import { Text } from "@/components/ui/Text";
import {
  getClientPlanning,
  getClientResults,
  listClientMilestones,
  listClientMoments,
  listClientNotifications,
  listClientVideos,
} from "@/lib/api.gen";
import { BellButton } from "@/components/BellButton";
import { useMe } from "@/lib/me";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { useCover, VideoStill } from "@/components/VideoStill";
import { rememberMoments } from "@/lib/moments-store";

/** "jeroen" as it was typed at sign-up reads as "Jeroen". */
const capital = (name: string) =>
  name.charAt(0).toLocaleUpperCase("nl-NL") + name.slice(1);

/** "+18%" against the 30 days before; nothing when there is nothing to compare with. */
const short = (pct: number | null) =>
  pct == null ? null : changeText(pct, "").replace(" t.o.v. ", "");

function Figure({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string | null;
}) {
  return (
    <View className="w-1/2 py-stack">
      <Text
        className="font-display text-[28px] leading-[34px]"
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {value}
      </Text>
      <Text variant="caption">{label}</Text>
      {note ? (
        <Text variant="caption" className="pr-stack text-xs">
          {note}
        </Text>
      ) : null}
    </View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const me = useMe();
  const { load, data, retry, refresh, refreshing } = useLoad(async () => {
    // A milestone is a bonus: Home still opens when that list cannot be read.
    // What is coming is a bonus too.
    const [videos, results, milestones, moments, planning] = await Promise.all([
      listClientVideos(),
      getClientResults({ period: "30d" }),
      listClientMilestones().catch(() => ({ milestones: [] })),
      listClientMoments().catch(() => null),
      getClientPlanning().catch(() => null),
    ]);
    if (moments) rememberMoments(moments.moments);
    // Both lists come soonest first; a moment whose day has passed is no longer active.
    const shoot = moments?.moments.find((m) => m.active) ?? null;
    const day = planning?.state === "ready" ? planning.days.find((d) => d.posts.length > 0) : undefined;
    const post = day?.posts[0] ? { ...day.posts[0], day: day.label } : null;
    const newest = milestones.milestones[0];
    const fresh =
      newest &&
      Date.now() - new Date(newest.reachedAt).getTime() < 14 * 86_400_000
        ? newest
        : null;
    return {
      waiting: videos.videos.filter((v) => v.state === "review").length,
      results,
      milestone: fresh,
      shoot,
      post,
    };
  }, "Je overzicht kon niet worden opgehaald.");
  const who = me.load.state === "ready" ? me.load.me : null;
  const n = data?.waiting ?? 0;
  const results = data?.results ?? null;
  const logo = useCover(who?.clientLogo);
  // The bell: read again each time Home comes forward.
  const bell = useLoad(() => listClientNotifications(), "");

  return (
    <ScreenList
      tab
      sections={[]}
      renderItem={() => <View />}
      keyExtractor={() => ""}
      refresh={refresh}
      refreshing={refreshing}
      header={
        <View>
          <View className="gap-group px-margin">
            <View className="flex-row items-center justify-between">
              <Image
                source={require("../../assets/wordmark.png")}
                tintColor={colors.foreground}
                contentFit="contain"
                accessibilityLabel="HIBE"
                style={{ width: 84, aspectRatio: 900 / 505 }}
              />
              <View className="flex-row items-center gap-item">
                {logo ? (
                  <Image
                    source={logo}
                    contentFit="cover"
                    transition={150}
                    accessibilityLabel={
                      who?.clientName ? `Logo van ${who.clientName}` : "Je logo"
                    }
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 24,
                      backgroundColor: colors.muted,
                    }}
                  />
                ) : null}
                <BellButton unread={bell.data?.unread ?? 0} to="/notifications" />
              </View>
            </View>
            <View className="gap-stack">
              <Text className="font-display text-[34px] leading-[40px]">
                {who ? `Hoi ${capital(who.firstName)}` : "Home"}
              </Text>
              {who?.clientName ? (
                <Text className="text-muted-foreground">{who.clientName}</Text>
              ) : null}
            </View>
          </View>
          <LoadState load={load} retry={retry} label="Overzicht laden" />
          {data ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  n === 0 ? "Bekijk video's" : "Start beoordelen"
                }
                onPress={() => router.navigate("/videos")}
                className="mx-margin mt-group gap-item rounded-card bg-accent p-inset active:opacity-90"
              >
                <Text className="font-display text-[22px] leading-[28px] text-accent-foreground">
                  {n === 0
                    ? "Er wacht niets op jouw beoordeling"
                    : `${n} video${n === 1 ? "" : "'s"} wacht${n === 1 ? "" : "en"} op jouw beoordeling`}
                </Text>
                <Text className="text-accent-foreground opacity-70">
                  {n === 0
                    ? "Zodra HIBE nieuwe video's klaarzet, verschijnen ze hier."
                    : "Bekijk ze en keur goed of vraag een wijziging."}
                </Text>
                <View className="min-h-[48px] flex-row items-center justify-center gap-stack rounded-control bg-accent-foreground px-inset">
                  <SymbolView
                    {...symbolProps(n === 0 ? "checkmark" : "play.fill")}
                    size={16}
                    tintColor={colors.accent}
                  />
                  <Text className="font-strong text-white dark:text-white">
                    {n === 0 ? "Bekijk video's" : "Start beoordelen"}
                  </Text>
                </View>
              </Pressable>
              {data.milestone ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Mijlpaal: ${data.milestone.reached} weergaven voor ${data.milestone.title}. Bekijk en deel`}
                  onPress={() =>
                    router.push({
                      pathname: "/milestone/[id]",
                      params: { id: data.milestone?.id ?? "" },
                    })
                  }
                  className="mx-margin mt-group min-h-[64px] flex-row items-center gap-item rounded-card bg-card p-inset active:opacity-80"
                >
                  <View className="h-[44px] w-[44px] items-center justify-center rounded-full bg-accent">
                    <SymbolView
                      {...symbolProps("trophy")}
                      size={22}
                      tintColor={colors.accentForeground}
                    />
                  </View>
                  <View className="flex-1">
                    <Text className="font-strong">{`Mijlpaal: ${data.milestone.reached} weergaven`}</Text>
                    <Text variant="caption" numberOfLines={1}>
                      {data.milestone.title}
                    </Text>
                  </View>
                  <SymbolView
                    {...symbolProps("chevron.right")}
                    size={16}
                    tintColor={colors.mutedForeground}
                  />
                </Pressable>
              ) : null}
              <View className="px-margin pt-group">
                <Text variant="caption" className="font-strong">
                  Wat komt eraan
                </Text>
              </View>
              {data.shoot ? (
                <ListRow
                  title={`${data.shoot.dateLabel}${data.shoot.time ? `, ${data.shoot.time}` : ""}`}
                  caption={`Volgende draaidag: ${data.shoot.title}`}
                  label={`Volgende draaidag: ${data.shoot.title}, ${data.shoot.dateLabel}, ${data.shoot.statusLabel}`}
                  onPress={() =>
                    router.push({
                      pathname: "/moment/[id]",
                      params: { id: data.shoot?.id ?? "" },
                    })
                  }
                  trailing={
                    <Tag tone={data.shoot.status === "bevestigd" ? "accent" : "muted"}>
                      {data.shoot.statusLabel}
                    </Tag>
                  }
                />
              ) : null}
              {data.post ? (
                <ListRow
                  title={`${data.post.day}, ${data.post.time}`}
                  caption={`Volgende post op ${data.post.networks.join(", ")}`}
                  label={`Volgende post: ${data.post.day}, ${data.post.time}. Open planning`}
                  onPress={() => router.push("/agenda")}
                  leading={<VideoStill uri={data.post.image} videoUrl={data.post.video} />}
                />
              ) : null}
              {!data.shoot && !data.post ? (
                <ListRow
                  title="Er staat nog niets gepland"
                  caption="Vraag een contentmoment aan"
                  onPress={() => router.push("/moment-request")}
                />
              ) : null}
              {results?.state === "ready" ? (
                <>
                  <View className="px-margin pt-group">
                    <Text variant="caption" className="pb-stack font-strong">
                      Afgelopen 30 dagen, vergeleken met de 30 dagen ervoor
                    </Text>
                    <View className="flex-row flex-wrap">
                      <Figure
                        label="Weergaven"
                        value={fmtCount(results.totals.views)}
                        note={short(results.totals.viewsChange)}
                      />
                      <Figure
                        label="Volgers"
                        value={fmtCount(results.totals.followers)}
                        note={
                          results.totals.followersGrowth != null
                            ? `${results.totals.followersGrowth >= 0 ? "+" : "−"}${fmtCount(Math.abs(results.totals.followersGrowth))} erbij`
                            : null
                        }
                      />
                      <Figure
                        label="Interacties"
                        value={fmtCount(results.totals.interactions)}
                        note={short(results.totals.interactionsChange)}
                      />
                      <Figure
                        label="Posts"
                        value={fmtCount(results.totals.posts)}
                        note={short(results.totals.postsChange)}
                      />
                    </View>
                  </View>
                  {results.note ? (
                    <View className="px-margin pt-item">
                      <HibeNote note={results.note} lines={5} />
                    </View>
                  ) : null}
                  <ListRow
                    title="Alle resultaten"
                    onPress={() => router.navigate("/results")}
                  />
                  {results.topVideos.length > 0 ? (
                    <View className="px-margin pt-group">
                      <Text variant="caption" className="pb-stack font-strong">
                        Best bekeken, afgelopen 30 dagen
                      </Text>
                      <TopVideos videos={results.topVideos} />
                    </View>
                  ) : null}
                </>
              ) : results ? (
                <Notice
                  symbol="chart.bar"
                  title="Je statistieken komen hier te staan"
                  text="Zodra HIBE je kanalen koppelt en er cijfers binnenkomen, zie je hier je volgers, weergaven en welke video het best deed."
                />
              ) : null}
            </>
          ) : null}
        </View>
      }
    />
  );
}
