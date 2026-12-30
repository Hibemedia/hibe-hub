import { View } from "react-native";

import { ScreenList } from "@/components/ClientScreen";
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
