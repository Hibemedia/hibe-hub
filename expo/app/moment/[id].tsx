import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadState, Tag, type Load } from "@/components/ClientScreen";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { addClientMomentComment, listClientMomentComments, listClientMoments, type ListClientMomentCommentsOutput } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { knownMoment, type Moment, rememberMoments } from "@/lib/moments-store";
import { useThemeColors } from "@/lib/theme";

type Comment = ListClientMomentCommentsOutput["comments"][number];
type Sent = Comment & { pending?: boolean; failed?: boolean };

const stamp = (iso: string) => {
  const d = new Date(iso);
  const months = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
  return `${d.getDate()} ${months[d.getMonth()] ?? ""}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

function Block({ title, text }: { title: string; text: string }) {
  return (
    <View className="gap-inline pt-group">
      <Text variant="caption" className="font-strong">
        {title}
      </Text>
      <Text>{text}</Text>
    </View>
  );
}

export default function MomentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const [moment, setMoment] = useState<Load<Moment>>(() => {
    const m = knownMoment(id);
    return m ? { state: "ready", data: m } : { state: "loading" };
  });
  const [comments, setComments] = useState<Load<Sent[]>>({ state: "loading" });
  const [text, setText] = useState("");

  const fetchMoment = useCallback(async () => {
    try {
      const { moments } = await listClientMoments();
      rememberMoments(moments);
      const m = moments.find((x) => x.id === id);
      setMoment(m ? { state: "ready", data: m } : { state: "failed", message: "Dit contentmoment bestaat niet meer." });
    } catch {
      setMoment({ state: "failed", message: "Dit contentmoment kon niet worden opgehaald." });
    }
  }, [id]);
  const fetchComments = useCallback(async () => {
    try {
      setComments({ state: "ready", data: (await listClientMomentComments({ id })).comments });
    } catch {
      setComments({ state: "failed", message: "De opmerkingen konden niet worden opgehaald." });
    }
  }, [id]);
  useEffect(() => {
    if (!knownMoment(id)) void fetchMoment();
    void fetchComments();
  }, [id, fetchMoment, fetchComments]);

  // The comment shows at once; a failed one stays in place with a way to send it again.
  const send = async (body: string, retryId?: string) => {
    const tempId = retryId ?? `temp-${Date.now()}`;
    const draft: Sent = { id: tempId, author: "Jij", mine: true, text: body, createdAt: new Date().toISOString(), pending: true };
    setComments((c) => ({ state: "ready", data: [...(c.state === "ready" ? c.data.filter((x) => x.id !== tempId) : []), draft] }));
    try {
      const { comment } = await addClientMomentComment({ id, text: body });
      setComments((c) => (c.state === "ready" ? { state: "ready", data: c.data.map((x) => (x.id === tempId ? comment : x)) } : c));
    } catch {
      setComments((c) => (c.state === "ready" ? { state: "ready", data: c.data.map((x) => (x.id === tempId ? { ...draft, pending: false, failed: true } : x)) } : c));
    }
  };
  const submit = () => {
    const body = text.trim();
    if (!body) return;
    setText("");
    void send(body);
  };

  const m = moment.state === "ready" ? moment.data : null;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        className="flex-1 bg-background"
        data={comments.state === "ready" ? comments.data : []}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 16, paddingBottom: insets.bottom + 32 }}
        ItemSeparatorComponent={() => <View className="h-item" />}
        renderItem={({ item: c }) => (
          <View className="gap-inline rounded-control bg-card p-item">
            <Text variant="caption">{c.pending ? `${c.author} · bezig met plaatsen` : c.failed ? `${c.author} · niet geplaatst` : `${c.author} · ${stamp(c.createdAt)}`}</Text>
            <Text>{c.text}</Text>
            {c.failed ? (
              <Button variant="tinted" onPress={() => void send(c.text, c.id)}>
                Opnieuw proberen
              </Button>
            ) : null}
          </View>
        )}
        ListHeaderComponent={
          <View className="pb-item">
            {m ? (
              <>
                <View className="flex-row flex-wrap gap-stack">
                  <Tag tone={m.status === "bevestigd" ? "accent" : "muted"}>{m.statusLabel}</Tag>
                  <Tag>{m.typeLabel}</Tag>
                </View>
                <Text className="pt-item font-display text-[28px] leading-[34px]">{m.title}</Text>
                <Text className="pt-stack text-muted-foreground">
                  {m.dateLabel}
                  {m.time ? `, ${m.time}` : ""}
                </Text>
                {m.location ? <Text className="text-muted-foreground">{m.location}</Text> : null}
                {m.crew.length > 0 ? <Block title="Wie er komt" text={m.crew.join(", ")} /> : null}
                {m.attendees.length > 0 ? <Block title="Aanwezigen" text={m.attendees.join(", ")} /> : null}
                {m.script ? <Block title="Script" text={m.script} /> : null}
                {m.scripts.map((s) => (
                  <Block key={s.id} title={`Script: ${s.title}`} text={s.body || "Geen tekst."} />
                ))}
                {m.notes ? <Block title="Notities" text={m.notes} /> : null}
              </>
            ) : (
              <View className="-mx-margin">
                <LoadState load={moment} retry={() => { setMoment({ state: "loading" }); void fetchMoment(); }} label="Contentmoment laden" />
              </View>
            )}
            <Text variant="caption" className="pt-group font-strong">
              Opmerkingen
            </Text>
            {comments.state !== "ready" ? (
              <View className="-mx-margin">
                <LoadState load={comments} retry={() => { setComments({ state: "loading" }); void fetchComments(); }} rows={2} label="Opmerkingen laden" />
              </View>
            ) : comments.data.length === 0 ? (
              <Text className="pt-stack text-muted-foreground">Nog geen opmerkingen.</Text>
            ) : null}
          </View>
        }
        ListFooterComponent={
          m ? (
            <View className="gap-item pt-inset">
              <Input
                accessibilityLabel="Opmerking"
                placeholder="Schrijf een opmerking"
                placeholderTextColor={colors.mutedForeground}
                value={text}
                onChangeText={setText}
                multiline
                maxLength={2000}
                className="min-h-[88px] bg-card font-body"
                style={{ textAlignVertical: "top" }}
              />
              <Button disabled={!text.trim()} onPress={submit} className={text.trim() ? undefined : "opacity-50"}>
                Plaatsen
              </Button>
            </View>
          ) : undefined
        }
      />
    </KeyboardAvoidingView>
  );
}
