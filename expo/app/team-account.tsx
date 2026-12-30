import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ListRow, LoadState, useLoad } from "@/components/ClientScreen";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { ProfilePhoto } from "@/components/ProfilePhoto";
import { HelpRows, PasswordForm, Section, SignOut } from "@/components/SettingsParts";
import { TeamPushSettings } from "@/components/TeamPushSettings";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getAppLinks, getMyProfile, type GetMyProfileOutput, updateMyProfile } from "@/lib/api.gen";
import { type Appearance, setAppearance, useAppearance } from "@/lib/appearance";
import { readable } from "@/lib/layout";
import { shareProfile } from "@/lib/me";
import { useThemeColors } from "@/lib/theme";

const PHONE = /^$|^[+0-9 ()-]{6,20}$/;
const APPEARANCE: { value: Appearance; label: string }[] = [
  { value: "system", label: "Automatisch" },
  { value: "light", label: "Licht" },
  { value: "dark", label: "Donker" },
];
const APPEARANCE_DETAIL: Record<Appearance, string> = {
  system: "De app volgt de instelling van je telefoon.",
  light: "De app is altijd licht.",
  dark: "De app is altijd donker.",
};

const fullName = (p: { firstName: string; lastName: string; email: string }) => `${p.firstName} ${p.lastName}`.trim() || p.email;

export default function TeamAccountScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const appearance = useAppearance();
  const { load, data: profile, retry, setData } = useLoad(getMyProfile, "Je gegevens konden niet worden opgehaald.");
  const [form, setForm] = useState<{ firstName: string; lastName: string; phone: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // The form starts from what is saved, and keeps what the person typed when the screen is shown again.
  useEffect(() => {
    if (profile) setForm((f) => f ?? { firstName: profile.firstName, lastName: profile.lastName, phone: profile.phone });
  }, [profile]);

  const saved = (next: GetMyProfileOutput) => {
    setData(next);
    shareProfile(next);
  };

  const save = async () => {
    if (!form || saving) return;
    if (!PHONE.test(form.phone.trim())) return setProblem("Dit telefoonnummer klopt niet. Gebruik alleen cijfers, spaties, + en -.");
    setSaving(true);
    setProblem(null);
    try {
      saved(await updateMyProfile({ firstName: form.firstName.trim(), lastName: form.lastName.trim(), phone: form.phone.trim() }));
      toast.show({ message: "Je gegevens zijn opgeslagen" });
    } catch {
      setProblem("Opslaan is niet gelukt. Probeer het opnieuw.");
    } finally {
      setSaving(false);
    }
  };

  const openSite = async (which: "privacyUrl" | "teamSettingsUrl", failed: string) => {
    try {
      const url = (await getAppLinks())[which];
      if (!url) throw new Error("no link");
      await WebBrowser.openBrowserAsync(url);
    } catch {
      toast.show({ message: failed, symbol: "exclamationmark.triangle" });
    }
  };

  const version = Constants.expoConfig?.version ?? "onbekend";
  const platform = Platform.OS === "ios" ? "iPhone" : Platform.OS === "android" ? "Android" : "voorvertoning";
  const field = "bg-card font-body";

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingBottom: insets.bottom + 32 }}
      >
        <Section title="Profiel">
          {!form || !profile ? (
            <View className="-mx-margin">
              <LoadState load={load} retry={retry} rows={4} label="Je gegevens laden" />
            </View>
          ) : (
            <>
              <ProfilePhoto name={fullName(profile)} avatar={profile.avatar} note="Klanten zien deze foto ook, bijvoorbeeld bij draaidagen en opmerkingen." onSaved={saved} />
              <Input accessibilityLabel="Voornaam" placeholder="Voornaam" placeholderTextColor={colors.mutedForeground} value={form.firstName} onChangeText={(firstName) => setForm({ ...form, firstName })} textContentType="givenName" autoComplete="given-name" maxLength={80} className={field} />
              <Input accessibilityLabel="Achternaam" placeholder="Achternaam" placeholderTextColor={colors.mutedForeground} value={form.lastName} onChangeText={(lastName) => setForm({ ...form, lastName })} textContentType="familyName" autoComplete="family-name" maxLength={80} className={field} />
              <Input accessibilityLabel="Telefoonnummer" placeholder="Telefoonnummer" placeholderTextColor={colors.mutedForeground} value={form.phone} onChangeText={(phone) => setForm({ ...form, phone })} keyboardType="phone-pad" textContentType="telephoneNumber" autoComplete="tel" maxLength={20} className={field} />
              <View accessible accessibilityLabel={`E-mailadres ${profile.email}, niet te wijzigen`}>
                <Text variant="caption">E-mailadres</Text>
                <Text className="text-muted-foreground">{profile.email}</Text>
              </View>
              {problem ? <Text className="text-destructive">{problem}</Text> : null}
              <Button onPress={() => void save()} disabled={saving}>
                {saving ? "Bezig met opslaan…" : "Opslaan"}
              </Button>
            </>
          )}
        </Section>

        <Section title="Meldingen">
          <TeamPushSettings />
        </Section>

        <Section title="Weergave">
          <SegmentedControl options={APPEARANCE} value={appearance} onChange={setAppearance} />
          <Text className="text-muted-foreground">{APPEARANCE_DETAIL[appearance]}</Text>
        </Section>

        <Section title="Beveiliging">
          <PasswordForm />
          <View className="-mx-margin pt-stack">
            <HelpRows>
              <ListRow
                title="Tweestapsverificatie"
                caption="Aan- of uitzetten doe je op de website"
                lines={2}
                onPress={() => void openSite("teamSettingsUrl", "De website kon niet worden geopend. Probeer het later opnieuw.")}
              />
            </HelpRows>
          </View>
        </Section>

        <Section title="Hulp">
          <View className="-mx-margin">
            <HelpRows>
              <ListRow title="Privacybeleid" onPress={() => void openSite("privacyUrl", "Het privacybeleid kon niet worden geopend. Probeer het later opnieuw.")} />
              <ListRow title="Versie" value={`${version} (${platform})`} label={`Versie ${version}, ${platform}`} />
            </HelpRows>
          </View>
        </Section>

        <View className="pt-group">
          <SignOut />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
