import { useState } from "react";
import { TextInput, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { saveTeamClientNote, type GetTeamClientResultsOutput } from "@/lib/api.gen";
import { fmtDay } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";

type Note = GetTeamClientResultsOutput["internalNote"];

/** HIBE's own note about a client. It is only on HIBE's screens; the client never receives it. */
export function InternalNote({ clientId, note }: { clientId: string; note: Note }) {
  const colors = useThemeColors();
  const toast = useToast();
  const [saved, setSaved] = useState<Note>(note);
  const [text, setText] = useState(note?.text ?? "");
  const [busy, setBusy] = useState(false);
  const changed = text.trim() !== (saved?.text ?? "").trim();

  const save = async () => {
    if (busy || !changed) return;
    setBusy(true);
    try {
      const { internalNote } = await saveTeamClientNote({ clientId, text });
      setSaved(internalNote);
      setText(internalNote?.text ?? "");
      toast.show({ message: internalNote ? "Notitie opgeslagen" : "Notitie verwijderd", symbol: "checkmark" });
    } catch {
      toast.show({ message: "Opslaan is niet gelukt. Probeer het opnieuw.", symbol: "exclamationmark.triangle" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="gap-stack rounded-card border-hairline border-border bg-card p-inset">
      <View>
        <Text className="font-strong">Interne notitie</Text>
        <Text variant="caption">Alleen zichtbaar voor HIBE, nooit voor de klant.</Text>
      </View>
      <TextInput
        accessibilityLabel="Interne notitie"
        multiline
        value={text}
        onChangeText={setText}
        editable={!busy}
        maxLength={4000}
        placeholder="Bijvoorbeeld: daling komt door de vakantie, in januari weer drie posts per week."
        placeholderTextColor={colors.mutedForeground}
        textAlignVertical="top"
        className="min-h-[96px] rounded-control border-hairline border-border bg-background px-item py-item font-body text-[16px] text-foreground"
      />
      <View className="flex-row items-center gap-item">
        <Text variant="caption" className="flex-1">
          {saved ? `Laatst gewijzigd${saved.author ? ` door ${saved.author}` : ""} op ${fmtDay(saved.updatedAt)}` : ""}
        </Text>
        {changed ? (
          <Button onPress={() => void save()} disabled={busy} accessibilityState={{ disabled: busy, busy }}>
            {busy ? "Opslaan…" : "Opslaan"}
          </Button>
        ) : null}
      </View>
    </View>
  );
}
