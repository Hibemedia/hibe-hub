import { type Href, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import type { SFSymbol } from "expo-symbols";
import { View } from "react-native";

import { ListRow, ScreenList } from "@/components/ClientScreen";
import { PrivacyLink } from "@/components/PrivacyLink";
import { PushPrompt } from "@/components/PushPrompt";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useMe } from "@/lib/me";
import { signOutThisPhone } from "@/lib/push";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Entry = { key: string; title: string; symbol: SFSymbol; href: Href; locked?: boolean };

export default function MoreScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { load } = useMe();
  const me = load.state === "ready" ? load.me : null;
  const videoOnly = me?.videoOnly ?? false;
  // The same order as the website's menu: with a video-only package the locked parts move to the end.
  const packaged: Entry[] = [
    { key: "planning", title: "Planning", symbol: "calendar", href: "/planning", locked: videoOnly },
    { key: "medals", title: "Medailles", symbol: "trophy", href: "/medals", locked: videoOnly },
    ...(me?.wrappedYear != null ? [{ key: "wrapped", title: "Wrapped", symbol: "gift" as SFSymbol, href: "/wrapped" as Href, locked: videoOnly }] : []),
  ];
  const always: Entry[] = [
    { key: "moments", title: "Contentmomenten", symbol: "video", href: "/moments" },
    { key: "scripts", title: "Scripts", symbol: "doc.text", href: "/scripts" },
    { key: "library", title: "Branding & Archief", symbol: "archivebox", href: "/library" },
  ];
  const account: Entry = { key: "account", title: "Mijn account", symbol: "person.circle", href: "/account" };
  const entries = videoOnly ? [...always, ...packaged] : [...packaged, ...always];

  return (
    <ScreenList
      tab
      title="Meer"
      sections={[
        { key: "parts", data: entries },
        { key: "account", title: "Account", data: [account] },
      ]}
      keyExtractor={(e) => e.key}
      renderItem={(e) => (
        <ListRow
          title={e.title}
          caption={e.locked ? "Nog niet in je pakket" : undefined}
          label={e.locked ? `${e.title}, nog niet in je pakket` : e.title}
          onPress={() => router.push(e.href)}
          leading={
            <View className="h-[40px] w-[40px] items-center justify-center rounded-control bg-muted">
              <SymbolView {...symbolProps(e.symbol)} size={20} tintColor={colors.foreground} />
            </View>
          }
          trailing={e.locked ? <SymbolView {...symbolProps("lock")} size={16} tintColor={colors.mutedForeground} /> : undefined}
        />
      )}
      header={<View className="h-item" />}
      footer={
        <View className="gap-item">
          {me ? <Text variant="caption">Ingelogd als {me.email}</Text> : null}
          <PushPrompt place="bottom" />
          <Button variant="tinted" onPress={() => void signOutThisPhone()}>
            Uitloggen
          </Button>
          <PrivacyLink />
        </View>
      }
    />
  );
}
