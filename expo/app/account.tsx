import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadState, useLoad } from "@/components/ClientScreen";
import { Toggle } from "@/components/native/Toggle";
import { PrivacyLink } from "@/components/PrivacyLink";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getClientAccount, updateClientAccount } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { changePassword } from "@/lib/password";
import { signOutThisPhone } from "@/lib/push";
import { useThemeColors } from "@/lib/theme";

const PHONE = /^$|^[+0-9 ()-]{6,20}$/;

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const { load, data, retry, setData } = useLoad(getClientAccount, "Je accountgegevens konden niet worden opgehaald.");
  const [form, setForm] = useState<{ firstName: string; lastName: string; phone: string; notifyNewVideo: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwProblem, setPwProblem] = useState<string | null>(null);

  // The form starts from what is saved, and keeps what the person typed when the screen is shown again.
  useEffect(() => {
    if (data) setForm((f) => f ?? { firstName: data.firstName, lastName: data.lastName, phone: data.phone, notifyNewVideo: data.notifyNewVideo });
  }, [data]);

  const save = async () => {
    if (!form || saving) return;
    if (!PHONE.test(form.phone.trim())) {
      setProblem("Dit telefoonnummer klopt niet. Gebruik alleen cijfers, spaties, + en -.");
      return;
    }
    setSaving(true);
    setProblem(null);
    try {
      const saved = await updateClientAccount({ ...form, firstName: form.firstName.trim(), lastName: form.lastName.trim(), phone: form.phone.trim() });
      setData(saved);
      toast.show({ message: "Je gegevens zijn opgeslagen" });
    } catch {
      setProblem("Opslaan is niet gelukt. Probeer het opnieuw.");
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async () => {
    if (pwBusy) return;
    if (!current) return setPwProblem("Vul je huidige wachtwoord in.");
    if (next.length < 8) return setPwProblem("Gebruik minstens 8 tekens.");
    if (next !== again) return setPwProblem("De nieuwe wachtwoorden zijn niet gelijk.");
    setPwBusy(true);
    setPwProblem(null);
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setAgain("");
      toast.show({ message: "Je wachtwoord is gewijzigd" });
    } catch {
      setPwProblem("Wachtwoord wijzigen is niet gelukt. Controleer je huidige wachtwoord en kies een wachtwoord dat je nergens anders gebruikt.");
    } finally {
      setPwBusy(false);
    }
  };

  const field = "bg-card font-body";
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 16, paddingBottom: insets.bottom + 32 }}
      >
        {!form ? (
          <View className="-mx-margin">
            <LoadState load={load} retry={retry} rows={4} label="Accountgegevens laden" />
          </View>
        ) : (
          <>
            <View className="gap-item">
              <Text className="text-muted-foreground">{data?.email}</Text>
              <Input accessibilityLabel="Voornaam" placeholder="Voornaam" placeholderTextColor={colors.mutedForeground} value={form.firstName} onChangeText={(firstName) => setForm({ ...form, firstName })} textContentType="givenName" autoComplete="given-name" maxLength={80} className={field} />
              <Input accessibilityLabel="Achternaam" placeholder="Achternaam" placeholderTextColor={colors.mutedForeground} value={form.lastName} onChangeText={(lastName) => setForm({ ...form, lastName })} textContentType="familyName" autoComplete="family-name" maxLength={80} className={field} />
              <Input accessibilityLabel="Telefoonnummer" placeholder="Telefoonnummer" placeholderTextColor={colors.mutedForeground} value={form.phone} onChangeText={(phone) => setForm({ ...form, phone })} keyboardType="phone-pad" textContentType="telephoneNumber" autoComplete="tel" maxLength={20} className={field} />
              <Toggle label="Mail bij een nieuwe video" detail="Als er een video klaarstaat om goed te keuren" value={form.notifyNewVideo} onChange={(notifyNewVideo) => setForm({ ...form, notifyNewVideo })} />
              {problem ? <Text className="text-destructive">{problem}</Text> : null}
              <Button onPress={() => void save()} disabled={saving}>
                {saving ? "Bezig met opslaan…" : "Opslaan"}
              </Button>
            </View>

            <View className="gap-item pt-pause">
              <Text variant="caption" className="font-strong">
                Wachtwoord wijzigen
              </Text>
              <Input accessibilityLabel="Huidig wachtwoord" placeholder="Huidig wachtwoord" placeholderTextColor={colors.mutedForeground} value={current} onChangeText={setCurrent} secureTextEntry textContentType="password" autoComplete="current-password" className={field} />
              <Input accessibilityLabel="Nieuw wachtwoord" placeholder="Nieuw wachtwoord" placeholderTextColor={colors.mutedForeground} value={next} onChangeText={setNext} secureTextEntry textContentType="newPassword" autoComplete="new-password" className={field} />
              <Input accessibilityLabel="Herhaal nieuw wachtwoord" placeholder="Herhaal nieuw wachtwoord" placeholderTextColor={colors.mutedForeground} value={again} onChangeText={setAgain} secureTextEntry textContentType="newPassword" autoComplete="new-password" className={field} />
              {pwProblem ? <Text className="text-destructive">{pwProblem}</Text> : null}
              <Button variant="tinted" onPress={() => void savePassword()} disabled={pwBusy}>
                {pwBusy ? "Bezig…" : "Wachtwoord wijzigen"}
              </Button>
            </View>

            <View className="gap-item pt-pause">
              <Button variant="tinted" onPress={() => void signOutThisPhone()}>
                Uitloggen
              </Button>
              <PrivacyLink />
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
