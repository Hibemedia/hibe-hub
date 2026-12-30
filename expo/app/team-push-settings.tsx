import { Children, type ReactNode, useState } from "react";
import { View } from "react-native";

import { LoadState, ScreenList, useLoad } from "@/components/ClientScreen";
import { Stepper } from "@/components/native/Stepper";
import { Toggle } from "@/components/native/Toggle";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getTeamPushSettings, updateTeamPushSettings, type GetTeamPushSettingsOutput } from "@/lib/api.gen";
import { useNotificationPermission } from "@/lib/os/notifications";
import { pushSupported, registerThisPhone } from "@/lib/push";

type Settings = GetTeamPushSettingsOutput;
type Kind = keyof Settings["kinds"];

const KINDS: { key: Kind; label: string; detail: string }[] = [
  { key: "clientChat", label: "Bericht van een klant", detail: "Een klant schrijft in de Klantchat" },
  { key: "teamChat", label: "Teamchat", detail: "Iemand noemt je of stuurt je een direct bericht" },
  { key: "clientVideo", label: "Feedback of goedkeuring", detail: "Een klant reageert op een video waar jij aan werkt" },
  { key: "assigned", label: "Aan mij toegewezen", detail: "Een edit of taak voor jou" },
  { key: "internalReview", label: "Interne controle", detail: "Een video staat klaar om te controleren" },
  { key: "request", label: "Nieuwe aanvraag", detail: "Via de website van HIBE" },
  { key: "shootChange", label: "Draaidag gewijzigd", detail: "Je bent ingepland, of datum, tijd of plek verandert" },
  { key: "shootReminder", label: "Herinnering aan een draaidag", detail: "De werkdag ervoor om 16:00" },
];

// The steppers count half hours: 38 is 19:00.
const toSlot = (time: string) => Number(time.slice(0, 2)) * 2 + (Number(time.slice(3, 5)) >= 30 ? 1 : 0);
const toTime = (slot: number) => `${String(Math.floor(slot / 2)).padStart(2, "0")}:${slot % 2 ? "30" : "00"}`;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-item pt-group">
      <Text variant="caption" className="font-strong">
        {title}
      </Text>
      <View>
        {Children.toArray(children).map((row, i) => (
          <View key={i} className="border-b-hairline border-border py-item">
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

export default function TeamPushSettingsScreen() {
  const toast = useToast();
  const permission = useNotificationPermission();
  const { load, data, setData, retry } = useLoad(() => getTeamPushSettings(), "Je instellingen konden niet worden opgehaald.");
  const [busy, setBusy] = useState(false);

  // The switch moves at once; the server is told afterwards and a failure puts it back.
  const save = async (next: Settings, patch: Parameters<typeof updateTeamPushSettings>[0]) => {
    if (!data) return;
    const before = data;
    setData(next);
    try {
      await updateTeamPushSettings(patch);
    } catch {
      setData(before);
      toast.show({ message: "Opslaan is niet gelukt. Probeer het opnieuw.", symbol: "exclamationmark.triangle" });
    }
  };
  const setKind = (key: Kind, on: boolean) => data && void save({ ...data, kinds: { ...data.kinds, [key]: on } }, { kinds: { [key]: on } });
  const setQuiet = (patch: Partial<Settings["quiet"]>) => data && void save({ ...data, quiet: { ...data.quiet, ...patch } }, { quiet: patch });

  const enable = async () => {
    setBusy(true);
    try {
      if ((await permission.ask()) && !(await registerThisPhone())) throw new Error("not registered");
    } catch {
      toast.show({ message: "Meldingen aanzetten is op dit toestel niet gelukt. Probeer het later opnieuw.", symbol: "exclamationmark.triangle" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenList
      title="Meldingen"
      sections={[]}
      keyExtractor={() => ""}
      renderItem={() => <View />}
      header={
        <View className="px-margin">
          <View className="gap-item pt-item">
            {!pushSupported ? (
              <Text className="text-muted-foreground">
                Pushmeldingen werken nu alleen op iPhone. Het belletje op Mijn dag werkt op elk toestel.
              </Text>
            ) : permission.state === "undetermined" ? (
              <>
                <Text className="text-muted-foreground">Meldingen staan op deze telefoon nog niet aan.</Text>
                <Button disabled={busy} onPress={() => void enable()}>
                  {busy ? "Bezig…" : "Meldingen aanzetten"}
                </Button>
              </>
            ) : permission.state === "denied" ? (
              <>
                <Text className="text-muted-foreground">Meldingen staan uit voor deze app. Zet ze aan in de instellingen van je telefoon.</Text>
                <Button variant="tinted" onPress={() => void permission.openSettings()}>
                  Instellingen openen
                </Button>
              </>
            ) : null}
          </View>
          <View className="-mx-margin pt-item">
            <LoadState load={load} retry={retry} label="Instellingen laden" rows={6} />
          </View>
          {data ? (
            <>
              <Section title="Pushmelding bij">
                {KINDS.map((k) => (
                  <Toggle key={k.key} label={k.label} detail={k.detail} value={data.kinds[k.key]} onChange={(on) => setKind(k.key, on)} />
                ))}
              </Section>
              <Section title="Stille uren">
                <Toggle label="Stille uren" detail="Geen pushmeldingen in deze tijd" value={data.quiet.on} onChange={(on) => setQuiet({ on })} />
                {data.quiet.on ? (
                  <Stepper label="Van" value={toSlot(data.quiet.from)} min={0} max={47} onChange={(v) => setQuiet({ from: toTime(v) })} format={toTime} />
                ) : null}
                {data.quiet.on ? (
                  <Stepper label="Tot" value={toSlot(data.quiet.to)} min={0} max={47} onChange={(v) => setQuiet({ to: toTime(v) })} format={toTime} />
                ) : null}
                {data.quiet.on ? (
                  <Toggle label="Ook in het weekend" detail="Zaterdag en zondag de hele dag stil" value={data.quiet.weekend} onChange={(weekend) => setQuiet({ weekend })} />
                ) : null}
              </Section>
              <Text variant="caption" className="pt-item">
                Wat binnenkomt tijdens stille uren wordt niet later nagestuurd; je vindt het bij het belletje op Mijn dag.
              </Text>
            </>
          ) : null}
        </View>
      }
    />
  );
}
