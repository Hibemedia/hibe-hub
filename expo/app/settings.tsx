import Constants from "expo-constants";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { type ReactNode, useEffect, useState } from "react";
import { Linking, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ListRow, LoadState, useLoad } from "@/components/ClientScreen";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Toggle } from "@/components/native/Toggle";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import {
  cancelAccountDeletion,
  getAppLinks,
  getClientSettings,
  type GetClientSettingsOutput,
  requestAccountDeletion,
  updateClientSettings,
} from "@/lib/api.gen";
import { type Appearance, setAppearance, useAppearance } from "@/lib/appearance";
import { lockAvailability, lockName, restoreDeviceSettings, setDeviceSetting, unlock, useDeviceSettings } from "@/lib/device-settings";
import { fmtDay } from "@/lib/format";
import { readable } from "@/lib/layout";
import { useNotificationPermission } from "@/lib/os/notifications";
import { pushSupported } from "@/lib/push";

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
  { key: "newVideo", label: "Nieuwe video om te beoordelen", detail: "Als HIBE een video voor je klaarzet" },
  { key: "chat", label: "Chatbericht van HIBE", detail: "Als HIBE je een bericht stuurt" },
  { key: "moment", label: "Contentmoment", detail: "Als een moment is bevestigd of gewijzigd" },
  { key: "post", label: "Post geplaatst", detail: "Als er een nieuwe post online staat" },
  { key: "monthly", label: "Maandelijkse samenvatting", detail: "Op de eerste van de maand je resultaten van de maand ervoor" },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-item pt-group">
      <Text variant="caption" className="font-strong">
        {title}
      </Text>
      {children}
    </View>
  );
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const appearance = useAppearance();
  const device = useDeviceSettings();
  const permission = useNotificationPermission();
  const { load, data, retry, setData } = useLoad(getClientSettings, "Je instellingen konden niet worden opgehaald.");
  const [lockProblem, setLockProblem] = useState<string | null>(null);
  const [contact, setContact] = useState<{ privacyUrl: string; email: string | null; phone: string | null } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void restoreDeviceSettings();
    void lockAvailability().then((a) => setLockProblem(a.ok ? null : a.reason));
    getAppLinks()
      .then((l) => setContact({ privacyUrl: l.privacyUrl, email: l.supportEmail ?? null, phone: l.supportPhone ?? null }))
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
      toast.show({ message: "Opslaan is niet gelukt. Probeer het opnieuw.", symbol: "exclamationmark.triangle" });
    }
  };

  // Turning the lock on asks for it once, so nobody locks themselves out with a lock that does not work.
  const setLock = async (value: boolean) => {
    if (value && !(await unlock())) return;
    setDeviceSetting("lock", value);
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
      await WebBrowser.openBrowserAsync(contact?.privacyUrl ?? (await getAppLinks()).privacyUrl);
    } catch {
      toast.show({ message: "Het privacybeleid kon niet worden geopend. Probeer het later opnieuw.", symbol: "exclamationmark.triangle" });
    }
  };

  const changeDeletion = async (ask: boolean) => {
    if (!data || busy) return;
    setBusy(true);
    try {
      const answer = ask ? await requestAccountDeletion() : await cancelAccountDeletion();
      setData({ ...data, deletionRequestedAt: answer.deletionRequestedAt });
      setConfirming(false);
      toast.show({ message: ask ? "Je aanvraag is verstuurd naar HIBE" : "Je aanvraag is ingetrokken" });
    } catch {
      toast.show({ message: ask ? "Aanvragen is niet gelukt. Probeer het opnieuw." : "Intrekken is niet gelukt. Probeer het opnieuw.", symbol: "exclamationmark.triangle" });
    } finally {
      setBusy(false);
    }
  };

  const version = Constants.expoConfig?.version ?? "onbekend";
  const platform = Platform.OS === "ios" ? "iPhone" : Platform.OS === "android" ? "Android" : "voorvertoning";

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingBottom: insets.bottom + 32 }}
    >
      <Section title="Meldingen">
        {!pushSupported ? (
          <Text className="text-muted-foreground">Meldingen werken nu alleen op een iPhone. Je keuzes hieronder worden wel bewaard.</Text>
        ) : !permission.allowed ? (
          <View className="gap-stack">
            <Text className="text-muted-foreground">Meldingen staan uit voor HIBE Hub op deze telefoon. Zet ze aan om hieronder te kiezen wat je wilt ontvangen.</Text>
            <Button variant="tinted" className="min-h-[44px]" onPress={() => void (permission.state === "denied" ? permission.openSettings() : permission.ask())}>
              Meldingen aanzetten
            </Button>
          </View>
        ) : null}
        {data ? (
          PUSH.map((p) => <Toggle key={p.key} label={p.label} detail={p.detail} value={data.push[p.key]} onChange={(v) => void setPush(p.key, v)} />)
        ) : (
          <View className="-mx-margin">
            <LoadState load={load} retry={retry} rows={4} label="Instellingen laden" />
          </View>
        )}
      </Section>

      <Section title="Weergave">
        <SegmentedControl options={APPEARANCE} value={appearance} onChange={setAppearance} />
        <Text className="text-muted-foreground">{APPEARANCE_DETAIL[appearance]}</Text>
      </Section>

      <Section title="Beveiliging">
        <Toggle
          label="App vergrendelen"
          detail={lockProblem ?? `Ontgrendel met ${lockName} als je de app opent`}
          value={device.lock}
          disabled={!!lockProblem && !device.lock}
          onChange={(v) => void setLock(v)}
        />
      </Section>

      <Section title="Downloads">
        <Toggle
          label="Alleen via wifi downloaden"
          detail="Video's zijn groot; zo gaat het niet van je databundel"
          value={device.wifiOnly}
          onChange={(v) => setDeviceSetting("wifiOnly", v)}
        />
      </Section>

      <Section title="Hulp en contact">
        <View className="-mx-margin">
          <ListRow title="Chat met HIBE" onPress={() => router.navigate("/chat")} />
          {contact?.email ? (
            <ListRow title="Mail HIBE" caption={contact.email} label={`Mail HIBE, ${contact.email}`} onPress={() => void open(`mailto:${contact.email}`, "Er is geen mail-app gevonden op deze telefoon.")} />
          ) : null}
          {contact?.phone ? (
            <ListRow title="Bel HIBE" caption={contact.phone} label={`Bel HIBE, ${contact.phone}`} onPress={() => void open(`tel:${contact.phone?.replace(/[^+0-9]/g, "")}`, "Bellen lukt niet op dit toestel.")} />
          ) : null}
        </View>
      </Section>

      <Section title="Over de app">
        <View className="-mx-margin">
          <ListRow title="Privacybeleid" onPress={() => void openPrivacy()} />
          <ListRow title="Versie" value={`${version} (${platform})`} label={`Versie ${version}, ${platform}`} />
        </View>
      </Section>

      <Section title="Account verwijderen">
        {data?.deletionRequestedAt ? (
          <>
            <Text className="text-muted-foreground">
              {`Je hebt op ${fmtDay(data.deletionRequestedAt)} gevraagd om je account te verwijderen. HIBE verwerkt je aanvraag; tot die tijd kun je de app blijven gebruiken.`}
            </Text>
            <Button variant="tinted" className="min-h-[44px]" disabled={busy} onPress={() => void changeDeletion(false)}>
              Aanvraag intrekken
            </Button>
          </>
        ) : confirming ? (
          <View className="gap-item rounded-card bg-card p-inset">
            <Text className="font-strong">Account laten verwijderen?</Text>
            <Text className="text-muted-foreground">
              HIBE verwijdert je account en je persoonlijke gegevens. Daarna kun je niet meer inloggen en dit is niet terug te draaien. De video's en cijfers van je bedrijf blijven bij HIBE.
            </Text>
            <View className="flex-row gap-item">
              <Button variant="tinted" className="min-h-[44px] flex-1" disabled={busy} onPress={() => setConfirming(false)}>
                Annuleer
              </Button>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ja, aanvragen"
                disabled={busy}
                onPress={() => void changeDeletion(true)}
                className="min-h-[44px] flex-1 items-center justify-center rounded-control bg-destructive px-inset active:opacity-80"
              >
                <Text className="font-strong text-destructive-foreground">{busy ? "Bezig…" : "Ja, aanvragen"}</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <>
            <Text className="text-muted-foreground">Vraag HIBE om je account en je persoonlijke gegevens te verwijderen.</Text>
            <Pressable
              accessibilityRole="button"
              disabled={!data}
              onPress={() => setConfirming(true)}
              className="min-h-[44px] items-center justify-center rounded-control border-hairline border-border px-inset active:opacity-60"
            >
              <Text className="font-strong text-destructive">Account verwijderen</Text>
            </Pressable>
          </>
        )}
      </Section>
    </ScrollView>
  );
}
