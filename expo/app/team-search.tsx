import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";

import { ListRow, ScreenList } from "@/components/ClientScreen";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { searchTeam, type SearchTeamOutput } from "@/lib/api.gen";
import { useThemeColors } from "@/lib/theme";

type Row = { kind: "client"; item: SearchTeamOutput["clients"][number] } | { kind: "video"; item: SearchTeamOutput["videos"][number] };

export default function TeamSearchScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<SearchTeamOutput | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const latest = useRef(0);
  const text = q.trim();

  // Searches a moment after typing stops; an older answer never replaces a newer one.
  useEffect(() => {
    if (text.length < 2) {
      setFound(null);
      setState("idle");
      return;
    }
    const run = ++latest.current;
    setState("busy");
    const timer = setTimeout(() => {
      searchTeam({ q: text })
        .then((result) => {
          if (run !== latest.current) return;
          setFound(result);
          setState("idle");
        })
        .catch(() => {
          if (run === latest.current) setState("failed");
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [text]);

  const nothing = found && found.clients.length === 0 && found.videos.length === 0;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScreenList<Row>
        keyboard
        title="Zoeken"
        sections={
          found
            ? [
                ...(found.clients.length ? [{ key: "clients", title: "Klanten", data: found.clients.map((item): Row => ({ kind: "client", item })) }] : []),
                ...(found.videos.length ? [{ key: "videos", title: "Video's", data: found.videos.map((item): Row => ({ kind: "video", item })) }] : []),
              ]
            : []
        }
        keyExtractor={(r) => `${r.kind}:${r.item.id}`}
        header={
          <View className="gap-item px-margin pt-item">
            <Input
              autoFocus
              accessibilityLabel="Zoek op klant of video"
              placeholder="Zoek op klant of video"
              placeholderTextColor={colors.mutedForeground}
              value={q}
              onChangeText={setQ}
              returnKeyType="search"
              autoCorrect={false}
              className="bg-card font-body"
            />
            <Text className="text-muted-foreground">
              {state === "failed"
                ? "Zoeken is niet gelukt. Typ opnieuw om het nog eens te proberen."
                : text.length < 2
                  ? "Typ minstens twee letters."
                  : state === "busy" && !found
                    ? "Zoeken…"
                    : nothing
                      ? `Niets gevonden voor "${text}".`
                      : ""}
            </Text>
          </View>
        }
        renderItem={(r) =>
          r.kind === "client" ? (
            <ListRow title={r.item.name} lines={1} onPress={() => router.push({ pathname: "/team-client/[id]", params: { id: r.item.id } })} />
          ) : (
            <ListRow title={r.item.title} caption={`${r.item.client} · ${r.item.step}`} lines={2} onPress={() => router.push({ pathname: "/review/[id]", params: { id: r.item.id } })} />
          )
        }
      />
    </KeyboardAvoidingView>
  );
}
