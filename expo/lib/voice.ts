import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

// The recorder is native code: an installed app from before voice messages has none, and loading it there would crash.
const available = Platform.OS === "web" || !!requireOptionalNativeModule("ExpoAudio");

/** The voice recorder, or null on an installed version without it. */
export const VoiceRecorder = available
  ? (require("@/components/VoiceRecorder") as typeof import("@/components/VoiceRecorder")).VoiceRecorder
  : null;
