import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from "react-native";

import { ListRow, LoadState, ScreenList, Tag, useLoad } from "@/components/ClientScreen";
import { Sparkline } from "@/components/charts";
import { Segmented } from "@/components/Segmented";
import { Input } from "@/components/ui/Input";
import { SocialStatusTag, WeekProgress } from "@/components/SocialStatus";
import { useCover } from "@/components/VideoStill";
import { ClientLogo } from "@/app/team-clients";
import { BellButton } from "@/components/BellButton";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getTeamDay, getTeamResults, listTeamNotifications, setTeamTaskDone, type GetTeamDayOutput, type GetTeamResultsOutput } from "@/lib/api.gen";
import { fmtCount } from "@/lib/format";
import { orderClients, OVERVIEW_PERIODS, OVERVIEW_SORTS, type OverviewPeriod, type OverviewSort, pct, updatedText } from "@/lib/team-results";
import { rememberOverviewPeriod, restoreOverviewPeriod } from "@/lib/team-results-store";
import { success } from "@/lib/haptics";
import { useMe } from "@/lib/me";
import { useNotificationPermission } from "@/lib/os/notifications";
import { pushSupported, registerThisPhone } from "@/lib/push";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Day = GetTeamDayOutput;
type Social = NonNullable<Day["socials"]>;
type Moment = NonNullable<Day["nextMoment"]>;
type Perf = GetTeamResultsOutput;
type Period = OverviewPeriod;
type Row =
  | { kind: "progress"; item: { id: string; done: number; planned: number } }
  | { kind: "post"; item: Social["posts"][number] & { id: string } }
  | { kind: "task"; item: Day["tasks"][number] }
  | { kind: "edit"; item: Day["edits"][number] }
  | { kind: "moment"; item: Moment }
  | { kind: "video"; item: Perf["videos"][number] & { rank: number } }
  | { kind: "client"; item: Perf["clients"][number] };

function Cover({ uri }: { uri: string | null }) {
  const colors = useThemeColors();
  const source = useCover(uri);
  // An outside address is shown as it is; our own covers come through useCover with the sign-in.
  const image = source ?? (uri && !uri.startsWith("/") ? { uri } : null);
  return <Image source={image} contentFit="cover" accessibilityIgnoresInvertColors style={{ width: 44, height: 56, borderRadius: 8, backgroundColor: colors.muted }} />;
}

const cap = (s: string) => s.charAt(0).toLocaleUpperCase("nl-NL") + s.slice(1);

export default function TodayScreen() {
  const colors = useThemeColors();
  const toast = useToast();
  const { load: who } = useMe();
  const { load, data, setData, retry, refresh, refreshing } = useLoad(() => getTeamDay(), "Je dag kon niet worden opgehaald.");
  const [view, setView] = useState<"today" | "performance">("today");
  // The period chosen last time on this phone; nothing is read until it is known.
  const [period, setPeriodState] = useState<Period | null>(null);
  useEffect(() => {
    void restoreOverviewPeriod().then(setPeriodState);
  }, []);
  const setPeriod = (value: Period) => {
    setPeriodState(value);
    rememberOverviewPeriod(value);
  };
  const [sort, setSort] = useState<OverviewSort>("views");
  const [search, setSearch] = useState("");
  const perf = useLoad(() => (view === "performance" && period ? getTeamResults({ period }) : Promise.resolve(null)), "De prestaties konden niet worden opgehaald.");
  const reloadPerf = perf.retry;
  useEffect(() => {
    if (view === "performance") reloadPerf();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, period]);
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

  const open = data?.tasks.filter((t) => !t.done) ?? [];
  const done = data?.tasks.filter((t) => t.done) ?? [];
  const name = who.state === "ready" ? cap(who.me.firstName) : "";

  const counters = data?.counters ?? (data ? { toReview: data.toReview, atClient: 0, feedback: 0, unassignedEdits: 0 } : null);
  const tiles = counters
    ? [
        { label: "Te beoordelen", n: counters.toReview, go: () => router.push({ pathname: "/team-videos", params: { step: "internal_review" } }) },
        { label: "Wacht op klant", n: counters.atClient, go: () => router.push({ pathname: "/team-videos", params: { step: "client_review" } }) },
        { label: "Feedback te verwerken", n: counters.feedback, go: () => router.push({ pathname: "/team-videos", params: { step: "feedback" } }) },
        { label: "Edits zonder editor", n: counters.unassignedEdits, go: () => router.push({ pathname: "/team-edits", params: { editor: "none" } }) },
      ]
    : [];
  const headerButton = "h-[44px] w-[44px] items-center justify-center rounded-control border-hairline border-border bg-card active:bg-secondary";

  const render = (row: Row) => {
    if (row.kind === "progress") {
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Socials-checklist openen. ${row.item.done} van ${row.item.planned} ingepland deze week`}
          onPress={() => router.push("/team-socials")}
          className="min-h-[56px] flex-row items-center gap-item px-margin py-item active:bg-secondary"
        >
          <View className="flex-1">
            <WeekProgress done={row.item.done} planned={row.item.planned} />
          </View>
          <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={colors.mutedForeground} />
        </Pressable>
      );
    }
    if (row.kind === "post") {
      const p = row.item;
      return (
        <ListRow
          title={p.client}
          caption={p.title ?? undefined}
          label={`${p.client}${p.title ? `, ${p.title}` : ""}, ${p.statusLabel}`}
          leading={<ClientLogo logo={p.logo} name={p.client} size={36} />}
          trailing={<SocialStatusTag status={p.status} label={p.statusLabel} />}
          onPress={() => router.push({ pathname: "/team-social-post", params: { clientId: p.clientId, date: p.date } })}
        />
      );
    }
    if (row.kind === "moment") {
      const m = row.item;
      return (
        <ListRow
          title={m.title}
          caption={[m.client, [m.day, m.time].filter(Boolean).join(" om "), m.location].filter(Boolean).join(" · ")}
          lines={3}
          trailing={<Tag>{m.status}</Tag>}
          onPress={() => router.push("/team-moments")}
        />
      );
    }
    if (row.kind === "video") {
      const v = row.item;
      const url = v.url;
      return (
        <ListRow
          title={v.title}
          caption={v.client}
          label={`${v.rank}. ${v.title}, ${v.client}, ${fmtCount(v.views)} weergaven`}
          leading={<Cover uri={v.cover} />}
          value={fmtCount(v.views)}
          {...(url ? { onPress: () => void Linking.openURL(url) } : {})}
        />
      );
    }
    if (row.kind === "client") {
      const c = row.item;
      const marks = [c.drop ? "Daalt sterk" : null, c.quiet ? "7 dagen niets geplaatst" : null].filter((m): m is string => !!m);
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            c.linked && c.views !== null
              ? `${c.name}, ${fmtCount(c.views)} weergaven${c.change !== null ? `, ${pct(c.change)}` : ""}${marks.length ? `. ${marks.join(". ")}` : ""}`
              : `${c.name}, niet gekoppeld`
          }
          onPress={() => router.push({ pathname: "/team-results/[id]", params: { id: c.id } })}
          className="min-h-[64px] flex-row items-center gap-item px-margin py-stack active:bg-secondary"
        >
          <ClientLogo logo={c.logo} name={c.name} size={40} />
          <View className="flex-1 gap-inline">
            <Text className="font-strong" numberOfLines={1}>
              {c.name}
            </Text>
            {marks.length ? (
              <View className="flex-row flex-wrap gap-inline">
                {marks.map((m) => (
                  <View key={m} className="rounded-control bg-destructive/15 px-stack py-[2px]">
                    <Text className="font-strong text-[12px] text-destructive">{m}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
          {c.linked && c.views !== null ? (
            <>
              <Sparkline data={c.spark} color={c.drop ? colors.destructive : colors.foreground} width={56} height={28} />
              <View className="min-w-[64px] items-end">
                <Text className="font-strong" style={{ fontVariant: ["tabular-nums"] }}>
                  {fmtCount(c.views)}
                </Text>
                <Text variant="caption" className={cn("font-strong", c.drop && "text-destructive")} style={{ fontVariant: ["tabular-nums"] }}>
                  {c.change !== null ? pct(c.change) : "–"}
                </Text>
              </View>
            </>
          ) : (
            <Text className="text-muted-foreground">Niet gekoppeld</Text>
          )}
        </Pressable>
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

  const today = view === "today";
  const p = perf.data;
  const socials = data?.socials;
  const tasks = [...open, ...done];
  // Only what holds something is shown; the checklist line stays as the way into the checklist.
  const todaySections = data
    ? [
        ...(socials
          ? [{ key: "socials", title: "Socials vandaag", data: [{ kind: "progress", item: { id: "week", done: socials.done, planned: socials.planned } } as Row, ...socials.posts.map((item): Row => ({ kind: "post", item: { ...item, id: `${item.clientId}:${item.date}` } }))] }]
          : []),
        ...(tasks.length ? [{ key: "tasks", title: "Mijn taken", data: tasks.map((item): Row => ({ kind: "task", item })) }] : []),
        ...(data.edits.length ? [{ key: "edits", title: "Mijn edits", data: data.edits.map((item): Row => ({ kind: "edit", item })) }] : []),
        ...(data.nextMoment ? [{ key: "moment", title: "Eerstvolgend contentmoment", data: [{ kind: "moment", item: data.nextMoment } as Row] }] : []),
      ]
    : [];
  const listed = p?.allowed ? orderClients(p.clients, sort, search) : [];
  const perfSections = p?.allowed
    ? [
        { key: "clients", title: "Klanten", data: listed.map((item): Row => ({ kind: "client", item })), ...(listed.length === 0 ? { empty: search.trim() ? "Geen klant gevonden." : "Er zijn nog geen klanten met het volledige pakket." } : {}) },
        ...(p.videos.length && !search.trim() ? [{ key: "videos", title: "Best bekeken video's", data: p.videos.map((item, i): Row => ({ kind: "video", item: { ...item, rank: i + 1 } })) }] : []),
      ]
    : [];
  const against = OVERVIEW_PERIODS.find((x) => x.value === period)?.against ?? "de periode ervoor";

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScreenList<Row>
        tab
        keyboard
        title={name ? `Hoi ${name}` : "Home"}
        titleAction={
          <View className="flex-row gap-stack">
            <Pressable accessibilityRole="button" accessibilityLabel="Zoeken" onPress={() => router.push("/team-search")} className={headerButton}>
              <SymbolView {...symbolProps("magnifyingglass")} size={20} tintColor={colors.foreground} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Nieuw" onPress={() => router.push("/team-new")} className={headerButton}>
              <SymbolView {...symbolProps("plus")} size={20} tintColor={colors.foreground} />
            </Pressable>
            <BellButton unread={unread} to="/team-notifications" />
          </View>
        }
        refresh={today ? refresh : perf.refresh}
        refreshing={today ? refreshing : perf.refreshing}
        keyExtractor={(r) => `${r.kind}:${r.item.id}`}
        renderItem={render}
        header={
          <View>
            {data ? (
              <View className="px-margin">
                <Text className="text-muted-foreground">{data.dayLabel}</Text>
              </View>
            ) : null}
            <View className="px-margin pt-inset">
              <Segmented
                label="Weergave van Home"
                value={view}
                onChange={setView}
                options={[
                  { value: "today", label: "Vandaag" },
                  { value: "performance", label: "Prestaties" },
                ]}
              />
            </View>
            {today && tiles.length ? (
              <View className="flex-row flex-wrap gap-stack px-margin pt-group">
                {tiles.map((t) => (
                  <Pressable
                    key={t.label}
                    accessibilityRole="button"
                    accessibilityLabel={`${t.label}: ${t.n}`}
                    onPress={t.go}
                    style={{ width: "48%", flexGrow: 1 }}
                    className="min-h-[72px] justify-center rounded-card border-hairline border-border bg-card px-inset py-stack active:bg-secondary"
                  >
                    <Text className={cn("font-display text-[26px] leading-[30px]", t.n === 0 && "text-muted-foreground")} style={{ fontVariant: ["tabular-nums"] }}>
                      {t.n}
                    </Text>
                    <Text variant="caption" className="font-strong" numberOfLines={2}>
                      {t.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {today ? (
              <View className="pt-item">
                <LoadState load={load} retry={retry} label="Je dag laden" rows={5} />
              </View>
            ) : (
              <View className="gap-inset pt-inset">
                <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
                  {OVERVIEW_PERIODS.map((o) => {
                    const on = o.value === period;
                    return (
                      <Pressable
                        key={o.value}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        aria-pressed={on}
                        accessibilityLabel={`Periode ${o.label}`}
                        onPress={() => setPeriod(o.value)}
                        className={cn("min-h-[44px] items-center justify-center rounded-[12px] border-hairline px-inset active:opacity-70", on ? "border-accent bg-accent/30" : "border-border bg-card")}
                      >
                        <Text className="font-strong text-[14px]">{o.label}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                {!p ? (
                  <LoadState load={perf.load.state === "ready" ? { state: "loading" } : perf.load} retry={perf.retry} label="Prestaties laden" rows={4} />
                ) : !p.allowed ? (
                  <View className="px-margin">
                    <Text className="text-muted-foreground">Het overzicht van alle klanten is er voor beheerders. De cijfers van één klant open je via Klanten of de klantchat.</Text>
                  </View>
                ) : (
                  <View className="gap-inset">
                    <View
                      className="px-margin"
                      accessible
                      accessibilityLabel={
                        p.views !== null
                          ? `${fmtCount(p.views)} weergaven van alle klanten samen${p.change != null ? `, ${pct(p.change)} ten opzichte van ${against}` : ""}. ${updatedText(p.updatedAt)}`
                          : "Nog geen cijfers van klanten"
                      }
                    >
                      <Text variant="caption" className="font-strong">
                        Weergaven, alle klanten samen
                      </Text>
                      <Text className="font-display text-[44px] leading-[52px]" style={{ fontVariant: ["tabular-nums"] }}>
                        {p.views !== null ? fmtCount(p.views) : "Niet gekoppeld"}
                      </Text>
                      {p.views === null ? null : p.change != null ? (
                        <View className="flex-row items-center gap-inline">
                          <SymbolView {...symbolProps(p.change < 0 ? "arrow.down.right" : "arrow.up.right", { android: p.change < 0 ? "trending_down" : "trending_up" })} size={16} tintColor={colors.foreground} />
                          <Text className="flex-1 font-strong">
                            {pct(p.change)} t.o.v. {against}
                          </Text>
                        </View>
                      ) : (
                        <Text className="text-muted-foreground">Geen vergelijking met de periode ervoor.</Text>
                      )}
                      <Text variant="caption" className="pt-inline">
                        {[p.rangeLabel, updatedText(p.updatedAt)].filter(Boolean).join(" · ")}
                      </Text>
                    </View>
                    <View className="gap-stack px-margin">
                      <Input accessibilityLabel="Zoek een klant" placeholder="Zoek een klant" placeholderTextColor={colors.mutedForeground} value={search} onChangeText={setSearch} className="bg-card font-body" />
                      <Segmented label="Sorteren" value={sort} options={OVERVIEW_SORTS} onChange={setSort} />
                    </View>
                  </View>
                )}
              </View>
            )}
          </View>
        }
        sections={today ? todaySections : perfSections}
      />
    </KeyboardAvoidingView>
  );
}
