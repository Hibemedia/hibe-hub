import AsyncStorage from "@react-native-async-storage/async-storage";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { useNotificationPermission } from "@/lib/os/notifications";
import { pushSupported, registerThisPhone } from "@/lib/push";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

const LATER = "hibe.push.later";

export function PushCard(props: { busy: boolean; problem: boolean; onEnable: () => void; onLater: () => void }) {
  const colors = useThemeColors();
  return (
    <Card className="gap-item border-hairline border-border p-inset">
      <View className="flex-row items-start gap-item">
        <View className="h-[40px] w-[40px] items-center justify-center rounded-control bg-accent">
          <SymbolView {...symbolProps("bell")} size={20} tintColor={colors.accentForeground} />
        </View>
        <View className="flex-1 gap-[2px]">
          <Text className="font-strong">Melding bij een nieuwe video</Text>
          <Text className="text-muted-foreground">
            Krijg een bericht op je telefoon zodra HIBE een video voor je klaarzet.
          </Text>
        </View>
      </View>
      {props.problem ? (
        <Text className="text-destructive">Meldingen aanzetten is op dit toestel niet gelukt. Probeer het later opnieuw.</Text>
      ) : null}
      <View className="flex-row gap-item">
        <Button className="min-h-[44px] flex-1" disabled={props.busy} onPress={props.onEnable}>
          {props.busy ? "Bezig…" : "Meldingen aanzetten"}
        </Button>
        <Button variant="ghost" className="min-h-[44px] min-w-[44px]" disabled={props.busy} onPress={props.onLater}>
          Niet nu
        </Button>
      </View>
    </Card>
  );
}

/**
 * Asks for notifications where their use is plain: above the list of videos to review.
 * `place="top"` shows the question until it is answered; `place="bottom"` explains how to turn them back on.
 */
export function PushPrompt({ place }: { place: "top" | "bottom" }) {
  const { state, allowed, ask, openSettings } = useNotificationPermission();
  const [later, setLater] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);

  useEffect(() => {
    void AsyncStorage.getItem(LATER).then((value) => setLater(value === "1"));
  }, []);

  // Already allowed: keep this phone on the list without asking anything.
  useEffect(() => {
    if (place !== "top" || !pushSupported || !allowed) return;
    registerThisPhone().catch((error) => console.warn("push:", error));
  }, [place, allowed]);

  if (!pushSupported) return null;

  if (place === "bottom") {
    if (state !== "denied") return null;
    return (
      <View className="gap-stack">
        <Text variant="caption">
          Meldingen staan uit. Zet ze aan in Instellingen om een bericht te krijgen bij een nieuwe video.
        </Text>
        <Button variant="tinted" onPress={() => void openSettings()}>
          Instellingen openen
        </Button>
      </View>
    );
  }

  if (state !== "undetermined" || later) return null;
  return (
    <PushCard
      busy={busy}
      problem={problem}
      onLater={() => {
        setLater(true);
        void AsyncStorage.setItem(LATER, "1");
      }}
      onEnable={async () => {
        setBusy(true);
        setProblem(false);
        try {
          // A no hides the card by itself: the permission is then "denied" and the footer explains the way back.
          if (await ask()) setProblem(!(await registerThisPhone()));
        } catch {
          setProblem(true);
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}
