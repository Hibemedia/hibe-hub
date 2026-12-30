import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";

import { ListRow, LoadState, ScreenList, useLoad } from "@/components/ClientScreen";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useCover } from "@/components/VideoStill";
import { listTeamClients, type ListTeamClientsOutput } from "@/lib/api.gen";
import { useThemeColors } from "@/lib/theme";

type Client = ListTeamClientsOutput["clients"][number];

export function ClientLogo({ logo, name, size = 44 }: { logo: string | null; name: string; size?: number }) {
  const colors = useThemeColors();
  const image = useCover(logo);
  return image ? (
    <Image source={image} contentFit="cover" style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.muted }} />
  ) : (
    <View className="items-center justify-center rounded-full bg-muted" style={{ width: size, height: size }}>
      <Text className="font-strong">{name.charAt(0).toLocaleUpperCase("nl-NL")}</Text>
    </View>
  );
}

export default function TeamClientsScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { load, data, retry, refresh, refreshing } = useLoad(() => listTeamClients(), "De klanten konden niet worden opgehaald.");
  const [q, setQ] = useState("");
  const words = q.trim().toLocaleLowerCase("nl-NL");
  const rows = (data?.clients ?? []).filter((c) => !words || c.name.toLocaleLowerCase("nl-NL").includes(words));
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScreenList<Client>
        keyboard
        title="Klanten"
        refresh={refresh}
        refreshing={refreshing}
        sections={data ? [{ key: "clients", data: rows }] : []}
        keyExtractor={(c) => c.id}
        header={
          <View className="gap-item pt-item">
            <View className="px-margin">
              <Input accessibilityLabel="Zoek een klant" placeholder="Zoek een klant" placeholderTextColor={colors.mutedForeground} value={q} onChangeText={setQ} className="bg-card font-body" />
            </View>
            <LoadState load={load} retry={retry} label="Klanten laden" rows={6} />
            {data && rows.length === 0 ? (
              <View className="px-margin">
                <Text className="text-muted-foreground">Geen klant gevonden.</Text>
              </View>
            ) : null}
          </View>
        }
        renderItem={(c) => (
          <ListRow
            title={c.name}
            caption={[c.videoOnly ? "Alleen video's" : "Volledig pakket", c.toReview ? `${c.toReview} te beoordelen` : null, c.atClient ? `${c.atClient} bij klant` : null].filter(Boolean).join(" · ")}
            lines={1}
            leading={<ClientLogo logo={c.logo} name={c.name} />}
            onPress={() => router.push({ pathname: "/team-client/[id]", params: { id: c.id } })}
          />
        )}
      />
    </KeyboardAvoidingView>
  );
}
