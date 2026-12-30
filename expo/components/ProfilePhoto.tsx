import { useState } from "react";
import { Pressable, View } from "react-native";

import { AvatarCropper, type CropRect } from "@/components/AvatarCropper";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { UserPhoto } from "@/components/UserPhoto";
import { type GetMyProfileOutput, removeMyAvatar, setMyAvatar } from "@/lib/api.gen";
import { cropAvatar, prepareAvatar, type WorkPhoto } from "@/lib/avatar-image";
import { type Picked, pickPhoto, takePhoto } from "@/lib/chat-files";

/** The signed-in person's own photo: take one, choose one or remove it; a new one is cropped round and made small first. */
export function ProfilePhoto({ name, avatar, note, onSaved }: { name: string; avatar: string | null; note?: string; onSaved: (profile: GetMyProfileOutput) => void }) {
  const toast = useToast();
  const [work, setWork] = useState<WorkPhoto | null>(null);
  const [busy, setBusy] = useState<"open" | "save" | "remove" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [cropProblem, setCropProblem] = useState<string | null>(null);

  const choose = async (from: () => Promise<Picked>) => {
    if (busy) return;
    setProblem(null);
    setBusy("open");
    try {
      const picked = await from();
      if (picked === "denied") return setProblem("HIBE heeft geen toegang tot de camera. Zet dat aan in de instellingen van je telefoon.");
      if (picked === "unavailable") return setProblem("Dit kan na de volgende update van de app.");
      if (!picked) return;
      const ready = await prepareAvatar(picked.uri);
      if (ready === "unavailable") return setProblem("Een foto instellen kan na de volgende update van de app.");
      setCropProblem(null);
      setWork(ready);
    } catch {
      setProblem("Deze foto kon niet worden geopend. Kies een andere foto.");
    } finally {
      setBusy(null);
    }
  };

  const use = async (rect: CropRect) => {
    if (!work || busy) return;
    setBusy("save");
    setCropProblem(null);
    try {
      onSaved(await setMyAvatar({ image: await cropAvatar(work, rect) }));
      setWork(null);
      toast.show({ message: "Je foto is opgeslagen" });
    } catch {
      setCropProblem("Opslaan is niet gelukt. Probeer het opnieuw.");
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (busy) return;
    setProblem(null);
    setBusy("remove");
    try {
      onSaved(await removeMyAvatar());
      toast.show({ message: "Je foto is verwijderd" });
    } catch {
      setProblem("Verwijderen is niet gelukt. Probeer het opnieuw.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <View className="items-center gap-item">
      <UserPhoto uri={avatar} name={name} size={96} />
      <View className="flex-row flex-wrap items-center justify-center gap-stack">
        <Button variant="tinted" disabled={!!busy} onPress={() => void choose(takePhoto)}>
          Foto maken
        </Button>
        <Button variant="tinted" disabled={!!busy} onPress={() => void choose(pickPhoto)}>
          Kies uit Foto's
        </Button>
        {avatar ? (
          <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => void remove()} className="min-h-[44px] items-center justify-center px-inset active:opacity-60">
            <Text className="text-destructive">{busy === "remove" ? "Bezig…" : "Verwijderen"}</Text>
          </Pressable>
        ) : null}
      </View>
      {busy === "open" ? <Text variant="caption">Foto laden…</Text> : null}
      {problem ? <Text className="text-center text-destructive">{problem}</Text> : null}
      {note ? (
        <Text variant="caption" className="text-center">
          {note}
        </Text>
      ) : null}
      {work ? <AvatarCropper photo={work} busy={busy === "save"} problem={cropProblem} onCancel={() => (busy ? undefined : setWork(null))} onUse={(rect) => void use(rect)} /> : null}
    </View>
  );
}
