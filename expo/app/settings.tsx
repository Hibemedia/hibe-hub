import Constants from "expo-constants";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ListRow, LoadState, useLoad } from "@/components/ClientScreen";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { ProfilePhoto } from "@/components/ProfilePhoto";
import { HelpRows, Lined, PasswordForm, Section } from "@/components/SettingsParts";
import { Toggle } from "@/components/native/Toggle";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import {
  cancelAccountDeletion,
  getAppLinks,
  getClientAccount,
  getClientSettings,
  getMyProfile,
  type GetClientSettingsOutput,
  requestAccountDeletion,
  updateClientAccount,
  updateClientSettings,
} from "@/lib/api.gen";
import {
  type Appearance,
  setAppearance,
  useAppearance,
} from "@/lib/appearance";
import {
  restoreDeviceSettings,
  setDeviceSetting,
  useDeviceSettings,
} from "@/lib/device-settings";
import { fmtDay } from "@/lib/format";
import { readable } from "@/lib/layout";
import { useNotificationPermission } from "@/lib/os/notifications";
import { pushSupported, signOutThisPhone } from "@/lib/push";
import { useThemeColors } from "@/lib/theme";

const PHONE = /^$|^[+0-9 ()-]{6,20}$/;

type Push = GetClientSettingsOutput["push"];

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

const PUSH: { key: keyof Push; label: string; detail: string }[] = [
  {
    key: "newVideo",
    label: "Nieuwe video om te beoordelen",
    detail: "Als HIBE een video voor je klaarzet",
  },
  {
    key: "chat",
    label: "Chatbericht van HIBE",
    detail: "Als HIBE je een bericht stuurt",
  },
  {
    key: "moment",
    label: "Contentmoment",
    detail: "Als een moment is bevestigd of gewijzigd",
  },
  {
    key: "post",
    label: "Post geplaatst",
    detail: "Als er een nieuwe post online staat",
  },
  {
    key: "milestone",
    label: "Mijlpaal gehaald",
    detail: "Als een video een nieuwe grens aan weergaven haalt",
  },
  {
    key: "monthly",
    label: "Maandelijkse samenvatting",
    detail: "Op de eerste van de maand je resultaten van de maand ervoor",
  },
];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const appearance = useAppearance();
  const device = useDeviceSettings();
  const permission = useNotificationPermission();
  const { load, data, retry, setData } = useLoad(
    getClientSettings,
    "Je instellingen konden niet worden opgehaald.",
  );
  const [contact, setContact] = useState<{
    privacyUrl: string;
    email: string | null;
    phone: string | null;
  } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const colors = useThemeColors();
  const account = useLoad(
    getClientAccount,
    "Je accountgegevens konden niet worden opgehaald.",
  );
  // The photo has its own read: it saves on its own, apart from the name fields.
  const photo = useLoad(getMyProfile, "Je foto kon niet worden opgehaald.");
  const [form, setForm] = useState<{
    firstName: string;
    lastName: string;
    phone: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const profile = account.data;

  // The form starts from what is saved, and keeps what the person typed when the screen is shown again.
  useEffect(() => {
    if (profile)
      setForm(
        (f) =>
          f ?? {
            firstName: profile.firstName,
            lastName: profile.lastName,
            phone: profile.phone,
          },
      );
  }, [profile]);

  const saveProfile = async () => {
    if (!form || !profile || saving) return;
    if (!PHONE.test(form.phone.trim())) {
      setProblem(
        "Dit telefoonnummer klopt niet. Gebruik alleen cijfers, spaties, + en -.",
      );
      return;
    }
    setSaving(true);
    setProblem(null);
    try {
      account.setData(
        await updateClientAccount({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          phone: form.phone.trim(),
          notifyNewVideo: profile.notifyNewVideo,
        }),
      );
      toast.show({ message: "Je gegevens zijn opgeslagen" });
    } catch {
      setProblem("Opslaan is niet gelukt. Probeer het opnieuw.");
    } finally {
      setSaving(false);
    }
  };

  // Like the other switches: it moves at once and goes back when saving fails. Unsaved typing in Profiel is left alone.
  const setMail = async (notifyNewVideo: boolean) => {
    if (!profile) return;
    const before = profile;
    account.setData({ ...profile, notifyNewVideo });
    try {
      account.setData(
        await updateClientAccount({
          firstName: before.firstName,
          lastName: before.lastName,
          phone: before.phone,
          notifyNewVideo,
        }),
      );
    } catch {
      account.setData(before);
      toast.show({
        message: "Opslaan is niet gelukt. Probeer het opnieuw.",
        symbol: "exclamationmark.triangle",
      });
    }
  };

  const field = "bg-card font-body";

  useEffect(() => {
    void restoreDeviceSettings();
    getAppLinks()
      .then((l) =>
        setContact({
          privacyUrl: l.privacyUrl,
          email: l.supportEmail ?? null,
          phone: l.supportPhone ?? null,
        }),
      )
      .catch(() => setContact(null));
  }, []);

  // The switch moves at once; a failed save puts it back and says so.
  const setPush = async (key: keyof Push, value: boolean) => {
    if (!data) return;
    const before = data;
    setData({ ...data, push: { ...data.push, [key]: value } });
    try {
      setData(await updateClientSettings({ push: { [key]: value } }));
    } catch {
      setData(before);
      toast.show({
        message: "Opslaan is niet gelukt. Probeer het opnieuw.",
        symbol: "exclamationmark.triangle",
      });
    }
  };

  const open = async (url: string, failed: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      toast.show({ message: failed, symbol: "exclamationmark.triangle" });
    }
  };

  const openPrivacy = async () => {
    try {
      await WebBrowser.openBrowserAsync(
        contact?.privacyUrl ?? (await getAppLinks()).privacyUrl,
      );
    } catch {
      toast.show({
        message:
          "Het privacybeleid kon niet worden geopend. Probeer het later opnieuw.",
        symbol: "exclamationmark.triangle",
      });
    }
  };

  const changeDeletion = async (ask: boolean) => {
    if (!data || busy) return;
    setBusy(true);
    try {
      const answer = ask
        ? await requestAccountDeletion()
        : await cancelAccountDeletion();
      setData({ ...data, deletionRequestedAt: answer.deletionRequestedAt });
      setConfirming(false);
      toast.show({
        message: ask
          ? "Je aanvraag is verstuurd naar HIBE"
          : "Je aanvraag is ingetrokken",
      });
    } catch {
      toast.show({
        message: ask
          ? "Aanvragen is niet gelukt. Probeer het opnieuw."
          : "Intrekken is niet gelukt. Probeer het opnieuw.",
        symbol: "exclamationmark.triangle",
      });
    } finally {
      setBusy(false);
    }
  };

  const version = Constants.expoConfig?.version ?? "onbekend";
  const platform =
    Platform.OS === "ios"
      ? "iPhone"
      : Platform.OS === "android"
        ? "Android"
        : "voorvertoning";

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          ...readable,
          paddingHorizontal: 20,
          paddingBottom: insets.bottom + 32,
        }}
      >
        <Section title="Profiel">
          {!form ? (
            <View className="-mx-margin">
              <LoadState
                load={account.load}
                retry={account.retry}
                rows={3}
                label="Accountgegevens laden"
              />
            </View>
          ) : (
            <>
              {photo.data ? (
                <ProfilePhoto
                  name={`${form.firstName} ${form.lastName}`.trim() || photo.data.email}
                  avatar={photo.data.avatar}
                  note="HIBE ziet deze foto bij je berichten en opmerkingen."
                  onSaved={photo.setData}
                />
              ) : null}
              <Text className="text-muted-foreground">{profile?.email}</Text>
              <Input
                accessibilityLabel="Voornaam"
                placeholder="Voornaam"
                placeholderTextColor={colors.mutedForeground}
                value={form.firstName}
                onChangeText={(firstName) => setForm({ ...form, firstName })}
                textContentType="givenName"
                autoComplete="given-name"
                maxLength={80}
                className={field}
              />
              <Input
                accessibilityLabel="Achternaam"
                placeholder="Achternaam"
                placeholderTextColor={colors.mutedForeground}
                value={form.lastName}
                onChangeText={(lastName) => setForm({ ...form, lastName })}
                textContentType="familyName"
                autoComplete="family-name"
                maxLength={80}
                className={field}
              />
              <Input
                accessibilityLabel="Telefoonnummer"
                placeholder="Telefoonnummer"
                placeholderTextColor={colors.mutedForeground}
                value={form.phone}
                onChangeText={(phone) => setForm({ ...form, phone })}
                keyboardType="phone-pad"
                textContentType="telephoneNumber"
                autoComplete="tel"
                maxLength={20}
                className={field}
              />
              {problem ? (
                <Text className="text-destructive">{problem}</Text>
              ) : null}
              <Button onPress={() => void saveProfile()} disabled={saving}>
                {saving ? "Bezig met opslaan…" : "Opslaan"}
              </Button>
            </>
          )}
        </Section>

        <Section title="Meldingen">
          {!pushSupported ? (
            <Text className="text-muted-foreground">
              Meldingen werken nu alleen op een iPhone. Je keuzes hieronder
              worden wel bewaard.
            </Text>
          ) : !permission.allowed ? (
            <View className="gap-stack">
              <Text className="text-muted-foreground">
                Meldingen staan uit voor HIBE op deze telefoon. Zet ze aan om
                hieronder te kiezen wat je wilt ontvangen.
              </Text>
              <Button
                variant="tinted"
                className="min-h-[44px]"
                onPress={() =>
                  void (permission.state === "denied"
                    ? permission.openSettings()
                    : permission.ask())
                }
              >
                Meldingen aanzetten
              </Button>
            </View>
          ) : null}
          {data ? (
            <Lined>
              {PUSH.map((p) => (
                <Toggle
                  key={p.key}
                  label={p.label}
                  detail={p.detail}
                  value={data.push[p.key]}
                  onChange={(v) => void setPush(p.key, v)}
                />
              ))}
              {profile ? (
                <Toggle
                  label="Mail bij een nieuwe video"
                  detail="Ook een mail als er een video klaarstaat om goed te keuren"
                  value={profile.notifyNewVideo}
                  onChange={(v) => void setMail(v)}
                />
              ) : null}
            </Lined>
          ) : (
            <View className="-mx-margin">
              <LoadState
                load={load}
                retry={retry}
                rows={4}
                label="Instellingen laden"
              />
            </View>
          )}
        </Section>

        <Section title="Weergave">
          <SegmentedControl
            options={APPEARANCE}
            value={appearance}
            onChange={setAppearance}
          />
          <Text className="text-muted-foreground">
            {APPEARANCE_DETAIL[appearance]}
          </Text>
        </Section>

        <Section title="Beveiliging">
          <Lined>
            <Toggle
              label="Alleen via wifi downloaden"
              detail="Video's zijn groot; zo gaat het niet van je databundel"
              value={device.wifiOnly}
              onChange={(v) => setDeviceSetting("wifiOnly", v)}
            />
          </Lined>
          <PasswordForm />
        </Section>

        <Section title="Hulp">
          <View className="-mx-margin">
            <HelpRows>
              <ListRow
                title="Chat met HIBE"
                onPress={() => router.navigate("/chat")}
              />
              {contact?.email ? (
                <ListRow
                  title="Mail HIBE"
                  caption={contact.email}
                  label={`Mail HIBE, ${contact.email}`}
                  onPress={() =>
                    void open(
                      `mailto:${contact.email}`,
                      "Er is geen mail-app gevonden op deze telefoon.",
                    )
                  }
                />
              ) : null}
              {contact?.phone ? (
                <ListRow
                  title="Bel HIBE"
                  caption={contact.phone}
                  label={`Bel HIBE, ${contact.phone}`}
                  onPress={() =>
                    void open(
                      `tel:${contact.phone?.replace(/[^+0-9]/g, "")}`,
                      "Bellen lukt niet op dit toestel.",
                    )
                  }
                />
              ) : null}
              <ListRow
                title="Privacybeleid"
                onPress={() => void openPrivacy()}
              />
              <ListRow
                title="Versie"
                value={`${version} (${platform})`}
                label={`Versie ${version}, ${platform}`}
              />
            </HelpRows>
          </View>
        </Section>

        <View className="gap-item pt-group">
          <Button
            variant="tinted"
            className="min-h-[44px]"
            onPress={() => void signOutThisPhone()}
          >
            Uitloggen
          </Button>
          {data?.deletionRequestedAt ? (
            <>
              <Text className="text-muted-foreground">
                {`Je hebt op ${fmtDay(data.deletionRequestedAt)} gevraagd om je account te verwijderen. HIBE verwerkt je aanvraag; tot die tijd kun je de app blijven gebruiken.`}
              </Text>
              <Button
                variant="tinted"
                className="min-h-[44px]"
                disabled={busy}
                onPress={() => void changeDeletion(false)}
              >
                Aanvraag intrekken
              </Button>
            </>
          ) : confirming ? (
            <View className="gap-item rounded-card bg-card p-inset">
              <Text className="font-strong">Account laten verwijderen?</Text>
              <Text className="text-muted-foreground">
                HIBE verwijdert je account en je persoonlijke gegevens. Daarna
                kun je niet meer inloggen en dit is niet terug te draaien. De
                video's en cijfers van je bedrijf blijven bij HIBE.
              </Text>
              <View className="flex-row gap-item">
                <Button
                  variant="tinted"
                  className="min-h-[44px] flex-1"
                  disabled={busy}
                  onPress={() => setConfirming(false)}
                >
                  Annuleer
                </Button>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ja, aanvragen"
                  disabled={busy}
                  onPress={() => void changeDeletion(true)}
                  className="min-h-[44px] flex-1 items-center justify-center rounded-control bg-destructive px-inset active:opacity-80"
                >
                  <Text className="font-strong text-destructive-foreground">
                    {busy ? "Bezig…" : "Ja, aanvragen"}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <>
              <Text className="text-muted-foreground">
                Vraag HIBE om je account en je persoonlijke gegevens te
                verwijderen.
              </Text>
              <Pressable
                accessibilityRole="button"
                disabled={!data}
                onPress={() => setConfirming(true)}
                className="min-h-[44px] items-center justify-center rounded-control border-hairline border-border px-inset active:opacity-60"
              >
                <Text className="font-strong text-destructive">
                  Account verwijderen
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
