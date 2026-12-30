import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Platform, Pressable, TextInput, View } from "react-native";
import Animated, { ZoomIn, ZoomOut } from "react-native-reanimated";

import { Text } from "@/components/ui/Text";
import { fileSize, type Picked, type PickedFile, pickDocument, pickPhoto, takePhoto } from "@/lib/chat-files";
import { fieldReset } from "@/lib/field-reset";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

// What the plus button offers, in the order people reach for them.
const ADD_OPTIONS = [
  { label: "Camera", hint: "Maak nu een foto", symbol: "camera", pick: takePhoto },
  { label: "Foto", hint: "Kies een foto van je telefoon", symbol: "photo", pick: pickPhoto },
  { label: "Bestand", hint: "Pdf, document of ander bestand", symbol: "doc", pick: pickDocument },
] as const;

// The bar is 48 high with its 1px edge: one 22px line of text between 12px above and below.
const LINE = 22;
const PAD = 12;
const MAX_LINES = 5;

/** One chosen photo or file, shown small inside the bar until it is sent. */
function Chosen({ file, onRemove }: { file: PickedFile; onRemove: () => void }) {
  const colors = useThemeColors();
  return (
    <View>
      {file.image ? (
        <Image
          source={{ uri: file.uri }}
          contentFit="cover"
          accessibilityLabel={`Foto ${file.name}`}
          style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: colors.muted }}
        />
      ) : (
        <View className="h-[64px] max-w-[190px] flex-row items-center gap-stack rounded-[12px] bg-muted pl-item pr-[32px]">
          <SymbolView {...symbolProps("doc")} size={20} tintColor={colors.foreground} />
          <View className="shrink">
            <Text className="font-strong text-[14px]" numberOfLines={1}>
              {file.name}
            </Text>
            {file.size != null ? <Text variant="caption">{fileSize(file.size)}</Text> : null}
          </View>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${file.name} weghalen`}
        onPress={onRemove}
        hitSlop={10}
        className="absolute right-0 top-0 h-[28px] w-[28px] items-center justify-center active:opacity-60"
      >
        <View className="h-[20px] w-[20px] items-center justify-center rounded-full bg-foreground">
          <SymbolView {...symbolProps("xmark")} size={10} tintColor={colors.background} />
        </View>
      </Pressable>
    </View>
  );
}

/**
 * The message field of every chat: one rounded bar that holds the plus, the text and the send button.
 * It keeps its own text; the screen keeps the chosen files, because it is the screen that sends them.
 */
export function ChatComposer({
  placeholder,
  files,
  onRemoveFile,
  onPick,
  onSend,
}: {
  placeholder: string;
  files: PickedFile[];
  onRemoveFile: (index: number) => void;
  /** Left out where a chat takes no photos or files: the plus is not drawn. */
  onPick?: (pick: () => Promise<Picked>) => void;
  onSend: (text: string) => void;
}) {
  const colors = useThemeColors();
  const [text, setText] = useState("");
  const [choosing, setChoosing] = useState(false);
  // The browser's text field does not grow by itself: an unseen copy of the text gives its height.
  const [measured, setMeasured] = useState(LINE);
  const canSend = !!text.trim() || files.length > 0;
  const web = Platform.OS === "web";
  const type = "font-body text-[16px] text-foreground";

  const send = () => {
    if (!canSend) return;
    onSend(text.trim());
    setText("");
    setMeasured(LINE);
  };

  return (
    <View className="gap-stack px-inset pb-stack pt-stack">
      {choosing && onPick ? (
        <View accessibilityRole="menu" className="overflow-hidden rounded-card border-hairline border-border bg-card">
          {ADD_OPTIONS.map((option, i) => (
            <Pressable
              key={option.label}
              accessibilityRole="menuitem"
              accessibilityLabel={`${option.label}. ${option.hint}`}
              onPress={() => {
                setChoosing(false);
                onPick(option.pick);
              }}
              className={cn("min-h-[56px] flex-row items-center gap-item px-inset py-stack active:bg-muted", i > 0 && "border-t-hairline border-border")}
            >
              <View className="h-[36px] w-[36px] items-center justify-center rounded-control bg-muted">
                <SymbolView {...symbolProps(option.symbol)} size={18} tintColor={colors.foreground} />
              </View>
              <View className="flex-1">
                <Text className="font-strong">{option.label}</Text>
                <Text variant="caption">{option.hint}</Text>
              </View>
              <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={colors.mutedForeground} />
            </Pressable>
          ))}
        </View>
      ) : null}

      <View testID="chat-bar" className="min-h-[48px] overflow-hidden rounded-[24px] border border-border bg-card">
        {files.length > 0 ? (
          <View className="flex-row flex-wrap gap-stack px-item pt-item">
            {files.map((file, i) => (
              <Chosen key={`${file.uri}-${i}`} file={file} onRemove={() => onRemoveFile(i)} />
            ))}
          </View>
        ) : null}
        {/* Bottom-aligned: with more lines the plus and the send button stay at the last one. */}
        <View className="flex-row items-end">
          {onPick ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Foto of bestand toevoegen"
              accessibilityState={{ expanded: choosing }}
              onPress={() => setChoosing((open) => !open)}
              className="m-[1px] h-[44px] w-[44px] items-center justify-center active:opacity-50"
            >
              <SymbolView {...symbolProps(choosing ? "xmark" : "plus")} size={22} tintColor={colors.mutedForeground} />
            </Pressable>
          ) : null}
          <View className={cn("flex-1", !onPick && "pl-inset")}>
            {web ? (
              <Text
                aria-hidden
                onLayout={(e) => setMeasured(e.nativeEvent.layout.height)}
                className={cn(type, "absolute left-0 right-0 opacity-0")}
                style={{ lineHeight: LINE, pointerEvents: "none" }}
              >
                {/* A trailing empty line has no height of its own without a character on it. */}
                {text.endsWith("\n") || !text ? `${text} ` : text}
              </Text>
            ) : null}
            <TextInput
              accessibilityLabel="Bericht"
              placeholder={placeholder}
              placeholderTextColor={colors.mutedForeground}
              value={text}
              onChangeText={setText}
              multiline
              maxLength={4000}
              className={type}
              style={{
                lineHeight: LINE,
                paddingTop: PAD,
                paddingBottom: PAD,
                paddingHorizontal: 0,
                minHeight: LINE + PAD * 2,
                maxHeight: LINE * MAX_LINES + PAD * 2,
                textAlignVertical: "center",
                ...fieldReset,
                ...(web ? { height: Math.min(Math.max(measured, LINE), LINE * MAX_LINES) + PAD * 2 } : null),
              }}
            />
          </View>
          {canSend ? (
            <Animated.View
              entering={ZoomIn.duration(160)}
              exiting={ZoomOut.duration(120)}
              style={{ height: LINE + PAD * 2, width: 48, alignItems: "center", justifyContent: "center" }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Versturen"
                onPress={send}
                hitSlop={4}
                className="h-[36px] w-[36px] items-center justify-center rounded-full bg-accent active:opacity-70"
              >
                <SymbolView {...symbolProps("arrow.up")} size={18} tintColor={colors.accentForeground} />
              </Pressable>
            </Animated.View>
          ) : (
            <View className="w-inset" />
          )}
        </View>
      </View>
    </View>
  );
}
