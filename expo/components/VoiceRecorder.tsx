import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from "expo-audio";
import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import type { PickedFile } from "@/lib/chat-files";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

export const VOICE_MAX_SECONDS = 180;
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/**
 * Records one voice message of at most three minutes. The microphone is asked for on the first tap on record, never earlier.
 * Loaded through lib/voice.ts only, because an installed app from before this feature has no recorder.
 */
export function VoiceRecorder({ onDone, onProblem }: { onDone: (file: PickedFile, seconds: number) => void; onProblem: (message: string) => void }) {
  const colors = useThemeColors();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const [busy, setBusy] = useState(false);
  const stopping = useRef(false);
  const seconds = Math.floor((state.durationMillis ?? 0) / 1000);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        onProblem(
          permission.canAskAgain === false
            ? "HIBE mag de microfoon niet gebruiken. Zet dat aan bij de instellingen van je telefoon om een spraakbericht op te nemen."
            : "Zonder microfoon kan er geen spraakbericht worden opgenomen.",
        );
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      onProblem("Opnemen is niet gelukt. Probeer het opnieuw.");
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    if (stopping.current) return;
    stopping.current = true;
    const length = Math.max(1, seconds);
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
      const uri = recorder.uri;
      if (!uri) throw new Error("no recording");
      const web = Platform.OS === "web";
      onDone({ uri, name: web ? "spraakbericht.webm" : "spraakbericht.m4a", type: web ? "audio/webm" : "audio/mp4", size: null, image: false }, length);
    } catch {
      onProblem("De opname kon niet worden bewaard. Probeer het opnieuw.");
    } finally {
      stopping.current = false;
    }
  };

  // The longest message stops by itself.
  const stopRef = useRef(stop);
  stopRef.current = stop;
  useEffect(() => {
    if (state.isRecording && seconds >= VOICE_MAX_SECONDS) void stopRef.current();
  }, [state.isRecording, seconds]);

  if (state.isRecording) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Opname stoppen, ${clock(seconds)}`}
        onPress={() => void stop()}
        className="min-h-[52px] flex-row items-center gap-item rounded-control bg-destructive/15 px-inset active:opacity-70"
      >
        <SymbolView {...symbolProps("stop")} size={20} tintColor={colors.destructive} />
        <Text className="flex-1 font-strong">Stop opname</Text>
        <Text className="font-strong" style={{ fontVariant: ["tabular-nums"] }}>
          {clock(seconds)} / {clock(VOICE_MAX_SECONDS)}
        </Text>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Spraakbericht opnemen"
      disabled={busy}
      onPress={() => void start()}
      className="min-h-[52px] flex-row items-center gap-item rounded-control bg-card px-inset active:opacity-70"
    >
      <SymbolView {...symbolProps("mic")} size={20} tintColor={colors.foreground} />
      <View className="flex-1">
        <Text className="font-strong">Spraakbericht opnemen</Text>
        <Text variant="caption">Tot drie minuten</Text>
      </View>
    </Pressable>
  );
}
