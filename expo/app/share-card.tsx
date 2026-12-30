import { Canvas, Image as SkiaImage, type SkImage } from "@shopify/react-native-skia";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getClientResults, getTeamClientResults, sendTeamChatMessage } from "@/lib/api.gen";
import { uploadCard } from "@/lib/team-results-store";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useMe } from "@/lib/me";
import { cardPng, drawResultsCard } from "@/lib/share-card";
import { resultsCard, SHARE_PERIODS, type SharePeriod, sharePeriod } from "@/lib/share-card-data";
import { shareImage, shareMessage } from "@/lib/share-image";
import { cn } from "@/lib/utils";

type Load =
  | { state: "loading" }
  | { state: "ready"; image: SkImage; summary: string; period: string }
  | { state: "empty" }
  | { state: "failed" };

/** The card before it is shared: pick the period, see exactly the image that goes out, then share it. */
export default function ShareCardScreen() {
  // With `clientId` this is HIBE making the card of one client; `send` puts sending it into the chat first.
  const params = useLocalSearchParams<{ period?: string; clientId?: string; name?: string; send?: string }>();
  const clientId = params.clientId;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const me = useMe();
  const who = me.load.state === "ready" ? me.load.me : null;
  const meSettled = !!clientId || me.load.state !== "loading";
  const [period, setPeriod] = useState<SharePeriod>(() => sharePeriod(params.period) ?? "month");
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const [sharing, setSharing] = useState(false);
  const asked = useRef(0);
  const made = useRef(new Map<SharePeriod, Load>());

  const make = useCallback(
    async (p: SharePeriod) => {
      const turn = ++asked.current;
      const kept = made.current.get(p);
      if (kept) return setLoad(kept);
      setLoad({ state: "loading" });
      let next: Load;
      try {
        const team = clientId ? await getTeamClientResults({ clientId, period: p }) : null;
        const results = team ? team.results : await getClientResults({ period: p });
        if (results.state !== "ready") next = { state: "empty" };
        else {
          const card = resultsCard(results, team ? { clientName: team.client.name, clientLogo: team.client.logo } : who);
          const image = await drawResultsCard(card);
          const parts = [
            card.clientName,
            card.period,
            card.views ? `${card.views} weergaven` : null,
            card.best ? `Best bekeken: ${card.best.views} weergaven op ${card.best.channel}` : null,
            ...card.stats.map((s) => `${s.value} ${s.label}`),
          ];
          next = { state: "ready", image, summary: parts.filter(Boolean).join(", "), period: card.period };
        }
        made.current.set(p, next);
      } catch {
        next = { state: "failed" };
      }
      // A slower card for an earlier choice never replaces the one on screen.
      if (turn === asked.current) setLoad(next);
    },
    [who, clientId],
  );

  useEffect(() => {
    // The card carries the client's name and logo: wait until they are known.
    if (meSettled) void make(period);
  }, [make, meSettled, period]);

  const share = async () => {
    if (load.state !== "ready" || sharing) return;
    tick();
    setSharing(true);
    try {
      const message = shareMessage(await shareImage(cardPng(load.image), "hibe-kaart.png"));
      if (message) toast.show({ message });
    } catch {
      toast.show({ message: "De kaart kon niet worden gedeeld. Probeer het opnieuw.", symbol: "exclamationmark.triangle" });
    } finally {
      setSharing(false);
    }
  };

  const sendInChat = async () => {
    if (load.state !== "ready" || sharing || !clientId) return;
    tick();
    setSharing(true);
    try {
      const attachment = await uploadCard(cardPng(load.image), clientId);
      await sendTeamChatMessage({ clientId, text: `Je resultaten over ${load.period}`, attachment });
      toast.show({ message: `Kaart verstuurd in de chat${params.name ? ` met ${params.name}` : ""}`, symbol: "checkmark" });
      router.back();
    } catch {
      toast.show({ message: "De kaart kon niet worden verstuurd. Probeer het opnieuw.", symbol: "exclamationmark.triangle" });
    } finally {
      setSharing(false);
    }
  };
  const chatFirst = !!clientId && params.send === "chat";

  // The whole card always fits between the periods and the button, at its own 9:16.
  const height = box ? Math.min(box.height, (box.width * 16) / 9) : 0;
  const width = (height * 9) / 16;

  return (
    <View className="flex-1 bg-background">
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 8, gap: 8 }}
          accessibilityRole="tablist"
          accessibilityLabel="Periode"
        >
          {SHARE_PERIODS.map((p) => {
            const selected = p.value === period;
            return (
              <Pressable
                key={p.value}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                aria-selected={selected}
                onPress={() => {
                  if (selected) return;
                  tick();
                  setPeriod(p.value);
                }}
                className={cn(
                  "min-h-[44px] items-center justify-center rounded-control px-inset active:opacity-70",
                  selected ? "bg-accent" : "bg-muted",
                )}
              >
                <Text className={cn("font-strong", selected ? "text-accent-foreground" : "text-foreground")}>{p.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View
        className="flex-1 items-center justify-center px-margin py-stack"
        onLayout={(e) => setBox({ width: e.nativeEvent.layout.width - 40, height: e.nativeEvent.layout.height - 16 })}
      >
        {height > 0 ? (
          <View style={{ width, height }} className="overflow-hidden rounded-control border-hairline border-border bg-muted">
            {load.state === "ready" ? (
              <View accessible accessibilityRole="image" accessibilityLabel={`Voorbeeld van ${clientId ? "de" : "je"} kaart: ${load.summary}`}>
                <Canvas style={{ width, height }}>
                  <SkiaImage image={load.image} x={0} y={0} width={width} height={height} fit="contain" />
                </Canvas>
              </View>
            ) : null}
            {load.state === "loading" ? <View className="flex-1" accessibilityLabel="Kaart wordt gemaakt" /> : null}
            {load.state === "empty" || load.state === "failed" ? (
              <View className="flex-1 items-center justify-center gap-item p-inset">
                <Text className="text-center">
                  {load.state === "empty"
                    ? "Over deze periode zijn er geen cijfers. Kies een andere periode."
                    : "De kaart kon niet worden gemaakt."}
                </Text>
                {load.state === "failed" ? (
                  <Button variant="tinted" onPress={() => void make(period)}>
                    Opnieuw proberen
                  </Button>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      <View style={{ ...readable, paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 16 }}>
        <View className="gap-stack">
          <Button
            className="min-h-[52px]"
            disabled={load.state !== "ready" || sharing}
            accessibilityState={{ disabled: load.state !== "ready" || sharing, busy: sharing }}
            style={{ opacity: load.state === "ready" ? 1 : 0.4 }}
            onPress={() => void (chatFirst ? sendInChat() : share())}
          >
            {chatFirst ? (sharing ? "Versturen…" : "Stuur in chat") : sharing ? "Kaart delen…" : "Deel deze kaart"}
          </Button>
          {clientId ? (
            <Button
              variant="tinted"
              className="min-h-[52px]"
              disabled={load.state !== "ready" || sharing}
              accessibilityState={{ disabled: load.state !== "ready" || sharing }}
              style={{ opacity: load.state === "ready" ? 1 : 0.4 }}
              onPress={() => void (chatFirst ? share() : sendInChat())}
            >
              {chatFirst ? "Deel deze kaart" : "Stuur in chat"}
            </Button>
          ) : null}
        </View>
      </View>
    </View>
  );
}
