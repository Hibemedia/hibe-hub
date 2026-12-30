import { useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadState, Notice, useLoad } from "@/components/ClientScreen";
import { ShareCardButton } from "@/components/ShareCardButton";
import { Burst } from "@/components/ui/Burst";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { VideoStill } from "@/components/VideoStill";
import { listClientMilestones } from "@/lib/api.gen";
import { fmtDay } from "@/lib/format";
import { readable } from "@/lib/layout";
import { useMe } from "@/lib/me";
import { hasSeenMilestone, markMilestoneSeen } from "@/lib/milestones-seen";
import { useThemeColors } from "@/lib/theme";

/** The short celebration behind a milestone push: what was reached, on which video, and one tap to share it. */
export default function MilestoneScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const colors = useThemeColors();
  const me = useMe();
  const who = me.load.state === "ready" ? me.load.me : null;
  const { load, data, retry } = useLoad(
    listClientMilestones,
    "Je mijlpaal kon niet worden opgehaald.",
  );
  const milestone = data?.milestones.find((m) => m.id === id) ?? null;
  const [burst, setBurst] = useState(0);

  // Confetti the first time this phone shows the milestone; afterwards the screen is simply there.
  useEffect(() => {
    if (!milestone) return;
    let live = true;
    void hasSeenMilestone(milestone.id).then((seen) => {
      if (!live || seen) return;
      setBurst(1);
      void markMilestoneSeen(milestone.id);
    });
    return () => {
      live = false;
    };
  }, [milestone]);

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          ...readable,
          paddingHorizontal: 20,
          paddingTop: 24,
          paddingBottom: insets.bottom + 32,
        }}
      >
        {!data ? (
          <View className="-mx-margin">
            <LoadState
              load={load}
              retry={retry}
              rows={3}
              label="Mijlpaal laden"
            />
          </View>
        ) : !milestone ? (
          <View className="-mx-margin">
            <Notice
              symbol="trophy"
              title="Deze mijlpaal is niet meer te vinden"
              text="Je nieuwste mijlpalen staan op Home zodra een video een nieuwe grens haalt."
            />
          </View>
        ) : (
          <View className="items-center gap-group">
            <Animated.View
              entering={ZoomIn.springify().damping(14).stiffness(160)}
            >
              <VideoStill uri={milestone.thumb} width={150} />
            </Animated.View>
            <Animated.View
              entering={FadeInDown.delay(120).duration(320)}
              style={styles.stretch}
            >
              <View className="items-center">
                <Text className="font-strong text-accent-foreground dark:text-accent">
                  Mijlpaal gehaald
                </Text>
                <Text
                  accessibilityLabel={`${milestone.reached} weergaven`}
                  className="font-display text-[64px] leading-[72px]"
                  style={{ fontVariant: ["tabular-nums"] }}
                  adjustsFontSizeToFit
                  numberOfLines={1}
                >
                  {milestone.reached}
                </Text>
                <Text className="text-muted-foreground">weergaven</Text>
              </View>
            </Animated.View>
            <Animated.View
              entering={FadeInDown.delay(220).duration(320)}
              style={styles.stretch}
            >
              <View className="items-center gap-stack">
                <Text
                  className="text-center font-strong text-[20px] leading-[26px]"
                  numberOfLines={3}
                >
                  {milestone.title}
                </Text>
                <Text variant="caption">{`${milestone.label} · gehaald op ${fmtDay(milestone.reachedAt)}`}</Text>
              </View>
            </Animated.View>
            <Animated.View
              entering={FadeInDown.delay(320).duration(320)}
              style={styles.stretch}
            >
              <View className="gap-item">
                <ShareCardButton
                  primary
                  card={{
                    kicker: "Mijlpaal gehaald",
                    number: milestone.reached,
                    unit: "weergaven",
                    title: milestone.title,
                    channel: milestone.label,
                    clientName: who?.clientName ?? null,
                    logo: who?.clientLogo ?? null,
                    thumb: milestone.thumb,
                  }}
                />
                {milestone.url ? (
                  <Button
                    variant="tinted"
                    className="min-h-[44px]"
                    onPress={() =>
                      void WebBrowser.openBrowserAsync(milestone.url ?? "")
                    }
                  >
                    {`Bekijk op ${milestone.label}`}
                  </Button>
                ) : null}
              </View>
            </Animated.View>
          </View>
        )}
      </ScrollView>
      <Burst
        trigger={burst}
        origin={{ x: width / 2, y: 220 }}
        palette={[colors.accent, colors.foreground, colors.primary]}
        count={110}
      />
    </View>
  );
}

const styles = StyleSheet.create({ stretch: { alignSelf: "stretch" } });
