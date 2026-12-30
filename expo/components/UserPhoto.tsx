import { Image } from "expo-image";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useCover } from "@/components/VideoStill";
import { initials } from "@/lib/avatar-crop";
import { useThemeColors } from "@/lib/theme";

/** A person's round profile photo, or their initials when there is none. */
export function UserPhoto({ uri, name, size = 44 }: { uri: string | null | undefined; name: string; size?: number }) {
  const colors = useThemeColors();
  const photo = useCover(uri);
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={photo ? `Profielfoto van ${name}` : `Initialen van ${name}`} className="items-center justify-center overflow-hidden bg-muted" style={round}>
      <Text className="font-strong" style={{ fontSize: Math.round(size * 0.36), lineHeight: Math.round(size * 0.48) }}>
        {initials(name)}
      </Text>
      {photo ? <Image source={photo} contentFit="cover" transition={150} style={{ ...round, position: "absolute", top: 0, left: 0, backgroundColor: colors.muted }} /> : null}
    </View>
  );
}
