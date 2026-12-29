import { SymbolView } from "expo-symbols";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { LoadState, Notice, ScreenList, useLoad } from "@/components/ClientScreen";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { listClientScripts, type ListClientScriptsOutput } from "@/lib/api.gen";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Script = ListClientScriptsOutput["scripts"][number];

export default function ScriptsScreen() {
  const colors = useThemeColors();
  const [openId, setOpenId] = useState<string | null>(null);
  const { load, data, retry, refresh, refreshing } = useLoad(listClientScripts, "Je scripts konden niet worden opgehaald.");
  return (
    <ScreenList<Script>
      sections={data ? [{ key: "scripts", data: data.scripts }] : []}
      keyExtractor={(s) => s.id}
      refresh={refresh}
      refreshing={refreshing}
      renderItem={(s) => {
        const open = openId === s.id;
        const link = s.link;
        return (
          <View>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={s.title}
              onPress={() => setOpenId(open ? null : s.id)}
              className="min-h-[64px] flex-row items-center gap-item px-margin py-stack active:bg-secondary"
            >
              <View className="flex-1">
                <Text className="font-strong" numberOfLines={open ? undefined : 2}>
                  {s.title}
                </Text>
                <Text variant="caption">{s.day ?? s.dateLabel}</Text>
              </View>
              <SymbolView {...symbolProps(open ? "chevron.up" : "chevron.down")} size={16} tintColor={colors.mutedForeground} />
            </Pressable>
            {open ? (
              <View className="gap-item px-margin pb-inset">
                <Text selectable>{s.body || "Geen tekst."}</Text>
                {link ? (
                  <Button variant="tinted" onPress={() => void WebBrowser.openBrowserAsync(link)}>
                    Open link
                  </Button>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      }}
      header={
        <View>
          <LoadState load={load} retry={retry} label="Scripts laden" />
          {data && data.scripts.length === 0 ? (
            <Notice symbol="doc.text" title="Nog geen scripts" text="Zodra HIBE een script naar je stuurt, staat het hier." />
          ) : null}
        </View>
      }
    />
  );
}
