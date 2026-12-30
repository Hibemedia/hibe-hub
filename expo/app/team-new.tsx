import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";

import { ChoiceField } from "@/components/Choice";
import { ListRow, LoadState, ScreenList, useLoad } from "@/components/ClientScreen";
import { DateField } from "@/components/native/DateField";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { ApiError, createTeamEdit, createTeamEvent, createTeamMoment, createTeamTask, getTeamLookups } from "@/lib/api.gen";
import { fileSize } from "@/lib/chat-files";
import { useMe } from "@/lib/me";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { pickVideo, type PickedVideo } from "@/lib/video-pick";
import { uploadVideo, VIDEO_MAX } from "@/lib/video-upload";

type Kind = "upload" | "edit" | "task" | "event" | "moment";
const KINDS: { kind: Kind; title: string; caption: string; symbol: Parameters<typeof symbolProps>[0]; save: string }[] = [
  { kind: "upload", title: "Video uploaden", caption: "Komt bij Interne controle", symbol: "video", save: "Uploaden" },
  { kind: "edit", title: "Nieuwe edit", caption: "Voor de montageplanning", symbol: "scissors", save: "Edit toevoegen" },
  { kind: "task", title: "Taak", caption: "Voor jezelf of een collega", symbol: "checklist", save: "Taak toevoegen" },
  { kind: "event", title: "Agenda-item", caption: "Afspraak of vakantie", symbol: "calendar", save: "In de agenda zetten" },
  { kind: "moment", title: "Contentmoment", caption: "Draaidag bij een klant", symbol: "person.2", save: "Contentmoment toevoegen" },
];

const two = (n: number) => String(n).padStart(2, "0");
const toDay = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const WHEN = [
  { value: "none", label: "Geen datum" },
  { value: "today", label: "Vandaag" },
  { value: "tomorrow", label: "Morgen" },
  { value: "pick", label: "Kies een datum" },
];

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="gap-inline">
      <Text variant="caption" className="font-strong">
        {label}
      </Text>
      {children}
    </View>
  );
}

export default function TeamNewScreen() {
  const router = useRouter();
  const toast = useToast();
  const colors = useThemeColors();
  const { kind } = useLocalSearchParams<{ kind?: Kind }>();
  const chosen = KINDS.find((k) => k.kind === kind);
  const { load: who } = useMe();
  const me = who.state === "ready" ? who.me.id : "";
  const lookups = useLoad(() => getTeamLookups(), "De keuzes konden niet worden opgehaald.");
  const clients = lookups.data?.clients ?? [];
  const people = lookups.data?.people ?? [];

  const [title, setTitle] = useState("");
  const [client, setClient] = useState("none");
  const [person, setPerson] = useState("none");
  const [when, setWhen] = useState(kind === "task" ? "today" : "none");
  const [date, setDate] = useState(() => new Date());
  const [endDate, setEndDate] = useState(() => new Date());
  const [time, setTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [place, setPlace] = useState("");
  const [eventKind, setEventKind] = useState("meeting");
  const [option, setOption] = useState("confirmed");
  const [video, setVideo] = useState<PickedVideo | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // A message about what is missing goes away as soon as the form changes.
  useEffect(() => setProblem(null), [title, client, time, endTime, video, date, endDate]);

  if (!chosen) {
    return (
      <ScreenList
        title="Nieuw"
        sections={[{ key: "kinds", data: KINDS }]}
        keyExtractor={(k) => k.kind}
        header={<View className="pt-item" />}
        renderItem={(k) => (
          <ListRow
            title={k.title}
            caption={k.caption}
            lines={1}
            onPress={() => router.push({ pathname: "/team-new", params: { kind: k.kind } })}
            leading={
              <View className="h-[40px] w-[40px] items-center justify-center rounded-control bg-muted">
                <SymbolView {...symbolProps(k.symbol)} size={20} tintColor={colors.foreground} />
              </View>
            }
          />
        )}
      />
    );
  }

  const k = chosen.kind;
  const needsClient = k === "upload" || k === "edit" || k === "moment";
  const optionalDay = () => {
    if (when === "none") return undefined;
    if (when === "today") return toDay(new Date());
    if (when === "tomorrow") return toDay(new Date(Date.now() + 86_400_000));
    return toDay(date);
  };

  const check = (): string | null => {
    if (!title.trim()) return "Vul een titel in.";
    if (needsClient && client === "none") return "Kies een klant.";
    if (time && !CLOCK.test(time)) return "Schrijf de tijd als 09:00.";
    if (endTime && !CLOCK.test(endTime)) return "Schrijf de eindtijd als 17:00.";
    if (k === "event" && eventKind === "vacation" && toDay(endDate) < toDay(date)) return "De einddatum ligt voor de begindatum.";
    if (k === "upload" && !video) return "Kies eerst een video.";
    if (k === "upload" && video && video.size > VIDEO_MAX) return "Deze video is groter dan 5 GB. Upload hem via hibespace.com.";
    return null;
  };

  const choose = async () => {
    const picked = await pickVideo();
    if (picked === "unavailable") toast.show({ message: "Werk de app bij om video's te kunnen kiezen.", symbol: "exclamationmark.triangle" });
    else if (picked) {
      setVideo(picked);
      if (!title.trim()) setTitle(picked.name.replace(/\.[^.]+$/, ""));
    }
  };

  const save = async () => {
    const wrong = check();
    setProblem(wrong);
    if (wrong || busy) return;
    setBusy(true);
    try {
      const text = title.trim();
      const where = place.trim();
      if (k === "task") {
        const day = optionalDay();
        await createTeamTask({ title: text, ...(day ? { dueDate: day } : {}), ...(client !== "none" ? { clientId: client } : {}), ...(person !== "none" && person !== me ? { assigneeId: person } : {}) });
        toast.show({ message: "Taak toegevoegd", symbol: "checkmark" });
      } else if (k === "edit") {
        const day = optionalDay();
        await createTeamEdit({ clientId: client, title: text, ...(person !== "none" ? { editorId: person } : {}), ...(day ? { deadline: day } : {}) });
        toast.show({ message: "Edit toegevoegd", symbol: "checkmark" });
      } else if (k === "event") {
        const meeting = eventKind === "meeting";
        await createTeamEvent({
          kind: meeting ? "meeting" : "vacation", title: text, date: toDay(date),
          ...(meeting ? {} : { endDate: toDay(endDate) }), ...(meeting && time ? { startTime: time } : {}), ...(meeting && endTime ? { endTime } : {}), ...(where ? { location: where } : {}),
        });
        toast.show({ message: "In de agenda gezet", symbol: "checkmark" });
      } else if (k === "moment") {
        await createTeamMoment({ clientId: client, title: text, date: toDay(date), ...(time ? { time } : {}), ...(where ? { location: where } : {}), option: option === "option" });
        toast.show({ message: "Contentmoment toegevoegd", symbol: "checkmark" });
      } else if (video) {
        setProgress(0);
        const id = await uploadVideo(video, { clientId: client, title: text }, setProgress);
        toast.show({ message: "Video staat bij Interne controle", symbol: "checkmark" });
        router.replace({ pathname: "/review/[id]", params: { id } });
        return;
      }
      router.back();
    } catch (error) {
      setProblem(
        error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 401 && error.message
          ? error.message
          : k === "upload"
            ? "Uploaden is niet gelukt; er is niets opgeslagen. Probeer het opnieuw."
            : "Opslaan is niet gelukt. Probeer het opnieuw.",
      );
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const clientOptions = [...(needsClient ? [] : [{ value: "none", label: "Geen klant" }]), ...clients.map((c) => ({ value: c.id, label: c.name }))];
  const input = "bg-card font-body";
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Stack.Screen options={{ title: "" }} />
      <ScreenList
        keyboard
        title={chosen.title}
        sections={[]}
        keyExtractor={() => ""}
        renderItem={() => <View />}
        header={
          <View className="gap-item px-margin pt-item">
            {lookups.load.state !== "ready" ? (
              <View className="-mx-margin">
                <LoadState load={lookups.load} retry={lookups.retry} label="Keuzes laden" rows={3} />
              </View>
            ) : null}
            {k === "event" ? (
              <ChoiceField label="Soort" value={eventKind} onChange={setEventKind} options={[{ value: "meeting", label: "Afspraak" }, { value: "vacation", label: "Vakantie" }]} />
            ) : null}
            {k !== "event" ? <ChoiceField label="Klant" value={client} onChange={setClient} options={clientOptions} /> : null}
            {k === "upload" ? (
              <Field label="Video">
                <Button variant="tinted" disabled={busy} onPress={() => void choose()}>
                  {video ? "Andere video kiezen" : "Video kiezen"}
                </Button>
                {video ? (
                  <Text className="text-muted-foreground" numberOfLines={2}>
                    {video.name}
                    {video.size ? ` · ${fileSize(video.size)}` : ""}
                  </Text>
                ) : null}
              </Field>
            ) : null}
            <Field label="Titel">
              <Input accessibilityLabel="Titel" placeholder={k === "task" ? "Wat moet er gebeuren?" : "Titel"} placeholderTextColor={colors.mutedForeground} value={title} onChangeText={setTitle} maxLength={200} className={input} />
            </Field>
            {k === "edit" ? (
              <ChoiceField label="Editor" value={person} onChange={setPerson} options={[{ value: "none", label: "Nog geen editor" }, ...people.map((p) => ({ value: p.id, label: p.name }))]} />
            ) : null}
            {k === "task" && lookups.data?.canAssignTasks ? (
              <ChoiceField label="Voor" value={person} onChange={setPerson} options={[{ value: "none", label: "Mijzelf" }, ...people.filter((p) => p.id !== me).map((p) => ({ value: p.id, label: p.name }))]} />
            ) : null}
            {k === "task" || k === "edit" ? <ChoiceField label={k === "edit" ? "Deadline" : "Wanneer"} value={when} onChange={setWhen} options={WHEN} /> : null}
            {((k === "task" || k === "edit") && when === "pick") || k === "event" || k === "moment" ? <DateField label={k === "event" && eventKind === "vacation" ? "Van" : "Datum"} value={date} onChange={setDate} /> : null}
            {k === "event" && eventKind === "vacation" ? <DateField label="Tot en met" value={endDate} onChange={setEndDate} /> : null}
            {k === "moment" || (k === "event" && eventKind === "meeting") ? (
              <View className="flex-row gap-stack">
                <View className="flex-1">
                  <Field label={k === "moment" ? "Tijd" : "Begintijd"}>
                    <Input accessibilityLabel={k === "moment" ? "Tijd" : "Begintijd"} placeholder="09:00" placeholderTextColor={colors.mutedForeground} value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" maxLength={5} className={input} />
                  </Field>
                </View>
                {k === "event" ? (
                  <View className="flex-1">
                    <Field label="Eindtijd">
                      <Input accessibilityLabel="Eindtijd" placeholder="10:00" placeholderTextColor={colors.mutedForeground} value={endTime} onChangeText={setEndTime} keyboardType="numbers-and-punctuation" maxLength={5} className={input} />
                    </Field>
                  </View>
                ) : null}
              </View>
            ) : null}
            {k === "moment" || k === "event" ? (
              <Field label="Locatie">
                <Input accessibilityLabel="Locatie" placeholder="Waar?" placeholderTextColor={colors.mutedForeground} value={place} onChangeText={setPlace} maxLength={200} className={input} />
              </Field>
            ) : null}
            {k === "moment" ? (
              <ChoiceField label="Status" value={option} onChange={setOption} options={[{ value: "confirmed", label: "Bevestigd" }, { value: "option", label: "In optie" }]} />
            ) : null}
            {problem ? <Text className="text-destructive">{problem}</Text> : null}
            {progress !== null ? (
              <View className="gap-inline" accessibilityLabel={`Uploaden, ${Math.round(progress * 100)} procent`}>
                <View className="h-[6px] overflow-hidden rounded-full bg-muted">
                  <View className="h-[6px] rounded-full bg-accent" style={{ width: `${Math.round(progress * 100)}%` }} />
                </View>
                <Text variant="caption">Uploaden: {Math.round(progress * 100)}%. Houd de app open.</Text>
              </View>
            ) : null}
            <Button disabled={busy} onPress={() => void save()}>
              {busy ? "Bezig…" : chosen.save}
            </Button>
          </View>
        }
      />
    </KeyboardAvoidingView>
  );
}
