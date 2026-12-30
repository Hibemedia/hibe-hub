import { View } from "react-native";

import { ScreenList } from "@/components/ClientScreen";
import { TeamPushSettings } from "@/components/TeamPushSettings";

export default function TeamPushSettingsScreen() {
  return (
    <ScreenList
      title="Meldingen"
      sections={[]}
      keyExtractor={() => ""}
      renderItem={() => <View />}
      header={
        <View className="px-margin">
          <TeamPushSettings />
        </View>
      }
    />
  );
}
