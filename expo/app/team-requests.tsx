import { useState } from "react";
import { Linking, Pressable, View } from "react-native";

import { LoadState, ScreenList, Tag, useLoad } from "@/components/ClientScreen";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { listTeamRequests, type ListTeamRequestsOutput } from "@/lib/api.gen";
import { fmtDay } from "@/lib/format";

type Request = ListTeamRequestsOutput["requests"][number];
type View_ = "aanvraag" | "alles";
const VIEWS: { value: View_; label: string }[] = [
  { value: "aanvraag", label: "Klantaanvragen" },
  { value: "alles", label: "Alles" },
];

export default function TeamRequestsScreen() {
  const toast = useToast();
  const { load, data, setData, retry, refresh, refreshing } = useLoad(() => listTeamRequests({}), "De aanvragen konden niet worden opgehaald.");
  const [view, setView] = useState<View_>("aanvraag");
  const [open, setOpen] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const rows = (data?.requests ?? []).filter((r) => view === "alles" || r.kind === "aanvraag");

  const loadMore = async () => {
    if (!data?.next || more) return;
    setMore(true);
    try {
      const page = await listTeamRequests({ before: data.next });
      const known = new Set(data.requests.map((r) => r.id));
      setData({ requests: [...data.requests, ...page.requests.filter((r) => !known.has(r.id))], next: page.next });
    } catch {
      toast.show({ message: "Meer laden is niet gelukt. Probeer het opnieuw.", symbol: "exclamationmark.triangle" });
    } finally {
      setMore(false);
    }
  };

  return (
    <ScreenList<Request>
      title="Aanvragen"
      refresh={refresh}
      refreshing={refreshing}
      sections={data ? [{ key: "requests", data: rows }] : []}
      keyExtractor={(r) => r.id}
      header={
        <View className="gap-item pt-item">
          <View className="px-margin">
            <SegmentedControl options={VIEWS} value={view} onChange={setView} />
          </View>
          <LoadState load={load} retry={retry} label="Aanvragen laden" rows={4} />
          {data && rows.length === 0 ? (
            <View className="px-margin">
              <Text className="text-muted-foreground">Geen aanvragen in deze weergave.</Text>
            </View>
          ) : null}
        </View>
      }
      footer={
        data?.next ? (
          <Button variant="tinted" disabled={more} onPress={() => void loadMore()}>
            {more ? "Bezig…" : "Meer laden"}
          </Button>
        ) : undefined
      }
      renderItem={(r) => {
        const expanded = open === r.id;
        return (
          <View className="gap-stack px-margin py-item">
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              aria-expanded={expanded}
              accessibilityLabel={`Aanvraag van ${r.name}${r.company ? `, ${r.company}` : ""}`}
              onPress={() => setOpen(expanded ? null : r.id)}
              className="min-h-[44px] gap-inline active:opacity-70"
            >
              <View className="flex-row items-start gap-item">
                <Text className="flex-1 font-strong" numberOfLines={2}>
                  {[r.name, r.company].filter(Boolean).join(" · ")}
                </Text>
                <Text variant="caption">{fmtDay(r.at)}</Text>
              </View>
              {r.kind !== "aanvraag" ? <Tag>{r.kindLabel}</Tag> : null}
              {r.summary ? <Text className="font-strong">{r.summary}</Text> : null}
              <Text className="text-muted-foreground" numberOfLines={expanded ? undefined : 3}>
                {r.message}
              </Text>
            </Pressable>
            {expanded ? (
              <View className="flex-row gap-stack">
                <Button variant="tinted" className="flex-1" onPress={() => void Linking.openURL(`mailto:${r.email}`)}>
                  Mailen
                </Button>
                {r.phone ? (
                  <Button variant="tinted" className="flex-1" onPress={() => void Linking.openURL(`tel:${r.phone!.replace(/[^\d+]/g, "")}`)}>
                    Bellen
                  </Button>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      }}
    />
  );
}
