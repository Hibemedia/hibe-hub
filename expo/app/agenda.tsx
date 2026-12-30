import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { View } from "react-native";

import { ListRow, LoadState, Notice, ScreenList, type ScreenSection, Tag, useLoad } from "@/components/ClientScreen";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { VideoStill } from "@/components/VideoStill";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { getClientPlanning, type GetClientPlanningOutput, listClientMoments } from "@/lib/api.gen";
import { type Moment, rememberMoments } from "@/lib/moments-store";

type Post = GetClientPlanningOutput["days"][number]["posts"][number];
type Item = { kind: "moment"; key: string; time: string; moment: Moment } | { kind: "post"; key: string; time: string; post: Post };
type Filter = "komend" | "afgerond";
type Day = { key: string; date: string | null; title: string; items: Item[] };

const noYear = (label: string) => label.replace(/ \d{4}$/, "");

/** Moments and posts per day. Days with a date come first in order; without one they keep their place at the end. */
function agendaDays(moments: Moment[], planning: GetClientPlanningOutput | null, newestFirst: boolean): ScreenSection<Item>[] {
  const days = new Map<string, Day>();
  const add = (date: string | null | undefined, label: string, item: Item) => {
    const key = date ?? label;
    const day = days.get(key) ?? { key, date: date ?? null, title: label, items: [] };
    day.items.push(item);
    days.set(key, day);
  };
  for (const m of moments) add(m.date, noYear(m.dateLabel), { kind: "moment", key: `m-${m.id}`, time: m.time ?? "", moment: m });
  for (const d of planning?.state === "ready" ? planning.days : []) {
    for (const p of d.posts) add(d.date, d.label, { kind: "post", key: `p-${p.id}`, time: p.time, post: p });
  }
  const dated = [...days.values()].filter((d) => d.date).sort((a, b) => (a.date! < b.date! ? -1 : 1));
  if (newestFirst) dated.reverse();
  const loose = [...days.values()].filter((d) => !d.date);
  return [...dated, ...loose].map((d) => ({
    key: d.key,
    title: d.title,
    // Within a day: by time, a moment without a time first.
    data: [...d.items].sort((a, b) => a.time.localeCompare(b.time)),
  }));
}

export default function AgendaScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("komend");
  const { load, data, retry, refresh, refreshing } = useLoad(async () => {
    // The moments carry the screen; posts are an extra that may be missing or outside the package.
    const [moments, planning] = await Promise.all([listClientMoments(), getClientPlanning().catch(() => null)]);
    rememberMoments(moments.moments);
    return { moments, planning };
  }, "Je agenda kon niet worden opgehaald.");

  const coming = filter === "komend";
  const moments = (data?.moments.moments ?? []).filter((m) => m.active === coming);
  const sections = data ? agendaDays(moments, coming ? data.planning : null, !coming) : [];
  const locked = data?.planning?.state === "locked";

  return (
    <ScreenList<Item>
      sections={sections}
      keyExtractor={(i) => i.key}
      refresh={refresh}
      refreshing={refreshing}
      renderItem={(i) => {
        if (i.kind === "moment") {
          const m = i.moment;
          return (
            <ListRow
              title={m.title}
              caption={[[m.time, m.typeLabel].filter(Boolean).join(" · "), m.location].filter(Boolean).join("\n")}
              label={`${m.typeLabel}: ${m.title}, ${m.statusLabel}, ${m.dateLabel}`}
              onPress={() => router.push({ pathname: "/moment/[id]", params: { id: m.id } })}
              trailing={<Tag tone={m.status === "bevestigd" ? "accent" : "muted"}>{m.statusLabel}</Tag>}
            />
          );
        }
        const p = i.post;
        const video = p.video;
        return (
          <ListRow
            title={p.text}
            caption={`${p.time} · Post · ${p.networks.join(", ")}`}
            lines={3}
            label={video ? `Video afspelen: ${p.text}` : `Post: ${p.text}`}
            onPress={video ? () => void WebBrowser.openBrowserAsync(video) : undefined}
            leading={<VideoStill uri={p.image} videoUrl={video} />}
          />
        );
      }}
      header={
        <View>
          <LoadState load={load} retry={retry} label="Agenda laden" />
          {data ? (
            <View className="gap-item px-margin pb-item">
              <Text className="text-muted-foreground">
                {locked ? "Je contentmomenten." : "Je contentmomenten en de posts die de komende 60 dagen online komen."}
              </Text>
              <SegmentedControl<Filter>
                options={[
                  { label: "Komend", value: "komend" },
                  { label: "Afgerond", value: "afgerond" },
                ]}
                value={filter}
                onChange={setFilter}
              />
              {coming && data.planning === null ? (
                <Text variant="caption">De ingeplande posts konden niet worden geladen. Trek omlaag om het opnieuw te proberen.</Text>
              ) : null}
              {coming && locked ? <Text variant="caption">Ingeplande posts zie je met het volledige pakket.</Text> : null}
            </View>
          ) : null}
          {data && sections.length === 0 ? (
            coming ? (
              <Notice symbol="calendar" title="Nog niets gepland" text="Er staat nog geen contentmoment of post gepland. Wil je iets laten vastleggen? Vraag hieronder een contentmoment aan." />
            ) : (
              <Notice symbol="calendar" title="Nog niets afgerond" text="Contentmomenten die voorbij zijn, vind je hier terug." />
            )
          ) : null}
        </View>
      }
      footer={data ? <Button onPress={() => router.push("/moment-request")}>Moment aanvragen</Button> : undefined}
    />
  );
}
