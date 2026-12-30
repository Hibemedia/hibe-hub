import { Children, type ReactNode, useState } from "react";
import { Pressable, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { changePassword } from "@/lib/password";
import { signOutThisPhone } from "@/lib/push";
import { useThemeColors } from "@/lib/theme";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-item pt-group">
      <Text variant="caption" className="font-strong">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Rows with a thin line under each one, like the lists elsewhere in the app. */
export function Lined({ children }: { children: ReactNode }) {
  return (
    <View>
      {Children.toArray(children).map((row, i) => (
        <View key={i} className="border-b-hairline border-border py-item">
          {row}
        </View>
      ))}
    </View>
  );
}

/** The same thin line under each pressable row; the row keeps its own side margins. */
export function HelpRows({ children }: { children: ReactNode }) {
  return (
    <>
      {Children.toArray(children).map((row, i) => (
        <View key={i}>
          {row}
          <View className="mx-margin h-hairline bg-border" />
        </View>
      ))}
    </>
  );
}

/** Replaces the signed-in person's password; the current one is asked again, as on the website. */
export function PasswordForm() {
  const toast = useToast();
  const colors = useThemeColors();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const field = "bg-card font-body";

  const save = async () => {
    if (busy) return;
    if (!current) return setProblem("Vul je huidige wachtwoord in.");
    if (next.length < 8) return setProblem("Gebruik minstens 8 tekens.");
    if (next !== again) return setProblem("De nieuwe wachtwoorden zijn niet gelijk.");
    setBusy(true);
    setProblem(null);
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setAgain("");
      toast.show({ message: "Je wachtwoord is gewijzigd" });
    } catch {
      setProblem("Wachtwoord wijzigen is niet gelukt. Controleer je huidige wachtwoord en kies een wachtwoord dat je nergens anders gebruikt.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Text className="pt-stack font-strong">Wachtwoord wijzigen</Text>
      <Input accessibilityLabel="Huidig wachtwoord" placeholder="Huidig wachtwoord" placeholderTextColor={colors.mutedForeground} value={current} onChangeText={setCurrent} secureTextEntry textContentType="password" autoComplete="current-password" className={field} />
      <Input accessibilityLabel="Nieuw wachtwoord" placeholder="Nieuw wachtwoord" placeholderTextColor={colors.mutedForeground} value={next} onChangeText={setNext} secureTextEntry textContentType="newPassword" autoComplete="new-password" className={field} />
      <Input accessibilityLabel="Herhaal nieuw wachtwoord" placeholder="Herhaal nieuw wachtwoord" placeholderTextColor={colors.mutedForeground} value={again} onChangeText={setAgain} secureTextEntry textContentType="newPassword" autoComplete="new-password" className={field} />
      {problem ? <Text className="text-destructive">{problem}</Text> : null}
      <Button variant="tinted" className="min-h-[44px]" onPress={() => void save()} disabled={busy}>
        {busy ? "Bezig…" : "Wachtwoord wijzigen"}
      </Button>
    </>
  );
}

/** Uitloggen as plain red text; it asks once before it signs this phone out. */
export function SignOut() {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!asking) {
    return (
      <Pressable accessibilityRole="button" onPress={() => setAsking(true)} className="min-h-[44px] items-center justify-center active:opacity-60">
        <Text className="text-destructive">Uitloggen</Text>
      </Pressable>
    );
  }
  return (
    <View className="gap-item rounded-card bg-card p-inset">
      <Text className="font-strong">Uitloggen op deze telefoon?</Text>
      <Text className="text-muted-foreground">Je krijgt hier geen meldingen meer tot je weer inlogt.</Text>
      <View className="flex-row gap-item">
        <Button variant="tinted" className="flex-1" disabled={busy} onPress={() => setAsking(false)}>
          Annuleer
        </Button>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ja, uitloggen"
          disabled={busy}
          onPress={() => {
            setBusy(true);
            void signOutThisPhone().finally(() => setBusy(false));
          }}
          className="min-h-[44px] flex-1 items-center justify-center rounded-control bg-destructive px-inset active:opacity-80"
        >
          <Text className="font-strong text-destructive-foreground">{busy ? "Bezig…" : "Ja, uitloggen"}</Text>
        </Pressable>
      </View>
    </View>
  );
}
