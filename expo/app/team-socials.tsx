import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";

import { ClientLogo } from "@/app/team-clients";
import { ListRow, LoadState, ScreenList, useLoad } from "@/components/ClientScreen";
import { Segmented } from "@/components/Segmented";
import { SocialStatusTag, WeekProgress } from "@/components/SocialStatus";
import { Text } from "@/components/ui/Text";
import { getTeamSocials, type GetTeamSocialsOutput } from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { useSocialTone } from "@/lib/social-status";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Week = GetTeamSocialsOutput;
type Post = Week["posts"][number];
// One client with its seven days: a line of the website's week table.
type ClientWeek = { id: string; client: string; logo: string | null; done: number; planned: number; days: Post[] };
type Row =
  | { kind: "client"; item: ClientWeek }
  | { kind: "post"; item: Week["posts"][number] & { id: string } } | { kind: "delivery"; item: Week["deliveries"][number] & { id: string } };

// Still to do: filled in, but not yet planned. An empty day is not open work.
const isOpen = (status: string) => status !== "none" && status !== "scheduled";

/** The posts per client, in the checklist's own order, with the progress the website shows behind each line. */
function clientWeeks(posts: Post[]): ClientWeek[] {
  const out = new Map<string, ClientWeek>();
  for (const p of posts) {
    const row = out.get(p.clientId) ?? { id: p.clientId, client: p.client, logo: p.logo, done: 0, planned: 0, days: [] };
    row.days.push(p);
    if (p.status === "scheduled") row.done += 1;
    if (p.status !== "none") row.planned += 1;
    out.set(p.clientId, row);
  }
  return [...out.values()];
}

/** The Monday of the week a day (yyyy-mm-dd) falls in. */
function mondayOf(day: string) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

const cellBase = "min-h-[44px] flex-1 items-center justify-center rounded-[8px] border-hairline";

export default function TeamSocialsScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  // Any day of the week on screen; left out it is this week.
  const [weekDay, setWeekDay] = useState<string | undefined>(undefined);
  const [picked, setPicked] = useState<string | null>(null);
  const [openOnly, setOpenOnly] = useState(true);
  // The whole week per client, like the website's table, or one day as a list.
  const [view, setView] = useState<"week" | "day">("week");
  const statusTone = useSocialTone();
  // As in the website's table: an empty cell is white, an empty weekend cell grey; a status keeps its own colour.
  const tone = (status: string, weekend = false) =>
    status === "none" ? { background: weekend ? colors.muted : colors.card, text: colors.mutedForeground } : statusTone(status);
  const { load, data, retry, refresh, refreshing } = useLoad(() => getTeamSocials(weekDay ? { day: weekDay } : {}), "De checklist kon niet worden opgehaald.");
  useEffect(() => {
    if (weekDay !== undefined) retry();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekDay]);

  // Today when it is in this week, otherwise the Monday.
  const inWeek = (day: string | null) => !!day && !!data?.days.some((d) => d.date === day);
  const selected = inWeek(picked) ? picked! : inWeek(data?.today ?? null) ? data!.today : (data?.days[0]?.date ?? "");
  const go = (day: string) => {
    tick();
    setPicked(null);
    setWeekDay(day);
  };

  const posts = (data?.posts ?? []).filter((p) => p.date === selected && (!openOnly || isOpen(p.status)));
  const deliveries = (data?.deliveries ?? []).filter((d) => !openOnly || d.done < d.target);
  const symbols = new Map((data?.statuses ?? []).map((s) => [s.key, s.symbol]));
  // Like the website: with "Alleen open" a client drops out once everything that is filled in is planned.
  const clients = clientWeeks(data?.posts ?? []).filter((c) => !openOnly || !(c.planned > 0 && c.done >= c.planned));
  const openPost = (p: Post) => router.push({ pathname: "/team-social-post", params: { clientId: p.clientId, date: p.date } });
  // Which week is on screen, in words: only said for the weeks around today.
  const weekName = !data ? null : inWeek(data.today) ? "Deze week" : data.nextWeek === mondayOf(data.today) ? "Vorige week" : data.previousWeek === mondayOf(data.today) ? "Volgende week" : null;
  const arrow = "h-[44px] w-[44px] items-center justify-center rounded-control active:bg-secondary";

  return (
    <ScreenList<Row>
      title="Socials-checklist"
      refresh={refresh}
      refreshing={refreshing}
      keyExtractor={(r) => `${r.kind}:${r.item.id}`}
      header={
        <View className="gap-inset pt-item">
          <LoadState load={load} retry={retry} label="Checklist laden" rows={6} />
          {data ? (
            <>
              <View className="flex-row items-center px-stack">
                <Pressable accessibilityRole="button" accessibilityLabel="Vorige week" onPress={() => go(data.previousWeek)} className={arrow}>
                  <SymbolView {...symbolProps("chevron.left")} size={18} tintColor={colors.foreground} />
                </Pressable>
                <View className="flex-1 items-center">
                  {weekName ? <Text variant="caption">{weekName}</Text> : null}
                  <Text className="text-center font-strong">{data.weekLabel}</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="Volgende week" onPress={() => go(data.nextWeek)} className={arrow}>
                  <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={colors.foreground} />
                </Pressable>
              </View>
              <View className="px-margin">
                <Segmented label="Weergave" value={view} options={[{ value: "week", label: "Week" }, { value: "day", label: "Dag" }]} onChange={setView} />
              </View>
              <View accessibilityRole="tablist" accessibilityLabel="Dagen van de week" className="flex-row gap-inline px-margin">
                {data.days.map((d) => {
                  // In the week view the strip is the heading of the columns: only today stands out.
                  const on = view === "day" ? d.date === selected : d.date === data.today;
                  const today = d.date === data.today;
                  return (
                    <Pressable
                      key={d.date}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: on }}
                      aria-selected={on}
                      accessibilityLabel={`${d.weekday} ${d.day}${today ? ", vandaag" : ""}${d.open ? `, ${d.open} open` : ""}`}
                      onPress={() => {
                        tick();
                        setPicked(d.date);
                        setView("day");
                      }}
                      className={cn("min-h-[64px] flex-1 items-center justify-center gap-[2px] rounded-[12px] border-hairline active:opacity-70", on ? "border-accent bg-accent" : "border-border bg-card")}
                    >
                      <Text className={cn("text-[12px] leading-[16px]", on ? "text-accent-foreground" : "text-muted-foreground", today && "font-strong")}>{d.weekday}</Text>
                      <Text className={cn("font-strong text-[17px] leading-[22px]", on && "text-accent-foreground")} style={{ fontVariant: ["tabular-nums"] }}>
                        {d.day}
                      </Text>
                      {/* A dot where something is still open; the space stays so the days do not jump. */}
                      <View className={cn("h-[6px] w-[6px] rounded-full", d.open ? (on ? "bg-accent-foreground" : "bg-foreground") : "bg-transparent")} />
                    </Pressable>
                  );
                })}
              </View>
              <View className="px-margin">
                <WeekProgress done={data.done} planned={data.planned} />
              </View>
              <View className="flex-row px-margin">
                <Pressable
                  accessibilityRole="switch"
                  accessibilityState={{ checked: openOnly }}
                  aria-checked={openOnly}
                  accessibilityLabel="Alleen open"
                  onPress={() => setOpenOnly((v) => !v)}
                  className={cn("min-h-[44px] flex-row items-center gap-stack rounded-[12px] border-hairline px-inset active:opacity-70", openOnly ? "border-accent bg-accent/30" : "border-border bg-card")}
                >
                  {openOnly ? <SymbolView {...symbolProps("checkmark")} size={14} tintColor={colors.foreground} /> : null}
                  <Text className="font-strong text-[14px]">Alleen open</Text>
                </Pressable>
              </View>
            </>
          ) : null}
        </View>
      }
      sections={
        data
          ? [
              view === "week"
                ? { key: "clients", title: "Inplannen", data: clients.map((item): Row => ({ kind: "client", item })), empty: openOnly ? "Niets meer open deze week." : "Er staan geen klanten in de checklist." }
                : { key: "posts", title: "Inplannen", data: posts.map((item): Row => ({ kind: "post", item: { ...item, id: `${item.clientId}:${item.date}` } })), empty: openOnly ? "Niets meer open op deze dag." : "Er staan geen klanten in de checklist." },
              ...(deliveries.length
                ? [{ key: "deliveries", title: "Afleveren deze week", data: deliveries.map((item): Row => ({ kind: "delivery", item: { ...item, id: item.clientId } })) }]
                : []),
            ]
          : []
      }
      renderItem={(row) => {
        if (row.kind === "client") {
          const c = row.item;
          return (
            <View className="gap-stack py-stack">
              <View className="flex-row items-center gap-stack px-margin">
                <ClientLogo logo={c.logo} name={c.client} size={28} />
                <Text className="flex-1 font-strong" numberOfLines={1}>
                  {c.client}
                </Text>
                <Text variant="caption" style={{ fontVariant: ["tabular-nums"] }} accessibilityLabel={`${c.done} van ${c.planned} ingepland`}>
                  {c.planned ? `${c.done}/${c.planned}` : "–"}
                </Text>
              </View>
              <View className="flex-row gap-inline px-margin">
                {c.days.map((p, n) => {
                  const t = tone(p.status, n >= 5);
                  const day = data?.days.find((d) => d.date === p.date);
                  return (
                    <Pressable
                      key={p.date}
                      accessibilityRole="button"
                      accessibilityLabel={`${c.client} ${day ? `${day.weekday} ${day.day}` : p.date}: ${p.statusLabel}${p.title ? `, ${p.title}` : ""}`}
                      onPress={() => {
                        tick();
                        openPost(p);
                      }}
                      className={cn(cellBase, "active:opacity-70", p.date === data?.today ? "border-foreground" : "border-border")}
                      style={{ backgroundColor: t.background }}
                    >
                      {/* Today's ring is drawn inside the cell, so the column keeps the width of the others. */}
                      {p.date === data?.today ? <View pointerEvents="none" className="absolute bottom-0 left-0 right-0 top-0 rounded-[7px] border-[2px] border-foreground" /> : null}
                      <Text className="font-strong text-[15px] leading-[20px]" style={{ color: t.text }}>
                        {symbols.get(p.status) ?? ""}
                      </Text>
                      {/* A linked video or a filled-in title shows as a small dot, as in the website's table. */}
                      {p.linked || p.title ? <View className="absolute bottom-[4px] h-[4px] w-[4px] rounded-full" style={{ backgroundColor: t.text }} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        }
        if (row.kind === "delivery") {
          const d = row.item;
          if (view === "week") {
            const slots = Math.max(d.target, d.items.length);
            return (
              <View className="gap-stack py-stack" accessible accessibilityLabel={`${d.client}, ${d.done} van ${d.target} afgeleverd`}>
                <View className="flex-row items-center gap-stack px-margin">
                  <ClientLogo logo={d.logo} name={d.client} size={28} />
                  <Text className="flex-1 font-strong" numberOfLines={1}>
                    {d.client}
                  </Text>
                  <Text variant="caption" style={{ fontVariant: ["tabular-nums"] }}>
                    {d.done}/{d.target}
                  </Text>
                </View>
                <View className="flex-row gap-inline px-margin">
                  {Array.from({ length: slots }, (_, n) => {
                    const it = d.items[n];
                    const t = tone(it?.status ?? "none");
                    return (
                      <View key={it?.id ?? `empty-${n}`} className={cn(cellBase, "border-border px-stack")} style={{ backgroundColor: t.background }}>
                        <Text className="font-strong text-[15px] leading-[20px]" style={{ color: t.text }}>
                          {it ? (symbols.get(it.status) ?? "") : ""}
                        </Text>
                        {it ? (
                          <Text className="text-[11px] leading-[14px]" style={{ color: t.text }} numberOfLines={1}>
                            {it.title}
                          </Text>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          }
          return (
            <ListRow
              title={d.client}
              caption={d.items.length ? d.items.map((i) => `${i.title} (${i.statusLabel})`).join(" · ") : "Nog niets afgeleverd"}
              label={`${d.client}, ${d.done} van ${d.target} afgeleverd`}
              leading={<ClientLogo logo={d.logo} name={d.client} size={36} />}
              value={`${d.done} van ${d.target}`}
            />
          );
        }
        const p = row.item;
        return (
          <ListRow
            title={p.client}
            caption={p.title ?? (p.status === "none" ? "Nog niets ingevuld" : undefined)}
            label={`${p.client}${p.title ? `, ${p.title}` : ""}, ${p.statusLabel}`}
            leading={<ClientLogo logo={p.logo} name={p.client} size={36} />}
            trailing={<SocialStatusTag status={p.status} label={p.statusLabel} />}
            onPress={() => openPost(p)}
          />
        );
      }}
    />
  );
}
