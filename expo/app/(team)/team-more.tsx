import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { View } from "react-native";

import { ListRow, ScreenList } from "@/components/ClientScreen";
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
  { title: "Account en instellingen", caption: "Meldingen, weergave en uitloggen", symbol: "gearshape", href: "/team-account" },
];

export default function TeamMoreScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  return (
    <ScreenList<Item>
      tab
      title="Meer"
      sections={[{ key: "menu", data: ITEMS }]}
      keyExtractor={(i) => i.href}
      header={<View className="pt-item" />}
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
