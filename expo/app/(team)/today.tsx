import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Linking, Pressable, View } from "react-native";

import { ListRow, LoadState, ScreenList, Tag, useLoad } from "@/components/ClientScreen";
import { Segmented } from "@/components/Segmented";
import { SocialStatusTag, WeekProgress } from "@/components/SocialStatus";
import { useCover } from "@/components/VideoStill";
import { ClientLogo } from "@/app/team-clients";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getTeamDay, getTeamPerformance, listTeamNotifications, setTeamTaskDone, type GetTeamDayOutput, type GetTeamPerformanceOutput } from "@/lib/api.gen";
import { fmtCount, fmtDay } from "@/lib/format";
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
type Perf = GetTeamPerformanceOutput;
type Period = "7d" | "30d" | "90d";
type Row =
  | { kind: "progress"; item: { id: string; done: number; planned: number } }
  | { kind: "post"; item: Social["posts"][number] & { id: string } }
  | { kind: "task"; item: Day["tasks"][number] }
  | { kind: "edit"; item: Day["edits"][number] }
  | { kind: "moment"; item: Moment }
  | { kind: "video"; item: Perf["videos"][number] & { rank: number } }
  | { kind: "mover"; item: Perf["rising"][number] & { id: string } };

const PERIODS: { value: Period; label: string; days: string }[] = [
  { value: "7d", label: "7 dagen", days: "7 dagen" },
  { value: "30d", label: "30 dagen", days: "30 dagen" },
  { value: "90d", label: "90 dagen", days: "90 dagen" },
];
/** "+12,3%" or "-4%": one decimal below ten percent, whole numbers above. */
const pct = (n: number) => `${n > 0 ? "+" : ""}${(Math.abs(n) < 10 ? Math.round(n * 10) / 10 : Math.round(n)).toString().replace(".", ",")}%`;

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
  const [period, setPeriod] = useState<Period>("30d");
  const perf = useLoad(() => (view === "performance" ? getTeamPerformance({ period }) : Promise.resolve(null)), "De prestaties konden niet worden opgehaald.");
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
    if (row.kind === "mover") {
      const m = row.item;
      return (
        <ListRow
          title={m.client}
          caption={`${fmtCount(m.views)} weergaven`}
          label={`${m.client}, ${pct(m.change)}, ${fmtCount(m.views)} weergaven`}
          lines={1}
          leading={<ClientLogo logo={m.logo} name={m.client} size={36} />}
          value={pct(m.change)}
          onPress={() => router.push({ pathname: "/team-client/[id]", params: { id: m.clientId } })}
        />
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
  const perfSections =
    p?.allowed
      ? [
          ...(p.videos.length ? [{ key: "videos", title: "Best bekeken video's", data: p.videos.map((item, i): Row => ({ kind: "video", item: { ...item, rank: i + 1 } })) }] : []),
          ...(p.rising.length ? [{ key: "rising", title: "Stijgers", data: p.rising.map((item): Row => ({ kind: "mover", item: { ...item, id: `up:${item.clientId}` } })) }] : []),
          ...(p.falling.length ? [{ key: "falling", title: "Dalers", data: p.falling.map((item): Row => ({ kind: "mover", item: { ...item, id: `down:${item.clientId}` } })) }] : []),
        ]
      : [];
  const days = PERIODS.find((x) => x.value === period)!.days;

  return (
      <ScreenList<Row>
        tab
        title={name ? `Hoi ${name}` : "Home"}
        titleAction={
          <View className="flex-row gap-stack">
            <Pressable accessibilityRole="button" accessibilityLabel="Zoeken" onPress={() => router.push("/team-search")} className={headerButton}>
              <SymbolView {...symbolProps("magnifyingglass")} size={20} tintColor={colors.foreground} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Nieuw" onPress={() => router.push("/team-new")} className={headerButton}>
              <SymbolView {...symbolProps("plus")} size={20} tintColor={colors.foreground} />
            </Pressable>
            <Pressable
            accessibilityRole="button"
            accessibilityLabel={unread > 0 ? `Meldingen, ${unread} nieuw` : "Meldingen"}
            onPress={() => router.push("/team-notifications")}
            className={headerButton}
          >
            <SymbolView {...symbolProps("bell")} size={20} tintColor={colors.foreground} />
            {unread > 0 ? (
              <View className="absolute -right-[6px] -top-[6px] min-w-[20px] items-center rounded-full bg-accent px-[5px] py-[1px]">
                <Text className="font-strong text-[12px] leading-[16px] text-accent-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {unread > 99 ? "99+" : unread}
                </Text>
              </View>
            ) : null}
          </Pressable>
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
                <View className="flex-row gap-stack px-margin">
                  {PERIODS.map((o) => {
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
                </View>
                {!p ? (
                  <LoadState load={perf.load.state === "ready" ? { state: "loading" } : perf.load} retry={perf.retry} label="Prestaties laden" rows={4} />
                ) : !p.allowed ? (
                  <View className="px-margin">
                    <Text className="text-muted-foreground">De prestatiecijfers zijn beschikbaar voor beheerders.</Text>
                  </View>
                ) : (
                  <View className="px-margin" accessible accessibilityLabel={`${fmtCount(p.views)} weergaven van alle klanten samen${p.change != null ? `, ${pct(p.change)} ten opzichte van de vorige ${days}` : ""}`}>
                    <Text variant="caption" className="font-strong">
                      Weergaven, alle klanten samen
                    </Text>
                    <Text className="font-display text-[44px] leading-[52px]" style={{ fontVariant: ["tabular-nums"] }}>
                      {fmtCount(p.views)}
                    </Text>
                    {p.change != null ? (
                      <View className="flex-row items-center gap-inline">
                        <SymbolView {...symbolProps(p.change < 0 ? "arrow.down.right" : "arrow.up.right", { android: p.change < 0 ? "trending_down" : "trending_up" })} size={16} tintColor={colors.foreground} />
                        <Text className="flex-1 font-strong">
                          {pct(p.change)} t.o.v. de vorige {days}
                        </Text>
                      </View>
                    ) : (
                      <Text className="text-muted-foreground">Geen vergelijking met de vorige periode.</Text>
                    )}
                    {p.from && p.to ? (
                      <Text variant="caption" className="pt-inline">
                        {fmtDay(p.from)} t/m {fmtDay(p.to)}
                      </Text>
                    ) : null}
                    {perfSections.length === 0 ? <Text className="pt-inset text-muted-foreground">Geen cijfers in deze periode.</Text> : null}
                  </View>
                )}
              </View>
            )}
          </View>
        }
        sections={today ? todaySections : perfSections}
      />
  );
}
