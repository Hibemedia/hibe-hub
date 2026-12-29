import { Image } from "expo-image";
import { View } from "react-native";

import { LoadState, LockedNotice, Notice, ScreenList, useLoad } from "@/components/ClientScreen";
import { Text } from "@/components/ui/Text";
import { getClientWrapped, type GetClientWrappedOutput } from "@/lib/api.gen";
import { cn } from "@/lib/utils";

type Slide = GetClientWrappedOutput["slides"][number];

function SlideCard({ s }: { s: Slide }) {
  const lime = s.tone === "lime";
  // Lime slides keep dark ink; the others take the ink as their ground, so both read in light and dark.
  const ink = lime ? "text-accent-foreground" : "text-background";
  return (
    <View className={cn("mx-margin mb-item min-h-[280px] justify-end gap-item rounded-card p-margin", lime ? "bg-accent" : "bg-foreground")}>
      <Text className={cn("font-strong text-[13px] uppercase opacity-70", ink)}>{s.label}</Text>
      {s.thumb ? <Image source={{ uri: s.thumb }} contentFit="cover" style={{ width: 96, height: 170, borderRadius: 12 }} accessibilityIgnoresInvertColors /> : null}
      {s.title ? (
        <Text className={cn("font-strong text-[17px] leading-[22px]", ink)} numberOfLines={3}>
          {s.title}
        </Text>
      ) : null}
      {s.big ? (
        <Text className={cn("font-display text-[44px] leading-[52px]", ink)} style={{ fontVariant: ["tabular-nums"] }} adjustsFontSizeToFit numberOfLines={1}>
          {s.big}
        </Text>
      ) : null}
      {s.sub ? <Text className={cn("opacity-80", ink)}>{s.sub}</Text> : null}
      {s.rows.map((r) => (
        <View key={r.label} className="flex-row items-center gap-item">
          <Text className={cn("flex-1 opacity-80", ink)} numberOfLines={2}>
            {r.label}
          </Text>
          <Text className={cn("font-strong", ink)} style={{ fontVariant: ["tabular-nums"] }}>
            {r.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

export default function WrappedScreen() {
  const { load, data, retry, refresh, refreshing } = useLoad(getClientWrapped, "Je Wrapped kon niet worden opgehaald.");
  return (
    <ScreenList<Slide>
      separator={false}
      sections={data?.state === "ready" ? [{ key: "slides", data: data.slides }] : []}
      keyExtractor={(s) => s.key}
      renderItem={(s) => <SlideCard s={s} />}
      refresh={refresh}
      refreshing={refreshing}
      header={
        <View>
          <LoadState load={load} retry={retry} rows={2} label="Wrapped laden" />
          {data?.state === "locked" ? <LockedNotice what="Met het volledige pakket krijg je elk jaar in december je jaar in video." /> : null}
          {data?.state === "closed" ? (
            <Notice symbol="gift" title="Wrapped komt in december" text="Elk jaar in december staat hier je jaar in video. Het blijft tot en met januari staan." />
          ) : null}
          {data?.state === "empty" ? (
            <Notice symbol="gift" title="Nog geen Wrapped" text="Er zijn dit jaar nog geen geplaatste video's om een jaaroverzicht van te maken." />
          ) : null}
        </View>
      }
    />
  );
}
