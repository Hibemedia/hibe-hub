import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";

import { ClientLogo } from "@/app/team-clients";
import { ListRow, LoadState, ScreenList, useLoad } from "@/components/ClientScreen";
import { SocialStatusTag, WeekProgress } from "@/components/SocialStatus";
import { Text } from "@/components/ui/Text";
import { getTeamSocials, type GetTeamSocialsOutput } from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Week = GetTeamSocialsOutput;
type Row = { kind: "post"; item: Week["posts"][number] & { id: string } } | { kind: "delivery"; item: Week["deliveries"][number] & { id: string } };

// Still to do: filled in, but not yet planned. An empty day is not open work.
const isOpen = (status: string) => status !== "none" && status !== "scheduled";

export default function TeamSocialsScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  // Any day of the week on screen; left out it is this week.
  const [weekDay, setWeekDay] = useState<string | undefined>(undefined);
  const [picked, setPicked] = useState<string | null>(null);
  const [openOnly, setOpenOnly] = useState(true);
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
                <Text className="flex-1 text-center font-strong">{data.weekLabel}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Volgende week" onPress={() => go(data.nextWeek)} className={arrow}>
                  <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={colors.foreground} />
                </Pressable>
              </View>
              <View accessibilityRole="tablist" accessibilityLabel="Dagen van de week" className="flex-row gap-inline px-margin">
                {data.days.map((d) => {
                  const on = d.date === selected;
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
              { key: "posts", title: "Inplannen", data: posts.map((item): Row => ({ kind: "post", item: { ...item, id: `${item.clientId}:${item.date}` } })), empty: openOnly ? "Niets meer open op deze dag." : "Er staan geen klanten in de checklist." },
              ...(deliveries.length
                ? [{ key: "deliveries", title: "Afleveren deze week", data: deliveries.map((item): Row => ({ kind: "delivery", item: { ...item, id: item.clientId } })) }]
                : []),
            ]
          : []
      }
      renderItem={(row) => {
        if (row.kind === "delivery") {
          const d = row.item;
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
            onPress={() => router.push({ pathname: "/team-social-post", params: { clientId: p.clientId, date: p.date } })}
          />
        );
      }}
    />
  );
}
