import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { sendClientChatMessage } from "@/lib/api.gen";
import { fileSize, type PickedFile, pickPhoto, uploadChatFile } from "@/lib/chat-files";
import { ideaLink, ideaText } from "@/lib/idea";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { VoiceRecorder } from "@/lib/voice";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
type Uploaded = { path: string; name: string };

function Chosen({ symbol, title, detail, removeLabel, onRemove }: { symbol: "photo" | "waveform"; title: string; detail: string; removeLabel: string; onRemove: () => void }) {
  const colors = useThemeColors();
  return (
    <View className="min-h-[52px] flex-row items-center gap-item rounded-control bg-card pl-inset">
      <SymbolView {...symbolProps(symbol)} size={20} tintColor={colors.foreground} />
      <View className="flex-1 py-stack">
        <Text className="font-strong" numberOfLines={1}>
          {title}
        </Text>
        {detail ? <Text variant="caption">{detail}</Text> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={removeLabel} onPress={onRemove} className="min-h-[52px] min-w-[52px] items-center justify-center active:opacity-60">
        <SymbolView {...symbolProps("xmark")} size={18} tintColor={colors.mutedForeground} />
      </Pressable>
    </View>
  );
}

/** An idea for HIBE: a few words, a link, a photo or a voice message. It arrives in the client's own chat with the team. */
export default function IdeaScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const [idea, setIdea] = useState("");
  const [link, setLink] = useState("");
  const [photo, setPhoto] = useState<PickedFile | null>(null);
  const [voice, setVoice] = useState<{ file: PickedFile; seconds: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // What already went out, so trying again after a hiccup never sends or uploads the same thing twice.
  const done = useRef<{ photo?: Uploaded; voice?: Uploaded; first: boolean }>({ first: false });

  const addPhoto = async () => {
    setProblem(null);
    try {
      const picked = await pickPhoto();
      if (picked === "unavailable") setProblem("Een foto meesturen werkt pas na een update van de app.");
      else if (picked && picked !== "denied") {
        done.current = { ...done.current, photo: undefined } as typeof done.current;
        setPhoto(picked);
      }
    } catch {
      setProblem("De foto kon niet worden gekozen. Probeer het opnieuw.");
    }
  };

  const submit = async () => {
    if (busy) return;
    const url = ideaLink(link);
    if (link.trim() && !url) {
      setProblem("Deze link klopt niet. Plak het hele webadres, bijvoorbeeld van een video of een pagina.");
      return;
    }
    if (!idea.trim() && !url && !photo && !voice) {
      setProblem("Schrijf je idee op, of voeg een link, foto of spraakbericht toe.");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const sent = done.current;
      if (photo && !sent.photo) sent.photo = await uploadChatFile(photo);
      if (voice && !sent.voice) sent.voice = await uploadChatFile(voice.file);
      // One message carries one file: with a photo and a voice message, the recording follows in a second message.
      const firstFile = sent.photo ?? sent.voice;
      if (!sent.first) {
        await sendClientChatMessage({ text: ideaText(idea, url), ...(firstFile ? { attachment: firstFile } : {}) });
        sent.first = true;
      }
      if (sent.photo && sent.voice) await sendClientChatMessage({ text: "Spraakbericht bij dit idee", attachment: sent.voice });
      toast.show({ message: "Idee verstuurd. Je vindt het terug in de chat." });
      router.back();
    } catch (error) {
      setProblem(
        error instanceof Error && error.message === "too large"
          ? "Dit bestand is groter dan 25 MB. Kies een kleinere foto of neem een korter bericht op."
          : "Je idee is niet verstuurd. Controleer je verbinding en probeer het opnieuw.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 16, paddingBottom: insets.bottom + 32, gap: 12 }}
      >
        <Text className="text-muted-foreground">Iets gezien of bedacht voor een video? Stuur het door. Het komt in je chat met HIBE, zodat het team erop kan reageren.</Text>
        <Input
          accessibilityLabel="Je idee"
          placeholder="Je idee"
          placeholderTextColor={colors.mutedForeground}
          value={idea}
          onChangeText={setIdea}
          multiline
          maxLength={3000}
          className="min-h-[120px] bg-card font-body"
          style={{ textAlignVertical: "top" }}
        />
        <Input
          accessibilityLabel="Link"
          placeholder="Link, bijvoorbeeld naar een video"
          placeholderTextColor={colors.mutedForeground}
          value={link}
          onChangeText={setLink}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          maxLength={500}
          className="bg-card font-body"
        />
        {photo ? (
          <Chosen
            symbol="photo"
            title={photo.name}
            detail={fileSize(photo.size)}
            removeLabel="Foto weghalen"
            onRemove={() => {
              setPhoto(null);
              done.current = { ...done.current, photo: undefined } as typeof done.current;
            }}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Foto toevoegen"
            onPress={() => void addPhoto()}
            className="min-h-[52px] flex-row items-center gap-item rounded-control bg-card px-inset active:opacity-70"
          >
            <SymbolView {...symbolProps("photo")} size={20} tintColor={colors.foreground} />
            <Text className="flex-1 font-strong">Foto toevoegen</Text>
          </Pressable>
        )}
        {voice ? (
          <Chosen
            symbol="waveform"
            title="Spraakbericht"
            detail={clock(voice.seconds)}
            removeLabel="Spraakbericht weghalen"
            onRemove={() => {
              setVoice(null);
              done.current = { ...done.current, voice: undefined } as typeof done.current;
            }}
          />
        ) : VoiceRecorder ? (
          <VoiceRecorder
            onDone={(file, seconds) => {
              setProblem(null);
              setVoice({ file, seconds });
            }}
            onProblem={setProblem}
          />
        ) : (
          <View accessible className="min-h-[52px] flex-row items-center gap-item rounded-control bg-card px-inset opacity-60">
            <SymbolView {...symbolProps("mic.slash")} size={20} tintColor={colors.foreground} />
            <View className="flex-1 py-stack">
              <Text className="font-strong">Spraakbericht opnemen</Text>
              <Text variant="caption">Werkt na een update van de app</Text>
            </View>
          </View>
        )}
        {problem ? <Text className="text-destructive">{problem}</Text> : null}
        <Button onPress={() => void submit()} disabled={busy} className="mt-stack min-h-[52px]">
          {busy ? "Bezig met versturen…" : "Idee versturen"}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
