import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { fmtCount, TopVideos } from "@/components/ClientResults";
import {
  ListRow,
  LoadState,
  Notice,
  ScreenList,
  useLoad,
} from "@/components/ClientScreen";
import { Text } from "@/components/ui/Text";
import { getClientResults, listClientVideos } from "@/lib/api.gen";
import { useMe } from "@/lib/me";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { useCover } from "@/components/VideoStill";

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-1/2 py-stack">
      <Text
        className="font-display text-[28px] leading-[34px]"
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {value}
      </Text>
      <Text variant="caption">{label}</Text>
    </View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const me = useMe();
  const { load, data, retry, refresh, refreshing } = useLoad(async () => {
    const [videos, results] = await Promise.all([
      listClientVideos(),
      getClientResults({ period: "30d" }),
    ]);
    return {
      waiting: videos.videos.filter((v) => v.state === "review").length,
      results,
    };
  }, "Je overzicht kon niet worden opgehaald.");
  const who = me.load.state === "ready" ? me.load.me : null;
  const n = data?.waiting ?? 0;
  const results = data?.results ?? null;
  const logo = useCover(who?.clientLogo);
  const month = results?.state === "ready" ? results.month : null;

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
                    borderRadius: 12,
                    backgroundColor: colors.muted,
                  }}
                />
              ) : null}
            </View>
            <View className="gap-stack">
              <Text className="font-display text-[34px] leading-[40px]">
                {who ? `Hoi ${who.firstName}` : "Home"}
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
                className="mx-margin mt-group gap-item rounded-card bg-primary p-inset active:opacity-90"
              >
                <Text className="font-display text-[22px] leading-[28px] text-primary-foreground">
                  {n === 0
                    ? "Er wacht niets op jouw beoordeling"
                    : `${n} video${n === 1 ? "" : "'s"} wacht${n === 1 ? "" : "en"} op jouw beoordeling`}
                </Text>
                <Text className="text-primary-foreground opacity-70">
                  {n === 0
                    ? "Zodra HIBE nieuwe video's klaarzet, verschijnen ze hier."
                    : "Bekijk ze en keur goed of vraag een wijziging."}
                </Text>
                <View className="min-h-[44px] flex-row items-center gap-stack self-start rounded-control bg-accent px-inset">
                  <SymbolView
                    {...symbolProps(n === 0 ? "checkmark" : "play.fill")}
                    size={16}
                    tintColor={colors.accentForeground}
                  />
                  <Text className="font-strong text-accent-foreground">
                    {n === 0 ? "Bekijk video's" : "Start beoordelen"}
                  </Text>
                </View>
              </Pressable>
              {results?.state === "ready" ? (
                <>
                  {month ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${fmtCount(month.views)} weergaven in ${month.label}. Open resultaten`}
                      onPress={() => router.navigate("/results")}
                      className="mx-margin mt-group min-h-[44px] flex-row items-center justify-between rounded-card bg-card p-inset active:opacity-80"
                    >
                      <View className="flex-1">
                        <Text
                          variant="caption"
                          className="font-strong"
                        >{`Weergaven in ${month.label}`}</Text>
                        <Text
                          className="font-display text-[34px] leading-[40px]"
                          style={{ fontVariant: ["tabular-nums"] }}
                        >
                          {fmtCount(month.views)}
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
                    <Text variant="caption" className="pb-stack font-strong">
                      Afgelopen 30 dagen
                    </Text>
                    <View className="flex-row flex-wrap">
                      <Figure
                        label="Weergaven"
                        value={fmtCount(results.totals.views)}
                      />
                      <Figure
                        label="Volgers"
                        value={fmtCount(results.totals.followers)}
                      />
                      <Figure
                        label="Interacties"
                        value={fmtCount(results.totals.interactions)}
                      />
                      <Figure
                        label="Posts"
                        value={fmtCount(results.totals.posts)}
                      />
                    </View>
                  </View>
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
