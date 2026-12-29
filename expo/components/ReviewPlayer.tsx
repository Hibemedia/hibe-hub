import { requireOptionalNativeModule } from "expo";
import { useImperativeHandle, type Ref } from "react";
import { Platform, View } from "react-native";

import { Text } from "@/components/ui/Text";

export type ReviewPlayerHandle = { time: () => number; pause: () => void; seek: (seconds: number) => void };
type Props = { url: string; height: number; ref?: Ref<ReviewPlayerHandle> };

// The video module is native code: an installed app from before it was added has none, and importing it would crash at launch.
const video =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoVideo")
    ? (require("expo-video") as typeof import("expo-video"))
    : null;

function Playing({ url, height, ref, lib }: Props & { lib: typeof import("expo-video") }) {
  const player = lib.useVideoPlayer(url);
  useImperativeHandle(
    ref,
    () => ({
      time: () => player.currentTime,
      pause: () => player.pause(),
      seek: (seconds) => {
        player.currentTime = seconds;
      },
    }),
    [player],
  );
  return <lib.VideoView player={player} nativeControls contentFit="contain" style={{ width: "100%", height }} />;
}

export function ReviewPlayer(props: Props) {
  if (video) return <Playing {...props} lib={video} />;
  return (
    <View style={{ height: props.height }} className="items-center justify-center px-margin">
      <Text className="text-center text-white">Werk de app bij om video&apos;s af te spelen.</Text>
    </View>
  );
}
