import { useRouter } from "expo-router";
import { View } from "react-native";

import { ListRow, ScreenList } from "@/components/ClientScreen";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { PrivacyLink } from "@/components/PrivacyLink";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { type Appearance, setAppearance, useAppearance } from "@/lib/appearance";
import { useMe } from "@/lib/me";
import { signOutThisPhone } from "@/lib/push";

const APPEARANCE: { value: Appearance; label: string }[] = [
  { value: "system", label: "Automatisch" },
  { value: "light", label: "Licht" },
  { value: "dark", label: "Donker" },
];

export default function TeamMoreScreen() {
  const { load } = useMe();
  const me = load.state === "ready" ? load.me : null;
  const appearance = useAppearance();
  const router = useRouter();
  return (
    <ScreenList
      tab
      title="Meer"
      sections={[]}
      keyExtractor={() => ""}
      renderItem={() => <View />}
      header={
        <View className="gap-group px-margin pt-group">
          <View className="gap-stack">
            <Text variant="caption" className="font-strong">
              Account
            </Text>
            {me ? (
              <>
                <Text className="font-strong">{me.firstName}, HIBE-team</Text>
                <Text className="text-muted-foreground">{me.email}</Text>
              </>
            ) : null}
          </View>
          <View className="-mx-margin">
            <View className="mx-margin h-hairline bg-border" />
            <ListRow title="Meldingen" caption="Per soort aan of uit, en stille uren" lines={1} onPress={() => router.push("/team-push-settings")} />
            <View className="mx-margin h-hairline bg-border" />
          </View>
          <View className="gap-stack">
            <Text variant="caption" className="font-strong">
              Weergave
            </Text>
            <SegmentedControl options={APPEARANCE} value={appearance} onChange={setAppearance} />
          </View>
          <Text className="text-muted-foreground">
            Klanten, edits, het productieboard en de overige onderdelen vind je voorlopig op hibespace.com.
          </Text>
          <Button variant="tinted" onPress={() => void signOutThisPhone()}>
            Uitloggen
          </Button>
          <PrivacyLink />
        </View>
      }
    />
  );
}
