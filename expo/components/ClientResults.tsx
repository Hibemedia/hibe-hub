import { useFocusEffect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useRef, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";

import { TrendChart } from "@/components/charts";
import { VideoStill } from "@/components/VideoStill";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { InternalNote } from "@/components/InternalNote";
import { UserPhoto } from "@/components/UserPhoto";
import { getClientResults, getTeamClientResults, type GetClientResultsOutput, type GetTeamClientResultsOutput } from "@/lib/api.gen";
import { updatedText } from "@/lib/team-results";
import { fmtCount } from "@/lib/format";
import { readable } from "@/lib/layout";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { symbolProps } from "@/lib/symbols";
import { useTabInsets } from "@/lib/tab-insets";
import { useThemeColors } from "@/lib/theme";

type Results = GetClientResultsOutput;
type Period = "7d" | "30d" | "90d" | "12m";
/** What only HIBE gets next to a client's results: who it is, the last sync and the internal note. */
type Extra = Omit<GetTeamClientResultsOutput, "results">;
type Load = { state: "loading" } | { state: "ready"; results: Results; extra: Extra | null } | { state: "failed"; message: string };

const PERIODS: { label: string; value: Period }[] = [
  { label: "7 dagen", value: "7d" },
  { label: "30 dagen", value: "30d" },
  { label: "90 dagen", value: "90d" },
  { label: "12 mnd", value: "12m" },
];

export { fmtCount };

export function changeText(pct: number | null, against = "de periode ervoor"): string {
  if (pct == null) return "Geen vergelijking";
  return `${pct >= 0 ? "+" : "−"}${String(Math.round(Math.abs(pct) * 10) / 10).replace(".", ",")}% t.o.v. ${against}`;
}

function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <View className="min-h-[64px] flex-row items-center gap-item py-stack">
      <View className="flex-1">
        <Text className="font-strong">{label}</Text>
        <Text variant="caption">{note}</Text>
      </View>
      <Text className="font-display text-[22px] leading-[28px]" style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
    </View>
  );
}

function Rule() {
  return <View className="h-hairline bg-border" />;
}

function Notice({ symbol, title, text }: { symbol: "lock" | "chart.bar"; title: string; text: string }) {
  const colors = useThemeColors();
  return (
    <View className="mt-pause gap-item">
      <View className="h-[48px] w-[48px] items-center justify-center rounded-control bg-muted">
        <SymbolView {...symbolProps(symbol)} size={24} tintColor={colors.mutedForeground} />
      </View>
      <Text className="font-display text-[22px] leading-[28px]">{title}</Text>
      <Text className="text-muted-foreground">{text}</Text>
    </View>
  );
}

/**
 * Resultaten. A client sees its own; with `team`, HIBE sees that client's same screen from the same figures,
 * plus the last sync, the internal note and sending the card into the client's chat.
 */
export function ClientResults({ team }: { team?: { clientId: string } } = {}) {
  const tabInsets = useTabInsets();
  const safe = useSafeAreaInsets();
  const insets = team ? { top: 0, bottom: safe.bottom } : tabInsets;
  const clientId = team?.clientId;
  const colors = useThemeColors();
  const [period, setPeriod] = useState<Period>("30d");
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const asked = useRef(0);

  const fetchResults = useCallback(async (p: Period) => {
    const turn = ++asked.current;
    try {
      let results: Results;
      let extra: Extra | null = null;
      if (clientId) {
        const { results: r, ...rest } = await getTeamClientResults({ clientId, period: p });
        results = r;
        extra = rest;
      } else results = await getClientResults({ period: p });
      // A slower answer for an earlier period never replaces the one on screen.
      if (turn === asked.current) setLoad({ state: "ready", results, extra });
    } catch (error) {
      if (turn !== asked.current) return;
      setLoad({
        state: "failed",
        message:
          error instanceof BackendUnavailableError
            ? "In deze weergave is er geen verbinding met de gegevens."
            : clientId
              ? "De resultaten van deze klant konden niet worden opgehaald."
              : "Je resultaten konden niet worden opgehaald.",
      });
    }
  }, [clientId]);

  useFocusEffect(
    useCallback(() => {
      void fetchResults(period);
    }, [fetchResults, period]),
  );

  const choose = (p: Period) => {
    if (p === period) return;
    setLoad({ state: "loading" });
    setPeriod(p);
  };

  const results = load.state === "ready" ? load.results : null;
  const extra = load.state === "ready" ? load.extra : null;
  const router = useRouter();
  const card = (send: boolean) =>
    router.push({ pathname: "/share-card", params: { period, ...(clientId ? { clientId, name: extra?.client.name ?? "", ...(send ? { send: "chat" } : {}) } : {}) } });
  const showPeriods = !results || results.state !== "locked";

  return (
    <ScrollView
      className="flex-1 bg-background"
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.mutedForeground}
          onRefresh={async () => {
            setRefreshing(true);
            await fetchResults(period);
            setRefreshing(false);
          }}
        />
      }
    >
      {team ? (
        <View className="gap-item">
          <View className="flex-row items-center gap-item">
            {extra ? <UserPhoto uri={extra.client.logo} name={extra.client.name} size={48} /> : null}
            <View className="flex-1">
              <Text className="font-display text-[28px] leading-[34px]" numberOfLines={2}>
                {extra?.client.name ?? "Resultaten"}
              </Text>
              {extra ? <Text variant="caption">{updatedText(extra.updatedAt)}</Text> : null}
            </View>
          </View>
          {results?.state === "ready" ? (
            <View className="flex-row gap-stack">
              <Button variant="tinted" className="flex-1" onPress={() => card(false)}>
                Deel als kaart
              </Button>
              <Button variant="tinted" className="flex-1" onPress={() => card(true)}>
                Stuur in chat
              </Button>
            </View>
          ) : null}
        </View>
      ) : (
        <View className="flex-row items-center gap-item">
          <Text className="flex-1 font-display text-[34px] leading-[40px]">Resultaten</Text>
          {results?.state === "ready" ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Deel als kaart"
              onPress={() => card(false)}
              className="min-h-[44px] flex-row items-center gap-stack rounded-control bg-primary/15 px-inset active:bg-primary/20"
            >
              <SymbolView {...symbolProps("square.and.arrow.up")} size={18} tintColor={colors.foreground} />
              <Text className="font-strong">Deel als kaart</Text>
            </Pressable>
          ) : null}
        </View>
      )}
      {showPeriods ? (
        <View className="mt-inset">
          <SegmentedControl options={PERIODS} value={period} onChange={choose} />
        </View>
      ) : null}

      {load.state === "loading" ? (
        <View className="mt-group gap-item" accessibilityLabel="Resultaten laden">
          <View className="h-[48px] w-1/2 rounded-control bg-muted" />
          <View className="h-[200px] rounded-control bg-muted" />
          {[0, 1, 2].map((i) => (
            <View key={i} className="h-[56px] rounded-control bg-muted" />
          ))}
        </View>
      ) : null}

      {load.state === "failed" ? (
        <View className="mt-group gap-item">
          <Text>{load.message}</Text>
          <Button
            variant="tinted"
            onPress={() => {
              setLoad({ state: "loading" });
              void fetchResults(period);
            }}
          >
            Opnieuw proberen
          </Button>
        </View>
      ) : null}

      {results?.state === "locked" ? (
        <Notice
          symbol="lock"
          title={team ? "Alleen video's" : "Nog niet in je pakket"}
          text={
            team
              ? "Deze klant heeft niet het volledige pakket. Resultaten horen daar niet bij, dus er worden geen cijfers bijgehouden."
              : "Dit onderdeel is nog niet aan je account toegevoegd, omdat je niet het volledige pakket hebt. Met het volledige pakket zie je hier hoe je video's het doen op je kanalen."
          }
        />
      ) : null}

      {results?.state === "empty" ? (
        <Notice
          symbol="chart.bar"
          title={team ? (extra?.client.linked ? "Geen cijfers in deze periode" : "Niet gekoppeld") : "Nog geen cijfers"}
          text={
            team
              ? extra?.client.linked
                ? "Over deze periode zijn er geen cijfers binnengekomen. Kies een andere periode."
                : "De kanalen van deze klant zijn nog niet gekoppeld, dus er zijn geen cijfers."
              : "Je resultaten verschijnen hier zodra HIBE je kanalen heeft gekoppeld en er cijfers over deze periode zijn."
          }
        />
      ) : null}

      {results?.state === "ready" ? (
        <>
          {results.note ? (
            <View className="mt-group">
              <HibeNote note={results.note} />
            </View>
          ) : null}
          <View className="mt-group">
            <TrendChart
              data={results.series.map((p) => ({ x: p.label, y: p.views, tick: p.tick || undefined }))}
              color={colors.foreground}
              unit="weergaven"
              label="Weergaven"
              value={results.totals.views}
              period={results.rangeLabel}
              summary={changeText(results.totals.viewsChange)}
              format={(v) => fmtCount(v)}
              formatTick={(v) => fmtCount(v)}
              area
              accessibilityLabel="Weergaven in deze periode"
            />
          </View>

          <View className="mt-group">
            <Figure
              label="Volgers"
              value={fmtCount(results.totals.followers)}
              note={
                results.totals.followersGrowth == null
                  ? "Geen vergelijking"
                  : `${results.totals.followersGrowth >= 0 ? "+" : "−"}${fmtCount(Math.abs(results.totals.followersGrowth))} in deze periode`
              }
            />
            <Rule />
            <Figure label="Interacties" value={fmtCount(results.totals.interactions)} note={changeText(results.totals.interactionsChange)} />
            <Rule />
            <Figure label="Posts" value={fmtCount(results.totals.posts)} note={changeText(results.totals.postsChange)} />
          </View>

          {results.networks.length > 0 ? (
            <View className="mt-group">
              <Text variant="caption" className="pb-stack font-strong">
                Weergaven per kanaal
              </Text>
              {results.networks.map((n, i) => (
                <View key={n.network}>
                  {i > 0 ? <Rule /> : null}
                  <Figure label={n.label} value={fmtCount(n.views)} note={`${fmtCount(n.followers)} volgers`} />
                </View>
              ))}
            </View>
          ) : null}

          {results.topVideos.length > 0 ? (
            <View className="mt-group">
              <Text variant="caption" className="pb-stack font-strong">
                Best bekeken
              </Text>
              <TopVideos videos={results.topVideos} />
            </View>
          ) : null}
        </>
      ) : null}
      {clientId && extra ? (
        <View className="mt-group">
          <InternalNote clientId={clientId} note={extra.internalNote} />
        </View>
      ) : null}
    </ScrollView>
  );
}

/** What HIBE wrote about a month's figures; shared by Resultaten and Home. `lines` cuts it short on Home. */
export function HibeNote({ note, lines }: { note: NonNullable<GetClientResultsOutput["note"]>; lines?: number }) {
  return (
    <View accessible accessibilityLabel={`Uitleg van HIBE over ${note.month}: ${note.text}`} className="rounded-card border-hairline border-border bg-card p-inset">
      <Text variant="caption" className="font-strong">
        {note.author ? `${note.author} van HIBE over ${note.month.toLowerCase()}` : `HIBE over ${note.month.toLowerCase()}`}
      </Text>
      <Text className="pt-stack" {...(lines ? { numberOfLines: lines } : {})}>
        {note.text}
      </Text>
    </View>
  );
}

type TopVideo = GetClientResultsOutput["topVideos"][number];

/** The three most watched videos of a period, numbered, each with its cover. Shared by Resultaten and Home. */
export function TopVideos({ videos }: { videos: TopVideo[] }) {
  const colors = useThemeColors();
  return (
    <>
      {/* The three most watched videos published in the chosen period, in order. */}
      {videos.slice(0, 3).map((v, i) => {
        const url = v.url && /^https?:\/\//i.test(v.url) ? v.url : null;
        const row = (
          <>
            <View className={`h-[28px] w-[28px] items-center justify-center rounded-control ${i === 0 ? "bg-accent" : "bg-muted"}`}>
              <Text className={`font-display text-[17px] leading-[22px] ${i === 0 ? "text-accent-foreground" : "text-foreground"}`}>{i + 1}</Text>
            </View>
            <VideoStill uri={v.thumb} />
            <View className="flex-1">
              <Text className="font-strong" numberOfLines={2}>
                {v.title}
              </Text>
              <Text variant="caption">{v.label}</Text>
            </View>
            <Text className="font-strong" style={{ fontVariant: ["tabular-nums"] }}>
              {fmtCount(v.views)}
            </Text>
            {url ? <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} /> : null}
          </>
        );
        return (
          <View key={v.id}>
            {i > 0 ? <Rule /> : null}
            {url ? (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`Nummer ${i + 1}: ${v.title}, openen op ${v.label}`}
                onPress={() => void WebBrowser.openBrowserAsync(url)}
                className="min-h-[64px] flex-row items-center gap-item py-stack active:opacity-60"
              >
                {row}
              </Pressable>
            ) : (
              <View accessible accessibilityLabel={`Nummer ${i + 1}: ${v.title}, ${v.label}`} className="min-h-[64px] flex-row items-center gap-item py-stack">{row}</View>
            )}
          </View>
        );
      })}
    </>
  );
}
