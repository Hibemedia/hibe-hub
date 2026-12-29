import * as WebBrowser from "expo-web-browser";
import { View } from "react-native";

import { fmtCount } from "@/components/ClientResults";
import { VideoStill } from "@/components/VideoStill";
import { ListRow, LoadState, LockedNotice, Notice, ScreenList, Tag, useLoad } from "@/components/ClientScreen";
import { Text } from "@/components/ui/Text";
import { getClientMedals, type GetClientMedalsOutput } from "@/lib/api.gen";

type Medal = GetClientMedalsOutput["medals"][number];
type Video = GetClientMedalsOutput["hall"][number];
type Item = { kind: "medal"; id: string; medal: Medal } | { kind: "video"; id: string; rank: number; video: Video };

function MedalRow({ m }: { m: Medal }) {
  return (
    <View className="gap-stack px-margin py-inset" accessibilityLabel={`${m.title}: ${m.value}. ${m.reached}. ${m.next}`}>
      <View className="flex-row items-start gap-item">
        <View className="flex-1">
          <Text className="font-strong">{m.title}</Text>
          <Text variant="caption">{m.description}</Text>
        </View>
        <Tag tone={m.tier ? "accent" : "muted"}>{m.tier ? `${m.tier} · niveau ${m.level}` : "Nog geen niveau"}</Tag>
      </View>
      <Text className="font-display text-[34px] leading-[40px]" style={{ fontVariant: ["tabular-nums"] }}>
        {m.value}
      </Text>
      <View className="h-[8px] overflow-hidden rounded-control bg-muted" accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: m.progress }}>
        <View className="h-[8px] rounded-control bg-primary" style={{ width: `${Math.max(2, m.progress)}%` }} />
      </View>
      <Text variant="caption">{m.achieved ? `${m.reached} op ${m.achieved}` : m.reached}</Text>
      <Text variant="caption">{m.next}</Text>
      {m.almost ? <Text className="font-strong">{m.almost}</Text> : null}
    </View>
  );
}

export default function MedalsScreen() {
  const { load, data, retry, refresh, refreshing } = useLoad(getClientMedals, "Je medailles konden niet worden opgehaald.");
  const videos = (list: Video[], prefix: string): Item[] => list.map((video, i) => ({ kind: "video", id: `${prefix}-${video.id}`, rank: i + 1, video }));
  return (
    <ScreenList<Item>
      sections={
        data?.state === "ready"
          ? [
              { key: "medals", data: data.medals.map((medal): Item => ({ kind: "medal", id: medal.key, medal })) },
              { key: "week", title: "Top 5 deze week", data: videos(data.week, "w"), empty: "Deze week zijn er nog geen video's geplaatst." },
              { key: "hall", title: "Hall of fame", data: videos(data.hall, "h"), empty: "Nog geen video's." },
            ]
          : []
      }
      keyExtractor={(i) => i.id}
      refresh={refresh}
      refreshing={refreshing}
      renderItem={(i) => {
        if (i.kind === "medal") return <MedalRow m={i.medal} />;
        const url = i.video.url;
        return (
          <ListRow
            title={i.video.title}
            caption={i.video.label}
            value={fmtCount(i.video.views)}
            label={`${i.rank}. ${i.video.title}, ${fmtCount(i.video.views)} weergaven`}
            onPress={url ? () => void WebBrowser.openBrowserAsync(url) : undefined}
            leading={<VideoStill uri={i.video.thumb} />}
          />
        );
      }}
      header={
        <View>
          <LoadState load={load} retry={retry} rows={4} label="Medailles laden" />
          {data?.state === "locked" ? <LockedNotice what="Met het volledige pakket vier je hier de mijlpalen van je kanalen." /> : null}
          {data?.state === "empty" ? <Notice symbol="trophy" title="Nog geen medailles" text="Nog geen data om medailles uit te berekenen." /> : null}
        </View>
      }
    />
  );
}
