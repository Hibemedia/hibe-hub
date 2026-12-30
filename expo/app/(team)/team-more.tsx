import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { ListRow, ScreenList } from "@/components/ClientScreen";
import { Text } from "@/components/ui/Text";
import { UserPhoto } from "@/components/UserPhoto";
import { useMe } from "@/lib/me";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Item = { title: string; caption: string; symbol: Parameters<typeof symbolProps>[0]; href: "/team-socials" | "/team-search" | "/team-clients" | "/team-edits" | "/team-moments" | "/team-scripts" | "/team-requests" | "/team-account" };

const ITEMS: Item[] = [
  { title: "Socials-checklist", caption: "Wat gaat er deze week uit", symbol: "checklist", href: "/team-socials" },
  { title: "Zoeken", caption: "Klanten en video's", symbol: "magnifyingglass", href: "/team-search" },
  { title: "Klanten", caption: "Wat wacht er per klant", symbol: "person.2", href: "/team-clients" },
  { title: "Edits", caption: "Montageplanning, editor en status", symbol: "scissors", href: "/team-edits" },
  { title: "Contentmomenten", caption: "Komende draaidagen", symbol: "calendar", href: "/team-moments" },
  { title: "Scripts", caption: "Scripts van alle klanten", symbol: "doc.text", href: "/team-scripts" },
  { title: "Aanvragen", caption: "Via de website van HIBE", symbol: "tray", href: "/team-requests" },
];

export default function TeamMoreScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { load } = useMe();
  const me = load.state === "ready" ? load.me : null;
  const name = me?.name || me?.firstName || "Mijn account";
  const job = me?.jobTitle || "HIBE-team";
  return (
    <ScreenList<Item>
      tab
      title="Meer"
      sections={[{ key: "menu", data: ITEMS }]}
      keyExtractor={(i) => i.href}
      header={
        <View className="px-margin pb-item pt-item">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${name}, ${job}. Account en instellingen`}
            onPress={() => router.push("/team-account")}
            className="min-h-[72px] flex-row items-center gap-item rounded-card bg-card p-inset active:opacity-70"
          >
            <UserPhoto uri={me?.avatar} name={name} size={56} />
            <View className="flex-1">
              <Text className="font-strong" numberOfLines={1}>
                {name}
              </Text>
              <Text variant="caption" numberOfLines={1}>
                {job}
              </Text>
            </View>
            <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={colors.mutedForeground} />
          </Pressable>
        </View>
      }
      renderItem={(i) => (
        <ListRow
          title={i.title}
          caption={i.caption}
          lines={1}
          onPress={() => router.push(i.href)}
          leading={
            <View className="h-[40px] w-[40px] items-center justify-center rounded-control bg-muted">
              <SymbolView {...symbolProps(i.symbol)} size={20} tintColor={colors.foreground} />
            </View>
          }
        />
      )}
    />
  );
}
