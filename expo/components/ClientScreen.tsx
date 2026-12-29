import { Image } from "expo-image";
import { useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import type { SFSymbol } from "expo-symbols";
import { type ReactElement, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Pressable, RefreshControl, SectionList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { symbolProps } from "@/lib/symbols";
import { useTabInsets } from "@/lib/tab-insets";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export type Load<T> = { state: "loading" } | { state: "ready"; data: T } | { state: "failed"; message: string };

/** Loads a screen's data when it comes into view; a failed refresh keeps what is already on screen. */
export function useLoad<T>(fetcher: () => Promise<T>, failText: string) {
  const [load, setLoad] = useState<Load<T>>({ state: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(fetcher);
  useEffect(() => {
    latest.current = fetcher;
  });
  const run = useCallback(async () => {
    try {
      const data = await latest.current();
      setLoad({ state: "ready", data });
    } catch (error) {
      setLoad((current) =>
        current.state === "ready"
          ? current
          : {
              state: "failed",
              message: error instanceof BackendUnavailableError ? "In deze weergave is er geen verbinding met de gegevens." : failText,
            },
      );
    }
  }, [failText]);
  useFocusEffect(
    useCallback(() => {
      void run();
    }, [run]),
  );
  return {
    load,
    data: load.state === "ready" ? load.data : null,
    refreshing,
    setData: (data: T) => setLoad({ state: "ready", data }),
    retry: () => {
      setLoad({ state: "loading" });
      void run();
    },
    refresh: async () => {
      setRefreshing(true);
      await run();
      setRefreshing(false);
    },
  };
}

/** The shape of what is coming, or what went wrong with a way to try again. */
export function LoadState({ load, retry, rows = 3, label }: { load: Load<unknown>; retry: () => void; rows?: number; label: string }) {
  if (load.state === "loading") {
    return (
      <View className="gap-item px-margin pt-item" accessibilityLabel={label}>
        {Array.from({ length: rows }, (_, i) => (
          <View key={i} className="h-[56px] rounded-control bg-muted" />
        ))}
      </View>
    );
  }
  if (load.state === "failed") {
    return (
      <View className="gap-item px-margin pt-item">
        <Text>{load.message}</Text>
        <Button variant="tinted" onPress={retry}>
          Opnieuw proberen
        </Button>
      </View>
    );
  }
  return null;
}

export function Notice({ symbol, title, text, children }: { symbol: SFSymbol; title: string; text: string; children?: ReactNode }) {
  const colors = useThemeColors();
  return (
    <View className="gap-item px-margin pt-group">
      <View className="h-[48px] w-[48px] items-center justify-center rounded-control bg-muted">
        <SymbolView {...symbolProps(symbol)} size={24} tintColor={colors.mutedForeground} />
      </View>
      <Text className="font-display text-[22px] leading-[28px]">{title}</Text>
      <Text className="text-muted-foreground">{text}</Text>
      {children}
    </View>
  );
}

/** The same message a video-only client gets on the website's locked tabs. */
export function LockedNotice({ what }: { what: string }) {
  return (
    <Notice
      symbol="lock"
      title="Nog niet in je pakket"
      text={`Dit onderdeel is nog niet aan je account toegevoegd, omdat je niet het volledige pakket hebt. ${what} Vraag je contactpersoon bij HIBE naar de mogelijkheden.`}
    />
  );
}

export function Tag({ children, tone = "muted" }: { children: string; tone?: "muted" | "accent" }) {
  return (
    <View className={cn("self-start rounded-control px-stack py-inline", tone === "accent" ? "bg-accent" : "bg-muted")}>
      <Text className={cn("font-strong text-[13px]", tone === "accent" ? "text-accent-foreground" : "text-foreground")}>{children}</Text>
    </View>
  );
}

/** A portrait still of a video; a quiet block when there is none. */
export function Thumb({ uri, wide }: { uri: string | null; wide?: boolean }) {
  const colors = useThemeColors();
  const size = wide ? { width: 54, height: 96 } : { width: 40, height: 56 };
  return (
    <View className="items-center justify-center overflow-hidden rounded-control bg-muted" style={size}>
      {uri ? (
        <Image source={{ uri }} contentFit="cover" style={size} accessibilityIgnoresInvertColors />
      ) : (
        <SymbolView {...symbolProps("play")} size={18} tintColor={colors.mutedForeground} />
      )}
    </View>
  );
}

export function ListRow({
  title,
  caption,
  value,
  leading,
  trailing,
  onPress,
  label,
  lines = 2,
}: {
  title: string;
  caption?: string | undefined;
  value?: string | undefined;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: (() => void) | undefined;
  label?: string;
  lines?: number;
}) {
  const colors = useThemeColors();
  const body = (
    <>
      {leading}
      <View className="flex-1">
        <Text className="font-strong" numberOfLines={lines}>
          {title}
        </Text>
        {caption ? <Text variant="caption">{caption}</Text> : null}
      </View>
      {value ? (
        <Text className="font-strong" style={{ fontVariant: ["tabular-nums"] }}>
          {value}
        </Text>
      ) : null}
      {trailing}
      {onPress ? <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} /> : null}
    </>
  );
  const frame = "min-h-[64px] flex-row items-center gap-item px-margin py-stack";
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} onPress={onPress} className={cn(frame, "active:bg-secondary")}>
      {body}
    </Pressable>
  ) : (
    <View className={frame}>{body}</View>
  );
}

export type ScreenSection<T> = { key: string; title?: string; data: T[]; empty?: string };

/**
 * One scrolling list per screen: the header holds the title, filters and states, the sections hold what grows.
 * On a tab the tab bar's room is added; on a pushed screen the system header sits above.
 */
export function ScreenList<T>({
  tab,
  title,
  header,
  footer,
  sections,
  renderItem,
  keyExtractor,
  refresh,
  refreshing,
  separator = true,
  keyboard,
}: {
  tab?: boolean;
  title?: string;
  header?: ReactNode;
  footer?: ReactNode;
  sections: ScreenSection<T>[];
  renderItem: (item: T) => ReactElement;
  keyExtractor: (item: T) => string;
  refresh?: () => Promise<void>;
  refreshing?: boolean;
  separator?: boolean;
  keyboard?: boolean;
}) {
  const tabInsets = useTabInsets();
  const safe = useSafeAreaInsets();
  const colors = useThemeColors();
  const top = tab ? tabInsets.top + 16 : 16;
  const bottom = (tab ? tabInsets.bottom : safe.bottom) + 32;
  return (
    <SectionList
      className="flex-1 bg-background"
      sections={sections}
      keyExtractor={keyExtractor}
      renderItem={({ item }) => renderItem(item)}
      renderSectionHeader={({ section }) =>
        section.title ? (
          <View className="px-margin pb-stack pt-group">
            <Text variant="caption" className="font-strong">
              {section.title}
            </Text>
          </View>
        ) : null
      }
      renderSectionFooter={({ section }) =>
        section.data.length === 0 && section.empty ? (
          <View className="px-margin">
            <Text className="text-muted-foreground">{section.empty}</Text>
          </View>
        ) : null
      }
      ItemSeparatorComponent={separator ? () => <View className="mx-margin h-hairline bg-border" /> : undefined}
      ListHeaderComponent={
        <View>
          {title ? (
            <View className="px-margin">
              <Text className="font-display text-[34px] leading-[40px]">{title}</Text>
            </View>
          ) : null}
          {header}
        </View>
      }
      ListFooterComponent={footer ? <View className="px-margin pt-group">{footer}</View> : undefined}
      stickySectionHeadersEnabled={false}
      keyboardShouldPersistTaps={keyboard ? "handled" : undefined}
      refreshControl={
        refresh ? <RefreshControl refreshing={!!refreshing} tintColor={colors.mutedForeground} onRefresh={() => void refresh()} /> : undefined
      }
      contentContainerStyle={{ ...readable, paddingTop: top, paddingBottom: bottom }}
      contentInsetAdjustmentBehavior="automatic"
    />
  );
}
