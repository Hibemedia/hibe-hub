import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable } from "react-native";

import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";
import { tick } from "@/lib/haptics";
import { drawShareCard, type ShareCard } from "@/lib/share-card";
import { shareImage, shareMessage } from "@/lib/share-image";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

/** One tap: draws the card for a top video or a milestone and hands it to the phone's share sheet. */
export function ShareCardButton({
  card,
  primary,
  className,
}: {
  card: ShareCard;
  primary?: boolean;
  className?: string;
}) {
  const colors = useThemeColors();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const share = async () => {
    if (busy) return;
    tick();
    setBusy(true);
    try {
      const message = shareMessage(
        await shareImage(await drawShareCard(card), "hibe-kaart.png"),
      );
      if (message) toast.show({ message });
    } catch {
      toast.show({
        message: "De kaart kon niet worden gemaakt. Probeer het opnieuw.",
        symbol: "exclamationmark.triangle",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={busy ? "Kaart wordt gemaakt" : "Deel als kaart"}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={() => void share()}
      className={cn(
        "min-h-[44px] flex-row items-center justify-center gap-stack rounded-control px-inset",
        primary
          ? "min-h-[52px] bg-accent active:opacity-80"
          : "bg-primary/15 active:bg-primary/20",
        className,
      )}
    >
      <SymbolView
        {...symbolProps("square.and.arrow.up")}
        size={18}
        tintColor={primary ? colors.accentForeground : colors.foreground}
      />
      <Text
        className={cn(
          "font-strong",
          primary ? "text-accent-foreground" : "text-foreground",
        )}
      >
        {busy ? "Kaart maken…" : "Deel als kaart"}
      </Text>
    </Pressable>
  );
}
