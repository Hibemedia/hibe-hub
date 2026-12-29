import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField } from "@/components/native/DateField";
import { Toggle } from "@/components/native/Toggle";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { requestClientMoment } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { rememberMoment } from "@/lib/moments-store";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const TYPES = [
  { value: "shoot", label: "Shoot" },
  { value: "post", label: "Post" },
  { value: "evenement", label: "Evenement" },
  { value: "actie", label: "Actie" },
  { value: "idee", label: "Idee" },
] as const;
type Kind = (typeof TYPES)[number]["value"];
const pad = (n: number) => String(n).padStart(2, "0");

export default function MomentRequestScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [type, setType] = useState<Kind>("shoot");
  const [hasDate, setHasDate] = useState(false);
  const [hasTime, setHasTime] = useState(false);
  const [when, setWhen] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    d.setHours(10, 0, 0, 0);
    return d;
  });
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    if (!title.trim()) {
      setProblem("Geef je aanvraag een titel.");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const { moment } = await requestClientMoment({
        title: title.trim(),
        type,
        date: hasDate ? `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}` : null,
        startTime: hasDate && hasTime ? `${pad(when.getHours())}:${pad(when.getMinutes())}` : null,
        location: location.trim(),
        notes: notes.trim(),
      });
      rememberMoment(moment);
      toast.show({ message: "Aanvraag verstuurd" });
      router.back();
    } catch {
      setProblem("Je aanvraag is niet verstuurd. Probeer het opnieuw.");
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
        <Text className="text-muted-foreground">HIBE krijgt je aanvraag te zien en bevestigt het moment. Tot die tijd staat het op In optie.</Text>
        <Input accessibilityLabel="Titel" placeholder="Titel" placeholderTextColor={colors.mutedForeground} value={title} onChangeText={setTitle} maxLength={200} className="bg-card font-body" />
        <View className="flex-row flex-wrap gap-stack" accessibilityRole="radiogroup" accessibilityLabel="Soort">
          {TYPES.map((t) => {
            const on = t.value === type;
            return (
              <Pressable
                key={t.value}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => setType(t.value)}
                className={cn("min-h-[44px] min-w-[44px] items-center justify-center rounded-control px-inset active:opacity-70", on ? "bg-primary" : "bg-card")}
              >
                <Text className={cn("font-strong", on ? "text-primary-foreground" : "text-foreground")}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Toggle label="Datum kiezen" detail={hasDate ? undefined : "Nog geen datum"} value={hasDate} onChange={setHasDate} />
        {hasDate ? <DateField label="Datum" value={when} onChange={setWhen} /> : null}
        {hasDate ? <Toggle label="Starttijd kiezen" value={hasTime} onChange={setHasTime} /> : null}
        {hasDate && hasTime ? <DateField label="Starttijd" value={when} onChange={setWhen} mode="time" /> : null}
        <Input accessibilityLabel="Locatie" placeholder="Locatie" placeholderTextColor={colors.mutedForeground} value={location} onChangeText={setLocation} maxLength={300} className="bg-card font-body" />
        <Input
          accessibilityLabel="Notities"
          placeholder="Notities"
          placeholderTextColor={colors.mutedForeground}
          value={notes}
          onChangeText={setNotes}
          multiline
          maxLength={4000}
          className="min-h-[110px] bg-card font-body"
          style={{ textAlignVertical: "top" }}
        />
        {problem ? <Text className="text-destructive">{problem}</Text> : null}
        <Button onPress={() => void submit()} disabled={busy} className="mt-stack min-h-[52px]">
          {busy ? "Bezig met versturen…" : "Aanvraag versturen"}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
